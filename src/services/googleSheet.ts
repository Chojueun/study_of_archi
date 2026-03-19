import { GlossaryItem, Question, StudyNote, TocNode, TocVolume } from "../types";

type GvizResponse = {
  table?: {
    cols: Array<{ id: string; label: string; type: string }>;
    rows: Array<{ c: Array<{ v?: any; f?: string } | null> }>;
  };
};

function extractSheetId(urlOrId: string): string {
  if (/^[a-zA-Z0-9-_]{20,}$/.test(urlOrId) && !urlOrId.includes("/")) return urlOrId;
  const m = urlOrId.match(/\/spreadsheets\/d\/([^/]+)/);
  if (m?.[1]) return m[1];
  return urlOrId;
}

function normalizeHeader(s: string): string {
  return (s || "").toLowerCase().replace(/\s+/g, "").replace(/[_-]/g, "");
}

function toStr(v: any): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

function toNum(v: any): number | undefined {
  if (v === null || v === undefined || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function splitList(s: any): string[] | undefined {
  const raw = toStr(s);
  if (!raw) return undefined;
  const parts = raw
    .split(/[,;|\n]/g)
    .map(x => x.trim())
    .filter(Boolean);
  return parts.length ? parts : undefined;
}

function parseTocVolume(v: any): TocVolume | undefined {
  const s = toStr(v);
  const ok = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ", "Ⅶ", "Ⅷ", "Ⅸ", "Ⅹ"] as const;
  return (ok as readonly string[]).includes(s) ? (s as TocVolume) : undefined;
}

function stripGvizWrapper(text: string): string {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) return text.slice(start, end + 1);
  return text;
}

async function fetchGviz(sheetIdOrUrl: string, sheetName: string): Promise<GvizResponse> {
  const sheetId = extractSheetId(sheetIdOrUrl);
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Google Sheet fetch failed: ${resp.status}`);
  const raw = await resp.text();
  return JSON.parse(stripGvizWrapper(raw)) as GvizResponse;
}

function gvizToObjects(gviz: GvizResponse): Array<Record<string, any>> {
  const table = gviz.table;
  if (!table?.cols?.length) return [];
  const headers = table.cols.map(c => toStr(c.label || c.id));
  const rows = table.rows ?? [];
  const out: Array<Record<string, any>> = [];
  for (const row of rows) {
    const cells = row.c ?? [];
    const obj: Record<string, any> = {};
    for (let i = 0; i < headers.length; i++) {
      const h = headers[i] || `col${i}`;
      const cell = cells[i];
      obj[h] = cell?.v ?? "";
    }
    const anyValue = Object.values(obj).some(v => toStr(v) !== "");
    if (anyValue) out.push(obj);
  }
  return out;
}

function pick(obj: Record<string, any>, ...keys: string[]): any {
  const normalized = Object.fromEntries(
    Object.entries(obj).map(([k, v]) => [normalizeHeader(k), v]),
  );
  for (const k of keys) {
    const nk = normalizeHeader(k);
    if (nk in normalized) return normalized[nk];
  }
  return undefined;
}

export async function pullFromGoogleSheet(sheetUrlOrId: string): Promise<{
  toc: TocNode[];
  questions: Question[];
  glossary: GlossaryItem[];
  studyNotes: StudyNote[];
}> {
  const [categories, questions, glossary, studyNotes] = await Promise.all([
    fetchGviz(sheetUrlOrId, "Categories"),
    fetchGviz(sheetUrlOrId, "Questions"),
    fetchGviz(sheetUrlOrId, "Glossary"),
    fetchGviz(sheetUrlOrId, "StudyNotes"),
  ]);

  const catObjs = gvizToObjects(categories);
  const qObjs = gvizToObjects(questions);
  const gObjs = gvizToObjects(glossary);
  const snObjs = gvizToObjects(studyNotes);

  const tocMap = new Map<TocVolume, TocNode>();
  for (const row of catObjs) {
    const volume = parseTocVolume(pick(row, "Volume", "권", "volume"));
    const chapterRaw = toStr(pick(row, "Chapter", "챕터", "chapter"));
    const chapter = chapterRaw ? chapterRaw.padStart(2, "0") : "";
    const sectionTitle = toStr(pick(row, "SectionName", "SectionTitle", "섹션명", "sectionname"));
    if (!volume || !chapter || !sectionTitle) continue;
    if (!tocMap.has(volume)) {
      tocMap.set(volume, { volume, title: volume, chapters: [] });
    }
    tocMap.get(volume)!.chapters.push({ chapter, title: sectionTitle });
  }
  const toc: TocNode[] = Array.from(tocMap.values()).sort(
    (a, b) => a.volume.localeCompare(b.volume),
  );

  const parsedQuestions: Question[] = qObjs
    .map((row) => {
      const id = toStr(pick(row, "id", "ID", "문항ID"));
      if (!id) return null;
      const volume = parseTocVolume(pick(row, "Volume", "권"));
      const chapterRaw = toStr(pick(row, "Chapter", "챕터"));
      const chapter = chapterRaw ? chapterRaw.padStart(2, "0") : undefined;
      const sectionTitle = toStr(pick(row, "SectionName", "SectionTitle", "Section", "섹션명")) || undefined;
      const category = toStr(pick(row, "category", "Category", "CatID", "분류")) || "미분류";
      const frequency = toNum(pick(row, "frequency", "Frequency", "빈출", "중요도")) ?? 1;
      const question = toStr(pick(row, "question", "Question", "Content", "문제"));
      const expectedAnswer = toStr(pick(row, "expectedAnswer", "ExpectedAnswer", "정답", "모범답안", "답안"));
      if (!question || !expectedAnswer) return null;
      const kind = (toStr(pick(row, "kind", "Kind", "유형")) as any) || "서술";
      const strictMatching = pick(row, "strictMatching", "Strict_Matching", "StrictMatching") === true || 
                             toStr(pick(row, "strictMatching", "Strict_Matching")).toUpperCase() === "TRUE";
      return {
        id, category, frequency, question, expectedAnswer,
        imageUrl: toStr(pick(row, "imageUrl", "ImageUrl", "이미지")) || undefined,
        keywords: splitList(pick(row, "keywords", "Keywords", "키워드")),
        keywordsRequired: splitList(pick(row, "keywordsRequired", "Keywords_Required", "RequiredKeywords", "필수키워드")),
        keywordsOptional: splitList(pick(row, "keywordsOptional", "OptionalKeywords", "선택키워드")),
        formulaExpected: toStr(pick(row, "formulaExpected", "Formula", "식")) || undefined,
        units: toStr(pick(row, "units", "Units", "단위")) || undefined,
        rubricNotes: toStr(pick(row, "rubricNotes", "Rubric", "채점기준")) || undefined,
        strictMatching,
        options: splitList(pick(row, "options", "Options", "보기")),
        volume, chapter, sectionTitle, kind,
      } satisfies Question;
    })
    .filter(Boolean) as Question[];

  const parsedGlossary: GlossaryItem[] = gObjs
    .map((row) => {
      const id = toStr(pick(row, "id", "ID"));
      const term = toStr(pick(row, "term", "Term", "용어"));
      const definition = toStr(pick(row, "definition", "Definition", "설명", "정의"));
      if (!id || !term || !definition) return null;
      const volume = parseTocVolume(pick(row, "Volume", "권"));
      const chapterRaw = toStr(pick(row, "Chapter", "챕터"));
      const chapter = chapterRaw ? chapterRaw.padStart(2, "0") : undefined;
      const sectionTitle = toStr(pick(row, "SectionName", "SectionTitle", "섹션명")) || undefined;
      return {
        id, term, definition,
        category: toStr(pick(row, "category", "Category", "분류")) || "미분류",
        imageUrl: toStr(pick(row, "imageUrl", "ImageUrl", "이미지")) || undefined,
        aliases: splitList(pick(row, "aliases", "Aliases", "별칭")),
        volume, chapter, sectionTitle,
      } satisfies GlossaryItem;
    })
    .filter(Boolean) as GlossaryItem[];

  const parsedStudyNotes: StudyNote[] = snObjs
    .map((row) => {
      const id = toStr(pick(row, "id", "ID", "노트ID"));
      const title = toStr(pick(row, "title", "Title", "제목", "주제"));
      const content = toStr(pick(row, "content", "Content", "내용"));
      if (!title || !content) return null;
      const volume = parseTocVolume(pick(row, "Volume", "권"));
      const chapterRaw = toStr(pick(row, "Chapter", "챕터"));
      const chapter = chapterRaw ? chapterRaw.padStart(2, "0") : "01";
      return {
        id: id || `${volume}-${chapter}-${title}`,
        volume: volume || "Ⅰ",
        chapter, title, content,
        relatedGlossaryIds: splitList(pick(row, "relatedGlossaryIds", "RelatedGlossary", "관련용어")),
        relatedQuestionIds: splitList(pick(row, "relatedQuestionIds", "RelatedQuestions", "관련문제")),
        updatedAt: new Date().toISOString(),
      } satisfies StudyNote;
    })
    .filter(Boolean) as StudyNote[];

  return { toc, questions: parsedQuestions, glossary: parsedGlossary, studyNotes: parsedStudyNotes };
}

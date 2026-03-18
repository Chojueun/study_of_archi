import { GlossaryItem, IncorrectNote, Question, StudyNote, TocNode, UserState } from "../types";
import { pullFromGoogleSheet } from "./googleSheet";

export interface SyncBundle {
  toc?: TocNode[];
  questions?: Question[];
  glossary?: GlossaryItem[];
  studyNotes?: StudyNote[];
  incorrectNotes?: IncorrectNote[];
  updatedAt?: string;
}

function getBaseUrl(): string | undefined {
  const base = (import.meta as any).env?.VITE_SYNC_API_BASE as string | undefined;
  if (!base) return undefined;
  return base.replace(/\/+$/, "");
}

function getGoogleSheetIdOrUrl(): string | undefined {
  const v = (import.meta as any).env?.VITE_GOOGLE_SHEET as string | undefined;
  if (!v) return undefined;
  return v.trim();
}

function getSyncToken(): string | undefined {
  const t = (import.meta as any).env?.VITE_SYNC_TOKEN as string | undefined;
  return t?.trim() || undefined;
}

function getUserId(): string {
  const v = (import.meta as any).env?.VITE_USER_ID as string | undefined;
  return (v?.trim() || "default").replace(/[^a-zA-Z0-9_-]/g, "_");
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, init);
  if (!resp.ok) throw new Error(`Sync API error: ${resp.status}`);
  return (await resp.json()) as T;
}

/**
 * Apps Script(Web App) 권장 프로토콜
 * - GET  {base}?resource=bundle  => SyncBundle\n
 * - GET  {base}?resource=questions|glossary|studyNotes|toc\n
 * - POST {base}?resource=incorrectNotes  body:{ incorrectNotes: IncorrectNote[] }\n
 */
export const syncApi = {
  async pullBundle(): Promise<SyncBundle | null> {
    /**
     * 우선순위 정책
     * - 콘텐츠(목차/문제/용어/학습노트)는 Google Sheet(gviz) 직접 Pull이 가장 직관적임
     * - userState(오답/별표) 쓰기는 Apps Script(Web App)에서만 가능
     *
     * 따라서 둘 다 설정된 경우, bundle은 Google Sheet에서 가져오고
     * Apps Script는 userState/incorrectNotes 같은 "쓰기"에만 사용한다.
     */
    const sheet = getGoogleSheetIdOrUrl();
    if (sheet) {
      try {
        const pulled = await pullFromGoogleSheet(sheet);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return { ...pulled, updatedAt: new Date().toISOString(), __source: "googleSheet" } as any;
      } catch (e) {
        console.error("[sync] googleSheet pull failed, will try appsScript if configured:", e);
        // 시트 pull이 실패하면, Apps Script bundle로 fallback(있을 때)
      }
    }

    const base = getBaseUrl();
    if (base) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return ({ ...(await fetchJson<SyncBundle>(`${base}?resource=bundle`)), __source: "appsScript" } as any);
    }

    return null;
  },

  async pullQuestions(): Promise<Question[] | null> {
    const base = getBaseUrl();
    if (!base) return null;
    return await fetchJson<Question[]>(`${base}?resource=questions`);
  },

  async pullGlossary(): Promise<GlossaryItem[] | null> {
    const base = getBaseUrl();
    if (!base) return null;
    return await fetchJson<GlossaryItem[]>(`${base}?resource=glossary`);
  },

  async pullStudyNotes(): Promise<StudyNote[] | null> {
    const base = getBaseUrl();
    if (!base) return null;
    return await fetchJson<StudyNote[]>(`${base}?resource=studyNotes`);
  },

  async pullToc(): Promise<TocNode[] | null> {
    const base = getBaseUrl();
    if (!base) return null;
    return await fetchJson<TocNode[]>(`${base}?resource=toc`);
  },

  async pushIncorrectNotes(incorrectNotes: IncorrectNote[]): Promise<void> {
    const base = getBaseUrl();
    // Google Sheet 직접 연결은 쓰기 권한이 없어 push는 Apps Script에서만 지원
    if (!base) return;
    await fetchJson(`${base}?resource=incorrectNotes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ incorrectNotes }),
    });
  },

  /**
   * userState(오답노트+별표) 동기화 – Apps Script(Web App) 방식
   * - GET  {base}?resource=userState&userId=...&token=...
   * - POST {base}?resource=userState  body:{ userId, token, userState }
   */
  async pullUserState(): Promise<UserState | null> {
    const base = getBaseUrl();
    const token = getSyncToken();
    if (!base || !token) return null;
    const userId = getUserId();
    return await fetchJson<UserState>(`${base}?resource=userState&userId=${encodeURIComponent(userId)}&token=${encodeURIComponent(token)}`);
  },

  async pushUserState(userState: Omit<UserState, "updatedAt">): Promise<void> {
    const base = getBaseUrl();
    const token = getSyncToken();
    if (!base || !token) return;
    const payload: UserState = { ...userState, updatedAt: new Date().toISOString() };
    await fetchJson(`${base}?resource=userState`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: payload.userId, token, userState: payload }),
    });
  },
};

/** 간단 로컬 캐시(LocalStorage) */
const CACHE_KEY = "appDataCache.v1";

export function loadAppDataCache(): SyncBundle | null {
  const raw = localStorage.getItem(CACHE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SyncBundle;
  } catch {
    return null;
  }
}

export function saveAppDataCache(bundle: SyncBundle): void {
  localStorage.setItem(CACHE_KEY, JSON.stringify({ ...bundle, updatedAt: new Date().toISOString() }));
}


import React, { useMemo, useState } from "react";
import { X } from "lucide-react";
import { GlossaryItem } from "../types";

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildKeywordList(glossary: GlossaryItem[]): Array<{ key: string; item: GlossaryItem }> {
  const out: Array<{ key: string; item: GlossaryItem }> = [];
  for (const item of glossary) {
    const candidates = [item.term, ...(item.aliases ?? [])]
      .map(s => (s || "").trim())
      .filter(Boolean);
    for (const c of candidates) out.push({ key: c, item });
  }
  // 긴 키워드를 우선 매칭(짧은 키워드가 긴 키워드를 쪼개지 않게)
  out.sort((a, b) => b.key.length - a.key.length);
  return out;
}

type Segment =
  | { type: "text"; value: string }
  | { type: "term"; value: string; item: GlossaryItem };

function segmentText(text: string, glossary: GlossaryItem[]): Segment[] {
  if (!text) return [{ type: "text", value: "" }];
  const keywords = buildKeywordList(glossary);
  if (keywords.length === 0) return [{ type: "text", value: text }];

  // 정규식 alternation(길이순으로 되어 있어 우선순위 유지)
  const pattern = keywords.map(k => escapeRegExp(k.key)).join("|");
  if (!pattern) return [{ type: "text", value: text }];

  // i: 영문 대소문자 무시(한글 영향 없음), g: 전체
  const re = new RegExp(pattern, "gi");
  const segments: Segment[] = [];

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (start > lastIndex) {
      segments.push({ type: "text", value: text.slice(lastIndex, start) });
    }

    const matched = match[0];
    const found = keywords.find(k => k.key.toLowerCase() === matched.toLowerCase());
    if (found) segments.push({ type: "term", value: matched, item: found.item });
    else segments.push({ type: "text", value: matched });

    lastIndex = end;
  }

  if (lastIndex < text.length) segments.push({ type: "text", value: text.slice(lastIndex) });
  return segments;
}

export function RichTextWithTerms({
  text,
  glossary,
  className,
}: {
  text: string;
  glossary: GlossaryItem[];
  className?: string;
}) {
  const [active, setActive] = useState<GlossaryItem | null>(null); // click/tap modal
  const [hover, setHover] = useState<GlossaryItem | null>(null); // desktop hover tooltip
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);

  const segments = useMemo(() => segmentText(text, glossary), [text, glossary]);

  return (
    <>
      <span className={className}>
        {segments.map((seg, idx) => {
          if (seg.type === "text") return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setActive(seg.item)}
              onMouseEnter={(e) => {
                setHover(seg.item);
                setHoverPos({ x: e.clientX, y: e.clientY });
              }}
              onMouseMove={(e) => {
                if (!hover) return;
                setHoverPos({ x: e.clientX, y: e.clientY });
              }}
              onMouseLeave={() => {
                setHover(null);
                setHoverPos(null);
              }}
              className="inline text-indigo-700 font-semibold underline decoration-indigo-300 underline-offset-2 hover:decoration-indigo-500"
            >
              {seg.value}
            </button>
          );
        })}
      </span>
      <TermHoverTooltip item={hover} pos={hoverPos} />
      <TermTooltipModal item={active} onClose={() => setActive(null)} />
    </>
  );
}

function TermHoverTooltip({
  item,
  pos,
}: {
  item: GlossaryItem | null;
  pos: { x: number; y: number } | null;
}) {
  if (!item || !pos) return null;

  // 툴팁이 화면 밖으로 나가지 않게 기본 오프셋 적용(대략)
  const offsetX = 14;
  const offsetY = 14;
  const maxWidth = 360;

  return (
    <div
      className="fixed z-50 pointer-events-none"
      style={{
        left: Math.min(window.innerWidth - maxWidth - 16, pos.x + offsetX),
        top: Math.min(window.innerHeight - 140, pos.y + offsetY),
        width: `${maxWidth}px`,
      }}
      aria-hidden="true"
    >
      <div className="bg-slate-900 text-white rounded-xl shadow-xl border border-white/10 p-3">
        <div className="text-xs font-semibold text-white/80 mb-1">{item.term}</div>
        <div className="text-xs leading-relaxed text-white/90 line-clamp-6 whitespace-pre-wrap">
          {item.definition}
        </div>
      </div>
    </div>
  );
}

export function TermTooltipModal({
  item,
  onClose,
}: {
  item: GlossaryItem | null;
  onClose: () => void;
}) {
  if (!item) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-3"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 p-4 border-b border-slate-100">
          <div>
            <div className="text-xs font-semibold text-indigo-700 bg-indigo-50 inline-block px-2.5 py-1 rounded-md">
              {item.category}
            </div>
            <h3 className="text-lg font-bold text-slate-800 mt-2 leading-snug">{item.term}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {item.imageUrl && (
          <img
            src={item.imageUrl}
            alt={item.term}
            className="w-full h-44 object-cover border-b border-slate-100"
            referrerPolicy="no-referrer"
          />
        )}

        <div className="p-4">
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{item.definition}</p>

          {(item.volume || item.chapter || item.sectionTitle) && (
            <div className="mt-4 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="font-semibold text-slate-600 mb-1">주요 등장 파트</div>
              <div>
                {(item.volume ?? "--")}-{item.chapter ?? "--"} {item.sectionTitle ?? ""}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


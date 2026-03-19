import { EvaluationResult } from "./gemini";
import { Question } from "../types";

export interface LocalScoreDetail {
  score: number; // 0..1
  matchedRequired: string[];
  missingRequired: string[];
  matchedOptional: string[];
  matchedLegacy: string[];
}

export interface LocalScoreResult {
  /** 로컬 판정(확정이 아닐 수 있음) */
  evaluation: EvaluationResult;
  detail: LocalScoreDetail;
  /** AI 재채점 권장 여부 */
  shouldEscalateToAI: boolean;
  reason?: "BORDERLINE" | "FORMULA" | "NO_RUBRIC";
}

function normalizeText(input: string): string {
  return (
    input
      .toLowerCase()
      // 공백/줄바꿈 정리
      .replace(/\s+/g, " ")
      // 흔한 구두점 제거(수식 기호는 유지)
      .replace(/[.,!?·•:;()"'“”‘’\[\]{}]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function includesKeyword(normalizedHaystack: string, keyword: string): boolean {
  const kw = normalizeText(keyword);
  if (!kw) return false;
  // 아주 짧은 키워드는 오탐 방지 위해 단어 경계 기반
  if (kw.length <= 2) {
    const re = new RegExp(`(^|\\s)${escapeRegExp(kw)}($|\\s)`, "i");
    return re.test(normalizedHaystack);
  }
  return normalizedHaystack.includes(kw);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function ratio(n: number, d: number): number {
  if (d <= 0) return 0;
  return Math.max(0, Math.min(1, n / d));
}

/**
 * 간단 토큰 겹침 유사도(0..1)
 * - 매우 가벼운 휴리스틱이라 “보조 점수”로만 사용
 */
function tokenOverlapSimilarity(a: string, b: string): number {
  const ta = new Set(normalizeText(a).split(" ").filter(Boolean));
  const tb = new Set(normalizeText(b).split(" ").filter(Boolean));
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  return inter / Math.max(ta.size, tb.size);
}

function buildLocalFeedback(q: Question, d: LocalScoreDetail): string {
  const lines: string[] = [];
  lines.push("로컬(키워드) 1차 채점 결과입니다.");
  if (d.matchedRequired.length > 0) {
    lines.push(`- 포함된 핵심 키워드: ${d.matchedRequired.join(", ")}`);
  }
  if (d.missingRequired.length > 0) {
    lines.push(`- 누락된 핵심 키워드: ${d.missingRequired.join(", ")}`);
  }
  if (d.matchedOptional.length > 0) {
    lines.push(`- 보조 키워드: ${d.matchedOptional.join(", ")}`);
  }
  if (q.kind === "계산" && q.formulaExpected) {
    lines.push(`- 기대 식(참고): ${q.formulaExpected}`);
  }
  lines.push("채점이 애매한 경우 AI 재채점을 통해 더 정확한 부분점수/피드백을 제공합니다.");
  return lines.join("\n");
}

/**
 * 로컬 1차 채점 (빠르고 무료)\n
 * - keywordsRequired/Optional이 있으면 우선 사용\n
 * - 없으면 legacy keywords로 대체\n
 */
export function scoreAnswerLocally(question: Question, userAnswer: string): LocalScoreResult {
  const normalizedAnswer = normalizeText(userAnswer);
  const required = question.keywordsRequired ?? [];
  const optional = question.keywordsOptional ?? [];
  const legacy = question.keywords ?? [];

  const matchedRequired: string[] = [];
  const missingRequired: string[] = [];
  for (const kw of required) {
    if (includesKeyword(normalizedAnswer, kw)) matchedRequired.push(kw);
    else missingRequired.push(kw);
  }

  const matchedOptional: string[] = [];
  for (const kw of optional) {
    if (includesKeyword(normalizedAnswer, kw)) matchedOptional.push(kw);
  }

  const matchedLegacy: string[] = [];
  for (const kw of legacy) {
    if (includesKeyword(normalizedAnswer, kw)) matchedLegacy.push(kw);
  }

  const requiredScore = required.length > 0 ? ratio(matchedRequired.length, required.length) : 0;
  const optionalScore = optional.length > 0 ? ratio(matchedOptional.length, optional.length) : 0;
  const legacyScore = legacy.length > 0 ? ratio(matchedLegacy.length, legacy.length) : 0;

  // 기대답안과의 토큰 겹침(보조)
  const sim = tokenOverlapSimilarity(question.expectedAnswer, userAnswer);

  // strictMatching 처리: TRUE면 텍스트가 거의 완벽히 일치해야 함
  const isStrict = question.strictMatching === true;
  const exactMatch = normalizedAnswer === normalizeText(question.expectedAnswer);

  // 가중치: required가 있으면 required 중심, 없으면 legacy 중심
  let base =
    required.length > 0
      ? requiredScore * 0.7 + optionalScore * 0.2 + sim * 0.1
      : legacyScore * 0.75 + sim * 0.25;

  if (isStrict) {
    // 엄격 매칭 시: 정규화된 텍스트가 완벽히 같으면 1점, 아니면 감점폭 확대
    base = exactMatch ? 1.0 : base * 0.5;
  }

  const score = Math.max(0, Math.min(1, base));

  // 임계값(경험적): 추후 사용자 데이터로 조정 가능
  const CORRECT_TH = isStrict ? 0.95 : 0.85;
  const PARTIAL_TH = isStrict ? 0.7 : 0.55;

  let status: EvaluationResult["status"] = "INCORRECT";
  if (score >= CORRECT_TH) status = "CORRECT";
  else if (score >= PARTIAL_TH) status = "PARTIAL";

  const detail: LocalScoreDetail = {
    score,
    matchedRequired,
    missingRequired,
    matchedOptional,
    matchedLegacy,
  };

  // 경계 구간이면 AI 재채점 권장
  const borderline =
    (score >= CORRECT_TH - 0.08 && score < CORRECT_TH + 0.02) ||
    (score >= PARTIAL_TH - 0.08 && score < PARTIAL_TH + 0.02);

  const isComplexType = ["계산", "순서", "분류", "단답"].includes(question.kind || "");

  let shouldEscalateToAI = false;
  let reason: LocalScoreResult["reason"] | undefined;

  if ((required.length === 0 && legacy.length === 0) || !question.expectedAnswer) {
    shouldEscalateToAI = true;
    reason = "NO_RUBRIC";
  } else if (isComplexType) {
    // 계산, 순서, 분류, 단답(빈칸)은 로컬 키워드만으론 한계가 있어 AI 권장
    shouldEscalateToAI = true;
    reason = "FORMULA";
  } else if (borderline) {
    shouldEscalateToAI = true;
    reason = "BORDERLINE";
  }

  return {
    evaluation: {
      status,
      feedback: buildLocalFeedback(question, detail),
    },
    detail,
    shouldEscalateToAI,
    reason,
  };
}


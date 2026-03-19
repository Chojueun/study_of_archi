export interface Question {
  id: string | number;
  /**
   * 기존 분류(하위 호환): 예) "토공사", "철근콘크리트공사"
   * - 새 목차 필드(volume/chapter/sectionTitle)로 점진 이전
   */
  category: string;
  frequency: number;
  question: string;
  expectedAnswer: string;
  imageUrl?: string;
  /**
   * 기존 키워드(하위 호환)
   * - 새 채점 기준(keywordsRequired/keywordsOptional)으로 점진 이전
   */
  keywords?: string[];

  /** 목차(사용자 제공 Ⅰ~Ⅹ 기준) */
  volume?: TocVolume; // 예: "Ⅰ"
  chapter?: string; // 예: "01"
  sectionTitle?: string; // 예: "가설공사 : 일반 사항"

  /** 문제 유형 */
  kind?: QuestionKind; // 기본은 "서술"

  /** 채점 기준(하이브리드 채점용) */
  keywordsRequired?: string[];
  keywordsOptional?: string[];
  formulaExpected?: string; // 예: "V = (h/6) * (A + a + 4*M)"
  units?: string; // 예: "m³"
  rubricNotes?: string; // 채점 유의사항
  strictMatching?: boolean; // TRUE 시 키워드 매칭보다 전체 일치 우선
  options?: string[]; // 나열형/순서형/선택형 보기
}

export interface IncorrectNote {
  id: string;
  questionId: string | number;
  userAnswer: string;
  feedback: string;
  userMemo: string;
  dateAdded: string;
  nextReviewDate: string;
}

export interface UserState {
  userId: string;
  starredQuestionIds: Array<string | number>;
  masteredQuestionIds: Array<string | number>;
  incorrectNotes: IncorrectNote[];
  updatedAt: string; // ISO
}

export interface GlossaryItem {
  id: string;
  term: string;
  definition: string;
  category: string;
  imageUrl?: string;

  /** 목차(선택): 용어가 주로 나오는 파트 */
  volume?: TocVolume;
  chapter?: string;
  sectionTitle?: string;

  /** 검색/매칭용 별칭(예: 한글/영문, 띄어쓰기 변형) */
  aliases?: string[];
}

/** 사용자 목차 Ⅰ~Ⅹ */
export type TocVolume =
  | "Ⅰ"
  | "Ⅱ"
  | "Ⅲ"
  | "Ⅳ"
  | "Ⅴ"
  | "Ⅵ"
  | "Ⅶ"
  | "Ⅷ"
  | "Ⅸ"
  | "Ⅹ";

export type QuestionKind = "서술" | "단답" | "분류" | "순서" | "계산";

export interface TocNode {
  volume: TocVolume;
  title: string; // 예: "가설공사, 토공사 및 흙막이공사"
  chapters: Array<{
    chapter: string; // "01"
    title: string; // 예: "가설공사 : 일반 사항"
  }>;
}

export interface StudyNote {
  id: string;
  /** 목차 위치(학습자료는 문제와 별개일 수 있음) */
  volume: TocVolume;
  chapter: string;
  title: string;
  content: string;
  /** 내용에 포함된 용어 id/term를 미리 연결(선택) */
  relatedGlossaryIds?: string[];
  /** 내용과 관련된 문제 ID 연결 */
  relatedQuestionIds?: Array<string | number>;
  updatedAt?: string;
}

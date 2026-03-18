import { TocNode } from "../types";

/**
 * 사용자 제공 목차(초기 MVP용).
 * - 향후 Google Sheets 동기화로 대체/확장 가능
 */
export const tocData: TocNode[] = [
  {
    volume: "Ⅰ",
    title: "가설공사, 토공사 및 흙막이공사",
    chapters: [
      { chapter: "01", title: "가설공사 : 일반 사항" },
      { chapter: "02", title: "가설공사 : 적산 사항" },
      { chapter: "03", title: "토공사 : 일반 사항" },
      { chapter: "04", title: "흙막이공사 : 일반 사항" },
      { chapter: "05", title: "토공사 : 적산 사항" },
    ],
  },
  {
    volume: "Ⅱ",
    title: "지정 및 기초공사",
    chapters: [
      { chapter: "01", title: "지정 및 기초공사 : 일반 사항" },
      { chapter: "02", title: "지정 및 기초공사 : 적산 사항" },
    ],
  },
  {
    volume: "Ⅲ",
    title: "철근콘크리트공사",
    chapters: [
      { chapter: "01", title: "철근공사" },
      { chapter: "02", title: "거푸집공사" },
      { chapter: "03", title: "콘크리트 재료" },
      { chapter: "04", title: "콘크리트 시공, 각종 콘크리트" },
      { chapter: "05", title: "콘크리트 강도 시험, 보수 및 보강" },
      { chapter: "06", title: "철근콘크리트공사 : 적산 사항" },
      { chapter: "07", title: "RC 구조공학" },
    ],
  },
  {
    volume: "Ⅳ",
    title: "강구조공사",
    chapters: [
      { chapter: "01", title: "강구조공사 : 일반 사항" },
      { chapter: "02", title: "강구조공사 : 접합" },
      { chapter: "03", title: "강구조공사 : 적산 사항" },
      { chapter: "04", title: "강구조공학" },
    ],
  },
  {
    volume: "Ⅴ",
    title: "조적공사 · 석공사 · 목공사",
    chapters: [
      { chapter: "01", title: "조적공사 : 일반 사항" },
      { chapter: "02", title: "석공사 및 목공사 : 일반 사항" },
      { chapter: "03", title: "조적공사, 석공사, 목공사 : 적산 사항" },
    ],
  },
  {
    volume: "Ⅵ",
    title: "미장 및 타일공사 · 방수 및 도장공사",
    chapters: [
      { chapter: "01", title: "미장 및 타일공사 : 일반 사항" },
      { chapter: "02", title: "방수 및 도장공사 : 일반 사항" },
      { chapter: "03", title: "미장 및 타일공사 · 방수 및 도장공사 : 적산 사항" },
    ],
  },
  {
    volume: "Ⅶ",
    title: "유리 및 창호공사 · 커튼월공사 · 수장 및 그 밖의 공사",
    chapters: [
      { chapter: "01", title: "유리 및 창호공사, 커튼월공사" },
      { chapter: "02", title: "수장 및 그 밖의 공사" },
    ],
  },
  {
    volume: "Ⅷ",
    title: "건축시공 총론",
    chapters: [
      { chapter: "01", title: "건축시공 총론(Ⅰ)" },
      { chapter: "02", title: "건축시공 총론(Ⅱ)" },
      { chapter: "03", title: "건축시공 총론(Ⅲ)" },
    ],
  },
  {
    volume: "Ⅸ",
    title: "공정관리",
    chapters: [
      { chapter: "01", title: "PERT&CPM에 의한 Network 공정표" },
      { chapter: "02", title: "최소비용에 의한 공기단축" },
      { chapter: "03", title: "자원배당, 공정관리 관련 용어" },
    ],
  },
  {
    volume: "Ⅹ",
    title: "건축 구조역학, 건축 구조설계",
    chapters: [
      { chapter: "01", title: "건축 구조역학" },
      { chapter: "02", title: "건축 구조설계" },
    ],
  },
];


# 건축기사 실기 학습앱 – Framework / 구조 문서

이 문서는 “나중에 다시 들어왔을 때도” 이 프로젝트가 **무엇을 하는지**, **데이터가 어디서 오고 어디에 저장되는지**, **배포/수정 흐름이 무엇인지**를 빠르게 파악하기 위한 안내서입니다.

---

## 1) 프로젝트 한 줄 요약

- **건축기사 실기 기출 학습 웹앱(PWA/모바일 웹뷰 확장 가능)**  
- **콘텐츠(문제/용어/학습자료)**는 Google Sheets에서 불러오고,  
- **서술형 답안 채점**은 로컬(키워드) 1차 → 애매하면 Gemini 재채점(서버 프록시)  
- **오답노트/별표(즐겨찾기)**는 Apps Script Web App으로 저장/불러오기하여 **기기 간 동기화**

---

## 2) 주요 기능

- **학습(문제풀이)**: 목차/카테고리/빈출/검색/랜덤으로 문제 탐색 및 답안 작성
- **채점(하이브리드)**:
  - 로컬 1차 채점(키워드/정규화/간단 유사도)
  - 경계/수식/기준부족이면 AI(Gemini) 재채점
- **오답노트**: 오답/부분점수 저장, 복습 필터, 메모/다음 복습일 편집, “다시 풀기” 점프
- **별표(즐겨찾기)**: 문제별 별표 토글, 별표만 보기
- **용어 팝업(Glossary Tooltip)**:
  - 문장 내 용어가 포함되면 자동 링크 처리
  - 데스크탑: **마우스 오버(hover) 툴팁**
  - 모바일: **탭 모달**
- **동기화**
  - 콘텐츠: 시트 수정 → 앱에서 “지금 동기화”/재접속 시 반영
  - 사용자데이터(오답/별표): Apps Script userState로 기기 간 동기화

---

## 3) 데이터 원천 & 저장소

### 3.1 콘텐츠(문제/용어/학습자료/목차)
콘텐츠는 아래 두 방식 중 1개를 사용합니다.

1) **Google Sheet 직접 Pull 방식(권장)**: `VITE_GOOGLE_SHEET`로 gviz(JSON)에서 읽기 (컬럼형 시트에 가장 자연스러움)  
2) **Apps Script 방식(선택)**: `VITE_SYNC_API_BASE`로 bundle 제공 (시트 구조를 Apps Script가 기대하는 형태로 맞춰야 함)

> 현재 앱은 `VITE_GOOGLE_SHEET`가 설정되어 있으면 **항상 시트에서 콘텐츠를 직접 pull**합니다. Apps Script는 `userState`(오답/별표 동기화) 같은 **쓰기/사용자 상태용**으로 사용하는 것이 운영이 단순합니다.

### 3.2 사용자 데이터(오답/별표) – 기기 간 동기화
브라우저 로컬(LocalStorage)에 저장 + **Apps Script Web App**에 `userState`로 업로드/다운로드합니다.

- 저장 키(로컬):
  - `incorrectNotes`
  - `starredQuestionIds`
  - `userStateUpdatedAt` (충돌 해결용 타임스탬프)

---

## 4) 화면 구조(탭)

`src/App.tsx`에서 3개의 탭으로 구성됩니다.

- **학습하기**: `src/components/StudyTab.tsx`
- **오답노트**: `src/components/NotesTab.tsx`
- **용어/자료**: `src/components/GlossaryTab.tsx`

전역 데이터는 `AppDataProvider`(Context)에서 로드/보관합니다.

---

## 5) 핵심 아키텍처(데이터 흐름)

### 5.1 동기화 흐름

1) 앱 시작 시 캐시/로컬 상태 로드
2) 온라인이면 “bundle”을 pull하여 콘텐츠 최신화
3) `userState`를 pull하여 오답/별표 최신화(토큰 설정 시)
4) 사용자가 별표/오답 변경 → 로컬 저장 + `userState` push

### 5.2 채점 흐름

1) 제출 → `scoreAnswerLocally()`로 로컬 점수/피드백 생성  
2) 애매/수식/기준부족이면 `/api/evaluate`로 AI 재채점 호출  
3) 결과를 UI에 표시 + 오답노트 저장 가능

---

## 6) 코드 구성(디렉터리 안내)

### 프론트
- `src/state/AppDataContext.tsx`: 전역 데이터/동기화/로컬 저장소 관리
- `src/services/sync.ts`: 동기화 API 진입점 (Apps Script / Google Sheet 직접 Pull)
- `src/services/googleSheet.ts`: Google Sheet(gviz) 탭 → 객체 변환 파서
- `src/services/localScorer.ts`: 로컬 1차 채점 로직
- `src/services/gemini.ts`: 프론트에서 `/api/evaluate` 호출
- `src/components/TermTooltip.tsx`: Glossary 매칭 + hover 툴팁 + 탭 모달

### 서버(로컬 개발용)
- `server/index.ts`: Express 기반 Gemini 프록시(로컬 개발용)
  - Cloudflare 운영에서는 Worker/Functions로 옮기는 것이 권장

### 데이터 샘플(초기값)
- `src/data/questions.ts`, `src/data/glossary.ts`, `src/data/toc.ts`
  - 실제 운영에서는 Sheets/Apps Script에서 내려받아 대체됨

---

## 7) 환경변수(중요)

### 7.1 콘텐츠 동기화
- `VITE_GOOGLE_SHEET`: 구글 시트 URL/ID (직접 Pull, 읽기 전용)
- `VITE_SYNC_API_BASE`: Apps Script Web App URL (`.../exec`)

### 7.2 사용자 데이터 동기화(오답/별표)
- `VITE_SYNC_TOKEN`: Apps Script 코드의 `SYNC_TOKEN`과 동일(간단 인증)
- `VITE_USER_ID`: 여러 기기에서 동일 값이면 동일 사용자로 동기화

### 7.3 AI 채점
- 로컬 개발(Express):
  - `GEMINI_API_KEY` (서버 환경변수)
  - `PORT` (기본 8787)
  - `GEMINI_MODEL` (선택)

> **보안 원칙**: `GEMINI_API_KEY`는 절대 프론트에 넣지 않습니다.

---

## 8) Google Sheets / Apps Script 시트(탭) 구조

### 8.1 콘텐츠 탭(예시)
- `Categories`
- `Questions`
- `Glossary`
- `StudyNotes`

### 8.2 사용자 상태 탭
- `UserState`
  - 1열: `userId`
  - 2열: `json` (UserState 전체를 JSON으로 저장)

Apps Script 코드는 `docs/apps-script.md` 참고.

---

## 9) 배포(Cloudflare Pages)

### 9.1 Pages 빌드 설정
- Build command: `npm run build`
- Output directory: `dist`

### 9.2 배포 후 업데이트 규칙
- **콘텐츠 수정**(시트): 앱에서 동기화로 반영(재배포 불필요)
- **코드 수정**(UI/로직): GitHub push → Cloudflare 자동 재배포

상세 문서: `docs/cloudflare-deploy.md`

---

## 10) 운영 시 주의사항(중요)

- Apps Script Web App의 접근 권한이 너무 제한적이면(본인만) 배포된 앱에서 호출이 실패합니다.
- `VITE_SYNC_TOKEN` 노출을 막고 싶다면:
  - 더 강한 인증(OAuth/로그인)으로 확장 필요
  - MVP 단계에서는 토큰 기반 + 시트 권한 최소화로 운영
- Google Sheet 직접 Pull 방식은 **쓰기 불가**이며 정책/제한 변화에 취약할 수 있어 운영은 Apps Script 방식 권장

---

## 11) 빠른 점검 체크리스트

- [ ] Cloudflare Pages 환경변수(Production) 설정 완료
- [ ] Apps Script Web App URL(`.../exec`) 정상 호출됨
- [ ] `VITE_USER_ID`가 기기마다 동일하게 설정됨
- [ ] 시트 수정 후 “지금 동기화”로 반영되는지 확인

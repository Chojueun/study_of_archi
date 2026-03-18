# Cloudflare 배포 가이드(권장 아키텍처)

## 목표

- **콘텐츠(문제/용어/학습자료)**: Google Sheets(배포 후에도 시트만 수정하면 앱에서 동기화로 반영)
- **사용자 데이터(오답노트/별표)**: Apps Script Web App(`userState`)에 저장 → 기기 간 동기화
- **AI 채점(Gemini)**: API 키를 숨기기 위해 Cloudflare Worker/Pages Functions에서 프록시

## 권장 구성

1) **Cloudflare Pages**: 프론트(React/Vite) 정적 배포\n
2) **Cloudflare Worker 또는 Pages Functions**: `/api/evaluate` (Gemini 호출)\n
3) **Google Apps Script Web App**: `/exec?resource=userState` (오답/별표 저장/로드), 필요 시 bundle도 제공\n

## 환경변수(프론트)

- `VITE_SYNC_API_BASE`: Apps Script Web App URL (`.../exec`)
- `VITE_SYNC_TOKEN`: Apps Script의 `SYNC_TOKEN`과 동일
- `VITE_USER_ID`(선택): 여러 기기에서 동일 값이면 같은 계정으로 동기화
- (선택) `VITE_GOOGLE_SHEET`: 공개 시트 URL/ID (읽기 전용으로 브라우저에서 직접 pull할 때)

## 비밀키/시크릿

- `GEMINI_API_KEY`: **Cloudflare(Worker/Functions) Secret**로만 저장\n
  - 프론트에는 절대 포함하지 않음

## 배포 후 수정 가능 범위

- **시트 데이터(문제/용어/학습자료)**: 시트 수정 → 앱에서 “지금 동기화” 또는 재접속 시 반영 (재배포 불필요)\n
- **앱 UI/채점 로직/동기화 정책**: 코드 변경 → Pages 재배포 필요


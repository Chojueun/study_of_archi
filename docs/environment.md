# 환경변수 설정 가이드

## 1) 서버(Express) – Gemini 채점

`GEMINI_API_KEY`를 **서버 환경변수**로만 설정합니다. (프론트에 넣지 않습니다.)

- `GEMINI_API_KEY`: Gemini API Key
- `GEMINI_MODEL`(선택): 기본값 `gemini-3.1-pro-preview`
- `PORT`(선택): 기본값 `8787`

예시(Windows PowerShell):

```powershell
$env:GEMINI_API_KEY="YOUR_KEY"
$env:PORT="8787"
npm run dev:server
```

## 2) 프론트(Vite) – 개발 프록시 타겟

로컬 개발에서 Vite가 `/api/*`를 서버로 프록시합니다.

- `VITE_API_PROXY_TARGET`(선택): 기본값 `http://localhost:8787`

예시(Windows PowerShell):

```powershell
$env:VITE_API_PROXY_TARGET="http://localhost:8787"
npm run dev
```

## 3) Google Sheets 동기화(Apps Script)

Apps Script Web App URL을 프론트 환경변수로 설정합니다.

- `VITE_SYNC_API_BASE`: 예) `https://script.google.com/macros/s/.../exec`
- `VITE_SYNC_TOKEN`: Apps Script의 `SYNC_TOKEN`과 동일한 값(간단 인증)
- `VITE_USER_ID`(선택): 기본값 `default` (여러 기기에서 동일 값을 쓰면 동기화됨)

## 4) Google Sheets 동기화(구글 시트 URL 직접 연동: Pull-only)

Apps Script 없이도 **공개 시트**라면 탭 데이터를 직접 읽어올 수 있습니다.\n
(단, 쓰기/업로드(오답노트 저장)는 불가 → 필요하면 Apps Script 방식 사용)

- `VITE_GOOGLE_SHEET`: 구글 시트 **URL 또는 ID**
  - 예) `https://docs.google.com/spreadsheets/d/1yfZ6M8F5pxIbqIYh6jqsjXwFdGaFMLJ8UuUm2HXCoJM/edit?usp=sharing`

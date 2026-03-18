<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/ceffe134-485e-4232-a200-f8049968d400

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Start the server (Gemini 프록시):
   - PowerShell 예시:
     - `$env:GEMINI_API_KEY="YOUR_KEY"`
     - `npm run dev:server`
3. (선택) Google Sheets 동기화
   - Apps Script 방식(읽기+쓰기): `VITE_SYNC_API_BASE` 설정, 문서: `docs/apps-script.md`
   - 구글 시트 URL 직접 방식(읽기 전용): `VITE_GOOGLE_SHEET`에 시트 URL/ID 설정
   - 기기 간 동기화(오답/별표): Apps Script 방식 + `VITE_SYNC_TOKEN` 사용
3. Run the app:
   `npm run dev`

## Android 앱(캡아시터) 빌드

1. `npm run build`
2. `npx cap sync android`
3. 최초 1회라면:
   - `npx cap add android`
4. Android Studio에서 열기:
   - `npx cap open android`

## Cloudflare 배포

문서: `docs/cloudflare-deploy.md`

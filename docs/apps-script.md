# Google Sheets 동기화(Apps Script) – 최소 구현 가이드

이 앱은 두 가지 방식 중 하나로 Google Sheets와 연동할 수 있습니다.

1) **Apps Script(Web App) 방식**: 읽기 + (선택) 쓰기(오답노트 업로드)\n
2) **구글 시트 URL 직접 방식**: 읽기(Pull) 전용 (공개 시트 필요)

이 문서는 1) Apps Script 방식을 설명합니다. 2) 직접 방식은 `docs/environment.md`의 `VITE_GOOGLE_SHEET`를 참고하세요.

추가로, **기기 간 동기화(오답노트/별표)**를 하려면 Apps Script 방식이 필요합니다.
앱은 `userState` 리소스를 통해 아래 형태로 저장/로드합니다.

- `GET  {base}?resource=userState&userId=...&token=...`
- `POST {base}?resource=userState` body: `{ userId, token, userState }`

- `GET  {base}?resource=bundle` → `{ toc, questions, glossary, studyNotes }`
- `POST {base}?resource=incorrectNotes` → body: `{ incorrectNotes: [...] }`

## 1) 시트 구성(권장)

스프레드시트에 아래 탭(시트)을 만듭니다.

- `Questions`
- `Glossary`
- `StudyNotes`
- `Toc`
- `IncorrectNotes` (선택, push-only)

각 탭의 컬럼은 **JSON 문자열**로 1열에 넣어도 되고(빠름), 컬럼을 나눠도 됩니다. MVP에서는 “1행 = 1개 JSON”이 제일 단순합니다.

예) `Questions` 시트 A열에 아래처럼 한 줄씩:\n
`{\"id\":1,\"category\":\"토공사\",...}`

## 2) Apps Script 예시 코드(복사/붙여넣기)

Apps Script 편집기에서 아래 코드를 `Code.gs`에 넣고, Web App으로 배포하세요.\n
**주의**: 실제 운영에서는 인증/권한/검증이 필요합니다(누구나 쓰기 방지).

```javascript
var SYNC_TOKEN = "CHANGE_ME"; // 앱의 VITE_SYNC_TOKEN 과 동일하게 설정

function doGet(e) {
  var resource = (e && e.parameter && e.parameter.resource) || "";
  if (resource === "bundle") {
    return jsonOutput({
      toc: readJsonLines_("Toc"),
      questions: readJsonLines_("Questions"),
      glossary: readJsonLines_("Glossary"),
      studyNotes: readJsonLines_("StudyNotes"),
      updatedAt: new Date().toISOString()
    });
  }
  if (resource === "questions") return jsonOutput(readJsonLines_("Questions"));
  if (resource === "glossary") return jsonOutput(readJsonLines_("Glossary"));
  if (resource === "studyNotes") return jsonOutput(readJsonLines_("StudyNotes"));
  if (resource === "toc") return jsonOutput(readJsonLines_("Toc"));
  if (resource === "userState") {
    var token = (e && e.parameter && e.parameter.token) || "";
    var userId = (e && e.parameter && e.parameter.userId) || "default";
    if (token !== SYNC_TOKEN) return jsonOutput({ error: "unauthorized" });
    return jsonOutput(readUserState_(userId));
  }
  return jsonOutput({ error: "unknown resource" });
}

function doPost(e) {
  var resource = (e && e.parameter && e.parameter.resource) || "";
  if (resource === "userState") {
    var body = {};
    try { body = JSON.parse(e.postData.contents || "{}"); } catch (err) {}
    if (!body || body.token !== SYNC_TOKEN) return jsonOutput({ error: "unauthorized" });
    var userId = body.userId || "default";
    var userState = body.userState || {};
    writeUserState_(userId, userState);
    return jsonOutput({ ok: true });
  }
  if (resource !== "incorrectNotes") return jsonOutput({ error: "unknown resource" });

  var body2 = {};
  try { body2 = JSON.parse(e.postData.contents || "{}"); } catch (err2) {}
  var notes = body2.incorrectNotes || [];
  writeJsonLines_("IncorrectNotes", notes);
  return jsonOutput({ ok: true, count: notes.length });
}

function readJsonLines_(sheetName) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(sheetName);
  if (!sh) return [];
  var values = sh.getDataRange().getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var cell = values[i][0];
    if (!cell) continue;
    try { out.push(JSON.parse(cell)); } catch (err) {}
  }
  return out;
}

function writeJsonLines_(sheetName, arr) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(sheetName);
  if (!sh) sh = ss.insertSheet(sheetName);
  sh.clearContents();
  if (!arr || !arr.length) return;
  var rows = arr.map(function(x){ return [JSON.stringify(x)]; });
  sh.getRange(1,1,rows.length,1).setValues(rows);
}

function readUserState_(userId) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName("UserState");
  if (!sh) return { userId: userId, starredQuestionIds: [], incorrectNotes: [], updatedAt: new Date(0).toISOString() };
  var values = sh.getDataRange().getValues();
  for (var i = 0; i < values.length; i++) {
    if (values[i][0] === userId) {
      try { return JSON.parse(values[i][1] || "{}"); } catch (err) {}
    }
  }
  return { userId: userId, starredQuestionIds: [], incorrectNotes: [], updatedAt: new Date(0).toISOString() };
}

function writeUserState_(userId, userState) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName("UserState");
  if (!sh) {
    sh = ss.insertSheet("UserState");
    sh.getRange(1,1,1,2).setValues([["userId","json"]]);
  }
  var values = sh.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (values[i][0] === userId) {
      sh.getRange(i+1, 2).setValue(JSON.stringify(userState));
      return;
    }
  }
  sh.appendRow([userId, JSON.stringify(userState)]);
}

function jsonOutput(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
```

## 3) 앱 설정

Vite 환경변수(개발 시):

- `VITE_SYNC_API_BASE`: Apps Script Web App URL


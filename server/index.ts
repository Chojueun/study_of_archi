import "dotenv/config";
import express from "express";
import { GoogleGenAI, Type } from "@google/genai";

const app = express();
app.use(express.json({ limit: "1mb" }));

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  // 서버 시작은 하되, 엔드포인트 호출 시 명확한 에러를 반환
  console.warn("[server] GEMINI_API_KEY is not set. /api/evaluate will fail until it is provided.");
}

const ai = new GoogleGenAI({ apiKey: apiKey || "MISSING" });

type Status = "CORRECT" | "PARTIAL" | "INCORRECT";

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/evaluate", async (req, res) => {
  try {
    if (!apiKey) {
      return res.status(500).json({ error: "GEMINI_API_KEY is not set on the server." });
    }

    const { question, expectedAnswer, userAnswer } = req.body ?? {};
    if (
      typeof question !== "string" ||
      typeof expectedAnswer !== "string" ||
      typeof userAnswer !== "string"
    ) {
      return res.status(400).json({ error: "Invalid body. Expected {question, expectedAnswer, userAnswer}." });
    }

    const prompt = `
당신은 '건축기사 실기시험'의 전문 채점관입니다.
사용자가 작성한 답안을 정답 기준과 비교하여 채점해주세요.

[문제]
${question}

[모범 정답 및 채점 기준]
${expectedAnswer}

[사용자 답안]
${userAnswer}

[채점 지침]
1. 건축기사 실기시험은 서술형이므로, 토씨 하나 틀리지 않고 똑같이 작성할 필요는 없습니다.
2. 핵심 키워드나 전체적인 문맥, 의미가 모범 정답과 일치한다면 'CORRECT'(정답)로 처리하세요.
3. 일부 내용만 맞거나, 핵심 키워드 중 일부가 누락되었지만 어느 정도 의미가 통한다면 'PARTIAL'(부분점수)로 처리하세요.
4. 전혀 다른 내용을 적었거나, 핵심 의미가 틀렸다면 'INCORRECT'(오답)로 처리하세요.
5. 계산식(수식)이 포함된 문제의 경우, 도출 과정의 논리나 결과값이 맞는지 확인하세요.
6. 피드백(feedback)에는 사용자가 잘한 점, 누락된 키워드, 보완해야 할 점을 친절하고 명확하게 한국어로 설명해주세요.
`;

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.1-pro-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            status: {
              type: Type.STRING,
              description: "채점 결과 (CORRECT, PARTIAL, INCORRECT 중 택 1)",
            },
            feedback: {
              type: Type.STRING,
              description: "채점 결과에 대한 피드백 및 설명 (한국어)",
            },
          },
          required: ["status", "feedback"],
        },
      },
    });

    const resultText = response.text;
    if (!resultText) return res.status(502).json({ error: "No response from Gemini." });

    const parsed = JSON.parse(resultText) as { status: Status; feedback: string };
    if (!parsed?.status || !parsed?.feedback) {
      return res.status(502).json({ error: "Malformed response from Gemini." });
    }

    return res.json(parsed);
  } catch (err: any) {
    console.error("[server] /api/evaluate error:", err);
    return res.status(500).json({ error: "Evaluation failed." });
  }
});

const port = Number(process.env.PORT || 8787);
app.listen(port, "0.0.0.0", () => {
  console.log(`[server] listening on http://0.0.0.0:${port}`);
});


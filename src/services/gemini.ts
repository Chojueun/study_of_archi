export interface EvaluationResult {
  status: "CORRECT" | "PARTIAL" | "INCORRECT";
  feedback: string;
}

export async function evaluateAnswer(
  question: string,
  expectedAnswer: string,
  userAnswer: string
): Promise<EvaluationResult> {
  try {
    const resp = await fetch("/api/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, expectedAnswer, userAnswer }),
    });

    if (!resp.ok) {
      const msg = await resp.text().catch(() => "");
      throw new Error(`API error: ${resp.status} ${msg}`);
    }

    return (await resp.json()) as EvaluationResult;
  } catch (error) {
    console.error("Evaluation error:", error);
    throw new Error("채점 중 오류가 발생했습니다. 다시 시도해주세요.");
  }
}

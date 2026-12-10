export type AiProviderName = "gemini" | "openai";

export interface AiConfigStatus {
  configured: boolean;
  provider: AiProviderName | null;
  model: string | null;
  reason?: string;
}

export class AiNotConfiguredError extends Error {
  constructor(
    message = "Tính năng AI chưa sẵn sàng vì máy chủ chưa cấu hình GEMINI_API_KEY hoặc OPENAI_API_KEY.",
  ) {
    super(message);
    this.name = "AiNotConfiguredError";
  }
}

export function getAiConfigStatus(): AiConfigStatus {
  const preferred = process.env.AI_PROVIDER?.trim().toLowerCase();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const customModel = process.env.AI_MODEL?.trim();

  if (preferred === "openai" && openaiKey) {
    return {
      configured: true,
      provider: "openai",
      model: customModel || "gpt-4o-mini",
    };
  }

  if (preferred === "gemini" && geminiKey) {
    return {
      configured: true,
      provider: "gemini",
      model: customModel || "gemini-2.0-flash",
    };
  }

  if (geminiKey) {
    return {
      configured: true,
      provider: "gemini",
      model: customModel || "gemini-2.0-flash",
    };
  }

  if (openaiKey) {
    return {
      configured: true,
      provider: "openai",
      model: customModel || "gpt-4o-mini",
    };
  }

  return {
    configured: false,
    provider: null,
    model: null,
    reason:
      "Máy chủ chưa cấu hình khóa API AI (GEMINI_API_KEY hoặc OPENAI_API_KEY).",
  };
}

export interface AiChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function generateAiText({
  systemPrompt,
  messages,
  temperature = 0.6,
}: {
  systemPrompt: string;
  messages: AiChatMessage[];
  temperature?: number;
}): Promise<{ text: string; provider: AiProviderName; model: string }> {
  const status = getAiConfigStatus();
  if (!status.configured || !status.provider || !status.model) {
    throw new AiNotConfiguredError(status.reason);
  }

  if (status.provider === "gemini") {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) throw new AiNotConfiguredError();

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      status.model,
    )}:generateContent`;

    const contents = messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature },
      }),
      signal: AbortSignal.timeout(25_000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Gemini API trả về lỗi (${response.status}): ${detail.slice(0, 200)}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("")
        .trim() ?? "";

    if (!text) {
      throw new Error("Mô hình AI không trả về nội dung.");
    }

    return { text, provider: "gemini", model: status.model };
  }

  // OpenAI Chat Completions
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (!openaiKey) throw new AiNotConfiguredError();

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openaiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: status.model,
      temperature,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
    }),
    signal: AbortSignal.timeout(25_000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`OpenAI API trả về lỗi (${response.status}): ${detail.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) {
    throw new Error("Mô hình AI không trả về nội dung.");
  }

  return { text, provider: "openai", model: status.model };
}

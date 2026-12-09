import { NextResponse } from "next/server";
import {
  AiNotConfiguredError,
  generateAiText,
  type AiChatMessage,
} from "@/lib/ai/client";
import { getServerUser } from "@/lib/auth/server";
import { recordUserActivity } from "@/lib/data/app-store";

export async function POST(request: Request) {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Vui lòng đăng nhập để sử dụng phòng luyện nói AI." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Dữ liệu hội thoại không hợp lệ." },
      { status: 400 },
    );
  }

  const data = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const scenario =
    typeof data.scenario === "string" && data.scenario.trim()
      ? data.scenario.trim()
      : "Giao tiếp hằng ngày";
  const level =
    typeof data.level === "string" && data.level.trim() ? data.level.trim() : "N5";
  const userMessage =
    typeof data.message === "string" ? data.message.trim() : "";

  if (!userMessage) {
    return NextResponse.json(
      { ok: false, error: "Vui lòng nhập hoặc nói câu tiếng Nhật của bạn." },
      { status: 400 },
    );
  }

  const history: AiChatMessage[] = Array.isArray(data.history)
    ? data.history
        .filter(
          (item): item is AiChatMessage =>
            Boolean(item && typeof item === "object") &&
            ((item as AiChatMessage).role === "user" ||
              (item as AiChatMessage).role === "assistant") &&
            typeof (item as AiChatMessage).content === "string",
        )
        .slice(-10)
    : [];

  const systemPrompt = [
    "Bạn là trợ lý luyện giao tiếp tiếng Nhật cho người Việt trên nền tảng Kotoba.",
    `Tình huống: ${scenario}. Trình độ mục tiêu: ${level}.`,
    "Trả lời ngắn gọn bằng JSON hợp lệ (không bọc markdown) gồm 4 trường:",
    '{"replyJa": "câu đáp bằng tiếng Nhật tự nhiên phù hợp trình độ", "replyReading": "cách đọc hiragana", "replyVi": "bản dịch tiếng Việt", "feedbackVi": "nhận xét ngắn và gợi ý sửa tự nhiên hơn bằng tiếng Việt"}',
  ].join("\n");

  try {
    const result = await generateAiText({
      systemPrompt,
      messages: [...history, { role: "user", content: userMessage }],
    });

    let parsed: {
      replyJa: string;
      replyReading: string;
      replyVi: string;
      feedbackVi: string;
    };

    try {
      const cleaned = result.text
        .replace(/^```json\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      const obj = JSON.parse(cleaned) as Partial<typeof parsed>;
      parsed = {
        replyJa: obj.replyJa || result.text,
        replyReading: obj.replyReading || "",
        replyVi: obj.replyVi || "",
        feedbackVi: obj.feedbackVi || "",
      };
    } catch {
      parsed = {
        replyJa: result.text,
        replyReading: "",
        replyVi: "",
        feedbackVi: "",
      };
    }

    await recordUserActivity(user.id, {
      skill: "speaking",
      mode: "ai-roleplay",
      targetId: scenario,
      durationSeconds: 30,
      itemsCompleted: 1,
      correctCount: 1,
      totalCount: 1,
    });

    return NextResponse.json({
      ok: true,
      configured: true,
      provider: result.provider,
      model: result.model,
      reply: parsed,
    });
  } catch (error) {
    if (error instanceof AiNotConfiguredError) {
      return NextResponse.json(
        { ok: false, configured: false, error: error.message },
        { status: 503 },
      );
    }

    return NextResponse.json(
      {
        ok: false,
        configured: true,
        error:
          error instanceof Error
            ? `Không thể kết nối dịch vụ AI lúc này: ${error.message}`
            : "Không thể kết nối dịch vụ AI lúc này.",
      },
      { status: 502 },
    );
  }
}

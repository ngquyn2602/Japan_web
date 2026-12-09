import { NextResponse } from "next/server";
import { AiNotConfiguredError, generateAiText } from "@/lib/ai/client";
import { requireAdminUser } from "@/lib/auth/admin";
import { createAdminArticleDraft } from "@/lib/data/admin-service";

export async function POST(request: Request) {
  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu yêu cầu không hợp lệ." }, { status: 400 });
  }

  const data = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const level = typeof data.level === "string" ? data.level : "N4";
  const topic =
    typeof data.topic === "string" && data.topic.trim()
      ? data.topic.trim()
      : "Đời sống tại Nhật";

  const systemPrompt = [
    "Bạn là biên tập viên nội dung học tiếng Nhật cho người Việt trên Kotoba.",
    `Hãy viết 1 BẢN NHÁP bài đọc ngắn trình độ ${level} về chủ đề "${topic}".`,
    "Trả về JSON thuần (không markdown) với các trường:",
    '{"title": "tiêu đề tiếng Nhật", "titleReading": "hiragana", "summary": "tóm tắt tiếng Việt", "bodyText": "2-3 câu tiếng Nhật ngăn bằng \\n", "translationText": "bản dịch tiếng Việt từng đoạn ngăn bằng \\n", "question": "1 câu hỏi đọc hiểu tiếng Việt", "options": ["A", "B", "C", "D"], "answerIndex": 0, "explanation": "giải thích tiếng Việt"}',
  ].join("\n");

  try {
    const aiResult = await generateAiText({
      systemPrompt,
      messages: [{ role: "user", content: `Tạo bản nháp bài đọc ${level} chủ đề ${topic}.` }],
    });

    const cleaned = aiResult.text
      .replace(/^```json\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    const parsed = JSON.parse(cleaned) as {
      title?: string;
      titleReading?: string;
      summary?: string;
      bodyText?: string;
      translationText?: string;
      question?: string;
      options?: string[];
      answerIndex?: number;
      explanation?: string;
    };

    const created = await createAdminArticleDraft({
      title: parsed.title || `Bài đọc ${level}: ${topic}`,
      titleReading: parsed.titleReading,
      category: topic,
      topic,
      level,
      summary: parsed.summary || `Bản nháp AI chủ đề ${topic}`,
      bodyText: parsed.bodyText || aiResult.text,
      translationText: parsed.translationText,
      sourceName: `Kotoba AI Draft (${aiResult.provider})`,
      license: "AI Draft — Chờ kiểm duyệt trước khi xuất bản",
      question: parsed.question,
      options: parsed.options,
      answerIndex: parsed.answerIndex,
      explanation: parsed.explanation,
      createdBy: auth.user.email,
    });

    if (!created.ok) {
      return NextResponse.json({ ok: false, error: created.error }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      configured: true,
      article: created.article,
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
        error:
          error instanceof Error
            ? `Không thể tạo bản nháp AI: ${error.message}`
            : "Không thể tạo bản nháp AI lúc này.",
      },
      { status: 502 },
    );
  }
}

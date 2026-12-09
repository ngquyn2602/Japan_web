import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth/admin";
import {
  createAdminArticleDraft,
  listAdminArticles,
} from "@/lib/data/admin-service";

export async function GET() {
  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const articles = await listAdminArticles();
  return NextResponse.json({ ok: true, articles });
}

export async function POST(request: Request) {
  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const data = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const result = await createAdminArticleDraft({
    title: typeof data.title === "string" ? data.title : "",
    titleReading: typeof data.titleReading === "string" ? data.titleReading : undefined,
    category: typeof data.category === "string" ? data.category : undefined,
    topic: typeof data.topic === "string" ? data.topic : undefined,
    level: typeof data.level === "string" ? data.level : undefined,
    readMinutes: typeof data.readMinutes === "number" ? data.readMinutes : undefined,
    summary: typeof data.summary === "string" ? data.summary : "",
    bodyText: typeof data.bodyText === "string" ? data.bodyText : "",
    translationText:
      typeof data.translationText === "string" ? data.translationText : undefined,
    sourceName: typeof data.sourceName === "string" ? data.sourceName : undefined,
    sourceUrl: typeof data.sourceUrl === "string" ? data.sourceUrl : undefined,
    license: typeof data.license === "string" ? data.license : undefined,
    question: typeof data.question === "string" ? data.question : undefined,
    options: Array.isArray(data.options)
      ? data.options.filter((o): o is string => typeof o === "string")
      : undefined,
    answerIndex: typeof data.answerIndex === "number" ? data.answerIndex : undefined,
    explanation: typeof data.explanation === "string" ? data.explanation : undefined,
    createdBy: auth.user.email,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true, article: result.article });
}

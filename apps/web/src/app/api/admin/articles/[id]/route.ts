import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth/admin";
import {
  deleteAdminArticle,
  updateAdminArticle,
} from "@/lib/data/admin-service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const data = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const result = await updateAdminArticle(id, {
    title: typeof data.title === "string" ? data.title : undefined,
    summary: typeof data.summary === "string" ? data.summary : undefined,
    level: typeof data.level === "string" ? data.level : undefined,
    status: typeof data.status === "string" ? data.status : undefined,
    sourceName: typeof data.sourceName === "string" ? data.sourceName : undefined,
    license: typeof data.license === "string" ? data.license : undefined,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status },
    );
  }

  return NextResponse.json({ ok: true, article: result.article });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const result = await deleteAdminArticle(id);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status },
    );
  }

  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth/admin";
import {
  createLicensedImport,
  listLicensedImports,
} from "@/lib/data/admin-service";
import type { JlptLevel } from "@/types";

export async function GET() {
  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const imports = await listLicensedImports();
  return NextResponse.json({ ok: true, imports });
}

export async function POST(request: Request) {
  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu JSON không hợp lệ." }, { status: 400 });
  }

  const data = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const kind =
    data.kind === "vocab" || data.kind === "kanji" || data.kind === "article"
      ? data.kind
      : "vocab";
  const level =
    typeof data.level === "string" && ["N5", "N4", "N3", "N2", "N1"].includes(data.level)
      ? (data.level as JlptLevel)
      : "N5";

  const result = await createLicensedImport({
    title: typeof data.title === "string" ? data.title : "",
    kind,
    level,
    sourceName: typeof data.sourceName === "string" ? data.sourceName : "",
    sourceUrl: typeof data.sourceUrl === "string" ? data.sourceUrl : undefined,
    license: typeof data.license === "string" ? data.license : "",
    attributionText:
      typeof data.attributionText === "string" ? data.attributionText : undefined,
    items: Array.isArray(data.items) ? data.items : [],
    importedBy: auth.user.email,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true, record: result.record });
}

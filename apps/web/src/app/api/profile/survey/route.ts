import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { saveUserSurvey } from "@/lib/auth/service";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session-cookie";

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Dữ liệu khảo sát không hợp lệ. Vui lòng gửi lại." },
      { status: 400 },
    );
  }

  const goals =
    body && typeof body === "object" && "goals" in body ? body.goals : undefined;
  const level =
    body && typeof body === "object" && "level" in body ? body.level : undefined;

  const result = await saveUserSurvey(token, { goals, level });
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status },
    );
  }

  return NextResponse.json({
    ok: true,
    profile: result.profile,
  });
}

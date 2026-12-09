import { NextResponse } from "next/server";
import { verifyOtpAndCreateSession } from "@/lib/auth/service";
import { setSessionCookie } from "@/lib/auth/session-cookie";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Dữ liệu gửi lên không hợp lệ. Vui lòng thử lại." },
      { status: 400 },
    );
  }

  const email =
    body && typeof body === "object" && "email" in body && typeof body.email === "string"
      ? body.email
      : "";
  const code =
    body && typeof body === "object" && "code" in body && typeof body.code === "string"
      ? body.code
      : "";

  const result = await verifyOtpAndCreateSession({ email, code });
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status },
    );
  }

  const response = NextResponse.json({
    ok: true,
    isNew: result.isNew,
  });
  setSessionCookie(response, result.sessionToken);
  return response;
}

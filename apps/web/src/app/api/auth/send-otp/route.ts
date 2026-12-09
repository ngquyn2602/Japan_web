import { NextResponse } from "next/server";
import { requestOtp } from "@/lib/auth/service";
import { getClientIp } from "@/lib/auth/session-cookie";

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

  const ip = getClientIp(request);
  const result = await requestOtp({ email, ip });

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: result.error,
        ...(result.retryAfterSeconds ? { retryAfterSeconds: result.retryAfterSeconds } : {}),
      },
      { status: result.status },
    );
  }

  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { getServerUser } from "./server";
import type { UserRecord } from "./types";

export async function requireAdminUser(): Promise<
  | { ok: true; user: UserRecord }
  | { ok: false; response: NextResponse }
> {
  const user = await getServerUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Vui lòng đăng nhập bằng tài khoản quản trị." },
        { status: 401 },
      ),
    };
  }
  if (user.role !== "admin") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error:
            "Tài khoản hiện tại không có quyền quản trị. Hãy thêm email vào biến môi trường ADMIN_EMAILS.",
        },
        { status: 403 },
      ),
    };
  }

  return { ok: true, user };
}

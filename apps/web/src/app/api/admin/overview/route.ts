import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth/admin";
import { getAdminOverviewStats } from "@/lib/data/admin-service";

export async function GET() {
  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const stats = await getAdminOverviewStats();
  return NextResponse.json({ ok: true, stats });
}

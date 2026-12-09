import { NextResponse } from "next/server";
import { getAiConfigStatus } from "@/lib/ai/client";

export async function GET() {
  const status = getAiConfigStatus();
  return NextResponse.json(status);
}

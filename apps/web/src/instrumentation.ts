import { assertWebProductionSecurity } from "@/lib/env/security";

export async function register() {
  assertWebProductionSecurity();
}

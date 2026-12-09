import fs from "node:fs/promises";
import path from "node:path";
import type { AuthStoreData } from "./types";

const PRUNE_CHALLENGE_GRACE_MS = 60 * 60 * 1000;
const RATE_LIMIT_RETENTION_MS = 15 * 60 * 1000;

let lockQueue: Promise<void> = Promise.resolve();

function createEmptyStore(): AuthStoreData {
  return {
    users: {},
    challenges: [],
    sessions: {},
    rateLimits: {
      emailRequests: {},
      ipRequests: {},
    },
  };
}

export function getAuthStorePath(): string {
  const override = process.env.KOTOBA_AUTH_STORE_PATH?.trim();
  if (override) return override;
  return path.join(process.cwd(), ".data", "kotoba-auth.json");
}

function pruneStore(store: AuthStoreData, now: number): AuthStoreData {
  const challenges = store.challenges.filter((challenge) => {
    if (challenge.consumedAt !== null) {
      return now - challenge.consumedAt < PRUNE_CHALLENGE_GRACE_MS;
    }
    return now - challenge.expiresAt < PRUNE_CHALLENGE_GRACE_MS;
  });

  const sessions: AuthStoreData["sessions"] = {};
  for (const [key, session] of Object.entries(store.sessions)) {
    if (session.expiresAt > now) {
      sessions[key] = session;
    }
  }

  const cutoff = now - RATE_LIMIT_RETENTION_MS;
  const emailRequests: Record<string, number[]> = {};
  for (const [email, timestamps] of Object.entries(store.rateLimits.emailRequests)) {
    const recent = timestamps.filter((ts) => ts > cutoff);
    if (recent.length > 0) emailRequests[email] = recent;
  }

  const ipRequests: Record<string, number[]> = {};
  for (const [ip, timestamps] of Object.entries(store.rateLimits.ipRequests)) {
    const recent = timestamps.filter((ts) => ts > cutoff);
    if (recent.length > 0) ipRequests[ip] = recent;
  }

  return {
    users: store.users ?? {},
    challenges,
    sessions,
    rateLimits: { emailRequests, ipRequests },
  };
}

async function readStore(filePath: string): Promise<AuthStoreData> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<AuthStoreData>;
    return {
      users: parsed.users ?? {},
      challenges: Array.isArray(parsed.challenges) ? parsed.challenges : [],
      sessions: parsed.sessions ?? {},
      rateLimits: {
        emailRequests: parsed.rateLimits?.emailRequests ?? {},
        ipRequests: parsed.rateLimits?.ipRequests ?? {},
      },
    };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return createEmptyStore();
    throw error;
  }
}

async function writeStore(filePath: string, data: AuthStoreData): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tempPath, filePath);
}

/** Serialize store reads/writes so concurrent OTP or session requests stay atomic. */
export async function withStoreLock<T>(
  fn: (store: AuthStoreData) => Promise<{ result: T; mutate?: boolean }> | { result: T; mutate?: boolean },
): Promise<T> {
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const previous = lockQueue;
  lockQueue = previous.then(() => next);
  await previous;

  try {
    const filePath = getAuthStorePath();
    const now = Date.now();
    const rawStore = await readStore(filePath);
    const store = pruneStore(rawStore, now);
    const { result, mutate } = await fn(store);
    if (mutate) {
      await writeStore(filePath, store);
    }
    return result;
  } finally {
    release();
  }
}

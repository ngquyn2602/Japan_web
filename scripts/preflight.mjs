#!/usr/bin/env node
/**
 * Environment preflight for the Japan Web monorepo.
 *
 * Why this exists: the design assumes PostgreSQL, Redis and S3-compatible
 * storage are reachable. On this class of Windows host they frequently are not
 * (WSL2 absent means the Docker Desktop Linux engine cannot start, a nearly
 * full system drive means caches and image pulls fail *mid-milestone*, and an
 * unset git identity makes the first commit die). Finding any of that out
 * halfway through a migration is expensive; finding it here costs ~3 seconds and
 * prints one honest table.
 *
 * Output is ASCII-only on purpose: Windows console codepages (cp437/cp1252)
 * mangle Vietnamese diacritics and break column alignment. The hints stay in
 * unsigned Vietnamese so they are readable everywhere.
 *
 *   node scripts/preflight.mjs            human table
 *   node scripts/preflight.mjs --strict   warnings also fail
 *   node scripts/preflight.mjs --json     machine readable
 *
 * Exit 1 when a `req` check fails, or with --strict when anything warns.
 * A FAIL row is a correct result, not a script error.
 */

import { execFileSync } from "node:child_process";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const ROOT = path.resolve(import.meta.dirname, "..");
// Never pass `cwd` to execFileSync: on Windows that breaks PATH resolution for
// git (spawnSync ENOENT). Changing the process directory once is reliable.
process.chdir(ROOT);

const STRICT = process.argv.includes("--strict");
const AS_JSON = process.argv.includes("--json");
const IS_WIN = process.platform === "win32";

const GB = 1024 ** 3;
const MIN_NODE = [20, 19, 0];
const MIN_D_FREE_GB = 20;
const TARGET_D_FREE_GB = 40;
const MIN_C_FREE_GB = 15;
const MIN_SECRET_LEN = 16;
const MIN_JWT_LEN = 32;

/**
 * Run a command, never throw. Returns {ok, text, err, code}.
 * execFileSync resolves to the captured stdout Buffer directly (not a
 * {stdout,stderr} record) — that object shape belongs to spawnSync.
 */
function run(cmd, args, { timeout = 8000, env, shell = false } = {}) {
  // With shell:true, args must be folded into the command string: passing both
  // raises DEP0190 and they are only concatenated, not escaped. Every call site
  // here uses literal args, so there is nothing to inject.
  const [file, argv] = shell ? [[cmd, ...args].join(" "), []] : [cmd, args];
  try {
    const stdout = execFileSync(file, argv, {
      env: env ?? process.env,
      timeout,
      encoding: "buffer",
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
      // npm/npx on Windows are .cmd shims; Node refuses to spawn them without a
      // shell since the CVE fixes.
      shell,
    });
    return { ok: true, text: decode(stdout), err: "" };
  } catch (e) {
    const code = e.code === "ENOENT" ? "not-installed" : e.killed ? "timeout" : "failed";
    return { ok: false, code, text: decode(e.stdout ?? ""), err: decode(e.stderr ?? "") };
  }
}

/** wsl.exe writes UTF-16LE; everything else here is UTF-8. */
function decode(buf) {
  if (!buf) return "";
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(String(buf));
  const nuls = b.filter((x) => x === 0).length;
  if (b.length > 8 && nuls > b.length / 4) return b.toString("utf16le").replace(/\0/g, "");
  return b.toString("utf8").replace(/[^\x09\x0a\x0d\x20-\x7e]/g, "?");
}

function versionAtLeast(actual, [maj, min, patch]) {
  const p = String(actual).replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
  return p[0] > maj || (p[0] === maj && (p[1] > min || (p[1] === min && p[2] >= patch)));
}

/**
 * Free bytes on a drive. fs.statfsSync covers Windows (GetDiskFreeSpaceEx) and
 * POSIX. Returns null when unmeasurable so the caller reports "skip" instead of
 * guessing.
 */
function freeBytesOf(mount) {
  try {
    const s = fs.statfsSync(mount);
    return Number(s.bsize) * Number(s.bavail);
  } catch {
    return null;
  }
}

function parseEnvFile(file) {
  if (!fs.existsSync(file)) return null;
  const out = {};
  for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    out[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
  }
  return out;
}

const SECRET_KEYS = [
  "POSTGRES_PASSWORD",
  "S3_SECRET_KEY",
  "MINIO_ROOT_PASSWORD",
  "SEED_ADMIN_PASSWORD",
  "SEED_LEARNER_PASSWORD",
];

const PORTS = [
  [3001, "Next.js dev"],
  [8000, "FastAPI dev"],
  [5432, "PostgreSQL"],
  [6379, "Redis"],
  [9000, "MinIO S3 API"],
  [9002, "MinIO console (moved off 9001)"],
];

function checkPort(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", (e) => resolve(e.code === "EADDRINUSE" ? "busy" : "unknown"));
    srv.once("listening", () => srv.close(() => resolve("free")));
    srv.listen(port, "127.0.0.1");
    setTimeout(() => {
      srv.close();
      resolve("timeout");
    }, 1500);
  });
}

// severity: "req" gates the exit code, "warn" gates --strict, "info" is context.
const results = [];
function record(id, label, status, detail, hint = "", severity = "warn") {
  results.push({ id, label, status, detail, hint, severity });
}

async function main() {
  record(
    "platform",
    "OS",
    "info",
    `${process.platform} ${os.release()} ${os.arch} | ${os.cpus().length} cores | ` +
      `${(os.totalmem() / GB).toFixed(1)} GB RAM`,
    "",
    "info",
  );

  // ---- toolchain ----------------------------------------------------------
  const nodeOK = versionAtLeast(process.versions.node, MIN_NODE);
  record(
    "node",
    "Node.js",
    nodeOK ? "pass" : "fail",
    `v${process.versions.node} (need >= ${MIN_NODE.join(".")})`,
    "Install Node 20.19+; Next.js will not run on older majors.",
    "req",
  );

  const git = run("git", ["--version"]);
  record(
    "git",
    "git",
    git.ok ? "pass" : "fail",
    git.ok ? git.text.trim() : "not found on PATH",
    "Install git and make sure it is on PATH.",
    "req",
  );

  const uv = run("uv", ["--version"]);
  record(
    "uv",
    "uv (Python)",
    uv.ok ? "pass" : "fail",
    uv.ok ? uv.text.trim() : "not found on PATH",
    "The whole backend is uv-managed. Install: powershell -c \"irm https://astral.sh/uv/install.ps1 | iex\"",
    "req",
  );

  const py = run("python", ["--version"]);
  record("python", "python (host)", "info", py.ok ? py.text.trim() : "not found", "", "info");

  // pgserver (the Docker-free test path) has no cp313 wheel, so 3.12 matters.
  const py312 = run("uv", ["python", "find", "3.12"]);
  record(
    "py312",
    "python 3.12 (for pgserver)",
    py312.ok ? "pass" : "warn",
    py312.ok ? py312.text.trim() : "chua co - uv se tu tai khi scripts/dev/test-db.sh chay lan dau",
    "Chi can cho duong test khong Docker; app chinh chay 3.13.",
  );

  // ---- git identity: the first commit fails without this ------------------
  const nameVal = run("git", ["config", "--global", "user.name"]).text.trim();
  const emailVal = run("git", ["config", "--global", "user.email"]).text.trim();
  const identityOK = Boolean(nameVal) && Boolean(emailVal);
  record(
    "git-identity",
    "Git identity",
    identityOK ? "pass" : "fail",
    identityOK ? `${nameVal} <${emailVal}>` : "user.name / user.email NOT SET",
    'git config --global user.name "Ten cua ban" && git config --global user.email "email-cua-ban"',
    "req",
  );

  const accv = run("git", ["config", "--global", "core.autocrlf"]).text.trim().toLowerCase();
  record(
    "autocrlf",
    "core.autocrlf",
    accv === "true" || accv === "input" ? "warn" : "pass",
    accv || "unset (relies on .gitattributes)",
    ".gitattributes forces eol=lf in the index; a global autocrlf can fight it at checkout.",
  );

  // ---- disk space ---------------------------------------------------------
  const projectMount = IS_WIN ? path.parse(ROOT).root : ROOT;
  const projectLabel = IS_WIN ? projectMount.replace("\\", "") : projectMount;
  const pFree = freeBytesOf(projectMount);
  const pGB = pFree === null ? null : Math.round((pFree / GB) * 100) / 100;
  record(
    "disk-project",
    `Disk (project, ${projectLabel})`,
    pGB === null ? "skip" : pGB >= TARGET_D_FREE_GB ? "pass" : pGB >= MIN_D_FREE_GB ? "warn" : "fail",
    pGB === null ? "unmeasurable" : `${pGB} GB free`,
    pGB !== null && pGB < MIN_D_FREE_GB
      ? `Can >= ${MIN_D_FREE_GB} GB cho node_modules + .venv + model; hoi du ${pGB} GB.`
      : pGB !== null && pGB < TARGET_D_FREE_GB
        ? "Du dung, nhung nen de phong cho anh Docker va model whisper."
        : "",
    "req",
  );

  if (IS_WIN) {
    const cFree = freeBytesOf("C:\\");
    const cGB = cFree === null ? null : Math.round((cFree / GB) * 100) / 100;
    record(
      "disk-C",
      "Disk (system, C:)",
      cGB === null ? "skip" : cGB >= MIN_C_FREE_GB ? "pass" : "warn",
      cGB === null ? "unmeasurable" : `${cGB} GB free`,
      cGB !== null && cGB < MIN_C_FREE_GB
        ? "WSL2 va Docker Desktop can ~15 GB tren C: de boot Linux engine va giu VHDX mac dinh. " +
          "Neu khong don duoc C:, van di tiep M1-M3 bang duong Docker-free (pgserver + fakeredis)."
        : "",
    );
  }

  // ---- caches must not live on a nearly full drive ------------------------
  const npmCachePath = run("npm", ["config", "get", "cache"], { shell: IS_WIN }).text.trim();
  const npmOffSystem = IS_WIN ? !/^c[:\\/]/i.test(npmCachePath) : true;
  record(
    "npm-cache",
    "npm cache",
    !npmCachePath ? "skip" : npmOffSystem ? "pass" : "warn",
    npmCachePath || "unreadable",
    npmOffSystem
      ? ""
      : 'npm config set cache "D:\\cache\\npm" --global   (C: day se lam bai npm install giua chung milestone.)',
  );

  const uvCachePath = run("uv", ["cache", "dir"]).text.trim();
  const uvOffSystem = IS_WIN ? !/^c[:\\/]/i.test(uvCachePath) : true;
  record(
    "uv-cache",
    "uv cache",
    !uvCachePath ? "skip" : uvOffSystem ? "pass" : "warn",
    uvCachePath || "unreadable",
    uvOffSystem ? "" : 'setx UV_CACHE_DIR "D:\\cache\\uv"  (mo lai shell sau khi set.)',
  );

  // ---- WSL2 + Docker daemon ----------------------------------------------
  if (IS_WIN) {
    const wsl = run("wsl.exe", ["-l", "-v"], { timeout: 6000 });
    const blob = `${wsl.text} ${wsl.err}`.toLowerCase();
    const wslInstalled = !blob.includes("not installed") && !blob.includes("not be found");
    record(
      "wsl2",
      "WSL2",
      wslInstalled ? "pass" : "fail",
      wslInstalled ? "installed (see `wsl -l -v`)" : "NOT INSTALLED - Docker Desktop cannot start its Linux engine",
      "PowerShell (Admin): wsl.exe --install --no-distribution  roi REBOOT. " +
        "Can quyen Admin + reboot nen script khong tu chay thay.",
    );
  }

  const dockerCLI = run("docker", ["--version"]);
  record(
    "docker-cli",
    "Docker CLI",
    dockerCLI.ok ? "pass" : "warn",
    dockerCLI.ok ? dockerCLI.text.trim() : "not found",
    "Install Docker Desktop; Postgres/Redis/MinIO run as containers.",
  );

  const daemon = run("docker", ["info", "--format", "{{.ServerVersion}}"], { timeout: 12000 });
  record(
    "docker-daemon",
    "Docker daemon",
    daemon.ok ? "pass" : "fail",
    daemon.ok ? `server ${daemon.text.trim()}` : "UNREACHABLE",
    daemon.ok
      ? ""
      : "Mo Docker Desktop (can WSL2 truoc). Chua co van lam duoc M1-M3: " +
        "bash scripts/dev/test-db.sh dung pgserver + fakeredis, khong can container.",
  );

  // ---- host binaries that may legitimately be absent ----------------------
  const ffmpeg = run("ffmpeg", ["-version"], { timeout: 5000 });
  record(
    "ffmpeg",
    "ffmpeg (host)",
    ffmpeg.ok ? "pass" : "info",
    ffmpeg.ok ? "present" : "absent (fine)",
    "WebM/Opus -> WAV 16k transcode happens INSIDE the worker image, not on the host.",
    "info",
  );

  for (const bin of ["psql", "redis-server"]) {
    const r = run(bin, ["--version"], { timeout: 4000 });
    record(
      `bin-${bin}`,
      `${bin} (host)`,
      "info",
      r.ok ? r.text.trim() : "absent (fine)",
      r.ok ? "" : "Chay qua `docker compose exec ...`, hoac dung docker-compose.yml khi daemon san sang.",
      "info",
    );
  }

  // ---- env files ----------------------------------------------------------
  const example = parseEnvFile(path.join(ROOT, ".env.example"));
  record(
    "env-example",
    ".env.example",
    example ? "pass" : "fail",
    example ? `${Object.keys(example).length} keys` : "missing template",
    "",
    "req",
  );

  const local = parseEnvFile(path.join(ROOT, ".env"));
  if (!local) {
    record("env-local", ".env", "warn", "not created yet", "cp .env.example .env  (M1 can no de chay API.)");
  } else {
    const missing = Object.keys(example ?? {}).filter((k) => !(k in local));
    const short = SECRET_KEYS.filter((k) => k in local && local[k].length < MIN_SECRET_LEN);
    if (local.JWT_SECRET && local.JWT_SECRET.length < MIN_JWT_LEN) {
      short.push(`JWT_SECRET(${local.JWT_SECRET.length})`);
    }
    record(
      "env-local",
      ".env",
      missing.length === 0 && short.length === 0 ? "pass" : "warn",
      `${Object.keys(local).length} keys` +
        (missing.length ? ` | thieu: ${missing.join(", ")}` : "") +
        (short.length ? ` | ngan: ${short.join(", ")}` : ""),
      "Sync keys moi tu .env.example; JWT_SECRET phai >= 32 ky tu.",
    );
  }

  // ---- ports --------------------------------------------------------------
  const states = await Promise.all(PORTS.map(([p]) => checkPort(p)));
  const busy = PORTS.map(([p, l], i) => (states[i] === "busy" ? `${p} (${l})` : null)).filter(Boolean);
  record(
    "ports",
    "Local ports",
    busy.length === 0 ? "pass" : "warn",
    busy.length === 0 ? `${PORTS.length}/${PORTS.length} free` : `IN USE: ${busy.join(", ")}`,
    busy.length ? "Doi cong trong .env TRUOC khi docker compose up, don tranh cong o giu don." : "",
  );

  // ---- git repository / remote -------------------------------------------
  const isRepo = run("git", ["rev-parse", "--is-inside-work-tree"]).text.trim() === "true";
  // `--abbrev-ref HEAD` errors on an unborn branch; --show-current returns "" with exit 0.
  const branch = run("git", ["branch", "--show-current"]).text.trim();
  const commits = run("git", ["rev-list", "--count", "HEAD"]).text.trim();
  record(
    "git-repo",
    "Git repository",
    isRepo ? "pass" : "fail",
    isRepo
      ? `${branch || "(unborn branch)"} @ ${ROOT}` + (commits ? ` | ${commits} commit(s)` : " | chua co commit")
      : "not a git repo",
    isRepo ? "" : "git init -b main",
    "req",
  );

  const remoteNames = run("git", ["remote"]).text.trim().split(/\s+/).filter(Boolean);
  if (remoteNames.length === 0) {
    record("git-remote", "Git remote", "warn", "none configured",
      "git remote add origin https://github.com/ngquyn2602/Japan_web.git");
  } else {
    const origin = remoteNames[0];
    const url = run("git", ["remote", "get-url", origin]).text.trim();
    const reach = run("git", ["ls-remote", "--heads", origin], { timeout: 25000 });
    const branches = reach.ok ? reach.text.trim().split(/\n+/).filter(Boolean).length : 0;
    record(
      "git-remote",
      `Remote ${origin}`,
      reach.ok ? "pass" : "warn",
      `${url} | ${branches === 0 ? "0 branches (empty repo)" : `${branches} branch(es)`}`,
      reach.ok
        ? ""
        : "May nay khong co `gh` CLI: lan push dau tien Git Credential Manager se mo trinh duyet de login.",
    );
  }

  report();
}

function report() {
  const failReq = results.filter((r) => r.status === "fail" && r.severity === "req");
  const failOpt = results.filter((r) => r.status === "fail" && r.severity !== "req");
  const warns = results.filter((r) => r.status === "warn");

  if (AS_JSON) {
    process.stdout.write(
      JSON.stringify({ ok: failReq.length === 0 && !(STRICT && warns.length), failRequired: failReq.map((r) => r.id), failOptional: failOpt.map((r) => r.id), warnings: warns.map((r) => r.id), checks: results }, null, 2) + "\n",
    );
    process.exit(failReq.length === 0 && !(STRICT && warns.length) ? 0 : 1);
  }

  const ICON = { pass: "[ OK ]", warn: "[!  !]", fail: "[FAIL]", skip: "[--  ]", info: "[ .. ]" };
  const labelW = Math.max(...results.map((r) => r.label.length));
  const INDENT = " ".repeat(ICON.pass.length + 1 + labelW + 2);
  process.stdout.write("\nJapan Web -- kiem tra moi truong phat trien\n");
  process.stdout.write("=".repeat(96) + "\n");
  for (const r of results) {
    process.stdout.write(`${ICON[r.status]} ${r.label.padEnd(labelW)}  ${r.detail}\n`);
    if (r.hint && r.status !== "pass" && r.status !== "info") {
      process.stdout.write(`${INDENT}-> ${r.hint}\n`);
    }
  }
  process.stdout.write("=".repeat(96) + "\n");
  process.stdout.write(
    `Tong: ${failReq.length} FAIL (bat buoc) | ${failOpt.length} FAIL (chan duong Docker, khong chan M1-M3) | ` +
      `${warns.length} CANH\n`,
  );

  if (failReq.length) {
    process.stdout.write("\nPHAI XU LY TRUOC KHI COMMIT/TIEP TUC:\n");
    for (const r of failReq) process.stdout.write(`  * ${r.label}: ${r.hint || r.detail}\n`);
  } else if (failOpt.length) {
    process.stdout.write(
      "\nDu de lam M1-M3 ma khong can Docker (pgserver + fakeredis).\n" +
        "Duong Docker that su (M4+, MinIO/worker) can WSL2 + daemon: xem hint CANH o tren.\n",
    );
  } else if (warns.length) {
    process.stdout.write("\nKhong chan, nen doc qua cac CANH o tren.\n");
  } else {
    process.stdout.write("\n Moi truong san sang.\n");
  }
  process.stdout.write("\n");

  process.exit(failReq.length === 0 && !(STRICT && warns.length) ? 0 : 1);
}

main().catch((e) => {
  process.stderr.write(`preflight crashed: ${e?.stack ?? e}\n`);
  process.exit(2);
});

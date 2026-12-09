import net from "node:net";
import tls from "node:tls";

export interface OtpMailDeliveryResult {
  deliveredVia: "resend" | "smtp" | "console";
}

function resolveEmailProvider(): "resend" | "smtp" | "console" {
  const configured = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (configured === "resend") return "resend";
  if (configured === "smtp") return "smtp";
  if (configured === "console") return "console";
  if (process.env.RESEND_API_KEY?.trim()) return "resend";
  if (process.env.SMTP_HOST?.trim()) return "smtp";
  return "console";
}

function buildOtpEmailHtml(code: string): string {
  return `
    <div style="font-family: 'Be Vietnam Pro', Arial, sans-serif; background: #eef8ff; padding: 24px; color: #0c4a6e;">
      <div style="max-width: 460px; margin: 0 auto; background: #ffffff; border: 2px solid #7dd3fc; border-radius: 16px; padding: 24px;">
        <p style="margin: 0 0 8px; font-size: 13px; font-weight: 700; color: #0284c7;">KOTOBA · HỌC TIẾNG NHẬT N5–N1</p>
        <h1 style="margin: 0 0 12px; font-size: 20px; color: #0c4a6e;">Mã xác nhận đăng nhập của bạn</h1>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6;">
          Nhập mã 6 chữ số bên dưới để đăng nhập vào Kotoba. Mã có hiệu lực trong <strong>5 phút</strong> và chỉ dùng một lần.
        </p>
        <div style="background: #f0f9ff; border: 1px dashed #38bdf8; border-radius: 12px; padding: 14px; text-align: center; font-size: 28px; font-weight: 800; letter-spacing: 0.3em; color: #e0475b;">
          ${code}
        </div>
        <p style="margin: 16px 0 0; font-size: 12px; color: #475569;">
          Nếu bạn không yêu cầu đăng nhập, vui lòng bỏ qua email này.
        </p>
      </div>
    </div>
  `.trim();
}

function extractEmailAddress(fromHeader: string): string {
  const match = fromHeader.match(/<([^>]+)>/);
  return (match ? match[1] : fromHeader).trim();
}

async function sendViaSmtp({
  from,
  to,
  subject,
  text,
  html,
}: {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) {
    throw new Error("Chưa cấu hình SMTP_HOST cho nhà cung cấp email SMTP.");
  }
  const port = Number.parseInt(process.env.SMTP_PORT?.trim() || "587", 10);
  const secureEnv = process.env.SMTP_SECURE?.trim().toLowerCase();
  const implicitTls = secureEnv === "true" || (secureEnv !== "false" && port === 465);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS ?? "";

  const connectSocket = (): Promise<net.Socket | tls.TLSSocket> =>
    new Promise((resolve, reject) => {
      const onError = (err: Error) => reject(err);
      if (implicitTls) {
        const sock = tls.connect({ host, port, servername: host }, () => {
          sock.off("error", onError);
          resolve(sock);
        });
        sock.once("error", onError);
      } else {
        const sock = net.connect({ host, port }, () => {
          sock.off("error", onError);
          resolve(sock);
        });
        sock.once("error", onError);
      }
    });

  let socket: net.Socket | tls.TLSSocket = await connectSocket();
  socket.setTimeout(15_000);

  const createReader = (sock: net.Socket | tls.TLSSocket) => {
    let buffer = "";
    const readyLines: string[] = [];
    const queue: Array<(line: string) => void> = [];
    const onData = (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      while (true) {
        const idx = buffer.indexOf("\r\n");
        if (idx === -1) break;
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        const waiter = queue.shift();
        if (waiter) {
          waiter(line);
        } else {
          readyLines.push(line);
        }
      }
    };
    sock.on("data", onData);

    const readResponse = async (): Promise<{ code: number; lines: string[] }> => {
      const lines: string[] = [];
      while (true) {
        const line =
          readyLines.length > 0
            ? readyLines.shift()!
            : await new Promise<string>((resolve, reject) => {
                const onTimeout = () => reject(new Error("SMTP timeout"));
                const onErr = (err: Error) => reject(err);
                sock.once("timeout", onTimeout);
                sock.once("error", onErr);
                queue.push((received) => {
                  sock.off("timeout", onTimeout);
                  sock.off("error", onErr);
                  resolve(received);
                });
              });
        lines.push(line);
        if (/^\d{3} /.test(line)) {
          return { code: Number.parseInt(line.slice(0, 3), 10), lines };
        }
      }
    };

    const sendCommand = async (cmd: string, expectedCodes: number[]) => {
      sock.write(`${cmd}\r\n`, "utf8");
      const resp = await readResponse();
      if (!expectedCodes.includes(resp.code)) {
        throw new Error(`SMTP error (${resp.code}): ${resp.lines.join(" | ")}`);
      }
      return resp;
    };

    return { readResponse, sendCommand, detach: () => sock.off("data", onData) };
  };

  try {
    let io = createReader(socket);
    const greeting = await io.readResponse();
    if (greeting.code !== 220) {
      throw new Error(`SMTP greeting failed (${greeting.code})`);
    }

    let ehlo = await io.sendCommand("EHLO kotoba.local", [250]);
    const supportsStartTls = ehlo.lines.some((line) =>
      line.toUpperCase().includes("STARTTLS"),
    );

    if (!implicitTls && supportsStartTls) {
      await io.sendCommand("STARTTLS", [220]);
      io.detach();
      socket = await new Promise<tls.TLSSocket>((resolve, reject) => {
        const upgraded = tls.connect(
          { socket, servername: host },
          () => resolve(upgraded),
        );
        upgraded.once("error", reject);
      });
      socket.setTimeout(15_000);
      io = createReader(socket);
      ehlo = await io.sendCommand("EHLO kotoba.local", [250]);
    }

    if (user) {
      await io.sendCommand("AUTH LOGIN", [334]);
      await io.sendCommand(Buffer.from(user, "utf8").toString("base64"), [334]);
      await io.sendCommand(Buffer.from(pass, "utf8").toString("base64"), [235]);
    }

    const envelopeFrom = extractEmailAddress(from);
    await io.sendCommand(`MAIL FROM:<${envelopeFrom}>`, [250]);
    await io.sendCommand(`RCPT TO:<${to}>`, [250, 251]);
    await io.sendCommand("DATA", [354]);

    const boundary = `kotoba_${Date.now().toString(16)}`;
    const encodedSubject = `=?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`;
    const payload = [
      `From: ${from}`,
      `To: <${to}>`,
      `Subject: ${encodedSubject}`,
      "MIME-Version: 1.0",
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      "",
      `--${boundary}`,
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      Buffer.from(text, "utf8").toString("base64"),
      "",
      `--${boundary}`,
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      Buffer.from(html, "utf8").toString("base64"),
      "",
      `--${boundary}--`,
      ".",
    ].join("\r\n");

    await io.sendCommand(payload, [250]);
    await io.sendCommand("QUIT", [221]).catch(() => undefined);
  } finally {
    socket.destroy();
  }
}

export async function sendOtpEmail(
  email: string,
  code: string,
): Promise<OtpMailDeliveryResult> {
  const provider = resolveEmailProvider();
  const from = process.env.EMAIL_FROM?.trim() || "Kotoba <no-reply@kotoba.local>";
  const subject = `[Kotoba] Mã xác nhận đăng nhập: ${code}`;
  const text = `Mã xác nhận đăng nhập Kotoba của bạn là: ${code}. Mã có hiệu lực trong 5 phút và chỉ dùng một lần.`;
  const html = buildOtpEmailHtml(code);

  if (provider === "resend") {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (!apiKey) {
      throw new Error(
        "Chưa cấu hình RESEND_API_KEY cho nhà cung cấp email. Vui lòng kiểm tra biến môi trường.",
      );
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject,
        html,
        text,
      }),
    });

    if (!response.ok) {
      const errorDetail = await response.text().catch(() => "");
      throw new Error(
        `Không thể gửi email xác nhận qua Resend (${response.status}): ${errorDetail || "lỗi không xác định"}`,
      );
    }

    return { deliveredVia: "resend" };
  }

  if (provider === "smtp") {
    await sendViaSmtp({ from, to: email, subject, text, html });
    return { deliveredVia: "smtp" };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Chưa cấu hình nhà cung cấp email (EMAIL_PROVIDER / RESEND_API_KEY / SMTP_HOST) trong môi trường production.",
    );
  }

  console.info(
    [
      "┌──────────────────────────────────────────────────┐",
      "│ [Kotoba OTP] Mã xác nhận đăng nhập (Dev Console) │",
      `│ Email: ${email.padEnd(41).slice(0, 41)} │`,
      `│ OTP:   ${code.padEnd(41)} │`,
      "│ Hết hạn sau 5 phút · Chỉ sử dụng một lần         │",
      "└──────────────────────────────────────────────────┘",
    ].join("\n"),
  );

  return { deliveredVia: "console" };
}

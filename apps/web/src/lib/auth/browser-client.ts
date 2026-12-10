import {
  createBrowserApiClient,
  extractApiErrorMessage,
} from "@jpan/api-client";

export interface SendOtpClientResult {
  ok: boolean;
  error?: string;
  retryAfterSeconds?: number;
}

export interface VerifyOtpClientResult {
  ok: boolean;
  isNew?: boolean;
  error?: string;
}

function getRetryAfterFromError(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const errObj = (error as { error?: { details?: { retryAfterSeconds?: unknown } } }).error;
  const val = errObj?.details?.retryAfterSeconds;
  return typeof val === "number" && val > 0 ? val : undefined;
}

export async function sendOtpViaApi(email: string): Promise<SendOtpClientResult> {
  const client = createBrowserApiClient();
  const { data, error, response } = await client.POST("/api/v1/auth/send-otp", {
    body: { email },
  });

  if (!response.ok || !data?.ok) {
    return {
      ok: false,
      error: extractApiErrorMessage(
        error,
        "Không thể gửi mã xác nhận lúc này. Vui lòng kiểm tra lại email và thử lại.",
      ),
      retryAfterSeconds: getRetryAfterFromError(error),
    };
  }

  return { ok: true };
}

export async function verifyOtpViaApi(
  email: string,
  code: string,
): Promise<VerifyOtpClientResult> {
  const client = createBrowserApiClient();
  const { data, error, response } = await client.POST("/api/v1/auth/verify-otp", {
    body: { email, code },
  });

  if (!response.ok || !data?.ok) {
    return {
      ok: false,
      error: extractApiErrorMessage(
        error,
        "Mã xác nhận chưa đúng hoặc đã hết hạn. Vui lòng kiểm tra lại mã 6 số hoặc bấm \"Gửi lại mã\".",
      ),
    };
  }

  return {
    ok: true,
    isNew: data.data.isNew,
  };
}

export async function logoutViaApi(): Promise<boolean> {
  const client = createBrowserApiClient();
  const { response } = await client.POST("/api/v1/auth/logout");
  return response.ok;
}

export type ParsedYouTubeUrl =
  | {
      ok: true;
      videoId: string;
      embedUrl: string;
      watchUrl: string;
    }
  | {
      ok: false;
      error: string;
    };

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

export function parseYouTubeUrl(rawUrl: string): ParsedYouTubeUrl {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: "Vui lòng dán đường dẫn video YouTube hợp lệ.",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error:
        "Đường dẫn chưa đúng định dạng URL. Ví dụ hợp lệ: https://www.youtube.com/watch?v=...",
    };
  }

  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
  let videoId = "";

  if (host === "youtu.be") {
    videoId = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
  } else if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtube-nocookie.com"
  ) {
    if (parsed.pathname === "/watch") {
      videoId = parsed.searchParams.get("v") ?? "";
    } else if (
      parsed.pathname.startsWith("/embed/") ||
      parsed.pathname.startsWith("/shorts/")
    ) {
      videoId = parsed.pathname.split("/").filter(Boolean)[1] ?? "";
    }
  } else {
    return {
      ok: false,
      error: "Chỉ hỗ trợ đường dẫn chính thức từ youtube.com hoặc youtu.be.",
    };
  }

  if (!YOUTUBE_ID_REGEX.test(videoId)) {
    return {
      ok: false,
      error:
        "Không tìm thấy mã video YouTube 11 ký tự hợp lệ trong đường dẫn này.",
    };
  }

  return {
    ok: true,
    videoId,
    embedUrl: buildOfficialEmbedUrl(videoId),
    watchUrl: buildWatchUrl(videoId),
  };
}

export function buildOfficialEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0`;
}

export function buildWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}

const INSTAGRAM_HOST_REGEX = /^(www\.)?(instagram\.com|instagr\.am)$/i;
const INSTAGRAM_URL_HINT_REGEX =
  /^(?:https?:\/\/)?(?:www\.)?(?:instagram\.com|instagr\.am)\//i;
const INSTAGRAM_HANDLE_REGEX =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9._]{0,28}[a-zA-Z0-9])?$/;

export function isValidInstagramHandle(handle: string): boolean {
  return (
    handle.length >= 1 &&
    handle.length <= 30 &&
    INSTAGRAM_HANDLE_REGEX.test(handle) &&
    !handle.includes("..")
  );
}

export function extractInstagramHandle(value: string | null | undefined): string {
  if (!value) {
    return "";
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }

  if (INSTAGRAM_URL_HINT_REGEX.test(trimmed)) {
    const withScheme = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    try {
      const parsed = new URL(withScheme);
      if (INSTAGRAM_HOST_REGEX.test(parsed.hostname)) {
        const segment =
          parsed.pathname
            .split("/")
            .map((part) => part.trim())
            .find(Boolean) ?? "";
        return segment.replace(/^@+/, "");
      }
    } catch {
      // Fall through to handle cleanup
    }
  }

  return trimmed.replace(/^@+/, "").trim();
}

export function normalizeInstagramHandleInput(raw: string): string {
  if (INSTAGRAM_URL_HINT_REGEX.test(raw.trim())) {
    return extractInstagramHandle(raw).slice(0, 30);
  }
  return raw.replace(/^\s*@+/, "").replace(/\s+/g, "").slice(0, 30);
}

export function buildInstagramUrlFromHandle(
  raw: string | null | undefined
): string | null {
  const handle = extractInstagramHandle(raw);
  if (!handle) {
    return null;
  }
  return `https://www.instagram.com/${handle}`;
}

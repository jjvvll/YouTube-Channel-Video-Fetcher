// A couple of public CORS proxies. RSS/XML and channel HTML pages don't send
// CORS headers, so a browser-only app needs a proxy to read them.
// We try them in order and fall back if one is down/rate-limited.
const CORS_PROXIES = [
  (url: string) => `https://corsproxy.io/?url=${encodeURIComponent(url)}`,
  (url: string) =>
    `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
];

export async function fetchWithProxyFallback(
  targetUrl: string,
): Promise<string> {
  let lastError: unknown;
  for (const buildProxyUrl of CORS_PROXIES) {
    try {
      const res = await fetch(buildProxyUrl(targetUrl));
      if (!res.ok) throw new Error(`Request failed with status ${res.status}`);
      const text = await res.text();
      if (!text || text.trim().length === 0) throw new Error("Empty response");
      return text;
    } catch (err) {
      lastError = err;
      // try next proxy
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("All proxy attempts failed");
}

export interface ParsedChannelInput {
  type: "id" | "handle" | "user" | "custom";
  value: string;
}

/**
 * Accepts things like:
 *  - https://www.youtube.com/channel/UCxxxxxxxx
 *  - https://www.youtube.com/@somehandle
 *  - https://www.youtube.com/@somehandle/videos
 *  - @somehandle
 *  - somehandle
 *  - https://www.youtube.com/c/SomeCustomName
 *  - https://www.youtube.com/user/SomeUsername
 *  - UCxxxxxxxx (raw channel id, starts with UC, 24 chars)
 */
export function parseChannelInput(raw: string): ParsedChannelInput {
  const input = raw.trim();

  // Raw channel ID
  if (/^UC[\w-]{22}$/.test(input)) {
    return { type: "id", value: input };
  }

  // Try parsing as URL
  try {
    const url = new URL(input.startsWith("http") ? input : `https://${input}`);
    const parts = url.pathname.split("/").filter(Boolean);

    if (parts[0] === "channel" && parts[1]) {
      return { type: "id", value: parts[1] };
    }
    if (parts[0]?.startsWith("@")) {
      return { type: "handle", value: parts[0] };
    }
    if (parts[0] === "user" && parts[1]) {
      return { type: "user", value: parts[1] };
    }
    if (parts[0] === "c" && parts[1]) {
      return { type: "custom", value: parts[1] };
    }
  } catch {
    // not a valid URL, fall through
  }

  // Bare handle like "@somechannel" or "somechannel"
  const handle = input.startsWith("@") ? input : `@${input}`;
  return { type: "handle", value: handle };
}

/**
 * Resolves any channel input down to a canonical channel ID (UCxxxxxxxx)
 * by scraping the public channel page (via CORS proxy) and pulling the
 * channelId out of the page metadata.
 */
export async function resolveChannelId(raw: string): Promise<string> {
  const parsed = parseChannelInput(raw);

  if (parsed.type === "id") {
    return parsed.value;
  }

  let pageUrl: string;
  switch (parsed.type) {
    case "handle":
      pageUrl = `https://www.youtube.com/${parsed.value}`;
      break;
    case "user":
      pageUrl = `https://www.youtube.com/user/${parsed.value}`;
      break;
    case "custom":
      pageUrl = `https://www.youtube.com/c/${parsed.value}`;
      break;
    default:
      pageUrl = `https://www.youtube.com/${parsed.value}`;
  }

  const html = await fetchWithProxyFallback(pageUrl);

  // YouTube embeds the channel ID in multiple places; this pattern is reliable.
  const match =
    html.match(/"channelId":"(UC[\w-]{22})"/) ||
    html.match(/<meta itemprop="channelId" content="(UC[\w-]{22})">/) ||
    html.match(/channel\/(UC[\w-]{22})/);

  if (!match) {
    throw new Error(
      "Couldn't find a channel ID on that page. Double check the URL/handle is correct.",
    );
  }

  return match[1];
}

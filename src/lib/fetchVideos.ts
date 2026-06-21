import type { VideoData, ChannelResult } from "../types/video";
import { resolveChannelId, fetchWithProxyFallback } from "./channelResolver";

const RSS_BASE = "https://www.youtube.com/feeds/videos.xml?channel_id=";

export async function fetchChannelVideos(
  rawInput: string,
): Promise<ChannelResult> {
  const channelId = await resolveChannelId(rawInput);
  const feedUrl = `${RSS_BASE}${channelId}`;
  const xmlText = await fetchWithProxyFallback(feedUrl);

  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, "application/xml");

  const parseError = xml.querySelector("parsererror");
  if (parseError) {
    throw new Error(
      "Couldn't read that channel's video feed. It may not exist or has no videos.",
    );
  }

  const channelTitleEl = xml.querySelector("feed > title");
  const channelTitle = channelTitleEl?.textContent?.trim() || "Unknown channel";

  const entries = Array.from(xml.querySelectorAll("entry"));

  if (entries.length === 0) {
    throw new Error("No videos found for this channel.");
  }

  const videos: VideoData[] = entries.map((entry) => {
    const videoId =
      entry.querySelector("videoId")?.textContent?.trim() ||
      entry.getElementsByTagNameNS("*", "videoId")[0]?.textContent?.trim() ||
      "";

    const title =
      entry.querySelector("title")?.textContent?.trim() || "Untitled";

    // media:description lives in the media namespace
    const description =
      entry
        .getElementsByTagNameNS("*", "description")[0]
        ?.textContent?.trim() || "";

    const published =
      entry.querySelector("published")?.textContent?.trim() || "";

    // media:thumbnail url attribute (RSS default, used as fallback)
    const thumbnailEl = entry.getElementsByTagNameNS("*", "thumbnail")[0];
    const fallbackThumbnail =
      thumbnailEl?.getAttribute("url") ||
      (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "");

    // Highest quality thumbnail YouTube serves, when available.
    const maxResThumbnail = videoId
      ? `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`
      : fallbackThumbnail;

    return {
      id: videoId,
      title,
      description,
      thumbnail: maxResThumbnail,
      thumbnailFallback: fallbackThumbnail,
      embedLink: `https://www.youtube.com/embed/${videoId}?autoplay=1`,
      watchLink: `https://www.youtube.com/watch?v=${videoId}`,
      publishedAt: published,
    };
  });

  // RSS feed already comes newest-first, but sort explicitly to be safe.
  videos.sort(
    (a, b) =>
      new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );

  return { channelId, channelTitle, videos };
}

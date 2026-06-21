export interface VideoData {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  thumbnailFallback: string;
  embedLink: string;
  watchLink: string;
  publishedAt: string;
}

export interface ChannelResult {
  channelId: string;
  channelTitle: string;
  videos: VideoData[];
}

export type FetchStatus = "idle" | "loading" | "success" | "error";

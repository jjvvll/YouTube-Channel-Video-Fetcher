import { useState } from "react";
import type { VideoData } from "../types/video";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard API blocked; ignore silently
    }
  };

  return (
    <button className="copy-btn" onClick={handleCopy} type="button">
      {copied ? "Copied ✓" : `Copy ${label}`}
    </button>
  );
}

function DownloadThumbButton({ video }: { video: VideoData }) {
  const [state, setState] = useState<"idle" | "downloading" | "done" | "error">(
    "idle",
  );

  const handleDownload = async () => {
    setState("downloading");
    // Try the high-res thumbnail first, fall back if it doesn't exist.
    const candidates = [video.thumbnail, video.thumbnailFallback];

    for (const url of candidates) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const blob = await res.blob();

        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download = `${video.title || video.id || "thumbnail"}.jpg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(objectUrl);

        setState("done");
        setTimeout(() => setState("idle"), 1500);
        return;
      } catch {
        // try next candidate
      }
    }

    setState("error");
    setTimeout(() => setState("idle"), 1500);
  };

  const label =
    state === "downloading"
      ? "Downloading…"
      : state === "done"
        ? "Downloaded ✓"
        : state === "error"
          ? "Failed, try again"
          : "Download thumbnail";

  return (
    <button
      className="copy-btn"
      onClick={handleDownload}
      type="button"
      disabled={state === "downloading"}
    >
      {label}
    </button>
  );
}

export default function VideoCard({ video }: { video: VideoData }) {
  const jsonForVideo = JSON.stringify(video, null, 2);
  const [thumbSrc, setThumbSrc] = useState(video.thumbnail);

  return (
    <div className="video-card">
      <img
        src={thumbSrc}
        alt={video.title}
        className="video-thumb"
        loading="lazy"
        onError={() => {
          // maxresdefault.jpg doesn't exist for every video; fall back.
          if (thumbSrc !== video.thumbnailFallback) {
            setThumbSrc(video.thumbnailFallback);
          }
        }}
      />
      <div className="video-body">
        <h3 className="video-title" title={video.title}>
          {video.title}
        </h3>
        <p className="video-date">
          {new Date(video.publishedAt).toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
        </p>
        <p className="video-description">
          {video.description || "No description."}
        </p>

        <div className="video-field">
          <label>Embed link</label>
          <div className="field-row">
            <input
              readOnly
              value={video.embedLink}
              onFocus={(e) => e.target.select()}
            />
            <CopyButton text={video.embedLink} label="link" />
          </div>
        </div>

        <div className="video-actions">
          <CopyButton text={video.title} label="title" />
          <CopyButton text={video.description} label="description" />
          <CopyButton text={video.thumbnail} label="thumbnail URL" />
          <CopyButton text={jsonForVideo} label="JSON" />
          <DownloadThumbButton video={video} />
        </div>
      </div>
    </div>
  );
}

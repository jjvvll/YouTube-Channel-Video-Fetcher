import { useState } from "react";
import "./App.css";
import VideoCard from "./components/VideoCard";
import { fetchChannelVideos } from "./lib/fetchVideos";
import type { ChannelResult, FetchStatus } from "./types/video";

function App() {
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<FetchStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ChannelResult | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    setStatus("loading");
    setError(null);
    setResult(null);

    try {
      const data = await fetchChannelVideos(input);
      setResult(data);
      setStatus("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setStatus("error");
    }
  };

  const copyAllAsJson = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(result.videos, null, 2),
      );
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>YouTube Channel Video Fetcher</h1>
        <p className="subtitle">
          Paste a channel link, handle, or ID to pull the latest videos — title,
          description, thumbnail, and embed link — ready to copy into a client
          site.
        </p>
      </header>

      <form className="channel-form" onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="https://www.youtube.com/@channelname  or  @channelname  or  UCxxxxxxxx"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" disabled={status === "loading"}>
          {status === "loading" ? "Fetching…" : "Fetch videos"}
        </button>
      </form>

      <p className="note">
        Note: pulls the 15 most recent videos via the channel's public RSS feed
        (no API key needed).
      </p>

      {status === "error" && error && <div className="error-box">{error}</div>}

      {status === "loading" && (
        <div className="loading-box">Loading videos…</div>
      )}

      {result && status === "success" && (
        <div className="results">
          <div className="results-header">
            <h2>{result.channelTitle}</h2>
            <div className="results-meta">
              <span>{result.videos.length} videos found</span>
              <button
                className="copy-all-btn"
                onClick={copyAllAsJson}
                type="button"
              >
                {copiedAll ? "Copied ✓" : "Copy all as JSON"}
              </button>
            </div>
          </div>

          <div className="video-grid">
            {result.videos.map((video) => (
              <VideoCard key={video.id} video={video} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

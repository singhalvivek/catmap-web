// ResourceViewer — the lesson player inside the reader; a player plus a numbered list for playlists and series
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type { Resource } from "../../models/resource";
import { extractPlaylistId, extractYouTubeId, getYouTubeEmbedUrl, getYouTubeThumbnail } from "../../lib/youtubeUtils";
import { YOUTUBE_API_KEY } from "@/config/env";

type ResourceViewerProps = {
  resource: Resource;
  onBack: () => void;
};

type PlaylistItem = {
  videoId: string;
  title: string;
  thumbnail: string;
};

type YouTubePlaylistResponse = {
  items?: Array<{
    snippet: {
      title: string;
      resourceId: { videoId: string };
      thumbnails?: { medium?: { url: string }; default?: { url: string } };
    };
  }>;
};

// Shown in place of the player when a video's uploader has disabled embedding.
// Honest > broken: we own the interruption and ask them to come right back.
function EmbedBlockedNotice({ videoId }: { videoId: string | null }) {
  const watchUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : "#";
  return (
    <div className="nk-viewer__blocked">
      <p className="nk-viewer__blocked-title">This video plays on YouTube</p>
      <p className="nk-reader__prose">
        Watch it there and come straight back. The next video is waiting here for you.
      </p>
      <a
        href={watchUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="ed-btn"
        data-weight="primary"
      >
        Watch on YouTube ↗
      </a>
    </div>
  );
}

export default function ResourceViewer({ resource, onBack }: ResourceViewerProps) {
  const playlistId =
    resource.type === "VIDEO" ? extractPlaylistId(resource.link) : null;
  const initialVideoId =
    resource.type === "VIDEO" || resource.type === "SERIES"
      ? extractYouTubeId(resource.link)
      : null;
  // A SERIES carries its own ordered items — same player+list UI as a YouTube
  // playlist, but sourced from resource.items instead of the Data API.
  const seriesItems = resource.type === "SERIES" ? resource.items ?? null : null;

  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [autoplay, setAutoplay] = useState(false);
  const [playlistItems, setPlaylistItems] = useState<PlaylistItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(() => !!playlistId && !!YOUTUBE_API_KEY);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [prevPlaylistId, setPrevPlaylistId] = useState(playlistId);

  if (prevPlaylistId !== playlistId) {
    setPrevPlaylistId(playlistId);
    setLoadingItems(!!playlistId && !!YOUTUBE_API_KEY);
    setItemsError(null);
    setPlaylistItems([]);
    setSelectedVideoId(null);
  }

  useEffect(() => {
    if (!playlistId || !YOUTUBE_API_KEY) return;
    fetch(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${playlistId}&key=${YOUTUBE_API_KEY}`
    )
      .then((res) => res.json())
      .then((data: YouTubePlaylistResponse & { error?: { message: string } }) => {
        if (data.error) throw new Error(data.error.message);
        setPlaylistItems(
          (data.items ?? []).map((item) => ({
            videoId: item.snippet.resourceId.videoId,
            title: item.snippet.title,
            thumbnail:
              item.snippet.thumbnails?.medium?.url ??
              item.snippet.thumbnails?.default?.url ??
              "",
          }))
        );
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : "Unknown error";
        console.error("YouTube playlist fetch failed:", msg);
        setItemsError(msg);
      })
      .finally(() => setLoadingItems(false));
  }, [playlistId]);

  const activeVideoId = selectedVideoId ?? initialVideoId;

  function buildEmbedUrl() {
    const ap = autoplay ? "&autoplay=1" : "";
    if (activeVideoId && playlistId)
      return `https://www.youtube.com/embed/${activeVideoId}?list=${playlistId}${ap}`;
    if (activeVideoId)
      return `https://www.youtube.com/embed/${activeVideoId}${ap ? `?${ap.slice(1)}` : ""}`;
    return getYouTubeEmbedUrl(resource.link) ?? resource.link;
  }

  const iframeSrc = buildEmbedUrl();
  const isPlaylist = playlistId !== null;

  // Unified list for both playlists (API-fetched) and series (from resource.items)
  const listItems: PlaylistItem[] = seriesItems
    ? seriesItems.map((it, i) => ({
        videoId: extractYouTubeId(it.url) ?? "",
        title: it.title || `Video ${i + 1}`,
        thumbnail: getYouTubeThumbnail(it.url) ?? "",
      }))
    : playlistItems;
  const showList = isPlaylist || seriesItems !== null;

  // Videos flagged embeddable:false in videoSeries.json can't play in an iframe —
  // swap the player for an honest notice + link out instead of a broken frame.
  const embedFlag = new Map<string, boolean>();
  if (seriesItems) {
    for (const it of seriesItems) {
      const vid = extractYouTubeId(it.url);
      if (vid) embedFlag.set(vid, it.embeddable !== false);
    }
  }
  const activeEmbeddable = activeVideoId ? embedFlag.get(activeVideoId) ?? true : true;

  function handleVideoSelect(videoId: string) {
    setSelectedVideoId(videoId);
    setAutoplay(true);
  }

  return (
    <div className="nk-viewer">
      <div className="nk-viewer__head">
        <button type="button" onClick={onBack} aria-label="Back to resources" className="nk-viewer__back">
          <span aria-hidden="true">←</span> Back
        </button>
        <p className="nk-viewer__title" title={resource.title}>
          {resource.title}
        </p>
        <a href={resource.link} target="_blank" rel="noopener noreferrer" className="nk-viewer__out">
          Open in new tab ↗
        </a>
      </div>

      {showList ? (
        <>
          {/* Player — aspect-ratio keeps it proportional at any panel width */}
          <div className="nk-viewer__player">
            {activeEmbeddable ? (
              <iframe
                key={iframeSrc}
                src={iframeSrc}
                title={resource.title}
                className="nk-viewer__frame"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            ) : (
              <EmbedBlockedNotice videoId={activeVideoId} />
            )}
          </div>

          <div className="nk-viewer__list">
            <p className="nk-reader__label">
              {seriesItems ? "Series" : "Playlist"}
              {!loadingItems && listItems.length > 0 && (
                <span className="nk-reader__count">{listItems.length} videos</span>
              )}
            </p>

            {isPlaylist && loadingItems && <p className="nk-reader__empty">Loading videos…</p>}

            {isPlaylist && !loadingItems && (itemsError || playlistItems.length === 0) && (
              <div className="nk-viewer__fallback">
                {itemsError && <p className="nk-viewer__error">{itemsError}</p>}
                <a
                  href={`https://www.youtube.com/playlist?list=${playlistId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="nk-viewer__out"
                >
                  View all videos on YouTube ↗
                </a>
                {!YOUTUBE_API_KEY && (
                  <p className="nk-reader__empty">
                    Add NEXT_PUBLIC_YOUTUBE_API_KEY to .env.local and restart the dev server.
                  </p>
                )}
              </div>
            )}

            {!loadingItems && (
              <ol className="nk-lessons">
                {listItems.map((item, idx) => {
                  const isActive =
                    selectedVideoId === item.videoId ||
                    (!selectedVideoId && initialVideoId === item.videoId);
                  return (
                    <li key={item.videoId || idx}>
                      <button
                        type="button"
                        onClick={() => handleVideoSelect(item.videoId)}
                        className="nk-lesson"
                        aria-current={isActive ? "true" : undefined}
                      >
                        <span className="nk-lesson__num">{isActive ? "▶" : idx + 1}</span>
                        <span className="nk-lesson__thumb" aria-hidden="true">
                          {item.thumbnail ? (
                            <Image src={item.thumbnail} alt="" fill sizes="96px" style={{ objectFit: "cover" }} />
                          ) : (
                            <svg width="20" height="20" viewBox="0 0 20 20" focusable="false">
                              <path d="M7 5.5v9l7-4.5-7-4.5z" fill="currentColor" />
                            </svg>
                          )}
                        </span>
                        <span className="nk-lesson__text">
                          <span className="nk-lesson__title">{item.title}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </>
      ) : (
        /* Regular video or article — full height iframe */
        <div className="nk-viewer__full">
          <iframe
            src={iframeSrc}
            title={resource.title}
            className="nk-viewer__frame"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      )}
    </div>
  );
}

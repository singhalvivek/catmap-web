// ResourceList — the subtopic's lessons as a numbered list, one thumbnail size, opened in the reader
"use client";

import { useState } from "react";
import Image from "next/image";
import type { Resource } from "../../models/resource";
import { getYouTubeThumbnail } from "../../lib/youtubeUtils";

const KIND_LABEL: Record<Resource["type"], string> = {
  VIDEO: "Video",
  ARTICLE: "Article",
  SERIES: "Series",
};

function ResourceThumbnail({ resource }: { resource: Resource }) {
  const [imgError, setImgError] = useState(false);
  const isVideo = resource.type === "VIDEO" || resource.type === "SERIES";
  const ytThumbnail = isVideo && !imgError ? getYouTubeThumbnail(resource.link) : null;

  return (
    <span className="nk-lesson__thumb" aria-hidden="true">
      {ytThumbnail ? (
        <Image
          src={ytThumbnail}
          alt=""
          fill
          sizes="96px"
          style={{ objectFit: "cover" }}
          onError={() => setImgError(true)}
        />
      ) : (
        <svg width="20" height="20" viewBox="0 0 20 20" focusable="false">
          {isVideo ? (
            <path d="M7 5.5v9l7-4.5-7-4.5z" fill="currentColor" />
          ) : (
            <path
              d="M6 3.5h5.5L15 7v9.5H6v-13zM11 3.5V7h4M8.5 10.5h4M8.5 13h4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          )}
        </svg>
      )}
    </span>
  );
}

export default function ResourceList({
  originalResources,
  onOpen,
}: {
  originalResources: Resource[];
  onOpen: (resource: Resource) => void;
}) {
  return (
    <section className="nk-reader__section">
      <h3 className="nk-reader__label">
        Lessons
        {originalResources.length > 0 && (
          <span className="nk-reader__count">{originalResources.length}</span>
        )}
      </h3>

      {originalResources.length === 0 ? (
        <p className="nk-reader__empty">No lessons yet. Suggest one below</p>
      ) : (
        <ol className="nk-lessons">
          {originalResources.map((r, i) => (
            <li key={r.id}>
              <button type="button" onClick={() => onOpen(r)} className="nk-lesson">
                <span className="nk-lesson__num">{i + 1}</span>
                <ResourceThumbnail resource={r} />
                <span className="nk-lesson__text">
                  <span className="nk-lesson__title">
                    {r.type === "SERIES" ? r.instructor ?? "Video series" : r.title}
                  </span>
                  <span className="nk-lesson__meta">
                    {r.type === "SERIES"
                      ? `${KIND_LABEL.SERIES}, ${r.items?.length ?? 0} videos`
                      : KIND_LABEL[r.type]}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

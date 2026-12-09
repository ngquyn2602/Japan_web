"use client";

import React from "react";

interface VideoSource {
  src: string;
  type: string;
}

interface PixelBackgroundMediaProps {
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  videoSources?: VideoSource[];
}

export function PixelBackgroundMedia({
  src,
  naturalWidth,
  naturalHeight,
  videoSources,
}: PixelBackgroundMediaProps) {
  const hasVideo = Boolean(videoSources && videoSources.length > 0);

  return (
    <div className="kl2-bg-layer" aria-hidden="true">
      {hasVideo ? (
        <video
          className="kl2-bg-media"
          autoPlay
          muted
          loop
          playsInline
          poster={src}
        >
          {videoSources!.map((source) => (
            <source key={source.src} src={source.src} type={source.type} />
          ))}
        </video>
      ) : (
        <img
          src={src}
          width={naturalWidth}
          height={naturalHeight}
          alt=""
          decoding="async"
          className="kl2-bg-media"
        />
      )}
    </div>
  );
}

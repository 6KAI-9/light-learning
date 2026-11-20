// Pictures for profiles and answers. Old IDs live in /pictures, the v3 avatars in /img/avatars (UI-3).
import { useState } from 'react';

export function pictureUrl(id: string): string {
  return id.startsWith('av_') ? `/img/avatars/${id}.svg` : `/pictures/${id}.svg`;
}

/** A drawing that stands for the student or an answer. The words next to it carry the meaning, so it is hidden from screen readers. */
export function Picture({ id, size = 72 }: { id: string | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (!id || failed) {
    return (
      <svg className="ll-picture ll-picture--fallback" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <rect width="48" height="48" rx="10" className="ll-picture__bg" />
        <path d="M24 10l14 14-14 14-14-14z" className="ll-picture__mark" />
        <path d="M24 18l6 6-6 6-6-6z" className="ll-picture__core" />
      </svg>
    );
  }
  return (
    <img
      className="ll-picture"
      src={pictureUrl(id)}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      onError={() => setFailed(true)}
    />
  );
}

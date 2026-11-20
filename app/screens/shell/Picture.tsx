// Pictures for profiles and answers. Old IDs live in /pictures, the people avatars in /img/avatars (UI-3, ADR-0038).
import { useState } from 'react';

/** The first v3 avatar set (av_*) became the Notionists set; profiles saved with an old ID show its stand-in. */
const LEGACY_AVATARS: Record<string, string> = {
  av_girl_plait: 'nt_sita',
  av_boy_short: 'nt_sunita',
  av_girl_glasses: 'nt_anjali',
  av_boy_glasses: 'nt_gopal',
  av_girl_headscarf: 'nt_priya',
  av_boy_turban: 'nt_vikram',
  av_girl_hearing_aid: 'nt_divya',
  av_boy_hearing_aid: 'nt_ravi',
  av_girl_wheelchair: 'nt_meena',
  av_boy_wheelchair: 'nt_kiran',
  av_girl_curly: 'nt_padma',
  av_boy_cap: 'nt_suresh',
  av_girl_longhair: 'nt_asha',
  av_boy_curly: 'nt_teja',
};

export function pictureUrl(id: string): string {
  const mapped = LEGACY_AVATARS[id] ?? id;
  return mapped.startsWith('nt_') ? `/img/avatars/${mapped}.svg` : `/pictures/${mapped}.svg`;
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

// The student's photo while a screen is open: read from the vault, shown from memory, never written anywhere readable (PROF-1).
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { photoMime } from './photo';

export function usePhoto() {
  const { readPhoto, savePhoto, deletePhoto, session } = useApp();
  const [url, setUrl] = useState<string | null>(null);
  const current = useRef<string | null>(null);
  const show = (bytes: Uint8Array | null) => {
    if (current.current) URL.revokeObjectURL(current.current);
    current.current = bytes ? URL.createObjectURL(new Blob([Uint8Array.from(bytes)], { type: photoMime(bytes) })) : null;
    setUrl(current.current);
  };
  useEffect(() => {
    let active = true;
    void readPhoto().then((bytes) => active && show(bytes));
    return () => {
      active = false;
      if (current.current) URL.revokeObjectURL(current.current);
    };
    // The photo belongs to the unlocked profile.
  }, [session?.profile.profile_id]);
  return {
    url,
    async save(bytes: Uint8Array) {
      await savePhoto(bytes);
      show(bytes);
    },
    async remove() {
      await deletePhoto();
      show(null);
    },
  };
}

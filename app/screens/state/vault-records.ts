// The student's recorded name and photo: each its own encrypted record next to the profile, opened with the PIN's key (PRO-3, PROF-1).
import { useCallback, type RefObject } from 'react';
import { openNameClip, openPhoto, sealNameClip, sealPhoto, type VaultSession } from '../../core';
import type { AppStorage } from '../../providers/storage';
import { packNameClip, unpackNameClip, type NameClip } from './name-clip';

export function useVaultRecords(storage: AppStorage, vault: RefObject<VaultSession | null>) {
  const readNameClip = useCallback(async (): Promise<NameClip | null> => {
    const key = vault.current;
    if (!key) return null;
    const record = await storage.readNameClip(key.profile_id);
    const packed = record ? await openNameClip(key, record) : null;
    return packed ? unpackNameClip(packed) : null;
  }, [storage, vault]);

  const saveNameClip = useCallback(
    async (clip: NameClip) => {
      const key = vault.current;
      if (key) await storage.saveNameClip(key.profile_id, await sealNameClip(key, packNameClip(clip)));
    },
    [storage, vault],
  );

  const deleteNameClip = useCallback(async () => {
    const key = vault.current;
    if (key) await storage.deleteNameClip(key.profile_id);
  }, [storage, vault]);

  const readPhoto = useCallback(async (): Promise<Uint8Array | null> => {
    const key = vault.current;
    if (!key) return null;
    const record = await storage.readPhoto(key.profile_id);
    return record ? openPhoto(key, record) : null;
  }, [storage, vault]);

  const savePhoto = useCallback(
    async (bytes: Uint8Array) => {
      const key = vault.current;
      if (key) await storage.savePhoto(key.profile_id, await sealPhoto(key, bytes));
    },
    [storage, vault],
  );

  const deletePhoto = useCallback(async () => {
    const key = vault.current;
    if (key) await storage.deletePhoto(key.profile_id);
  }, [storage, vault]);

  return { readNameClip, saveNameClip, deleteNameClip, readPhoto, savePhoto, deletePhoto };
}

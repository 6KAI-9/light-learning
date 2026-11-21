// The pack provider interface: finds, downloads and reads data and language packs
// (CONTRACTS §3, §4, §4.5). Screens never fetch a pack themselves.

export interface DataPackEntry {
  pack_id: string;
  district: string;
  /** The state's code, such as `andhra_pradesh` (ADR-0042). Absent in older indexes. */
  state?: string;
  version: number;
  content_hash: string;
  fixture?: boolean;
}

export interface LanguagePackEntry {
  pack_id: string;
  language: string;
  version: number;
  native_name: string;
  speech_lang: string;
  name_spoken: string;
  bundled: boolean;
  review_status: 'reviewed' | 'machine_translated';
  data_packs: string[];
  content_hash: string;
  fixture?: boolean;
}

export interface PackIndex {
  schema_version: number;
  data_packs: DataPackEntry[];
  language_packs: LanguagePackEntry[];
}

export interface PackFile {
  path: string;
  bytes: number;
  sha256: string;
}

export interface PackManifest {
  pack_id: string;
  content_hash: string;
  files: PackFile[];
}

export type PackFetchState = 'downloading' | 'ready' | 'failed';

export interface PackProgress {
  packId: string;
  state: PackFetchState;
  doneFiles: number;
  totalFiles: number;
  /** Files actually downloaded in this run. Files already stored are not counted. */
  downloadedFiles: number;
}

export interface EnsureOptions {
  /** Store only the files this accepts. The default is every file. */
  include?: (file: PackFile) => boolean;
}

/** Audio clips are the large part of a pack. Everything else is needed before a screen can show words. */
export const isAudioFile = (file: PackFile): boolean => /\.(wav|mp3|ogg|opus|m4a|aac)$/i.test(file.path);

export interface PackStore {
  /** The newest index when online, otherwise the last one seen on this phone. */
  loadIndex(): Promise<PackIndex>;
  /** Stores every file of a pack, one by one, skipping files already stored. */
  ensurePack(
    packId: string,
    contentHash: string,
    onProgress?: (progress: PackProgress) => void,
    options?: EnsureOptions,
  ): Promise<PackProgress>;
  /** Reads a stored JSON file. Rejects if that file is not on the phone. */
  readJson<T>(packId: string, path: string): Promise<T>;
  /** The frozen release record (CONTRACTS §3.2), or null when there is none on the server or the phone. */
  readRelease(): Promise<ReleaseRecord | null>;
}

export interface ReleaseRecord {
  /** The app version this release was built for. Missing in older or fixture releases. */
  app_version?: string;
  data_pack: { pack_id: string; content_hash: string };
  language_packs: { pack_id: string; content_hash: string }[];
  fixture?: boolean;
}

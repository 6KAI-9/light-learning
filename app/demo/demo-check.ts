// Demo mode starts only on the frozen release, and refuses anything else (DEM-1, VOI-4, CONTRACTS §3.2, §7.1).
export interface ReleaseFile {
  data_pack: { pack_id: string; content_hash: string };
  language_packs: { pack_id: string; content_hash: string }[];
  fixture?: boolean;
}

export interface PackFacts {
  pack_id: string;
  content_hash: string;
  has_placeholders?: boolean;
  fixture?: boolean;
}

export type DemoProblem =
  | { kind: 'fixture_pack'; pack_id: string }
  | { kind: 'placeholder'; pack_id: string }
  | { kind: 'not_the_release'; pack_id: string };

export interface DemoCheckInput {
  release: ReleaseFile | null;
  dataPack: PackFacts;
  languagePacks: PackFacts[];
}

/** An empty list means demo mode may start. */
export function checkDemoStart(input: DemoCheckInput): DemoProblem[] {
  const problems: DemoProblem[] = [];
  const { release } = input;
  const packs = [input.dataPack, ...input.languagePacks];
  for (const pack of packs) {
    if (pack.fixture) problems.push({ kind: 'fixture_pack', pack_id: pack.pack_id });
    if (pack.has_placeholders) problems.push({ kind: 'placeholder', pack_id: pack.pack_id });
  }
  const frozen = new Map<string, string>();
  if (release) {
    frozen.set(release.data_pack.pack_id, release.data_pack.content_hash);
    for (const pack of release.language_packs) frozen.set(pack.pack_id, pack.content_hash);
  }
  for (const pack of packs) {
    if (!release || release.fixture || frozen.get(pack.pack_id) !== pack.content_hash) {
      problems.push({ kind: 'not_the_release', pack_id: pack.pack_id });
    }
  }
  return problems;
}

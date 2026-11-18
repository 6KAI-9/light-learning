import { describe, expect, test } from 'vitest';
import { checkDemoStart, type ReleaseFile } from './demo-check';
import { demoStudents, type PackPersona } from './personas';

const release: ReleaseFile = {
  data_pack: { pack_id: 'guntur-v1', content_hash: 'aaa' },
  language_packs: [
    { pack_id: 'lang-en-v1', content_hash: 'bbb' },
    { pack_id: 'lang-hi-v1', content_hash: 'ccc' },
  ],
};
const good = {
  release,
  dataPack: { pack_id: 'guntur-v1', content_hash: 'aaa' },
  languagePacks: [
    { pack_id: 'lang-en-v1', content_hash: 'bbb' },
    { pack_id: 'lang-hi-v1', content_hash: 'ccc' },
  ],
};

describe('demo mode start check (DEM-1, VOI-4)', () => {
  test('[row 27] starts on the frozen release', () => {
    expect(checkDemoStart(good)).toEqual([]);
  });
  test('[row 27] refuses a fixture pack', () => {
    const problems = checkDemoStart({ ...good, dataPack: { ...good.dataPack, fixture: true } });
    expect(problems).toContainEqual({ kind: 'fixture_pack', pack_id: 'guntur-v1' });
  });
  test('[row 27] refuses a placeholder in any pack', () => {
    const problems = checkDemoStart({ ...good, languagePacks: [{ ...good.languagePacks[0]!, has_placeholders: true }, good.languagePacks[1]!] });
    expect(problems).toEqual([{ kind: 'placeholder', pack_id: 'lang-en-v1' }]);
  });
  test('[row 27] refuses a pack that does not match release.json, or no release.json at all', () => {
    expect(checkDemoStart({ ...good, dataPack: { pack_id: 'guntur-v1', content_hash: 'zzz' } })).toEqual([
      { kind: 'not_the_release', pack_id: 'guntur-v1' },
    ]);
    expect(checkDemoStart({ ...good, release: null }).map((p) => p.kind)).toEqual(['not_the_release', 'not_the_release', 'not_the_release']);
  });
  test('[row 27] refuses a release marked as a fixture release', () => {
    expect(checkDemoStart({ ...good, release: { ...release, fixture: true } }).length).toBeGreaterThan(0);
  });
});

const persona = (id: string, demo: boolean | string): PackPersona => ({
  persona_id: id,
  first_name: id,
  is_demo: demo,
  answers: { f_gender: { state: 'answered', value: 'female' } },
});

describe('demo students', () => {
  test('[row 27] takes the first two personas marked demo, with their answers and the district', () => {
    const students = demoStudents([persona('x', false), persona('lakshmi', 'yes'), persona('ravi', true), persona('third', true)], 'guntur');
    expect(students?.map((s) => s.first_name)).toEqual(['lakshmi', 'ravi']);
    expect(students?.[0]?.state.input.answers.f_district).toEqual({ state: 'answered', value: 'guntur' });
    expect(students?.[0]?.state.input.answers.f_gender).toEqual({ state: 'answered', value: 'female' });
  });
  test('[row 27] fewer than two demo personas means demo mode cannot start', () => {
    expect(demoStudents([persona('only', true)], 'guntur')).toBeNull();
  });
  test('[row 27] a fresh state has no outbox or consent, so a reset starts clean', () => {
    const [first] = demoStudents([persona('a', true), persona('b', true)], 'guntur') ?? [];
    expect(first?.state.outbox).toBeUndefined();
    expect(first?.state.consent).toBeUndefined();
  });
});

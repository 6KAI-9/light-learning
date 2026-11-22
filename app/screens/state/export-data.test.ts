// Row 66, unit half: what "Download my data" contains. Expected values are written out by hand from the state built in the test.
import { describe, expect, test } from 'vitest';
import type { LoadedPack } from './content';
import { buildExport, EXPORT_NOTE } from './export-data';
import { createProfileState, setApplied, setDocumentHeld, setHeard } from './profile-state';

const pack = { opportunities: [{ opportunity_id: 'a', documents: [{ document_id: 'doc_income' }, { document_id: 'doc_photo' }] }, { opportunity_id: 'b', documents: [{ document_id: 'doc_income' }] }] } as unknown as LoadedPack;
const NOW = '2026-11-23T11:00:00+05:30';

function student() {
  let state = createProfileState('fixture_district_one', { birth: '2009-03', stage: 'class_12' });
  state = setDocumentHeld(state, 'doc_income', true, NOW);
  state = setDocumentHeld(state, 'doc_photo', false, NOW);
  state = setApplied(state, 'a', true, NOW);
  state = setHeard(state, 'b', false, NOW);
  return { ...state, consent: { level: 'basic', granted_by: 'student', at: NOW } as never, outbox: [{ event_id: 'e1' }] as never, last_seq: 7 };
}

describe('[row 66] the export', () => {
  const data = buildExport({ first_name: 'Asha', picture: 'avatar_sun' }, student(), pack, NOW);

  test('[row 66] carries the profile, every answer, the document status, the tracker and the consent', () => {
    expect(data.profile).toEqual({ first_name: 'Asha', picture: 'avatar_sun', details: null });
    expect(data.answers).toEqual([
      { field_id: 'doc_income', state: 'answered', value: true },
      { field_id: 'doc_photo', state: 'answered', value: false },
      { field_id: 'f_birth_month', state: 'answered', value: '2009-03' },
      { field_id: 'f_district', state: 'answered', value: 'fixture_district_one' },
      { field_id: 'f_education_stage', state: 'answered', value: 'class_12' },
    ]);
    expect(data.documents).toEqual([
      { document_id: 'doc_income', have: 'yes' },
      { document_id: 'doc_photo', have: 'no' },
    ]);
    expect(data.tracker).toEqual({ applied_opportunity_ids: ['a'], heard_of_before: { b: false } });
    expect(data.consent).toMatchObject({ level: 'basic' });
    expect(data.exported_at).toBe(NOW);
  });

  test('[row 66] says the file is not protected by the PIN, and leaves out what only runs the app', () => {
    expect(data.note).toBe(EXPORT_NOTE);
    const text = JSON.stringify(data);
    for (const hidden of ['outbox', 'event_id', 'last_seq', 'gap_tracker', 'sync_errors', 'pin', 'sealed']) expect(text).not.toContain(hidden);
  });

  test('[row 66] is plain JSON that reads back the same, and works without a pack', () => {
    expect(JSON.parse(JSON.stringify(data))).toEqual(data);
    expect(buildExport({ first_name: 'Asha', picture: 'avatar_sun' }, student(), null, NOW).documents).toEqual([]);
  });
});

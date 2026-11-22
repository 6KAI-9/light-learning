// Row 61, unit half: the document wallet and its "biggest unlock". Expected values are worked by hand from the core fixture pack and
// Asha's answers (docs/TEST_PLAN.md section 7.2): her only Near match with a document gap is B, whose gap is doc_fixture_plain
// (she answered "no" to it), and no other document gap exists. Holding it makes B Eligible and changes nothing else.
// The property half, across every persona of every pack, is tests/acceptance/doc-wallet.test.ts.
import { describe, expect, test } from 'vitest';
import { DEMO_NOW, evaluateOpportunities } from '../../core';
import { ashaProfile, fixturePack } from '../../core/testing/fixture-pack';
import { buildWallet, haveOf, withDocument } from './doc-wallet';
import { createProfileState, documentHeld, setDocumentHeld } from './profile-state';

const pack = fixturePack();

describe('[row 61] biggest unlock', () => {
  test('[row 61] for Asha it is the plain document, and it unlocks B only', () => {
    expect(buildWallet(ashaProfile(), pack, DEMO_NOW).biggestUnlock).toEqual({ document_id: 'doc_fixture_plain', count: 1, opportunity_ids: ['opp_fixture_b'] });
  });

  test('[row 61] the count equals what a fresh engine run returns with that document set to "have"', () => {
    const before = evaluateOpportunities(ashaProfile(), pack, DEMO_NOW);
    const unlock = buildWallet(ashaProfile(), pack, DEMO_NOW).biggestUnlock!;
    const fresh = evaluateOpportunities(withDocument(ashaProfile(), unlock.document_id), pack, DEMO_NOW);
    expect(fresh.counts.eligible - before.counts.eligible).toBe(unlock.count);
  });

  test('[row 61] a profile with the document already held has no card', () => {
    expect(buildWallet(withDocument(ashaProfile(), 'doc_fixture_plain'), pack, DEMO_NOW).biggestUnlock).toBeNull();
  });

  test('[row 61] building the wallet does not change the stored answers', () => {
    const input = ashaProfile();
    const before = JSON.stringify(input);
    buildWallet(input, pack, DEMO_NOW);
    expect(JSON.stringify(input)).toBe(before);
  });
});

describe('[row 61] the wallet', () => {
  test('[row 61] lists the documents of the Eligible and Near matches, once each, in pack order, with who needs them', () => {
    const wallet = buildWallet(ashaProfile(), pack, DEMO_NOW);
    expect(wallet.documents.map((item) => [item.document_id, item.needed_by])).toEqual([
      ['doc_fixture_plain', ['opp_fixture_b']],
      ['doc_fixture_income', ['opp_fixture_l']],
    ]);
  });

  test('[row 61] "no" is a refusal, "yes" is a have, and no answer is unknown', () => {
    const wallet = buildWallet(ashaProfile(), pack, DEMO_NOW);
    expect(wallet.documents.find((item) => item.document_id === 'doc_fixture_plain')?.have).toBe('no');
    expect(wallet.documents.find((item) => item.document_id === 'doc_fixture_income')?.have).toBe('unknown');
    expect(haveOf(withDocument(ashaProfile(), 'doc_fixture_plain'), 'doc_fixture_plain')).toBe('yes');
  });

  test('[row 61] a tick on the checklist and the wallet agree, because both are the one stored answer', () => {
    const start = { ...createProfileState('fixture_district_one'), input: ashaProfile() };
    const ticked = setDocumentHeld(start, 'doc_fixture_plain', true, DEMO_NOW);
    expect(documentHeld(ticked, 'doc_fixture_plain')).toBe(true);
    expect(buildWallet(ticked.input, pack, DEMO_NOW).documents.find((item) => item.document_id === 'doc_fixture_plain')?.have).toBe('yes');
    const unticked = setDocumentHeld(ticked, 'doc_fixture_plain', false, DEMO_NOW);
    expect(buildWallet(unticked.input, pack, DEMO_NOW).documents.find((item) => item.document_id === 'doc_fixture_plain')?.have).toBe('no');
  });
});

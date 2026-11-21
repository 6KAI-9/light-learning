#!/usr/bin/env node
// Writes every fixture under tests/fixtures (CONTRACTS §7). Fake data, never shipped.
//
//   node tests/fixtures/src/generate.mjs [output-dir]
//
// The source tables are in this folder; the output is committed so that teammates can read it.
// packs/    the district and language packs, served at /packs/ in end-to-end tests
// variants/ packs that are deliberately wrong (a placeholder item, row 21)
// sheets/   the data sheet as CSV: base/ is valid, variants/ holds one overlay per §2.3 rule
// pictures/ fake SVG drawings, one per picture_id in the question banks (ADR-0022)
// cases/    hand-worked tables: operators, wait months, ranking, an interview walk
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO_CLOCK, DISTRICT_ONE, DISTRICT_TWO, PACK_ONE, PACK_TWO, contentHash, fileList, json } from './common.mjs';
import { INTERVIEW_WALK, OPERATOR_CASES, RANKING_CASES, WAIT_MONTHS_CASES } from './cases.mjs';
import { LANGUAGE_CODES, buildLanguagePack } from './language.mjs';
import { SECOND_DISTRICT_SPECS, SPECS, buildOpportunity } from './opportunities.mjs';
import { PERSONAS, SECOND_DISTRICT_PERSONAS, buildPersona } from './personas.mjs';
import { STATE_ONE, STATE_TWO, faqRecords, linkRecords } from './portal.mjs';
import { QUESTIONS, SECOND_DISTRICT_QUESTIONS } from './questions.mjs';
import { COLUMNS, buildTabs, buildVariants, toCsv } from './sheets.mjs';

const OUTPUTS = ['packs', 'variants', 'sheets', 'cases', 'pictures'];
const STAGES = ['class_9_10', 'class_11_12', 'iti_polytechnic', 'degree'];

function buildDataPack(pack_id, district, state, specs, questions, personas) {
  const opportunities = specs.map((spec) => buildOpportunity(spec, questions));
  return { pack_id, district, state, opportunities, questions, personas: personas.map((p) => buildPersona(p)) };
}

function writeFiles(root, contents) {
  for (const [relative, body] of Object.entries(contents)) {
    const target = path.join(root, relative);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, body);
  }
}

function dataPackFiles(pack) {
  const body = {
    'opportunities.json': json({ opportunities: pack.opportunities }),
    'questions.json': json({ questions: pack.questions }),
    'personas.json': json({ personas: pack.personas }),
    // ADR-0042: NAV-2 and NAV-3. Both districts carry the same files; the state links name the second district's state.
    'links.json': json(linkRecords()),
    'faq.json': json(faqRecords()),
  };
  const files = fileList(body);
  const manifest = {
    schema_version: 1,
    pack_id: pack.pack_id,
    district: pack.district,
    version: 1,
    state: pack.state,
    content_hash: contentHash(files),
    files,
    opportunity_count: pack.opportunities.length,
    sensitive_count: pack.opportunities.filter((o) => o.sensitive).length,
    stage_coverage: Object.fromEntries(
      STAGES.map((stage) => [stage, pack.opportunities.filter((o) => o.stages.includes(stage)).length]),
    ),
    excluded: [],
    demo_clock: DEMO_CLOCK,
    has_placeholders: false,
    placeholder_items: [],
    fixture: true,
  };
  return { manifest, contents: { ...body, 'manifest.json': json(manifest) } };
}

function languagePackFiles(built, change = (item) => item, extra = {}) {
  const body = {};
  for (const [name, value] of Object.entries(built.files)) {
    body[name] = json({ items: value.items.map(change) });
  }
  Object.assign(body, built.audio);
  const files = fileList(body);
  const manifest = { ...built.manifest, ...extra, content_hash: contentHash(files), files };
  return { manifest, contents: { ...body, 'manifest.json': json(manifest) } };
}

function indexEntry(manifest, items) {
  // CONTRACTS §3: the full spoken_text of the pack's name item.
  const name_spoken = items.find((item) => item.key === manifest.name_item).speech.spoken_text;
  return {
    pack_id: manifest.pack_id,
    language: manifest.language,
    version: manifest.version,
    native_name: manifest.native_name,
    speech_lang: manifest.speech_lang,
    name_spoken,
    bundled: manifest.bundled,
    review_status: manifest.review_status,
    data_packs: manifest.data_packs,
    content_hash: manifest.content_hash,
    fixture: true,
  };
}

/** A plain labelled square. Obviously fake, so nobody mistakes it for a real drawing. */
function fixturePicture(id) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" role="img" aria-label="${id}">
  <rect width="96" height="96" rx="12" fill="#e8eef7" stroke="#1f3a5f" stroke-width="3"/>
  <text x="48" y="52" font-size="10" text-anchor="middle" fill="#1f3a5f">FIXTURE</text>
</svg>
`;
}

function generate(outDir) {
  for (const name of OUTPUTS) rmSync(path.join(outDir, name), { recursive: true, force: true });

  const one = buildDataPack(PACK_ONE, DISTRICT_ONE, STATE_ONE, SPECS, QUESTIONS, PERSONAS);
  const two = buildDataPack(PACK_TWO, DISTRICT_TWO, STATE_TWO, SECOND_DISTRICT_SPECS, SECOND_DISTRICT_QUESTIONS, SECOND_DISTRICT_PERSONAS);
  const dataPacks = [one, two].map((pack) => ({ pack, ...dataPackFiles(pack) }));
  for (const { pack, contents } of dataPacks) writeFiles(path.join(outDir, 'packs', pack.pack_id), contents);

  const languagePacks = LANGUAGE_CODES.map((code) => {
    const built = buildLanguagePack(code, [one, two]);
    return { code, built, ...languagePackFiles(built) };
  });
  for (const { manifest, contents } of languagePacks) writeFiles(path.join(outDir, 'packs', manifest.pack_id), contents);

  const index = {
    schema_version: 1,
    data_packs: dataPacks.map(({ manifest }) => ({
      pack_id: manifest.pack_id,
      district: manifest.district,
      version: manifest.version,
      state: manifest.state,
      content_hash: manifest.content_hash,
      fixture: true,
    })),
    language_packs: languagePacks.map(({ built, manifest }) => indexEntry(manifest, built.all)),
  };
  const shipped = languagePacks.filter(({ manifest }) => manifest.bundled);
  const release = {
    schema_version: 1,
    // ADR-0029: the version the release was cut for, read from package.json so it cannot drift.
    app_version: JSON.parse(readFileSync('package.json', 'utf8')).version,
    data_pack: { pack_id: PACK_ONE, content_hash: dataPacks[0].manifest.content_hash },
    language_packs: shipped.map(({ manifest }) => ({ pack_id: manifest.pack_id, content_hash: manifest.content_hash })),
    fixture: true,
  };
  writeFiles(path.join(outDir, 'packs'), { 'index.json': json(index), 'release.json': json(release) });

  // Row 21: the English pack again, with one placeholder item in it.
  const english = languagePacks.find(({ code }) => code === 'en');
  const placeholderKey = 'ui.next';
  const placeholder = languagePackFiles(
    english.built,
    (item) => (item.key === placeholderKey ? { ...item, placeholder: true } : item),
    { has_placeholders: true, placeholder_items: [placeholderKey] },
  );
  writeFiles(path.join(outDir, 'variants', 'placeholder', english.manifest.pack_id), placeholder.contents);

  const baseTabs = buildTabs(one);
  const sheetFiles = {};
  for (const tab of Object.keys(COLUMNS)) sheetFiles[`base/${tab}.csv`] = toCsv(tab, baseTabs[tab]);
  const variants = buildVariants(baseTabs);
  for (const variant of variants) {
    for (const [tab, rows] of Object.entries(variant.overlay)) {
      sheetFiles[`variants/${variant.id}/${tab}.csv`] = toCsv(tab, rows);
    }
  }
  sheetFiles['variants.json'] = json({
    usage: 'Copy sheets/base, then copy variants/<id>/*.csv over it, and run the pack build.',
    variants: variants.map(({ id, expect, overlay }) => ({ id, changed_tabs: Object.keys(overlay), expect })),
  });
  writeFiles(path.join(outDir, 'sheets'), sheetFiles);

  const pictureIds = new Set(
    [...one.questions, ...two.questions].flatMap((q) => [q.picture_id, ...q.options.map((o) => o.picture_id)]),
  );
  writeFiles(
    path.join(outDir, 'pictures'),
    Object.fromEntries([...pictureIds].filter(Boolean).sort().map((id) => [`${id}.svg`, fixturePicture(id)])),
  );

  writeFiles(path.join(outDir, 'cases'), {
    'operators.json': json({ today: '2026-11-23', rules: OPERATOR_CASES }),
    'wait-months.json': json({ now: DEMO_CLOCK, cases: WAIT_MONTHS_CASES }),
    'ranking.json': json({ now: DEMO_CLOCK, cases: RANKING_CASES }),
    'interview-walk.json': json({ now: DEMO_CLOCK, ...INTERVIEW_WALK }),
  });
}

const here = path.dirname(fileURLToPath(import.meta.url));
generate(path.resolve(process.argv[2] ?? path.join(here, '..')));

// Every number the deck shows, read from the files the app and the tests produce.
// CLAUDE.md: "Never type a number into the README, deck or video script by hand
// if the app or the tests produce it." Each fact carries the file and field it
// came from, so `docs/deck/DATA_POINTS.md` can be checked by hand against them.
import fs from 'node:fs';
import path from 'node:path';

const readJson = (root, rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const exists = (root, rel) => fs.existsSync(path.join(root, rel));

function fact(value, display, source, field, caveat = null) {
  return { value, display, source, field, caveat };
}

export function loadFacts(root) {
  const tests = readJson(root, 'metrics/tests.json');
  const perf = readJson(root, 'metrics/perf.json');
  const langs = readJson(root, 'metrics/languages.json');
  const release = readJson(root, 'data/packs/release.json');
  const packId = release.data_pack.pack_id;
  const manifest = readJson(root, `data/packs/${packId}/manifest.json`);
  const opps = readJson(root, `data/packs/${packId}/opportunities.json`).opportunities;

  const must = tests.by_tier.MUST;
  const should = tests.by_tier.SHOULD;
  const withSource = opps.filter((o) => o.source?.url && o.source?.quote).length;
  const byType = {};
  for (const o of opps) byType[o.type] = (byType[o.type] ?? 0) + 1;
  const oppFile = `data/packs/${packId}/opportunities.json`;

  const packs = langs.languages.filter((l) => !l.fixture);
  const reviewed = packs.filter((l) => l.review_status === 'reviewed');
  const langNames = { en: 'English', hi: 'Hindi', te: 'Telugu' };

  const kb = (b) => `${(b / 1000).toFixed(1).replace(/\.0$/, '')} kB`;
  const f = {
    packId,
    district: manifest.district,
    opportunities: fact(manifest.opportunity_count, String(manifest.opportunity_count),
      `data/packs/${packId}/manifest.json`, 'opportunity_count'),
    withSource: fact(withSource, `${withSource} of ${opps.length}`, oppFile,
      'opportunities[].source.url + source.quote, counted'),
    sensitive: fact(manifest.sensitive_count, `${manifest.sensitive_count} of ${manifest.opportunity_count}`,
      `data/packs/${packId}/manifest.json`, 'sensitive_count'),
    scholarships: fact(byType.scholarship ?? 0, String(byType.scholarship ?? 0), oppFile,
      'opportunities[].type == "scholarship", counted'),
    exams: fact(byType.entrance_exam ?? 0, String(byType.entrance_exam ?? 0), oppFile,
      'opportunities[].type == "entrance_exam", counted'),
    mustRows: fact(must.green, `${must.green}/${must.total}`, 'metrics/tests.json', 'by_tier.MUST.green / total'),
    shouldRows: fact(should.green, `${should.green}/${should.total}`, 'metrics/tests.json', 'by_tier.SHOULD.green / total'),
    testsSeen: fact(tests.tests_seen, tests.tests_seen.toLocaleString('en-IN'), 'metrics/tests.json', 'tests_seen'),
    appSize: fact(perf.app_size.gzip_bytes, kb(perf.app_size.gzip_bytes), 'metrics/perf.json', 'app_size.gzip_bytes'),
    appBudget: fact(perf.app_size.budget_bytes, kb(perf.app_size.budget_bytes), 'metrics/perf.json', 'app_size.budget_bytes'),
    engineMs: fact(perf.engine.max_ms, `${perf.engine.max_ms} ms`, 'metrics/perf.json', 'engine.max_ms',
      perf.engine.measured_on),
    engineBudget: fact(perf.engine.budget_ms, `${perf.engine.budget_ms} ms`, 'metrics/perf.json', 'engine.budget_ms'),
    coldOpenMs: fact(perf.cold_open.ms, `${perf.cold_open.ms} ms`, 'metrics/perf.json', 'cold_open.ms',
      perf.cold_open.measured_on),
    cpuSlowdown: fact(perf.cold_open.cpu_slowdown, `${perf.cold_open.cpu_slowdown}×`, 'metrics/perf.json', 'cold_open.cpu_slowdown'),
    coldOpenLimit: fact(perf.cold_open.limit_ms, `${perf.cold_open.limit_ms / 1000} s`, 'metrics/perf.json', 'cold_open.limit_ms'),
    languages: fact(packs.length, packs.map((l) => langNames[l.language] ?? l.language).join(' + '),
      'metrics/languages.json', 'languages[] where fixture == false'),
    langItems: fact(packs[0]?.totals.total ?? 0, String(packs[0]?.totals.total ?? 0),
      'metrics/languages.json', 'languages[0].totals.total'),
    langReviewed: fact(reviewed.length, `${reviewed.length} of ${packs.length}`,
      'metrics/languages.json', 'languages[].review_status == "reviewed", counted'),
    telugu: packs.some((l) => l.language === 'te'),
    fieldTest: exists(root, 'metrics/field-test.json') ? readJson(root, 'metrics/field-test.json') : null,
    discovery: exists(root, 'metrics/discovery.json') ? readJson(root, 'metrics/discovery.json') : null,
  };

  // One rule, shown verbatim with its official source (ENG-5: never translated).
  const rule = opps.find((o) => o.opportunity_id === 'opp_pragati_diploma') ?? opps[0];
  const income = (rule.official_text.match(/Family income[\s\S]*?per annum[^.]*\./) ?? [rule.source.quote])[0];
  f.rule = { name: rule.name_en, quote: income, url: rule.source.url, checked: rule.source.date_checked };
  return f;
}

export function dataPointsTable(f) {
  const rows = [
    ['Opportunities in the pack (quotes machine-checked, ADR-0028)', f.opportunities],
    ['…with an official source URL and quoted sentence', f.withSource],
    ['…of which scholarships', f.scholarships],
    ['…of which entrance exams', f.exams],
    ['…flagged sensitive (synced only with consent)', f.sensitive],
    ['MUST matrix rows green', f.mustRows],
    ['SHOULD matrix rows green', f.shouldRows],
    ['Automated test results in the last rows report', f.testsSeen],
    ['App code, gzip', f.appSize],
    ['App code budget', f.appBudget],
    ['Engine, slowest persona', f.engineMs],
    ['Engine budget', f.engineBudget],
    ['Cold open with the network off', f.coldOpenMs],
    ['Cold open limit', f.coldOpenLimit],
    ['Cold open CPU slowdown', f.cpuSlowdown],
    ['Languages shipped (non-fixture packs)', f.languages],
    ['Items per language pack', f.langItems],
    ['Language packs reviewed', f.langReviewed],
  ];
  return rows.map(([label, x]) => ({ label, ...x }));
}

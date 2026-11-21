// Builds the Round 2 deck (Citi's 8-section template) as an editable .pptx that
// imports into Canva, plus OUTLINE.md (slide-by-slide outline and speaker notes)
// and DATA_POINTS.md (every number with the file and field it came from).
// Run: see docs/DECK.md, "Rebuild the deck".
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { loadFacts, dataPointsTable } from './facts.mjs';
import { slides as makeSlides } from './content.mjs';
import { makeAssets } from './assets.mjs';
import { makeRender, HEX } from './render.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const req = createRequire(import.meta.url);
const PptxGenJS = req('pptxgenjs');
const out = path.join(here, process.argv[2] ?? 'light-learning-round2.pptx');

const THEME = {
  name: 'Light Learning Direction A',
  headFontFace: 'Inter',
  bodyFontFace: 'Inter',
  colors: {
    dk1: HEX.text, lt1: HEX.white, dk2: HEX.primary, lt2: HEX.surface,
    accent1: HEX.primary, accent2: HEX.ok, accent3: HEX.warnText, accent4: HEX.muted,
    accent5: HEX.tint, accent6: HEX.line, hlink: HEX.primary, folHlink: HEX.primaryDark,
  },
};

async function main() {
  const facts = loadFacts(root);
  const deck = makeSlides(facts);
  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_WIDE';
  pres.author = 'Vibe Clauders, VIT-AP University';
  pres.company = 'Vibe Clauders';
  pres.title = 'Light Learning · Citi India Hackathon Round 2';
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };

  pres.defineSlideMaster({ title: 'LL_TITLE', background: { color: HEX.primary } });
  pres.defineSlideMaster({
    title: 'LL_CONTENT',
    background: { color: HEX.white },
    objects: [
      { text: { text: 'Light Learning · Vibe Clauders · VIT-AP University',
        options: { x: 0.6, y: 7.02, w: 4.0, h: 0.3, fontSize: 10, color: HEX.muted, margin: 0, valign: 'top' } } },
      { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.42, w: 12.1, h: 1.15,
        fontSize: 28, bold: true, color: HEX.text, align: 'left', valign: 'top', margin: 0 }, text: '' } },
    ],
    slideNumber: { x: 12.15, y: 7.02, w: 0.55, h: 0.3, fontSize: 10, color: HEX.muted, align: 'right', valign: 'top', margin: 0 },
  });

  const assets = makeAssets(root);
  const R = makeRender(pres, assets);
  let lastKey = null;
  let lastSection = null;
  for (const s of deck) {
    const key = s.section.split(' · ')[0];
    if (key !== lastKey) {
      pres.addSection({ title: s.section });
      lastKey = key;
      lastSection = s.section;
    }
    const slide = pres.addSlide({ masterName: s.layout === 'title' ? 'LL_TITLE' : 'LL_CONTENT', sectionTitle: lastSection });
    await R[s.layout](slide, s);
    slide.addNotes(`[${s.section} · ${s.time}]\n\n${s.notes}`);
  }

  await pres.writeFile({ fileName: out });
  const themeHelper = process.env.PPTX_APPLY_THEME;
  if (themeHelper) await req(themeHelper).applyTheme(out, THEME);
  fs.writeFileSync(path.join(here, 'OUTLINE.md'), outline(deck));
  fs.writeFileSync(path.join(here, 'DATA_POINTS.md'), dataPoints(facts));
  console.log(`wrote ${path.relative(root, out)}, docs/deck/OUTLINE.md, docs/deck/DATA_POINTS.md`);
}

function outline(deck) {
  const head = [
    '# Round 2 deck: slide-by-slide outline and speaker notes',
    '',
    '**Generated** by `docs/deck/build-deck.mjs` from `docs/deck/content.mjs` and the results files. Don\'t edit by hand: edit `content.mjs` and rebuild (see `docs/DECK.md`). Square-bracketed notes are instructions to the team, not script. What goes in the deck is Kaustav\'s call (ROADMAP §1.6).',
    '',
    '| # | Citi section | Slide | Time |',
    '|---|---|---|---|',
    ...deck.map((s, i) => `| ${i + 1} | ${s.section} | ${s.title} | ${s.time} |`),
    '',
  ];
  const body = deck.map((s, i) => {
    const lines = [`## Slide ${i + 1}: ${s.title}`, '', `*Citi section ${s.section} · ${s.time}*`, ''];
    const list = (label, items) => { lines.push(`**${label}**`, '', ...items.map((x) => `- ${x}`), ''); };
    if (s.subtitle) lines.push(s.subtitle, '');
    if (s.meta) list('On the slide', s.meta.map(([k, v]) => `${k}: ${v}`));
    if (s.items) list('Agenda', s.items.map(([k, v]) => `${k} (${v})`));
    if (s.stats) list('Figures', s.stats.map((x) => `**${x.big}**: ${x.label}`));
    if (s.source) lines.push(`*${s.source}*`, '');
    if (s.gap) lines.push(`**The gap:** ${s.gap}`, '');
    if (s.goals) list('Goals', s.goals);
    if (s.approach) list('Approach', s.approach.map(([k, v]) => `${k}: ${v}`));
    if (s.measure) lines.push(`**Success measure:** ${s.measure}. ${s.measureSub}`, '');
    if (s.principle) lines.push(`**Principle:** ${s.principle}. Diagram: build tools → phone (offline) → server (online extras).`, '');
    if (s.screens) list('Screens (from docs/screens/)', s.screens.map(([n, l]) => `${l}: \`docs/screens/${n}-light-360.png\``));
    if (s.stack) list('Tech stack', s.stack.map(([k, v]) => `${k}: ${v}`));
    if (s.rule) lines.push(`**One rule, verbatim (${s.rule.name}):** "${s.rule.quote}" Source: ${s.rule.url}, checked ${s.rule.checked}.`, '');
    if (s.field) lines.push(`**Field:** ${s.field}`, '');
    if (s.steps) list('Demo steps', s.steps.map(([k, v]) => `${k}: ${v}`));
    if (s.risks) list('Risks', s.risks.map(([k, v]) => `${k}: ${v}`));
    if (s.outcomes) lines.push(`**Outcome:** ${s.outcomes}`, '');
    if (s.benefits) list('Benefits', s.benefits.map(([k, v]) => `${k}: ${v}`));
    if (s.model) lines.push(s.model, '');
    if (s.lessons) list('Lessons', s.lessons);
    if (s.next) list('Next', s.next);
    lines.push('**Speaker notes**', '', `> ${s.notes}`, '');
    return lines.join('\n');
  });
  return [...head, ...body].join('\n');
}

function dataPoints(f) {
  const rows = dataPointsTable(f);
  return [
    '# Round 2 deck: data points',
    '',
    '**Generated** by `docs/deck/build-deck.mjs`. Every number the deck shows, with the file and field it was copied from (CLAUDE.md: never type a number the app or the tests produce). Check each by hand against its file before sign-off.',
    '',
    '| Data point | Value | Source file | Field | Caveat |',
    '|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.label} | ${r.display} | \`${r.source}\` | ${r.field} | ${r.caveat ?? ''} |`),
    '',
    `**Field test:** ${f.fieldTest ? '`metrics/field-test.json` present' : '`metrics/field-test.json` does not exist, so the deck makes no field claim (ROADMAP §17)'}.`,
    `**Discovery:** ${f.discovery ? '`metrics/discovery.json` present' : '`metrics/discovery.json` does not exist'}.`,
    '',
    '**Third-party figures** (slide 4) are not ours: ASER 2023 "Beyond Basics", as cited in `docs/PRD.md` §1.',
    '',
  ].join('\n');
}

main().catch((e) => { console.error(e); process.exit(1); });

// Slide renderers in the app's Direction A system (ADR-0038/0039): white and #F4F6F8
// surfaces, deep-blue #0B4EA2 primary, crisp 1 px borders, soft shadows, Lucide icons.
import { TEAM, MENTOR } from './content.mjs';

export const HEX = {
  primary: '0B4EA2', primaryDark: '083D80', text: '1A1F27', muted: '525B67', line: 'E3E7EC',
  surface: 'F4F6F8', tint: 'EAF1FB', white: 'FFFFFF', ok: '1B6B3A', okBg: 'DCF3E4',
  warnBg: 'FFF0C2', warnText: '6B4200', onPrimaryMuted: 'C9DAF3',
};
const shadow = () => ({ type: 'outer', color: '1A1F27', opacity: 0.08, blur: 10, offset: 2, angle: 90 });

export function makeRender(pres, assets) {
  const S = pres.shapes;
  const t = (slide, text, o) => slide.addText(text, { isTextBox: true, margin: 0, color: HEX.text, fontSize: 14, valign: 'top', ...o });
  const card = (slide, x, y, w, h, o = {}) => slide.addShape(S.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: o.r ?? 0.12, fill: { color: o.fill ?? HEX.white },
    line: o.noLine ? { type: 'none' } : { color: o.line ?? HEX.line, width: 0.75 },
    shadow: o.flat ? undefined : shadow(), objectName: o.name,
  });
  const badge = async (slide, name, x, y, d, o = {}) => {
    slide.addShape(S.OVAL, { x, y, w: d, h: d, fill: { color: o.fill ?? HEX.tint }, line: { type: 'none' } });
    const p = d * 0.26;
    slide.addImage({ data: await assets.icon(name, o.color ?? HEX.primary), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p });
  };
  const title = (slide, s) => t(slide, s.title, { placeholder: 'title', align: 'left' });
  const footer = (slide, s) => t(slide, `Section ${s.section}`, { x: 4.6, y: 7.02, w: 4.2, h: 0.3, fontSize: 10, color: HEX.muted, align: 'center' });
  const phone = async (slide, name, x, y, w, maxH) => {
    const shot = await assets.screen(name);
    if (!shot) {
      card(slide, x, y, w, maxH, { fill: HEX.surface, flat: true });
      t(slide, `docs/screens/${name}-light-360.png missing`, { x: x + 0.15, y: y + maxH / 2 - 0.2, w: w - 0.3, h: 0.4, fontSize: 10, color: HEX.muted, align: 'center' });
      return maxH;
    }
    const h = Math.min(maxH, w * shot.ratio);
    const wFit = h / shot.ratio;
    card(slide, x - 0.02, y - 0.02, wFit + 0.04, h + 0.04, { r: 0.2, noLine: true });
    slide.addImage({ data: shot.data, x, y, w: wFit, h, altText: `Light Learning app screen: ${name}` });
    return h;
  };

  const R = {};

  R.title = async (slide, s) => {
    slide.background = { color: HEX.primary };
    slide.addShape(S.ROUNDED_RECTANGLE, { x: 0.7, y: 0.75, w: 0.62, h: 0.62, rectRadius: 0.12, fill: { color: HEX.white }, line: { type: 'none' } });
    slide.addImage({ data: await assets.icon('Lightbulb', HEX.primary), x: 0.81, y: 0.86, w: 0.4, h: 0.4 });
    t(slide, s.title, { x: 0.7, y: 1.6, w: 7.6, h: 1.0, fontSize: 48, bold: true, color: HEX.white });
    t(slide, s.subtitle, { x: 0.7, y: 2.7, w: 7.4, h: 1.3, fontSize: 18, color: HEX.white });
    s.meta.forEach(([k, v], i) => {
      const y = 4.35 + i * 0.72;
      t(slide, k.toUpperCase(), { x: 0.7, y, w: 7.4, h: 0.25, fontSize: 10, bold: true, color: HEX.onPrimaryMuted, charSpacing: 1.5 });
      t(slide, v, { x: 0.7, y: y + 0.26, w: 7.4, h: 0.36, fontSize: 16, bold: true, color: HEX.white });
    });
    t(slide, 'Round 2 · Virtual demo · Mon 23 Nov 2026', { x: 0.7, y: 6.75, w: 7.4, h: 0.3, fontSize: 11, color: HEX.onPrimaryMuted });
    await phone(slide, s.screen, 9.15, 0.7, 2.95, 6.1);
  };

  R.agenda = async (slide, s) => {
    title(slide, s);
    s.items.forEach(([label, time], i) => {
      const col = i < 4 ? 0 : 1;
      const x = 0.6 + col * 6.2;
      const y = 1.75 + (i % 4) * 1.18;
      card(slide, x, y, 5.9, 0.98, { fill: HEX.surface, flat: true, noLine: true });
      slide.addShape(S.OVAL, { x: x + 0.25, y: y + 0.21, w: 0.56, h: 0.56, fill: { color: HEX.primary }, line: { type: 'none' } });
      t(slide, String(i + 1), { x: x + 0.25, y: y + 0.21, w: 0.56, h: 0.56, fontSize: 16, bold: true, color: HEX.white, align: 'center', valign: 'middle' });
      t(slide, label, { x: x + 1.05, y: y + 0.2, w: 3.9, h: 0.58, fontSize: 16, bold: true, valign: 'middle' });
      t(slide, time, { x: x + 4.9, y: y + 0.2, w: 0.8, h: 0.58, fontSize: 13, color: HEX.muted, align: 'right', valign: 'middle' });
    });
    footer(slide, s);
  };

  R.team = async (slide, s) => {
    title(slide, s);
    TEAM.forEach((m, i) => {
      const x = 0.6 + i * 2.45;
      card(slide, x, 1.75, 2.25, 3.25);
      const ini = m.name.split(' ').filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).slice(0, 2).join('');
      slide.addShape(S.OVAL, { x: x + 0.2, y: 1.97, w: 0.86, h: 0.86, fill: { color: HEX.tint }, line: { type: 'none' } });
      t(slide, ini, { x: x + 0.2, y: 1.97, w: 0.86, h: 0.86, fontSize: 20, bold: true, color: HEX.primary, align: 'center', valign: 'middle' });
      t(slide, m.name, { x: x + 0.2, y: 3.0, w: 1.9, h: 0.62, fontSize: 15, bold: true });
      t(slide, m.role, { x: x + 0.2, y: 3.62, w: 1.9, h: 0.45, fontSize: 11, bold: true, color: HEX.primary });
      t(slide, m.line, { x: x + 0.2, y: 4.1, w: 1.9, h: 0.85, fontSize: 11, color: HEX.muted });
    });
    card(slide, 0.6, 5.3, 12.05, 1.35, { fill: HEX.surface, flat: true, noLine: true });
    await badge(slide, 'Award', 0.85, 5.55, 0.85);
    t(slide, MENTOR.role.toUpperCase(), { x: 1.95, y: 5.5, w: 10, h: 0.25, fontSize: 10, bold: true, color: HEX.muted, charSpacing: 1.5 });
    t(slide, MENTOR.name, { x: 1.95, y: 5.77, w: 10, h: 0.45, fontSize: 22, bold: true });
    t(slide, MENTOR.change, { x: 1.95, y: 6.24, w: 10.5, h: 0.3, fontSize: 12, color: HEX.text });
    footer(slide, s);
  };

  R.problem = async (slide, s) => {
    title(slide, s);
    s.stats.forEach((st, i) => {
      const x = 0.6 + i * 4.08;
      card(slide, x, 1.75, 3.88, 2.25);
      t(slide, st.big, { x: x + 0.3, y: 1.98, w: 3.3, h: 0.8, fontSize: 36, bold: true, color: HEX.primary });
      t(slide, st.label, { x: x + 0.3, y: 2.85, w: 3.3, h: 1.0, fontSize: 14 });
    });
    t(slide, s.source, { x: 0.6, y: 4.12, w: 12, h: 0.3, fontSize: 11, color: HEX.muted, italic: true });
    card(slide, 0.6, 4.65, 12.05, 1.95, { fill: HEX.surface, flat: true, noLine: true });
    await badge(slide, 'Route', 0.9, 5.15, 0.9);
    t(slide, 'The gap', { x: 2.1, y: 4.9, w: 10, h: 0.35, fontSize: 15, bold: true, color: HEX.primary });
    t(slide, s.gap, { x: 2.1, y: 5.3, w: 10.2, h: 1.1, fontSize: 16 });
    footer(slide, s);
  };

  R.goals = async (slide, s) => {
    title(slide, s);
    t(slide, 'Goals', { x: 0.6, y: 1.75, w: 3.9, h: 0.35, fontSize: 15, bold: true, color: HEX.primary });
    for (const [i, g] of s.goals.entries()) {
      const y = 2.2 + i * 1.08;
      slide.addImage({ data: await assets.icon('CheckCircle2', HEX.ok), x: 0.6, y: y + 0.03, w: 0.3, h: 0.3 });
      t(slide, g, { x: 1.02, y, w: 3.4, h: 0.95, fontSize: 13 });
    }
    t(slide, 'Approach', { x: 4.75, y: 1.75, w: 4.2, h: 0.35, fontSize: 15, bold: true, color: HEX.primary });
    s.approach.forEach(([k, v], i) => {
      const y = 2.2 + i * 1.08;
      card(slide, 4.75, y, 4.25, 0.95, { flat: true });
      t(slide, String(i + 1), { x: 4.92, y: y + 0.18, w: 0.4, h: 0.55, fontSize: 22, bold: true, color: HEX.primary });
      t(slide, k, { x: 5.38, y: y + 0.1, w: 3.5, h: 0.3, fontSize: 13, bold: true });
      t(slide, v, { x: 5.38, y: y + 0.4, w: 3.5, h: 0.5, fontSize: 11, color: HEX.muted });
    });
    card(slide, 9.25, 1.75, 3.4, 4.75, { fill: HEX.primary, noLine: true });
    await badge(slide, 'Target', 9.55, 2.05, 0.8, { fill: HEX.white });
    t(slide, 'SUCCESS MEASURE', { x: 9.55, y: 3.1, w: 2.9, h: 0.3, fontSize: 10, bold: true, color: HEX.onPrimaryMuted, charSpacing: 1.5 });
    t(slide, s.measure, { x: 9.55, y: 3.45, w: 2.9, h: 1.1, fontSize: 30, bold: true, color: HEX.white });
    t(slide, s.measureSub, { x: 9.55, y: 4.65, w: 2.85, h: 1.5, fontSize: 13, color: HEX.white });
    footer(slide, s);
  };

  R.arch = async (slide, s) => {
    title(slide, s);
    const col = async (x, w, head, sub, iconName, items, o = {}) => {
      card(slide, x, 1.7, w, 4.35, { fill: o.fill ?? HEX.white, line: o.line });
      await badge(slide, iconName, x + 0.22, 1.9, 0.62, { fill: o.badge ?? HEX.tint });
      t(slide, head, { x: x + 0.98, y: 1.9, w: w - 1.15, h: 0.32, fontSize: 15, bold: true });
      t(slide, sub, { x: x + 0.98, y: 2.22, w: w - 1.15, h: 0.3, fontSize: 11, color: o.subColor ?? HEX.muted });
      items.forEach(([k, v], i) => {
        const y = 2.75 + i * 0.8;
        card(slide, x + 0.22, y, w - 0.44, 0.68, { fill: o.chip ?? HEX.surface, flat: true, noLine: true, r: 0.08 });
        t(slide, k, { x: x + 0.38, y: y + 0.08, w: w - 0.75, h: 0.27, fontSize: 12, bold: true });
        t(slide, v, { x: x + 0.38, y: y + 0.36, w: w - 0.75, h: 0.27, fontSize: 10, color: HEX.muted });
      });
    };
    await col(0.6, 3.25, 'Build tools', 'Laptop and CI', 'Wrench', [
      ['Data sheet', 'Official URL + quote per rule'], ['Pack build (pandas)', 'Versioned, hashed district pack'],
      ['Quote checker', 'Proves quotes word for word'], ['Pre-rendered audio', 'Whole sentences, never stitched'],
    ]);
    await col(4.5, 4.35, 'On the phone', 'Works fully offline', 'Smartphone', [
      ['Screens (React PWA)', 'Student, family, teacher views'], ['Rules engine', 'Status, gaps, timing, ranking'],
      ['Voice chain', 'Device voice → clips → text + pictures'], ['Encrypted storage', 'PIN profiles, outbox, pack, audio'],
    ], { line: HEX.primary });
    await col(9.5, 3.15, 'Server', 'Online extras only', 'Server', [
      ['FastAPI', 'Sync, classes, OpenAPI docs'], ['PostgreSQL', 'Synced events and counts'],
      ['Ask', 'LLM answers from pack records'], ['Teacher view', 'Counts and flags by default'],
    ]);
    const arrow = (x1, x2, y, label) => {
      slide.addShape(S.LINE, { x: x1, y, w: x2 - x1, h: 0, line: { color: HEX.primary, width: 1.5, endArrowType: 'triangle' } });
      t(slide, label, { x: x1 - 0.05, y: y - 0.3, w: x2 - x1 + 0.1, h: 0.26, fontSize: 9, color: HEX.primary, bold: true, align: 'center' });
    };
    arrow(3.88, 4.47, 3.95, 'pack');
    arrow(8.88, 9.47, 3.95, 'sync');
    t(slide, 'Default sync: pseudonymous ID, stage, counts, stuck flag. Sensitive fields only after a recorded consent event. Ask carries only the question and at most one opportunity ID.',
      { x: 0.6, y: 6.5, w: 8.6, h: 0.45, fontSize: 11, color: HEX.muted });
    card(slide, 9.5, 6.43, 3.15, 0.5, { fill: HEX.tint, flat: true, noLine: true, r: 0.25 });
    t(slide, s.principle, { x: 9.5, y: 6.43, w: 3.15, h: 0.5, fontSize: 12, bold: true, color: HEX.primary, align: 'center', valign: 'middle' });
    footer(slide, s);
  };

  R.poc = async (slide, s) => {
    title(slide, s);
    for (const [i, [name, label]] of s.screens.entries()) {
      const x = 0.6 + i * 2.2;
      const h = await phone(slide, name, x, 1.75, 1.98, 4.4);
      t(slide, label, { x, y: 1.75 + h + 0.12, w: 1.98, h: 0.3, fontSize: 12, bold: true, color: HEX.muted, align: 'center' });
    }
    card(slide, 9.55, 1.75, 3.1, 5.0, { fill: HEX.surface, flat: true, noLine: true });
    t(slide, 'Tech stack', { x: 9.78, y: 1.92, w: 2.7, h: 0.32, fontSize: 15, bold: true, color: HEX.primary });
    s.stack.forEach(([k, v], i) => {
      const y = 2.38 + i * 0.54;
      t(slide, k, { x: 9.78, y, w: 2.7, h: 0.22, fontSize: 11, bold: true });
      t(slide, v, { x: 9.78, y: y + 0.22, w: 2.8, h: 0.26, fontSize: 10, color: HEX.muted, fit: 'shrink' });
    });
    footer(slide, s);
  };

  R.data = async (slide, s) => {
    title(slide, s);
    s.stats.forEach((st, i) => {
      const x = 0.6 + (i % 3) * 2.5;
      const y = 1.75 + Math.floor(i / 3) * 1.75;
      card(slide, x, y, 2.33, 1.58);
      t(slide, st.big, { x: x + 0.2, y: y + 0.16, w: 2.0, h: 0.6, fontSize: 28, bold: true, color: HEX.primary });
      t(slide, st.label, { x: x + 0.2, y: y + 0.8, w: 2.0, h: 0.72, fontSize: 11 });
    });
    t(slide, s.caption,
      { x: 0.6, y: 5.28, w: 7.3, h: 0.45, fontSize: 10, color: HEX.muted, italic: true });
    card(slide, 8.2, 1.75, 4.45, 3.6, { fill: HEX.surface, flat: true, noLine: true });
    await badge(slide, 'FileCheck', 8.42, 1.95, 0.55);
    t(slide, 'One rule, verbatim', { x: 9.1, y: 2.05, w: 3.4, h: 0.35, fontSize: 14, bold: true });
    t(slide, s.rule.name, { x: 8.42, y: 2.65, w: 4.0, h: 0.5, fontSize: 12, bold: true, color: HEX.primary });
    t(slide, `“${s.rule.quote}”`, { x: 8.42, y: 3.15, w: 4.0, h: 1.3, fontSize: 12, italic: true });
    t(slide, `Source: ${s.rule.url} · checked ${s.rule.checked}`, { x: 8.42, y: 4.5, w: 4.0, h: 0.7, fontSize: 9, color: HEX.muted });
    card(slide, 0.6, 5.85, 12.05, 0.85, { fill: HEX.warnBg, flat: true, noLine: true });
    await badge(slide, 'Users', 0.78, 5.97, 0.6, { fill: HEX.white, color: HEX.warnText });
    t(slide, s.field, { x: 1.6, y: 5.85, w: 10.8, h: 0.85, fontSize: 15, bold: true, color: HEX.warnText, valign: 'middle' });
    footer(slide, s);
  };

  R.demo = async (slide, s) => {
    title(slide, s);
    card(slide, 0.6, 1.75, 6.5, 3.66, { fill: HEX.text, noLine: true });
    slide.addImage({ data: await assets.icon('PlayCircle', HEX.white), x: 3.35, y: 2.98, w: 1.0, h: 1.0 });
    t(slide, 'Recorded from the deployed build · under 2:45', { x: 0.6, y: 4.2, w: 6.5, h: 0.4, fontSize: 13, color: HEX.white, align: 'center' });
    t(slide, 'Lakshmi and Ravi are fictional demo personas. The demo clock is fixed at Mon 23 Nov 2026, 11:00 IST, so every run is identical.',
      { x: 0.6, y: 5.6, w: 6.5, h: 0.7, fontSize: 12, color: HEX.muted });
    for (const [i, [k, v]] of s.steps.entries()) {
      const y = 1.75 + i * 0.83;
      slide.addShape(S.OVAL, { x: 7.45, y: y + 0.08, w: 0.5, h: 0.5, fill: { color: HEX.tint }, line: { type: 'none' } });
      t(slide, String(i + 1), { x: 7.45, y: y + 0.08, w: 0.5, h: 0.5, fontSize: 14, bold: true, color: HEX.primary, align: 'center', valign: 'middle' });
      t(slide, k, { x: 8.15, y: y + 0.02, w: 4.5, h: 0.28, fontSize: 13, bold: true });
      t(slide, v, { x: 8.15, y: y + 0.3, w: 4.5, h: 0.48, fontSize: 11, color: HEX.muted });
    }
    footer(slide, s);
  };

  R.risks = async (slide, s) => {
    title(slide, s);
    const icons = ['Languages', 'Database', 'Users', 'CalendarClock', 'Sparkles', 'KeyRound'];
    for (const [i, [k, v]] of s.risks.entries()) {
      const x = 0.6 + (i % 3) * 4.08;
      const y = 1.75 + Math.floor(i / 3) * 2.5;
      card(slide, x, y, 3.88, 2.3);
      await badge(slide, icons[i], x + 0.25, y + 0.25, 0.6, { fill: HEX.warnBg, color: HEX.warnText });
      t(slide, k, { x: x + 1.0, y: y + 0.36, w: 2.7, h: 0.4, fontSize: 16, bold: true });
      t(slide, v, { x: x + 0.25, y: y + 1.0, w: 3.4, h: 1.2, fontSize: 12, color: HEX.text });
    }
    footer(slide, s);
  };

  R.outcomes = async (slide, s) => {
    title(slide, s);
    card(slide, 0.6, 1.72, 12.05, 0.9, { fill: HEX.okBg, flat: true, noLine: true });
    slide.addImage({ data: await assets.icon('CheckCircle2', HEX.ok), x: 0.85, y: 1.97, w: 0.4, h: 0.4 });
    t(slide, s.outcomes, { x: 1.45, y: 1.72, w: 11.0, h: 0.9, fontSize: 15, bold: true, color: HEX.ok, valign: 'middle' });
    const icons = ['GraduationCap', 'HeartHandshake', 'School', 'Landmark'];
    for (const [i, [k, v]] of s.benefits.entries()) {
      const x = 0.6 + i * 3.06;
      card(slide, x, 2.88, 2.87, 2.15);
      await badge(slide, icons[i], x + 0.22, 3.06, 0.6);
      t(slide, k, { x: x + 0.22, y: 3.78, w: 2.45, h: 0.35, fontSize: 14, bold: true });
      t(slide, v, { x: x + 0.22, y: 4.14, w: 2.45, h: 0.85, fontSize: 11, color: HEX.muted });
    }
    card(slide, 0.6, 5.3, 12.05, 1.4, { fill: HEX.surface, flat: true, noLine: true });
    await badge(slide, 'TrendingUp', 0.85, 5.62, 0.75);
    t(slide, s.model, { x: 1.85, y: 5.3, w: 10.6, h: 1.4, fontSize: 14, valign: 'middle' });
    footer(slide, s);
  };

  R.lessons = async (slide, s) => {
    title(slide, s);
    for (const [i, l] of s.lessons.entries()) {
      const y = 1.8 + i * 1.12;
      await badge(slide, 'Lightbulb', 0.6, y, 0.6);
      t(slide, l, { x: 1.4, y: y - 0.02, w: 6.4, h: 0.95, fontSize: 15 });
    }
    card(slide, 8.3, 1.75, 4.35, 4.95, { fill: HEX.primary, noLine: true });
    t(slide, 'What comes next', { x: 8.6, y: 2.0, w: 3.8, h: 0.4, fontSize: 18, bold: true, color: HEX.white });
    for (const [i, n] of s.next.entries()) {
      const y = 2.65 + i * 0.72;
      slide.addImage({ data: await assets.icon('ArrowRight', HEX.white), x: 8.6, y: y + 0.04, w: 0.28, h: 0.28 });
      t(slide, n, { x: 9.0, y, w: 3.45, h: 0.6, fontSize: 14, color: HEX.white });
    }
    t(slide, 'Thank you. Questions?', { x: 8.6, y: 5.85, w: 3.8, h: 0.5, fontSize: 20, bold: true, color: HEX.white });
    footer(slide, s);
  };

  return R;
}

// Fixture language packs (CONTRACTS §4, §7.4). The text is fake and marked; nothing is reviewed.
import { Buffer } from 'node:buffer';
import { PACK_ONE, PACK_TWO, sha256 } from './common.mjs';

const UI_TEXT = {
  'ui.app_name': 'Light Learning',
  'ui.language_name': 'English',
  'ui.ready_offline': 'Ready offline',
  'ui.choose_language': 'Choose your language.',
  'ui.choose_region': 'Choose your district.',
  'ui.create_profile': 'Make your profile.',
  'ui.first_name': 'Your first name',
  'ui.choose_picture': 'Choose a picture.',
  'ui.enter_pin': 'Enter your four numbers.',
  'ui.wrong_pin': 'Those numbers are not right.',
  'ui.next': 'Next',
  'ui.back': 'Back',
  'ui.replay': 'Hear it again',
  'ui.start_interview': 'Start',
  'ui.why': 'Why?',
  'ui.see_all': 'See all',
  'ui.matches': 'Your matches',
  'ui.status_eligible': 'You can apply',
  'ui.status_near': 'You are close',
  'ui.status_need_info': 'We need to know more',
  'ui.status_not_eligible': 'Not for you now',
  'ui.prepare_now': 'Prepare now',
  'ui.documents': 'Documents',
  'ui.steps': 'Steps',
  'ui.where_to_go': 'Where to go',
  'ui.when': 'When',
  'ui.i_applied': 'I applied',
  'ui.applied_count': 'You have sent {count} applications.',
  'ui.heard_of_this': 'Have you heard of this before?',
  'ui.yes': 'Yes',
  'ui.no': 'No',
  'ui.open_portal': 'Open the official website',
  'ui.show_teacher': 'Show this to your teacher.',
  'ui.official_source': 'Official source',
  'ui.unofficial_translation': 'Unofficial translation',
  'ui.why_we_ask': 'We ask this to find more matches. Your answer stays on this phone.',
  'ui.matches_so_far': 'You have {count} matches so far.',
  'ui.class_code': 'Enter your class code.',
  'ui.sync_now': 'Sync now',
  'ui.family_summary': 'Family summary',
  'ui.not_reviewed': 'Machine translated, not yet reviewed',
  'ui.error_title': 'Something went wrong.',
  'ui.try_again': 'Try again',
  'ui.text_only_sample': 'This sentence has no voice.',
  // The rest match app/screens/i18n/strings-needed.csv.
  'ui.switch_student': 'Change student.',
  'ui.what_is_missing': 'What is missing',
  'ui.fix_document': 'Get a document',
  'ui.fix_action': 'Do this step',
  'ui.fix_wait': 'Wait',
  'ui.fix_exam': 'Take an exam',
  'ui.outcome_pass': 'You meet this',
  'ui.outcome_fail': 'You do not meet this yet',
  'ui.outcome_unknown': 'We do not know yet',
  'ui.date_checked': 'Checked on {date}.',
  // v3 phase A: shell, landing and accessibility panel (app/screens/i18n/strings-needed.csv).
  'ui.nav_home': 'Home',
  'ui.nav_matches': 'Matches',
  'ui.nav_ask': 'Ask',
  'ui.hero_cta_primary': 'Find what I can apply for',
  'ui.who_is_using': 'Who is using this phone?',
  'ui.cat_count': '{count} verified',
  'ui.join_class': 'Join my teacher\'s class',
  'ui.class_code_prompt': 'Enter the 6 numbers your teacher gave you.',
  'ui.class_code_invalid': 'That code is not 6 numbers. Please check it.',
  'ui.class_saved': 'Saved. Your teacher will see you when you are online.',
  'ui.class_code_current': 'Your class code:',
  'ui.family_language': 'Which language does your family prefer?',
  'ui.family_language_missing': 'This language is not on the phone yet. Connect to the internet once to get it.',
  'ui.play_summary': 'Play the summary',
  'ui.share_with_teacher': 'Share my matches with my teacher?',
  'ui.consent_parent_confirm': 'A parent or guardian is choosing for me.',
  'ui.heard_yes': 'Yes',
  'ui.heard_no': 'No',
  'ui.heard_tally': '{count} of the matches you answered about were new to you.',
  'ui.sync_done': 'Sent. Your teacher can see your progress.',
  'ui.sync_nothing': 'Nothing new to send.',
  'ui.sync_offline': 'No internet. It will send when you are online.',
  'ui.sync_failed': 'It could not send. Try again later.',
  'ui.error_retry': 'Try again',
  'ui.home': 'Home',
  'ui.update_ready': 'A new version is ready.',
  'ui.update_now': 'Update now',
  'ui.sync_check_code': 'The teacher code was not found. Check the code and enter it again.',
  'ui.ask': 'Ask a question',
  'ask.about': 'Your question is about:',
  'ask.no_personal': 'Do not write your name or other personal details.',
  'ask.send': 'Ask',
  'ask.thinking': 'Looking for an answer',
  'ask.mic': 'Speak your question',
  'ask.mic_listening': 'Listening',
  'ask.mic_disclosure': 'Your voice is sent to a speech service to turn it into words.',
  'ask.mic_denied': 'The microphone is not allowed. Type your question instead.',
  'ask.mic_failed': 'We could not hear you. Try again or type.',
  'ask.cited': 'From:',
  'ask.saved_pathway': 'See the steps',
  'ui.record_name': 'My name',
  'ui.record_name_explain': 'Say your name in your own voice. It takes up to three seconds. Your phone will ask to use the microphone. The recording stays on this phone and is locked with your PIN. You can skip this.',
  'ui.record_name_button': 'Record my name',
  'ui.record_name_again': 'Record again',
  'ui.recording_name': 'Recording',
  'ui.play_name': 'Hear my name',
  'ui.delete_name': 'Delete',
  'ui.record_name_denied': 'The microphone is not allowed. You can skip this. The voice will say your name.',
  'ui.record_name_failed': 'The recording did not work. You can skip this or try again.',
  'ui.a11y_close': 'Close',
  'ui.a11y_contrast': 'High contrast',
  'ui.a11y_contrast_hint': 'Black and yellow, with strong edges.',
  'ui.a11y_done': 'Done',
  'ui.a11y_motion': 'Reduce motion',
  'ui.a11y_motion_hint': 'Turns off animation.',
  'ui.a11y_off': 'off',
  'ui.a11y_on': 'on',
  'ui.a11y_open': 'Accessibility settings',
  'ui.a11y_read_aloud': 'Read everything aloud',
  'ui.a11y_read_aloud_hint': 'Each screen speaks its prompt.',
  'ui.a11y_simple': 'Simple language',
  'ui.a11y_simple_hint': 'Shorter, simpler wording where we have it.',
  'ui.a11y_text_size': 'Text size',
  'ui.a11y_title': 'Accessibility settings',
  'ui.auth_label': 'Log in or sign up',
  'ui.cat_apprenticeships': 'Apprenticeships',
  'ui.cat_certifications': 'Certifications',
  'ui.cat_courses': 'Free courses',
  'ui.cat_exams': 'Govt exams',
  'ui.cat_label': 'Opportunity types',
  'ui.cat_resources': 'Resources',
  'ui.cat_scholarships': 'Scholarships',
  'ui.downloading': 'Downloading',
  'ui.downloading_count': 'Downloading {done}/{total}',
  'ui.footer_device': 'Check this device',
  'ui.footer_links': 'More',
  'ui.footer_teachers': 'For teachers',
  'ui.hero_alt': 'A student studying by lamplight, with a village and a school behind',
  'ui.hero_cta': 'See how it works',
  'ui.hero_lead': 'Answer a few questions. We check real opportunities in your district and tell you what is missing and when you can apply. It works with no internet.',
  'ui.hero_overline': 'From your village to a real application',
  'ui.hero_title': 'Find scholarships, exams and apprenticeships you can actually apply for',
  'ui.how_1_text': 'Tap pictures or listen. Say "I do not know" any time.',
  'ui.how_1_title': 'Answer a few questions',
  'ui.how_2_text': 'We check real opportunities near you and say what is missing and when to apply.',
  'ui.how_2_title': 'See what fits',
  'ui.how_3_text': 'Collect the papers, ask your teacher, and mark "I applied".',
  'ui.how_3_title': 'Follow the steps',
  'ui.how_title': 'How it works',
  'ui.nav_class': 'Class',
  'ui.nav_family': 'Family',
  'ui.nav_student': 'Main',
  'ui.nav_student_app': 'Student app',
  'ui.nav_teacher': 'Teacher',
  'ui.nav_teacher_class': 'Class',
  'ui.not_saved': 'Not saved on this phone yet',
  'ui.notice_closes': 'Applications for {name} close on {date}.',
  'ui.notice_dismiss': 'Dismiss notice',
  'ui.notice_label': 'Notice',
  'ui.notice_see_open': 'See what\'s open now',
  'ui.notifications': 'Notifications',
  'ui.notifications_none': 'No notifications yet',
  'ui.notifications_unread': 'Notifications, {count} unread',
  'ui.offline_chip': 'Offline: everything you need still works',
  'ui.profile_of': 'Profile: {name}',
  'ui.theme_dark_on': 'Dark theme on',
  'ui.theme_light_on': 'Light theme on',
  'ui.theme_to_dark': 'Switch to dark theme',
  'ui.theme_to_light': 'Switch to light theme',
  'ui.privacy_1': 'Your answers stay on this phone, locked with your PIN.',
  'ui.privacy_2': 'Answers about caste category, income, disability or religion, and any photo, leave your phone only if you say yes. If you are under 18, your parent must say yes too.',
  'ui.privacy_3': 'If you join a class, your teacher by default sees only your first name, your class, how far you have got, how many matches you have and how many applications you sent, and whether you seem stuck. Your teacher does not see caste or income.',
  'ui.privacy_4': 'When you ask a question, only the question is sent, never your profile.',
  'ui.privacy_5': 'We never ask for an Aadhaar number, a bank account number or your full address.',
  'ui.privacy_title': 'How we look after your information',
  'ui.footer_privacy': 'Privacy',
  'ui.language_short': 'Language',
};

const COMMON_TEXT = {
  'common.dont_know': 'I do not know',
  'common.none_of_these': 'None of these',
  'common.prefer_not_to_say': 'Prefer not to say',
};

const TIMING_TEXT = {
  'timing.open_now': 'Open now.',
  'timing.closing_soon': 'Closing soon, on {date}.',
  'timing.rolling': 'You can apply at any time.',
  'timing.opens_later': 'Opens on {date}.',
  'timing.closed_this_cycle': 'Closed for this cycle.',
  'timing.last_cycle': 'Last cycle this opened in {month}. This is last cycle, not this year.',
};

const OTHER_TEXT = {
  'summary.opening': '{name} has looked at what they can do next.',
  'summary.top_match': 'The best match is {opportunity}.',
  'summary.next_step': 'The next step is to collect the documents.',
  'summary.due': 'It is due on {date}.',
  'summary.closing': 'Please help {name} with this step.',
  'consent.none.notice': 'Nothing about matches is shared with the teacher.',
  'consent.basic.notice': 'The teacher sees matches and gaps that do not show private details.',
  'consent.full.notice': 'The teacher also sees matches that may show category or income.',
  'ask.saved_answer': 'Here is what we already know about this.',
  'ask.engine_wins': 'Your result on this phone is the correct one.',
  'ask.no_personal_details': 'Do not include personal details in your question.',
  'ask.prompt': 'Ask a question.',
};

// CONTRACTS §4.4 and ADR-0027: opp.<id>.where is the where-to-go sentence, a pathway step, not an explanation.
const categoryOf = (key) => (/^opp\..+\.where$/.test(key) ? 'pathway_step' : CATEGORY_BY_PREFIX[key.split('.')[0]]);

const CATEGORY_BY_PREFIX = {
  ui: 'ui', common: 'ui', district: 'ui', prompt: 'prompt', option: 'option', opp: 'explanation', cond: 'gap_step',
  doc: 'document', step: 'pathway_step', timing: 'timing', summary: 'summary_sentence',
  consent: 'consent', ask: 'ask',
};

const SLOT_KINDS = { months: 'months', count: 'number', date: 'date', month: 'month', name: 'name', opportunity: 'name' };

const NO_NUMBER_TEXT = {
  'ui.applied_count': 'Your applications are counted here.',
  'ui.matches_so_far': 'Your matches so far are on the screen.',
  'ui.date_checked': 'The date this was checked is on the screen.',
  'timing.closing_soon': 'This closes soon. The date is on the screen.',
  'timing.opens_later': 'This opens later. The date is on the screen.',
  'timing.last_cycle': 'The screen shows when this opened last cycle.',
  'summary.opening': 'Your child has looked at what they can do next.',
  'summary.top_match': 'The best match is on the screen.',
  'summary.due': 'The date is on the screen.',
  'summary.closing': 'Please help your child with this step.',
  'ui.cat_count': 'Some are verified.',
  'ui.heard_tally': 'Some of these matches were new to you. The number is on the screen.',
  'ui.downloading_count': 'Downloading the app to this phone.',
  'ui.notice_closes': 'An application is closing soon. The details are on the screen.',
  'ui.notifications_unread': 'Notifications.',
  'ui.profile_of': 'Your profile.',
};

/** Every English sentence the packs need, keyed exactly as CONTRACTS §4.4 says. */
export function englishItems(packs) {
  const text = new Map(Object.entries({ ...UI_TEXT, ...COMMON_TEXT, ...TIMING_TEXT, ...OTHER_TEXT }));
  const district = new Map();
  const noNumber = new Map(Object.entries(NO_NUMBER_TEXT));
  for (const pack of packs) {
    const local = new Map();
    text.set(`district.${pack.district}.name`, `FIXTURE ${pack.district.replaceAll('_', ' ')}`);
    for (const question of pack.questions) {
      text.set(question.prompt_key, question.prompt_en);
      for (const option of question.options) text.set(option.label_key, option.label_en);
    }
    for (const opportunity of pack.opportunities) {
      local.set(opportunity.name_key, opportunity.name_en);
      local.set(opportunity.explanation_key, `This is the fixture explanation of ${opportunity.name_en}.`);
      local.set(`opp.${opportunity.opportunity_id}.where`, opportunity.where_text_en);
      for (const condition of opportunity.conditions) {
        if (!condition.step_key) continue;
        local.set(condition.step_key, condition.fix_step_en);
        if (condition.spoken_without_numbers_en) noNumber.set(condition.step_key, condition.spoken_without_numbers_en);
        if (condition.source.quote_language !== 'en') {
          local.set(`cond.${condition.condition_id}.unofficial_translation`, 'FIXTURE sample rule text in English.');
        }
      }
      for (const document of opportunity.documents) {
        local.set(document.name_key, document.name_en);
        local.set(document.where_key, document.where_to_get_en);
      }
      for (const step of opportunity.pathway_steps) local.set(step.text_key, step.text_en);
    }
    district.set(pack.district, local);
  }
  return { ui: text, district, noNumber };
}

// One item of each voice route (CONTRACTS §7.4). Everything else is device speech.
const PRERENDERED_ONLY = 'prompt.q_fixture_stage';
const BOTH_ROUTES = 'ui.ready_offline';
const SLOTTED_CLIP = 'cond.cond_fixture_d_age.step';
// Unslotted, device and clip, and it has a speaker on a screen the e2e specs can reach (ADR-0032: clip first).
const UNSLOTTED_BOTH = 'ui.heard_of_this';
const NO_VOICE = 'ui.text_only_sample';

function routesFor(key, hasAudio) {
  if (key === NO_VOICE) return [];
  if (!hasAudio) return ['device'];
  if (key === PRERENDERED_ONLY) return ['prerendered'];
  if (key === BOTH_ROUTES || key === SLOTTED_CLIP || key === UNSLOTTED_BOTH) return ['device', 'prerendered'];
  return ['device'];
}

export const audioPath = (key, extension = 'wav') => `audio/${sha256(key).slice(0, 16)}.${extension}`;

/** A 0.1 second silent WAV. It is a real, decodable clip with no content in it. */
export function silentClip() {
  const samples = 800;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + samples * 2, 4);
  header.write('WAVEfmt ', 8, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(8000, 24);
  header.writeUInt32LE(16000, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(samples * 2, 40);
  return Buffer.concat([header, Buffer.alloc(samples * 2)]);
}

/**
 * A 0.52 second silent MP3: 20 MPEG-1 Layer III frames (44.1 kHz, 128 kbit/s, mono) whose side info
 * and audio data are all zero. It is a real, decodable file with no content, never a voice.
 */
export function silentMp3() {
  const frameBytes = 417; // floor(144 * 128000 / 44100)
  const frame = Buffer.alloc(frameBytes);
  frame.set([0xff, 0xfb, 0x90, 0xc0], 0);
  return Buffer.concat(Array.from({ length: 20 }, () => frame));
}

function slotsOf(text) {
  return [...text.matchAll(/\{([a-z_]+)\}/g)].map((match) => ({
    name: match[1],
    kind: SLOT_KINDS[match[1]] ?? 'number',
  }));
}

function buildItem(key, en, noNumberEn, render, withAudio, extension) {
  const slots = slotsOf(en);
  const hasAudio = withAudio && [PRERENDERED_ONLY, BOTH_ROUTES, SLOTTED_CLIP, UNSLOTTED_BOTH].includes(key);
  const routes = routesFor(key, hasAudio);
  const spoken = routes.includes('device') ? render(en) : routes.length ? render(en) : '';
  return {
    key,
    category: categoryOf(key),
    text: render(en),
    slots,
    speech: {
      spoken_text: spoken,
      no_number_text: slots.length ? render(noNumberEn ?? 'The details are on the screen.') : null,
      audio: hasAudio ? audioPath(key, extension) : null,
      routes,
    },
    review: { status: 'machine_translated', reviewer_initials: null, reviewed_on: null, source_hash: sha256(en) },
    placeholder: false,
  };
}

function stubItem(key) {
  return {
    key,
    category: categoryOf(key),
    text: `[qaa] ${key}`,
    slots: [],
    speech: { spoken_text: '', no_number_text: null, audio: null, routes: [] },
    review: { status: 'machine_translated', reviewer_initials: null, reviewed_on: null, source_hash: sha256(key) },
    placeholder: false,
  };
}

const LANGUAGES = {
  en: { native_name: 'English', speech_lang: 'en-IN', bundled: true, render: (text) => text, audio: true },
  hi: {
    native_name: 'हिन्दी',
    speech_lang: 'hi-IN',
    bundled: true,
    render: (text) => `FIXTURE हिन्दी पाठ: ${text}`,
    audio: true,
    // The Hindi pack's clips are MP3, the format ADR-0030 ships; the English pack's stay WAV.
    audioExtension: 'mp3',
  },
  qaa: { native_name: 'qaa stub', speech_lang: 'qaa', bundled: false, stub: true, audio: false },
};

export const LANGUAGE_CODES = Object.keys(LANGUAGES);

/** Returns the pack's files (path to contents) and its manifest fields, minus the hashes. */
export function buildLanguagePack(code, packs) {
  const language = LANGUAGES[code];
  const { ui, district, noNumber } = englishItems(packs);
  const make = (key, en) =>
    language.stub ? stubItem(key) : buildItem(key, en, noNumber.get(key), language.render, language.audio, language.audioExtension ?? 'wav');
  const uiItems = [...ui.entries()].map(([key, en]) => make(key, en));
  const files = { 'ui.json': { items: uiItems } };
  const all = [...uiItems];
  for (const [name, entries] of district.entries()) {
    const items = [...entries.entries()].map(([key, en]) => make(key, en));
    files[`district-${name}.json`] = { items };
    all.push(...items);
  }
  const audio = {};
  for (const item of all) if (item.speech.audio) audio[item.speech.audio] = item.speech.audio.endsWith('.mp3') ? silentMp3() : silentClip();
  const manifest = {
    schema_version: 1,
    pack_id: `lang-${code}-v1`,
    language: code,
    version: 1,
    native_name: language.native_name,
    name_item: 'ui.language_name',
    speech_lang: language.speech_lang,
    bundled: language.bundled,
    review_status: 'machine_translated',
    data_packs: [PACK_ONE, PACK_TWO],
    completeness: {
      total: all.length,
      with_text: all.filter((item) => item.text !== '').length,
      with_voice_route: all.filter((item) => item.speech.routes.length > 0).length,
      reviewed: 0,
    },
    has_placeholders: false,
    placeholder_items: [],
    fixture: true,
  };
  return { files, audio, manifest, all };
}

/**
 * The `strings` tab (CONTRACTS §2.2.9): English interface, timing, summary, consent and Ask sentences,
 * plus the one gap step whose no-number sentence the sheet supplies (row 8, §7.4).
 */
export function stringsRows() {
  const text = { ...UI_TEXT, ...COMMON_TEXT, ...TIMING_TEXT, ...OTHER_TEXT };
  const rows = Object.entries(text).map(([key, text_en]) => ({
    key,
    category: categoryOf(key),
    text_en,
    slots: slotsOf(text_en).map((slot) => `${slot.name}:${slot.kind}`),
    spoken_without_numbers_en: NO_NUMBER_TEXT[key] ?? '',
  }));
  rows.push({
    key: SLOTTED_CLIP,
    category: 'gap_step',
    text_en: 'You can apply when you turn old enough, in {months} months.',
    slots: ['months:months'],
    spoken_without_numbers_en: 'You can apply when you turn old enough.',
  });
  return rows;
}

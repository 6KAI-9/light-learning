// The fixture's Useful Links and FAQ (NAV-2, NAV-3; CONTRACTS §2.2.10, §2.2.11, ADR-0042). Fake, and marked FIXTURE.
// Links are on https://fixture.invalid/, which the build accepts only for fixture packs. Both districts carry the
// same files; the two state links belong to fixture_state_two, so they show for the second district only.
import { DATE_CHECKED, INITIALS } from './common.mjs';

export const STATE_ONE = 'fixture_state';
export const STATE_TWO = 'fixture_state_two';

const link = (id, name, description, icon, order, scope = 'national', state = null) => ({
  link_id: `link_fixture_${id}`,
  name_en: `FIXTURE ${name}`,
  description_en: description,
  url: `https://fixture.invalid/links/${id}`,
  geographic_scope: scope,
  state,
  icon,
  sort_order: order,
  date_checked: DATE_CHECKED,
  verified_by: INITIALS,
});

/** NAV-2 order. Two state links, which only a region in fixture_state_two shows. */
export const LINKS = [
  link('digilocker', 'DigiLocker', 'Keep your certificates in one safe place and share them when you apply.', 'landmark', 1),
  link('scholarship_portal', 'National Scholarship Portal', 'Apply for scholarships from one official website.', 'graduation-cap', 2),
  link('swayam', 'SWAYAM', 'Free online courses from colleges and universities.', 'book-open', 3),
  link('nptel', 'NPTEL', 'Free lectures from the technical institutes.', 'book-open', 4),
  link('skill_hub', 'Skill Hub', 'Short skill courses with a certificate.', 'award', 5),
  link('apprenticeship', 'Apprenticeship Portal', 'Find an apprenticeship and register for it.', 'wrench', 6),
  link('udid_portal', 'UDID Portal', 'Apply for the unique disability card.', 'accessibility', 7),
  link('csc', 'Common Service Centres', 'Get help with forms at a centre near you.', 'map-pin', 8),
  link('state_portal', 'State Scholarship and ITI Portal', 'The state site for scholarships and ITI admission.', 'landmark', 9, 'state', STATE_TWO),
  link('state_certificates', 'State Certificate Service', 'Get state certificates, such as an income certificate.', 'file-text', 10, 'state', STATE_TWO),
];

const faq = (id, group, order, question_en, answer_en, source = false) => ({
  faq_id: `faq_fixture_${id}`,
  group,
  sort_order: order,
  question_en,
  answer_en: `FIXTURE answer: ${answer_en}`,
  source_url: source ? `https://fixture.invalid/faq/${id}` : null,
  opportunity_id: null,
  date_checked: source ? DATE_CHECKED : null,
});

/** 17 questions in all seven groups. The five that FEATURES_V3 NAV-3 requires are marked in REQUIRED_FAQ. */
export const FAQ = [
  faq('what_is', 'getting_started', 1, 'What is Light Learning?', 'It is a student-built tool that shows which scholarships and exams you can apply for.'),
  faq('is_official', 'getting_started', 2, 'Is this app official?', 'No. Students built it. It links to the official websites and never replaces them.'),
  faq('works_offline', 'getting_started', 3, 'Does it work without internet?', 'Yes. Once the phone says Ready offline, everything you need still works.'),
  faq('data_safe', 'privacy_safety', 4, 'Is my data safe?', 'Your answers stay on this phone, locked with your PIN.'),
  faq('why_category_income', 'privacy_safety', 5, 'Why do you ask about category and income?', 'Some schemes are only for certain groups. You can always say prefer not to say.'),
  faq('forgot_pin', 'privacy_safety', 6, 'What if I forget my PIN?', 'The profile cannot be opened without it. You can make a new profile.'),
  faq('who_sees', 'privacy_safety', 7, 'Who can see my answers?', 'Only you, unless you choose to share with your teacher.'),
  faq('what_near', 'eligibility', 8, 'What does "You are close" mean?', 'You are missing one or two things, and the app tells you what.'),
  faq('why_unknown', 'eligibility', 9, 'Why does it say "We need to know more"?', 'We cannot tell yet, because an answer is missing.'),
  faq('which_docs', 'documents', 10, 'Where do I get a document?', 'Each opportunity says where to go for each paper.'),
  faq('udid_card', 'documents', 11, 'What is a UDID card?', 'It is the unique disability card. The UDID portal says how to apply.', true),
  faq('teacher_start', 'for_teachers', 12, 'I am a teacher. How do I begin?', 'Make an account while online, then share your class code.'),
  faq('teacher_sees', 'for_teachers', 13, 'What does my teacher see?', 'Only what you choose to share, never caste or income by default.'),
  faq('family_summary', 'for_families', 14, 'What is the family summary?', 'A short spoken summary your family can listen to.'),
  faq('parents_agree', 'for_families', 15, 'Do my parents need to agree?', 'If you are under eighteen, a parent says yes before anything private is shared.'),
  faq('bigger_text', 'accessibility', 16, 'How do I make the text bigger?', 'Open Accessibility settings and pick a larger text size.'),
  faq('read_aloud', 'accessibility', 17, 'Can the app read to me?', 'Yes. Tap the speaker next to a sentence to hear it.'),
];

/** The five questions NAV-3 says the FAQ must include (row 58). */
export const REQUIRED_FAQ = ['data_safe', 'why_category_income', 'forgot_pin', 'is_official', 'works_offline'].map((id) => `faq_fixture_${id}`);

export const FAQ_GROUPS = ['getting_started', 'privacy_safety', 'eligibility', 'documents', 'for_teachers', 'for_families', 'accessibility'];

/** Heading of each group, a language item (`ui.faq_group_<group>`). */
export const FAQ_GROUP_TEXT = {
  getting_started: 'Getting started',
  privacy_safety: 'Privacy and safety',
  eligibility: 'Eligibility',
  documents: 'Documents',
  for_teachers: 'For teachers',
  for_families: 'For families',
  accessibility: 'Accessibility',
};

/** links.json: the record without its English text, which lives in the language packs under name_key and description_key. */
export const linkRecords = () => ({
  links: LINKS.map((item) => ({
    link_id: item.link_id,
    url: item.url,
    geographic_scope: item.geographic_scope,
    state: item.state,
    icon: item.icon,
    sort_order: item.sort_order,
    date_checked: item.date_checked,
    verified_by: item.verified_by,
    name_key: `link.${item.link_id}.name`,
    description_key: `link.${item.link_id}.description`,
  })),
});

/** faq.json: likewise, the question and answer text lives in the language packs. */
export const faqRecords = () => ({
  faq: FAQ.map((item) => ({
    faq_id: item.faq_id,
    group: item.group,
    sort_order: item.sort_order,
    source_url: item.source_url,
    opportunity_id: item.opportunity_id,
    date_checked: item.date_checked,
    question_key: `faq.${item.faq_id}.question`,
    answer_key: `faq.${item.faq_id}.answer`,
  })),
});

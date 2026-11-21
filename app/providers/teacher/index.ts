// The teacher's view of a class, read from the server (TCH-1, TCH-2, CONTRACTS §6.5, §6.6).
// This is the one part of the app that needs a network; the student flow never calls it.

export type ConsentLevel = 'none' | 'basic' | 'full';
export type JourneyStage = 'discover' | 'learn' | 'apply' | 'family';

export interface ClassSummary {
  class_code: string;
  name: string;
  student_count: number;
}

export interface StudentMatch {
  opportunity_id: string;
  status: 'eligible' | 'near' | 'need_info';
  gaps: { fix_type: string; step_key: string }[];
  applied: boolean;
  sensitive: boolean;
}

export interface ClassStudent {
  profile_id: string;
  first_name: string;
  journey_stage: JourneyStage;
  counts: { eligible: number; near: number; need_info: number; not_eligible: number };
  applied_total: number;
  stuck: boolean;
  stuck_reasons: ('inactive' | 'near_gap')[];
  last_active_at: string | null;
  last_sync_at: string | null;
  consent_level: ConsentLevel;
  followed_up: boolean;
  /** Absent when the student shares at the `none` level. */
  matches?: StudentMatch[];
}

export interface ClassView {
  class_code: string;
  name: string;
  generated_at: string;
  students: ClassStudent[];
}

/** The server's demo class (CONTRACTS §6.7). No names. */
export interface DemoStatus {
  class_code: string;
  clock: string;
  is_clean: boolean;
  seeded_stuck_present: boolean;
  student_count: number;
}

/** The designations and institution types a teacher picks at sign-up (CONTRACTS §6.11). */
export const DESIGNATIONS = ['teacher', 'lecturer', 'principal', 'training_officer', 'coordinator'] as const;
export const INSTITUTION_TYPES = ['school', 'junior_college', 'iti', 'polytechnic', 'degree_college', 'ngo'] as const;
export type Designation = (typeof DESIGNATIONS)[number];
export type InstitutionType = (typeof INSTITUTION_TYPES)[number];

/** What was proved about a teacher: `none` after sign-up, `seed` for the demo teacher, `email` and `invite` come with AUTH-4. */
export interface Verification {
  kind: 'none' | 'seed' | 'email' | 'invite';
  detail: string | null;
}

export interface TeacherSignUp {
  name: string;
  designation: Designation;
  institution: string;
  institution_type: InstitutionType;
  district: string;
  email: string;
  password: string;
}

/** The teacher's own profile (CONTRACTS §6.11). */
export interface TeacherProfile {
  name: string;
  designation: Designation;
  institution: string;
  institution_type: InstitutionType;
  district: string;
  email: string;
  verification: Verification;
  office_hours: string | null;
  classes: { class_code: string; name: string }[];
}

export type TeacherProfilePatch = Partial<Pick<TeacherProfile, 'name' | 'designation' | 'institution' | 'institution_type' | 'district' | 'office_hours'>>;

/** What a student sees of a teacher: only these four fields, never the email or district (CONTRACTS §6.11). */
export interface TeacherCard {
  name: string;
  designation: Designation;
  institution: string;
  verification: Verification;
}

export type TeacherError = 'bad_login' | 'signed_out' | 'offline' | 'failed' | 'email_taken' | 'weak_password' | 'rate_limited' | 'not_found';

export class TeacherApiError extends Error {
  constructor(readonly kind: TeacherError) {
    super(kind);
  }
}

export interface TeacherApi {
  /** Resolves with a token held in memory only. Rejects with TeacherApiError. */
  signIn(username: string, password: string): Promise<string>;
  classes(token: string): Promise<ClassSummary[]>;
  classView(token: string, classCode: string): Promise<ClassView>;
  /** No sign-in needed. Also tells how long the server took, which preflight shows. */
  demoStatus(): Promise<DemoStatus>;
  /** Needs the demo teacher's token. Deletes everything in the demo class and restores the seed. */
  demoReset(token: string): Promise<DemoStatus>;
  setFollowedUp(token: string, classCode: string, profileId: string, followedUp: boolean): Promise<ClassStudent>;
  /** Online only. Never returns a token: the teacher then logs in (CONTRACTS §6.11). */
  signUp(input: TeacherSignUp): Promise<TeacherProfile>;
  profile(token: string): Promise<TeacherProfile>;
  updateProfile(token: string, patch: TeacherProfilePatch): Promise<TeacherProfile>;
  /** The student-facing card for a class code. No sign-in. Rejects with `not_found` for an unknown code. */
  classTeacher(classCode: string): Promise<TeacherCard>;
}

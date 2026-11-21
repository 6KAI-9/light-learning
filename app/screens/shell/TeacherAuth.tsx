// The Teacher tab of the auth card (AUTH-1, AUTH-3): log in with an email and password, or sign up with
// the details a student sees on the teacher's card. Teachers use the app online; a student never needs this.
import { TriangleAlert } from 'lucide-react';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { DESIGNATIONS, INSTITUTION_TYPES, TeacherApiError, type Designation, type InstitutionType } from '../../providers/teacher';
import { regionChoices } from '../state/newest-pack';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { teacherSession } from '../teacher/session';

const DESIGNATION_TEXT: Record<Designation, string> = {
  teacher: 'Teacher',
  lecturer: 'Lecturer',
  principal: 'Principal',
  training_officer: 'Training Officer',
  coordinator: 'Coordinator',
};
const INSTITUTION_TEXT: Record<InstitutionType, string> = {
  school: 'School',
  junior_college: 'Junior College',
  iti: 'ITI',
  polytechnic: 'Polytechnic',
  degree_college: 'Degree College',
  ngo: 'NGO',
};
const PROBLEM: Record<TeacherApiError['kind'], string> = {
  bad_login: 'That email or password is not right.',
  signed_out: 'You were signed out. Log in again.',
  offline: 'Teacher accounts need an internet connection. Connect and try again.',
  failed: 'Something went wrong on the server. Try again in a moment.',
  email_taken: 'There is already an account with this email. Log in instead.',
  weak_password: 'Use at least 10 characters, and not a common password.',
  rate_limited: 'Too many tries. Wait a few minutes, then try again.',
  not_found: 'Something went wrong on the server. Try again in a moment.',
};

/** A label beside its select, not around it, so the label's name is only its own words and not every option's. */
function SelectField({ label, name, children }: { label: string; name: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className="ll-field">
      <label htmlFor={id}>{label}</label>
      <select className="ll-input ll-select" id={id} name={name} required defaultValue="">
        <option value="" />
        {children}
      </select>
    </div>
  );
}

export function TeacherAuth({ mode }: { mode: 'login' | 'signup' }) {
  const { services, index } = useApp();
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const districts = regionChoices(index?.data_packs ?? []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    setBusy(true);
    setProblem(null);
    try {
      if (mode === 'signup') {
        await services.teacher.signUp({
          name: text('name'),
          designation: text('designation') as Designation,
          institution: text('institution'),
          institution_type: text('institution_type') as InstitutionType,
          district: text('district'),
          email: text('email'),
          password: String(form.get('password') ?? ''),
        });
      }
      // Sign-up never returns a token (CONTRACTS §6.11), so a new teacher logs in the ordinary way.
      teacherSession.set(await services.teacher.signIn(text('email'), String(form.get('password') ?? '')));
      router.go('/teacher');
    } catch (failure) {
      setProblem(PROBLEM[failure instanceof TeacherApiError ? failure.kind : 'failed']);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="ll-form ll-form--flat" lang="en" onSubmit={(event) => void submit(event)} data-testid={`teacher-${mode}`}>
      {mode === 'signup' && (
        <>
          <label>
            Name
            <input className="ll-input" name="name" autoComplete="name" required maxLength={80} />
          </label>
          <SelectField label="Designation" name="designation">
            {DESIGNATIONS.map((value) => (
              <option key={value} value={value}>
                {DESIGNATION_TEXT[value]}
              </option>
            ))}
          </SelectField>
          <label>
            Institution
            <input className="ll-input" name="institution" autoComplete="organization" required maxLength={120} />
          </label>
          <SelectField label="Institution type" name="institution_type">
            {INSTITUTION_TYPES.map((value) => (
              <option key={value} value={value}>
                {INSTITUTION_TEXT[value]}
              </option>
            ))}
          </SelectField>
          <SelectField label="District" name="district">
            {districts.map((entry) => (
              <option key={entry.district} value={entry.district}>
                {entry.district.charAt(0).toUpperCase() + entry.district.slice(1)}
              </option>
            ))}
          </SelectField>
        </>
      )}
      <label>
        Email
        <input className="ll-input" name="email" type="email" autoComplete="email" required data-testid="teacher-email" />
      </label>
      <label>
        Password
        <input
          className="ll-input"
          name="password"
          type="password"
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          required
          data-testid="teacher-auth-password"
        />
      </label>
      {problem && (
        <p className="ll-alert" role="alert" data-testid="teacher-auth-error">
          <TriangleAlert aria-hidden="true" size={20} />
          {problem}
        </p>
      )}
      <button type="submit" className="ll-action" disabled={busy} data-testid="teacher-auth-submit">
        {mode === 'signup' ? 'Sign up' : 'Log in'}
      </button>
    </form>
  );
}

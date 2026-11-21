// The teacher's class view as a route of this app (TCH-0, TCH-1, TCH-2). The teacher uses their own phone's
// browser. The page shows who is stuck first, and what a student shared. Caste and income are never in the data.
import { Check, LogOut, RefreshCw, School, TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { PackStore } from '../../providers/packs';
import { isAudioFile } from '../../providers/packs';
import { TeacherApiError, type ClassStudent, type ClassSummary, type ClassView, type TeacherApi } from '../../providers/teacher';
import { useTeacherToken } from './session';
import { formatWhen } from './format-time';
import './teacher.css';

const ERROR_TEXT: Record<TeacherApiError['kind'], string> = {
  bad_login: 'That user name or password is not right.',
  signed_out: 'You were signed out. Sign in again.',
  offline: 'There is no connection. Check the network and try again.',
  failed: 'Something went wrong on the server. Try again in a moment.',
  email_taken: 'There is already an account with this email.',
  weak_password: 'Use at least 10 characters, and not a common password.',
  rate_limited: 'Too many tries. Wait a few minutes, then try again.',
  not_found: 'Something went wrong on the server. Try again in a moment.',
};
const REASON_TEXT = { inactive: 'Has not used the app for 7 days or more', near_gap: 'Has been stuck on the same missing step for 7 days or more' };
const STAGE_TEXT = { discover: 'Answering questions', learn: 'Reading about an option', apply: 'Preparing to apply', family: 'Family has heard the summary' };
const CONSENT_TEXT = { none: 'Shares counts only', basic: 'Shares matches', full: 'Shares all matches' };

type Names = Record<string, string>;

async function opportunityNames(packs: PackStore): Promise<Names> {
  try {
    const index = await packs.loadIndex();
    const names: Names = {};
    for (const entry of index.data_packs) {
      await packs.ensurePack(entry.pack_id, entry.content_hash, undefined, { include: (file) => !isAudioFile(file) });
      const { opportunities } = await packs.readJson<{ opportunities: { opportunity_id: string; name_en: string }[] }>(entry.pack_id, 'opportunities.json');
      for (const item of opportunities) names[item.opportunity_id] = item.name_en;
    }
    return names;
  } catch {
    return {};
  }
}

function errorText(error: unknown): string {
  return ERROR_TEXT[error instanceof TeacherApiError ? error.kind : 'failed'];
}

function SignIn({ api, onToken }: { api: TeacherApi; onToken: (token: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      onToken(await api.signIn(String(form.get('username') ?? ''), String(form.get('password') ?? '')));
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="ll-teacher__form" onSubmit={(event) => void submit(event)} data-testid="teacher-signin">
      <label>
        User name
        <input name="username" autoComplete="username" required data-testid="teacher-username" />
      </label>
      <label>
        Password
        <input name="password" type="password" autoComplete="current-password" required data-testid="teacher-password" />
      </label>
      {error && (
        <p className="ll-teacher__error" role="alert" data-testid="teacher-error">
          <TriangleAlert aria-hidden="true" size={20} />
          {error}
        </p>
      )}
      <button type="submit" className="ll-teacher__button" disabled={busy} data-testid="teacher-submit">
        Sign in
      </button>
    </form>
  );
}

function Matches({ student, names }: { student: ClassStudent; names: Names }) {
  if (!student.matches) return <p className="ll-teacher__note">This student has not shared matches.</p>;
  if (student.matches.length === 0) return <p className="ll-teacher__note">No matches shared yet.</p>;
  return (
    <ul className="ll-teacher__matches" data-testid={`matches-${student.profile_id}`}>
      {student.matches.map((match) => (
        <li key={match.opportunity_id}>
          <strong>{names[match.opportunity_id] ?? match.opportunity_id}</strong>: {match.status === 'near' ? 'Near' : match.status === 'eligible' ? 'Eligible' : 'Needs information'}
          {match.applied && ' (applied)'}
          {match.gaps.length > 0 && <span> Missing: {match.gaps.map((gap) => gap.fix_type).join(', ')}</span>}
          {match.sensitive && <span> (sensitive)</span>}
        </li>
      ))}
    </ul>
  );
}

function StudentRow({ student, names, onFollowUp }: { student: ClassStudent; names: Names; onFollowUp: (student: ClassStudent) => void }) {
  return (
    <li className="ll-teacher__student" data-testid={`student-${student.first_name}`} data-stuck={student.stuck} data-followed-up={student.followed_up}>
      <h2>
        {student.first_name}
        {student.stuck && (
          <span className="ll-teacher__stuck" data-testid="stuck-flag">
            <TriangleAlert aria-hidden="true" size={16} />
            Stuck
          </span>
        )}
      </h2>
      {student.stuck_reasons.map((reason) => (
        <p key={reason}>{REASON_TEXT[reason]}</p>
      ))}
      <p>
        {STAGE_TEXT[student.journey_stage]}. Applications sent: <strong data-testid="applied-total">{student.applied_total}</strong>.
      </p>
      <p>
        Eligible {student.counts.eligible}, near {student.counts.near}, needs information {student.counts.need_info}.
      </p>
      <p className="ll-teacher__note">
        {CONSENT_TEXT[student.consent_level]}. Last active {student.last_active_at ? formatWhen(student.last_active_at) : 'never'}.
      </p>
      <Matches student={student} names={names} />
      <button type="button" className="ll-teacher__button" aria-pressed={student.followed_up} data-testid={`followed-up-${student.first_name}`} onClick={() => onFollowUp(student)}>
        {student.followed_up && <Check aria-hidden="true" size={18} />}
        {student.followed_up ? 'Followed up' : 'Mark as followed up'}
      </button>
    </li>
  );
}

function ClassPage({ api, token, packs, onSignedOut }: { api: TeacherApi; token: string; packs: PackStore; onSignedOut: () => void }) {
  const [classes, setClasses] = useState<ClassSummary[] | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [view, setView] = useState<ClassView | null>(null);
  const [names, setNames] = useState<Names>({});
  const [error, setError] = useState<string | null>(null);

  const fail = useCallback(
    (failure: unknown) => {
      if (failure instanceof TeacherApiError && failure.kind === 'signed_out') onSignedOut();
      setError(errorText(failure));
    },
    [onSignedOut],
  );

  useEffect(() => {
    api.classes(token).then((list) => {
      setClasses(list);
      if (list.length === 1 && list[0]) setCode(list[0].class_code);
    }, fail);
    void opportunityNames(packs).then(setNames);
  }, [api, token, packs, fail]);

  const refresh = useCallback(() => {
    if (!code) return;
    setError(null);
    api.classView(token, code).then(setView, fail);
  }, [api, token, code, fail]);
  useEffect(refresh, [refresh]);

  const followUp = (student: ClassStudent) => {
    if (!code) return;
    api.setFollowedUp(token, code, student.profile_id, !student.followed_up).then(
      (updated) =>
        setView((current) =>
          current ? { ...current, students: current.students.map((s) => (s.profile_id === updated.profile_id ? { ...s, followed_up: updated.followed_up } : s)) } : current,
        ),
      fail,
    );
  };

  return (
    <>
      {error && (
        <p className="ll-teacher__error" role="alert" data-testid="teacher-error">
          <TriangleAlert aria-hidden="true" size={20} />
          {error}
        </p>
      )}
      {classes && classes.length > 1 && !code && (
        <ul className="ll-teacher__list">
          {classes.map((item) => (
            <li key={item.class_code}>
              <button type="button" className="ll-teacher__button" data-testid={`class-${item.class_code}`} onClick={() => setCode(item.class_code)}>
                {item.name} ({item.student_count} students)
              </button>
            </li>
          ))}
        </ul>
      )}
      {view && (
        <section data-testid="class-view" data-class={view.class_code}>
          <h2>{view.name}</h2>
          <button type="button" className="ll-teacher__button ll-teacher__button--quiet" data-testid="teacher-refresh" onClick={refresh}>
            <RefreshCw aria-hidden="true" size={18} />
            Refresh
          </button>
          <ul className="ll-teacher__list">
            {view.students.map((student) => (
              <StudentRow key={student.profile_id} student={student} names={names} onFollowUp={followUp} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export function TeacherScreen({ api, packs }: { api: TeacherApi; packs: PackStore }) {
  const [token, setToken] = useTeacherToken();
  return (
    <main className="ll-teacher" data-testid="teacher-page" lang="en">
      <div className="ll-teacher__head">
        <span className="ll-badge-icon ll-badge-icon--large">
          <School aria-hidden="true" size={26} />
        </span>
        <h1>Your class</h1>
        {!token && <p className="ll-teacher__lead">Sign in to see who needs a nudge. Caste and income are never shown.</p>}
      </div>
      {token ? (
        <>
          <ClassPage api={api} token={token} packs={packs} onSignedOut={() => setToken(null)} />
          <button type="button" className="ll-teacher__textbtn" data-testid="teacher-signout" onClick={() => setToken(null)}>
            <LogOut aria-hidden="true" size={18} />
            Sign out
          </button>
        </>
      ) : (
        <SignIn api={api} onToken={setToken} />
      )}
    </main>
  );
}

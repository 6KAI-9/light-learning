// The teacher's own profile (PROF-2, row 51) and the card a student sees (§6.11). The badge says exactly what
// was proved: never "verified teacher", since an address at a college does not prove someone teaches there.
import { BadgeCheck, CircleAlert, Pencil, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TeacherApiError, type TeacherApi, type TeacherCard, type TeacherProfile as Profile, type Verification } from '../../providers/teacher';

const DESIGNATION: Record<string, string> = {
  teacher: 'Teacher',
  lecturer: 'Lecturer',
  principal: 'Principal',
  training_officer: 'Training Officer',
  coordinator: 'Coordinator',
};
const INSTITUTION: Record<string, string> = {
  school: 'School',
  junior_college: 'Junior College',
  iti: 'ITI',
  polytechnic: 'Polytechnic',
  degree_college: 'Degree College',
  ngo: 'NGO',
};

export function verificationText(verification: Verification): string {
  switch (verification.kind) {
    case 'email':
      return `Verified: email at ${verification.detail ?? 'the institution'}`;
    case 'invite':
      return `Verified: invited by ${verification.detail ?? 'a colleague'}`;
    case 'seed':
      return 'Verified: set up for the demo';
    default:
      return 'Unverified teacher';
  }
}

export function VerificationBadge({ verification }: { verification: Verification }) {
  const verified = verification.kind !== 'none';
  return (
    <span className={`ll-chip ll-chip--${verified ? 'good' : 'near'}`} data-testid="verification-badge" data-kind={verification.kind}>
      {verified ? <BadgeCheck aria-hidden="true" size={16} /> : <CircleAlert aria-hidden="true" size={16} />}
      {verificationText(verification)}
    </span>
  );
}

/** What a student sees: only the name, designation, institution and badge. */
export function TeacherCardView({ card }: { card: TeacherCard }) {
  return (
    <section className="ll-card" aria-label="Your teacher" data-testid="teacher-card">
      <h2 data-testid="teacher-card-name">{card.name}</h2>
      <p>
        <span data-testid="teacher-card-designation">{DESIGNATION[card.designation] ?? card.designation}</span>
        {', '}
        <span data-testid="teacher-card-institution">{card.institution}</span>
      </p>
      <VerificationBadge verification={card.verification} />
    </section>
  );
}

export function TeacherProfileView({ api, token }: { api: TeacherApi; token: string }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [hours, setHours] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    api.profile(token).then(
      (loaded) => active && setProfile(loaded),
      (failure) => active && setFailed(!(failure instanceof TeacherApiError && (failure.kind === 'signed_out' || failure.kind === 'not_found'))),
    );
    return () => {
      active = false;
    };
  }, [api, token]);

  if (failed) return <p className="ll-teacher__note">Your profile could not be loaded. Try again in a moment.</p>;
  if (!profile) return null;

  const saveHours = async () => {
    try {
      setProfile(await api.updateProfile(token, { office_hours: hours.trim() === '' ? null : hours.trim() }));
      setEditing(false);
    } catch {
      setFailed(true);
    }
  };

  return (
    <section className="ll-teacher__profile" aria-label="Your profile" data-testid="teacher-profile">
      <h2 data-testid="teacher-profile-name">{profile.name}</h2>
      <VerificationBadge verification={profile.verification} />
      <dl className="ll-teacher__facts">
        <dt>Designation</dt>
        <dd data-testid="teacher-profile-designation">{DESIGNATION[profile.designation] ?? profile.designation}</dd>
        <dt>Institution</dt>
        <dd data-testid="teacher-profile-institution">{profile.institution}</dd>
        <dt>Institution type</dt>
        <dd data-testid="teacher-profile-type">{INSTITUTION[profile.institution_type] ?? profile.institution_type}</dd>
        <dt>District</dt>
        <dd data-testid="teacher-profile-district">{profile.district}</dd>
        <dt>Email</dt>
        <dd>{profile.email}</dd>
        <dt>Office hours</dt>
        <dd data-testid="teacher-profile-hours">
          {editing ? (
            <span className="ll-teacher__inline">
              <input aria-label="Office hours" maxLength={120} value={hours} onChange={(event) => setHours(event.target.value)} />
              <button type="button" className="ll-teacher__button" onClick={() => void saveHours()}>
                <Save aria-hidden="true" size={18} />
                Save
              </button>
            </span>
          ) : (
            <>
              {profile.office_hours ?? 'Not set'}
              <button
                type="button"
                className="ll-teacher__textbtn"
                onClick={() => {
                  setHours(profile.office_hours ?? '');
                  setEditing(true);
                }}
              >
                <Pencil aria-hidden="true" size={16} />
                Edit
              </button>
            </>
          )}
        </dd>
      </dl>
      <h3>Your classes</h3>
      {profile.classes.length === 0 ? (
        <p className="ll-teacher__note">No classes yet.</p>
      ) : (
        <ul className="ll-teacher__codes" data-testid="teacher-profile-classes">
          {profile.classes.map((item) => (
            <li key={item.class_code}>
              {item.name}: <strong>{item.class_code}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

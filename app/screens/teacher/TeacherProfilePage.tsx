// The teacher's own profile as a page of the teacher area (PROF-2). Needs the sign-in from the auth card.
import { useRouter } from '../router';
import { TeacherProfileView } from './TeacherProfile';
import { useTeacherToken } from './session';
import type { TeacherApi } from '../../providers/teacher';
import './teacher.css';

export function TeacherProfilePage({ api }: { api: TeacherApi }) {
  const [token] = useTeacherToken();
  const router = useRouter();
  return (
    <main className="ll-teacher" data-testid="teacher-profile-page" lang="en">
      <h1>Your profile</h1>
      {token ? (
        <TeacherProfileView api={api} token={token} />
      ) : (
        <>
          <p className="ll-teacher__note">Log in to see your profile.</p>
          <button type="button" className="ll-teacher__button" onClick={() => router.go('/')}>
            Log in
          </button>
        </>
      )}
    </main>
  );
}

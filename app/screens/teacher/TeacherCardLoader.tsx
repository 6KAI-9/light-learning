// The student's view of their teacher (PROF-2): the card for the class code saved on this phone. It is fetched when
// the phone is online and kept (name, designation, institution, badge: nothing private) so it also shows offline.
import { useEffect, useState } from 'react';
import type { TeacherCard } from '../../providers/teacher';
import { useApp } from '../state/AppContext';
import { TeacherCardView } from './TeacherProfile';

const CACHE_PREFIX = 'll.teachercard.';

function cached(code: string): TeacherCard | null {
  try {
    const raw = window.localStorage.getItem(CACHE_PREFIX + code);
    return raw ? (JSON.parse(raw) as TeacherCard) : null;
  } catch {
    return null;
  }
}

export function TeacherCardLoader({ code }: { code: string }) {
  const { services } = useApp();
  const [card, setCard] = useState<TeacherCard | null>(() => cached(code));

  useEffect(() => {
    let active = true;
    setCard(cached(code));
    services.teacher.classTeacher(code).then(
      (found) => {
        if (!active) return;
        setCard(found);
        try {
          window.localStorage.setItem(CACHE_PREFIX + code, JSON.stringify(found));
        } catch {
          // Without storage the card shows only while online; harmless.
        }
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [code, services.teacher]);

  return card ? <TeacherCardView card={card} /> : null;
}

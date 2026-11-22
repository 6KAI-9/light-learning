// "Download my data" and "Delete profile" (RIGHTS-1, row 66). Both ask for the PIN again, because phones are shared. The download
// warns first that the file is not protected by the PIN; the delete warns that it cannot be undone and then removes the profile, its
// answers, photo and recorded name from this phone. Both work with no network.
import { Download, Trash2, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useLabel } from '../shell/labels';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { buildExport, EXPORT_NOTE } from '../state/export-data';
import { PinPad } from './PinPad';

type Mode = 'idle' | 'export' | 'delete';

export function RightsActions() {
  const { session, pack, now, verifyPin, deleteProfile } = useApp();
  const label = useLabel();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('idle');
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  if (!session) return null;

  const open = (next: Mode) => {
    setMode(next);
    setWrong(false);
    setSaved(false);
  };

  const download = () => {
    const data = JSON.stringify(buildExport(session.profile, session.state, pack, now()), null, 2);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    link.download = `light-learning-${session.profile.first_name}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const confirm = async (pin: string) => {
    setBusy(true);
    setWrong(false);
    try {
      if (!(await verifyPin(pin))) {
        setWrong(true);
        return;
      }
      if (mode === 'export') {
        download();
        setSaved(true);
      } else if (mode === 'delete') {
        await deleteProfile();
        router.replace('/');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="ll-pair">
        <button type="button" className="ll-action ll-action--quiet" data-testid="profile-download" aria-expanded={mode === 'export'} onClick={() => open('export')}>
          <Download aria-hidden="true" size={20} />
          {label('ui.profile_download', 'Download my data')}
        </button>
        <button type="button" className="ll-action ll-action--quiet ll-textbtn--danger" data-testid="profile-delete" aria-expanded={mode === 'delete'} onClick={() => open('delete')}>
          <Trash2 aria-hidden="true" size={20} />
          {label('ui.profile_delete', 'Delete profile')}
        </button>
      </div>
      {mode !== 'idle' && (
        <section
          className={`ll-card ll-rights${mode === 'delete' ? ' ll-rights--danger' : ''}`}
          role="alertdialog"
          aria-label={mode === 'export' ? label('ui.profile_download', 'Download my data') : label('ui.profile_delete', 'Delete profile')}
          data-testid={mode === 'export' ? 'export-confirm' : 'profile-delete-confirm'}
        >
          <p className="ll-rights__warning" data-testid={mode === 'export' ? 'export-warning' : 'delete-warning'}>
            <TriangleAlert aria-hidden="true" size={20} />
            {mode === 'export'
              ? label('ui.rights_export_warning', EXPORT_NOTE)
              : label('ui.profile_delete_warning', 'This removes your profile, your answers and your photo from this phone. It cannot be undone.')}
          </p>
          {saved ? (
            <p role="status" data-testid="export-done">
              {label('ui.rights_export_done', 'Your data was saved as a file.')}
            </p>
          ) : (
            <>
              <p>{mode === 'export' ? label('ui.rights_pin_export', 'Type your PIN to download.') : label('ui.rights_pin_delete', 'Type your PIN to delete this profile.')}</p>
              <PinPad busy={busy} onComplete={(pin) => void confirm(pin)} />
              {wrong && (
                <p className="ll-alert" role="alert" data-testid="rights-wrong-pin">
                  <TriangleAlert aria-hidden="true" size={20} />
                  {label('ui.wrong_pin', 'Those numbers are not right.')}
                </p>
              )}
            </>
          )}
          <button type="button" className="ll-textbtn" data-testid="rights-cancel" onClick={() => open('idle')}>
            {saved ? label('ui.a11y_close', 'Close') : label('ui.profile_keep', 'Keep my profile')}
          </button>
        </section>
      )}
    </>
  );
}

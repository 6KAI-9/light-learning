// The student's profile (PROF-1, row 50): avatar or photo, details, progress, and Edit, Accessibility,
// Download my data and Delete profile (RIGHTS-1). Editing a date of birth, stage, district or relocation re-runs
// matching at once, because those are the engine's own fields. The photo is kept only inside the vault.
import { Accessibility, Camera, Check, Download, ImagePlus, Pencil, Trash2, TriangleAlert, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { nextInterviewStep } from '../../core';
import { useLabel } from '../shell/labels';
import { useUiSettings } from '../shell/ui-settings';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import {
  STREAMS,
  STREAM_TEXT,
  applyProfileEdit,
  birthOf,
  districtOf,
  progressOf,
  relocateOf,
  stageOf,
  type ProfileEdit,
} from '../state/profile-details';
import { regionChoices } from '../state/newest-pack';
import { AVATARS, avatarName } from './avatars';
import { Frame, Picture } from './common';
import { MONTHS, birthYears, monthNamer } from './birth-options';
import { PhotoError, prepareSquarePhoto } from './photo';
import { usePhoto } from './use-photo';

export function ProfileScreen() {
  const { session, pack, evaluation, index, bundle, now, t, update, updatePicker, deleteProfile, settings } = useApp();
  const label = useLabel();
  const router = useRouter();
  const { setPanelOpen } = useUiSettings();
  const photo = usePhoto();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [name, setName] = useState('');
  const [picture, setPicture] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [stage, setStage] = useState('');
  const [district, setDistrict] = useState('');
  const [relocate, setRelocate] = useState('');
  const [stream, setStream] = useState('');
  const [languages, setLanguages] = useState<string[]>([]);
  const [chosenPhoto, setChosenPhoto] = useState<Uint8Array | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const state = session?.state;
  const interviewDone = useMemo(
    () => (state && pack ? nextInterviewStep(state.input, pack, now()).type === 'done' : false),
    // The next step only changes with the answers or the pack.
    [state?.input, pack],
  );
  if (!session || !state) return null;

  const locale = bundle?.speechLang ?? 'en-IN';
  const birth = birthOf(state);
  const monthName = monthNamer(locale);
  const stageQuestion = pack?.questions.find((question) => question.field_id === 'f_education_stage');
  const stages = (stageQuestion?.options ?? []).filter((option) => typeof option.value === 'string');
  const stageLabel = (value: string | null) => {
    const option = stages.find((candidate) => candidate.value === value);
    return option ? t(`option.${option.option_id}`) : null;
  };
  const districts = regionChoices(index?.data_packs ?? []);
  const districtName = (code: string | null) => (code ? (bundle?.has(`district.${code}.name`) ? t(`district.${code}.name`) : code) : null);
  const languageList = index?.language_packs ?? [];
  const languageName = (code: string) => languageList.find((entry) => entry.language === code)?.native_name ?? code;
  const thisYear = Number(now().slice(0, 4));
  const years = birthYears(thisYear);
  const progress = progressOf(state, interviewDone, evaluation);
  const relocation = relocateOf(state);
  const none = label('ui.profile_not_set', 'Not set');

  const startEdit = () => {
    setName(session.profile.first_name);
    setPicture(session.profile.picture);
    setMonth(birth?.month ?? '');
    setYear(birth?.year ?? '');
    setStage(stageOf(state) ?? '');
    setDistrict(districtOf(state) ?? settings.district ?? '');
    setRelocate(relocation === null ? '' : relocation ? 'yes' : 'no');
    setStream(state.details?.stream ?? '');
    setLanguages(state.details?.languages ?? []);
    setChosenPhoto(null);
    setProblem(null);
    setEditing(true);
  };

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return;
    setProblem(null);
    try {
      setChosenPhoto(await prepareSquarePhoto(file));
    } catch (failure) {
      setProblem(failure instanceof PhotoError ? failure.message : label('ui.profile_photo_failed', 'The photo could not be used. Try another one.'));
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const edit: ProfileEdit = {
        birth: month && year ? `${year}-${month}` : undefined,
        stage: stage || undefined,
        district: district || undefined,
        relocate: relocate === '' ? undefined : relocate === 'yes' ? true : relocate === 'no' ? false : null,
        stream,
        languages,
      };
      await update((current, instant) => applyProfileEdit(current, edit, instant));
      const trimmed = name.trim();
      if (trimmed !== '' && (trimmed !== session.profile.first_name || picture !== session.profile.picture)) {
        await updatePicker({ first_name: trimmed, picture });
      }
      if (chosenPhoto) await photo.save(chosenPhoto);
      setEditing(false);
    } catch {
      setProblem(t('ui.error_title'));
    } finally {
      setSaving(false);
    }
  };

  const download = () => {
    const data = JSON.stringify({ first_name: session.profile.first_name, picture: session.profile.picture, state }, null, 2);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    link.download = `light-learning-${session.profile.first_name}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const remove = async () => {
    await deleteProfile();
    router.replace('/');
  };

  const ring = 2 * Math.PI * 26;
  return (
    <Frame showBack>
      <h1 className="ll-title" data-testid="profile-title">
        {label('ui.profile_title', 'Your profile')}
      </h1>

      <section className="ll-card ll-profile__head" aria-label={label('ui.profile_summary', 'Your details')}>
        <div className="ll-profile__who">
          {photo.url ? (
            <img className="ll-profile__photo" src={photo.url} width={88} height={88} alt={label('ui.profile_photo_alt', 'Your photo')} />
          ) : (
            <Picture id={session.profile.picture} size={88} />
          )}
          <div>
            <p className="ll-profile__name" data-testid="profile-first-name">
              {session.profile.first_name}
            </p>
            <p className="ll-note" data-testid="profile-progress">
              {label('ui.steps_done', '{done} of {total} steps done', { done: progress.done, total: progress.total })}
            </p>
          </div>
          <svg className="ll-ring" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="26" className="ll-ring__track" />
            <circle cx="32" cy="32" r="26" className="ll-ring__bar" strokeDasharray={`${(ring * progress.done) / progress.total} ${ring}`} transform="rotate(-90 32 32)" />
          </svg>
        </div>
        {photo.url && !editing && (
          <button type="button" className="ll-textbtn ll-profile__delete-photo" data-testid="delete-photo" onClick={() => void photo.remove()}>
            <Trash2 aria-hidden="true" size={18} />
            {label('ui.profile_delete_photo', 'Delete photo')}
          </button>
        )}
      </section>

      {!editing ? (
        <>
          <dl className="ll-facts" data-testid="profile-details">
            <div>
              <dt>{label('ui.profile_birth', 'Born')}</dt>
              <dd>{birth ? `${monthName(birth.month)} ${birth.year}` : none}</dd>
            </div>
            <div>
              <dt>{label('ui.class_or_stage', 'Class or stage')}</dt>
              <dd>{stageLabel(stageOf(state)) ?? none}</dd>
            </div>
            <div>
              <dt>{label('ui.profile_district', 'District')}</dt>
              <dd>{districtName(districtOf(state)) ?? none}</dd>
            </div>
            <div>
              <dt>{label('ui.profile_stream', 'Stream')}</dt>
              <dd>{state.details?.stream ? STREAM_TEXT[state.details.stream as keyof typeof STREAM_TEXT] ?? state.details.stream : none}</dd>
            </div>
            <div>
              <dt>{label('ui.profile_languages', 'Languages spoken')}</dt>
              <dd>{state.details?.languages?.length ? state.details.languages.map(languageName).join(', ') : none}</dd>
            </div>
            <div>
              <dt>{label('ui.profile_relocate', 'Can move for study or work')}</dt>
              <dd>{relocation === null ? none : relocation ? label('ui.yes', 'Yes') : label('ui.no', 'No')}</dd>
            </div>
          </dl>
          <button type="button" className="ll-action" data-testid="profile-edit" onClick={startEdit}>
            <Pencil aria-hidden="true" size={20} />
            {label('ui.profile_edit', 'Edit')}
          </button>
          <div className="ll-pair">
            <button type="button" className="ll-action ll-action--quiet" data-testid="profile-accessibility" onClick={() => setPanelOpen(true)}>
              <Accessibility aria-hidden="true" size={20} />
              {label('ui.profile_accessibility', 'Accessibility')}
            </button>
            <button type="button" className="ll-action ll-action--quiet" data-testid="profile-download" onClick={download}>
              <Download aria-hidden="true" size={20} />
              {label('ui.profile_download', 'Download my data')}
            </button>
          </div>
          {!confirmDelete ? (
            <button type="button" className="ll-textbtn ll-textbtn--danger" data-testid="profile-delete" onClick={() => setConfirmDelete(true)}>
              <Trash2 aria-hidden="true" size={18} />
              {label('ui.profile_delete', 'Delete profile')}
            </button>
          ) : (
            <section className="ll-alert ll-profile__confirm" role="alertdialog" aria-label={label('ui.profile_delete', 'Delete profile')} data-testid="profile-delete-confirm">
              <TriangleAlert aria-hidden="true" size={20} />
              <div>
                <p>{label('ui.profile_delete_warning', 'This removes your profile, your answers and your photo from this phone. It cannot be undone.')}</p>
                <div className="ll-pair">
                  <button type="button" className="ll-action ll-action--quiet" onClick={() => setConfirmDelete(false)}>
                    {label('ui.profile_keep', 'Keep my profile')}
                  </button>
                  <button type="button" className="ll-action ll-action--danger" data-testid="profile-delete-yes" onClick={() => void remove()}>
                    {label('ui.profile_delete_yes', 'Delete it')}
                  </button>
                </div>
              </div>
            </section>
          )}
        </>
      ) : (
        <form
          className="ll-form ll-form--flat"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <label>
            {t('ui.first_name')}
            <input className="ll-input" value={name} maxLength={30} autoComplete="off" onChange={(event) => setName(event.target.value)} />
          </label>

          <fieldset className="ll-fieldset">
            <legend>{label('ui.profile_photo', 'Photo')}</legend>
            <div className="ll-pair">
              <label className="ll-action ll-action--quiet ll-filebutton">
                <ImagePlus aria-hidden="true" size={20} />
                {label('ui.profile_gallery', 'Choose a photo')}
                <input type="file" accept="image/*" className="ll-offscreen" data-testid="photo-gallery" onChange={(event) => void choosePhoto(event.target.files?.[0])} />
              </label>
              <label className="ll-action ll-action--quiet ll-filebutton">
                <Camera aria-hidden="true" size={20} />
                {label('ui.profile_camera', 'Take a photo')}
                <input type="file" accept="image/*" capture="user" className="ll-offscreen" data-testid="photo-camera" onChange={(event) => void choosePhoto(event.target.files?.[0])} />
              </label>
            </div>
            {chosenPhoto && <p className="ll-callout">{label('ui.profile_photo_ready', 'Your photo is ready. Press Save to keep it.')}</p>}
            {photo.url && (
              <button type="button" className="ll-textbtn" data-testid="delete-photo-edit" onClick={() => void photo.remove()}>
                <Trash2 aria-hidden="true" size={18} />
                {label('ui.profile_delete_photo', 'Delete photo')}
              </button>
            )}
          </fieldset>

          <fieldset className="ll-fieldset">
            <legend>{label('ui.profile_avatar', 'Or choose a picture')}</legend>
            <div className="ll-avatars" role="group">
              {AVATARS.map((avatar) => (
                <button
                  type="button"
                  key={avatar}
                  className={`ll-avatar${picture === avatar ? ' is-selected' : ''}`}
                  aria-label={avatarName(avatar)}
                  aria-pressed={picture === avatar}
                  onClick={() => setPicture(avatar)}
                >
                  <Picture id={avatar} size={48} />
                  {picture === avatar && (
                    <span className="ll-tile__tick" aria-hidden="true">
                      <Check size={14} strokeWidth={3} />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="ll-pair">
            <label>
              {label('ui.birth_month', 'Birth month')}
              <select className="ll-input ll-select" value={month} onChange={(event) => setMonth(event.target.value)}>
                <option value="" />
                {MONTHS.map((code) => (
                  <option key={code} value={code}>
                    {monthName(code)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {label('ui.birth_year', 'Birth year')}
              <select className="ll-input ll-select" value={year} onChange={(event) => setYear(event.target.value)}>
                <option value="" />
                {years.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            {label('ui.class_or_stage', 'Class or stage')}
            <select className="ll-input ll-select" value={stage} onChange={(event) => setStage(event.target.value)}>
              <option value="" />
              {stages.map((option) => (
                <option key={option.option_id} value={String(option.value)}>
                  {t(`option.${option.option_id}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {label('ui.profile_district', 'District')}
            <select className="ll-input ll-select" value={district} onChange={(event) => setDistrict(event.target.value)}>
              {districts.map((entry) => (
                <option key={entry.district} value={entry.district}>
                  {districtName(entry.district)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {label('ui.profile_stream', 'Stream')}
            <select className="ll-input ll-select" value={stream} onChange={(event) => setStream(event.target.value)}>
              <option value="" />
              {STREAMS.map((value) => (
                <option key={value} value={value}>
                  {STREAM_TEXT[value]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {label('ui.profile_relocate', 'Can move for study or work')}
            <select className="ll-input ll-select" value={relocate} onChange={(event) => setRelocate(event.target.value)}>
              <option value="">{t('common.dont_know')}</option>
              <option value="yes">{label('ui.yes', 'Yes')}</option>
              <option value="no">{label('ui.no', 'No')}</option>
            </select>
          </label>
          <fieldset className="ll-fieldset">
            <legend>{label('ui.profile_languages', 'Languages spoken')}</legend>
            {languageList.map((entry) => (
              <label key={entry.language} className="ll-checkbox">
                <input
                  type="checkbox"
                  checked={languages.includes(entry.language)}
                  onChange={(event) => setLanguages((current) => (event.target.checked ? [...current, entry.language] : current.filter((code) => code !== entry.language)))}
                />
                {entry.native_name}
              </label>
            ))}
          </fieldset>

          {problem && (
            <p className="ll-alert" role="alert">
              <TriangleAlert aria-hidden="true" size={20} />
              {problem}
            </p>
          )}
          <button type="submit" className="ll-action" disabled={saving} data-testid="profile-save">
            {label('ui.profile_save', 'Save')}
          </button>
          <button type="button" className="ll-action ll-action--quiet" onClick={() => setEditing(false)}>
            <X aria-hidden="true" size={20} />
            {label('ui.profile_cancel', 'Cancel')}
          </button>
        </form>
      )}
    </Frame>
  );
}

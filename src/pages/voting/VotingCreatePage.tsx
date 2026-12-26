import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Info, Save, Send } from 'lucide-react';
import { dateKey } from '../../calendarDates';
import GermanDateTimeField from '../../components/GermanDateTimeField';
import SpotHeader from '../../components/voting/SpotHeader';
import VotingProgress from '../../components/voting/VotingProgress';
import { createEventId } from '../../services/eventId';
import { geocodeAddress } from '../../services/geoService';
import { loadProfileVenue } from '../../services/profileVenue';
import {
  publishVoting,
  saveVoting,
} from '../../services/votingDraftService';
import type { Spot, VotingRecord, VotingStatus } from '../../types/voting';
import { updateVotingDates } from './votingFormDates';

type VotingCreatePageProps = {
  onBack: () => void;
  onPublished: () => void;
  draft?: VotingRecord | null;
  profileId?: string | number | null;
  isModal?: boolean;
  isWorkspace?: boolean;
  backLabel?: string;
  initialDate?: string;
};

type VotingFormValues = {
  title: string;
  venueName: string;
  street: string;
  zip: string;
  city: string;
  eventDate: string;
  startTime: string;
  applicationEndsAtDate: string;
  applicationEndsAtTime: string;
  votingEndsAtDate: string;
  votingEndsAtTime: string;
  description: string;
  genre: string;
  capacity: string;
};

type VotingFormErrors = Partial<Record<keyof VotingFormValues, string>>;
type DeadlineField =
  | 'applicationEndsAtDate'
  | 'applicationEndsAtTime'
  | 'votingEndsAtDate'
  | 'votingEndsAtTime';

function deadlineEdits(edited: boolean): Record<DeadlineField, boolean> {
  return {
    applicationEndsAtDate: edited,
    applicationEndsAtTime: edited,
    votingEndsAtDate: edited,
    votingEndsAtTime: edited,
  };
}

const initialFormValues: VotingFormValues = {
  title: '',
  venueName: '',
  street: '',
  zip: '',
  city: '',
  eventDate: '',
  startTime: '',
  applicationEndsAtDate: '',
  applicationEndsAtTime: '',
  votingEndsAtDate: '',
  votingEndsAtTime: '',
  description: '',
  genre: '',
  capacity: '',
};

const inputClassName =
  'mt-1.5 w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 font-sans text-sm font-normal normal-case tracking-normal text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none transition';

const labelClassName = 'text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5 block';

function getLocalDateTime(date: string, time: string) {
  if (!date || !time) return null;
  const parsed = new Date(`${date}T${time}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getLocalDateTimeFields(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return { date: '', time: '' };

  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  const hours = String(parsed.getHours()).padStart(2, '0');
  const minutes = String(parsed.getMinutes()).padStart(2, '0');

  return {
    date: `${year}-${month}-${day}`,
    time: `${hours}:${minutes}`,
  };
}

function getDraftFormValues(draft: VotingRecord): VotingFormValues {
  const applicationDeadline = getLocalDateTimeFields(draft.applicationEndsAt);
  const votingDeadline = getLocalDateTimeFields(draft.votingEndsAt);

  return {
    title: draft.title || '',
    venueName: draft.venueName || draft.venue || '',
    street: draft.street || '',
    zip: draft.zip || '',
    city: draft.city || '',
    eventDate: draft.eventDate || draft.event_date || '',
    startTime: draft.startTime || '',
    applicationEndsAtDate: draft.applicationEndsAtDate || applicationDeadline.date,
    applicationEndsAtTime: draft.applicationEndsAtTime || applicationDeadline.time,
    votingEndsAtDate: draft.votingEndsAtDate || votingDeadline.date,
    votingEndsAtTime: draft.votingEndsAtTime || votingDeadline.time,
    description: draft.description || '',
    genre: draft.genre || '',
    capacity: String(draft.capacity || ''),
  };
}

function getInitialValues(draft: VotingRecord | null, initialDate: string): VotingFormValues {
  if (draft) return getDraftFormValues(draft);
  if (!initialDate) return initialFormValues;
  return {
    ...updateVotingDates(initialFormValues, 'eventDate', initialDate, deadlineEdits(false), new Date()),
    startTime: '20:00',
  };
}

function validateForm(values: VotingFormValues): VotingFormErrors {
  const errors: VotingFormErrors = {};
  const applicationDeadline = getLocalDateTime(
    values.applicationEndsAtDate,
    values.applicationEndsAtTime,
  );
  const votingDeadline = getLocalDateTime(
    values.votingEndsAtDate,
    values.votingEndsAtTime,
  );
  const eventDateTime = getLocalDateTime(values.eventDate, values.startTime);

  if (!values.title.trim()) errors.title = 'Bitte gib einen Titel ein.';
  if (!values.venueName.trim()) errors.venueName = 'Bitte gib eine Venue oder Location ein.';
  if (!values.eventDate) {
    errors.eventDate = 'Bitte gib ein gültiges Datum im Format TT.MM.JJJJ ein.';
  }
  if (!values.startTime) {
    errors.startTime = 'Bitte gib eine gültige Uhrzeit im Format HH:mm ein.';
  }
  if (!values.applicationEndsAtDate) {
    errors.applicationEndsAtDate = 'Bitte gib ein gültiges Datum im Format TT.MM.JJJJ ein.';
  }
  if (!values.applicationEndsAtTime) {
    errors.applicationEndsAtTime = 'Bitte gib eine gültige Uhrzeit im Format HH:mm ein.';
  }
  if (applicationDeadline && applicationDeadline.getTime() <= Date.now()) {
    errors.applicationEndsAtDate = 'Die Bewerbungsfrist muss in der Zukunft liegen.';
  }
  if (!values.votingEndsAtDate) {
    errors.votingEndsAtDate = 'Bitte gib ein gültiges Datum im Format TT.MM.JJJJ ein.';
  }
  if (!values.votingEndsAtTime) {
    errors.votingEndsAtTime = 'Bitte gib eine gültige Uhrzeit im Format HH:mm ein.';
  }
  if (
    applicationDeadline &&
    votingDeadline &&
    votingDeadline.getTime() <= applicationDeadline.getTime()
  ) {
    errors.votingEndsAtDate = 'Das Voting-Ende muss nach der Bewerbungsfrist liegen.';
  }
  if (!values.description.trim()) errors.description = 'Bitte beschreibe dein Event.';
  if (!values.genre) errors.genre = 'Bitte wähle ein Genre oder eine Kategorie aus.';

  const capacity = Number(values.capacity);
  if (!values.capacity || !Number.isInteger(capacity) || capacity < 1 || capacity > 100000) {
    errors.capacity = 'Bitte gib eine Kapazität zwischen 1 und 100.000 Personen an.';
  }

  if (
    eventDateTime &&
    votingDeadline &&
    eventDateTime.getTime() <= votingDeadline.getTime()
  ) {
    errors.eventDate = 'Das Event muss nach dem Ende des Votings stattfinden.';
  }

  return errors;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;

  return (
    <p id={id} role="alert" className="mt-2 text-xs font-medium text-rose-300">
      {message}
    </p>
  );
}

export default function VotingCreatePage({
  onBack,
  onPublished,
  draft = null,
  profileId,
  isModal = false,
  isWorkspace = false,
  backLabel = 'Zur Übersicht',
  initialDate = '',
}: VotingCreatePageProps) {
  const [values, setValues] = useState<VotingFormValues>(() => getInitialValues(draft, initialDate));
  const editedDeadlines = useRef(deadlineEdits(Boolean(draft)));
  const editedVenueFields = useRef(new Set<keyof VotingFormValues>());
  const [profileError, setProfileError] = useState('');
  const [errors, setErrors] = useState<VotingFormErrors>({});
  const [preview, setPreview] = useState<Spot | null>(null);
  const previewRef = useRef<HTMLElement>(null);
  const previousPreview = useRef<Spot | null>(null);
  const [savedDraftId, setSavedDraftId] = useState<string | null>(
    draft?.id ? String(draft.id) : null,
  );
  const [createdAt, setCreatedAt] = useState<number | null>(draft?.createdAt || null);
  const [savedStatus, setSavedStatus] = useState<VotingStatus>(
    draft?.status || 'draft',
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    if (isModal && preview && !previousPreview.current && preview !== draft) {
      previewRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    previousPreview.current = preview;
  }, [preview, draft, isModal]);

  useEffect(() => {
    editedDeadlines.current = deadlineEdits(Boolean(draft));
    editedVenueFields.current.clear();
    setValues(getInitialValues(draft, initialDate));
    setErrors({});
    setPreview(draft);
    setSavedDraftId(draft?.id ? String(draft.id) : null);
    setCreatedAt(draft?.createdAt || null);
    setSavedStatus(draft?.status || 'draft');
    setSaveError('');
    setSaveMessage('');
    setProfileError('');
  }, [draft, initialDate]);

  useEffect(() => {
    if (draft || !profileId) return undefined;
    let cancelled = false;
    const loadVenue = async () => {
      try {
        const venue = await loadProfileVenue(profileId);
        if (cancelled) return;
        const defaults = {
          venueName: venue.venueName,
          street: venue.street,
          zip: venue.zip,
          city: venue.city,
        };
        setPreview(null);
        setValues((current) => {
          const next = { ...current };
          for (const field of ['venueName', 'street', 'zip', 'city'] as const) {
            if (!editedVenueFields.current.has(field)) next[field] = defaults[field];
          }
          return next;
        });
      } catch (error) {
        console.error('Votingformular: Profildaten konnten nicht geladen werden.', error);
        if (!cancelled) setProfileError('Die Profildaten konnten nicht geladen werden. Bitte gib Location und Adresse selbst ein.');
      }
    };
    loadVenue();
    return () => { cancelled = true; };
  }, [draft, profileId, initialDate]);

  function updateField(field: keyof VotingFormValues, value: string) {
    if (field === 'venueName' || field === 'street' || field === 'zip' || field === 'city') {
      editedVenueFields.current.add(field);
    }
    if (
      field === 'applicationEndsAtDate' || field === 'applicationEndsAtTime' ||
      field === 'votingEndsAtDate' || field === 'votingEndsAtTime'
    ) {
      editedDeadlines.current[field] = true;
    }
    const edited = { ...editedDeadlines.current };
    const now = new Date();
    setValues((current) => updateVotingDates(current, field, value, edited, now));
    setErrors((current) => {
      const next = { ...current, [field]: undefined };
      if (field === 'eventDate') {
        if (!edited.applicationEndsAtDate) next.applicationEndsAtDate = undefined;
        if (!edited.applicationEndsAtTime) next.applicationEndsAtTime = undefined;
        if (!edited.votingEndsAtDate) next.votingEndsAtDate = undefined;
        if (!edited.votingEndsAtTime) next.votingEndsAtTime = undefined;
      } else if (field === 'applicationEndsAtDate' && !edited.applicationEndsAtTime && value) {
        next.applicationEndsAtTime = undefined;
      } else if (field === 'votingEndsAtDate' && !edited.votingEndsAtTime && value) {
        next.votingEndsAtTime = undefined;
      }
      return next;
    });
    setPreview(null);
    setSaveError('');
    setSaveMessage('');
  }

  const today = dateKey(new Date());
  const votingMinDate = values.applicationEndsAtDate > today ? values.applicationEndsAtDate : today;
  const eventMinDate = values.votingEndsAtDate > today ? values.votingEndsAtDate : today;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateForm(values);
    setErrors(nextErrors);
    const applicationDeadline = getLocalDateTime(
      values.applicationEndsAtDate,
      values.applicationEndsAtTime,
    );
    const votingDeadline = getLocalDateTime(
      values.votingEndsAtDate,
      values.votingEndsAtTime,
    );

    if (
      Object.keys(nextErrors).length > 0 ||
      !applicationDeadline ||
      !votingDeadline
    ) {
      setPreview(null);
      return;
    }

    setPreview({
      id: savedDraftId || preview?.id || createEventId(),
      title: values.title.trim(),
      description: values.description.trim(),
      venueName: values.venueName.trim(),
      street: values.street.trim(),
      zip: values.zip.trim(),
      city: values.city.trim(),
      genre: values.genre,
      capacity: Number(values.capacity),
      eventDate: values.eventDate,
      startTime: values.startTime,
      applicationEndsAt: applicationDeadline.toISOString(),
      votingEndsAt: votingDeadline.toISOString(),
      phase: 'application_open',
      isDemo: false,
      winnerCandidateId: null,
    });
  }

  async function createVotingRecord(status: VotingStatus): Promise<VotingRecord | null> {
    if (!preview || !profileId) return null;
    const now = Date.now();
    const { street, zip, city, ...votingPreview } = preview;
    const address = { street: street || '', zip: zip || '', city: city || '' };
    const addressChanged = !draft || address.street !== (draft.street || '') ||
      address.zip !== (draft.zip || '') || address.city !== (draft.city || '');
    let coordinates = null;
    if (addressChanged) {
      const candidates = [
        [address.street, [address.zip, address.city].filter(Boolean).join(' ')].filter(Boolean).join(', '),
        [address.zip, address.city].filter(Boolean).join(' '),
        address.city,
      ].filter(Boolean);
      for (const candidate of candidates) {
        coordinates = await geocodeAddress(candidate);
        if (coordinates) break;
      }
    }
    return {
      ...votingPreview,
      id: savedDraftId || preview.id,
      ownerId: String(profileId),
      owner_id: String(profileId),
      type: 'voting',
      event_type: 'voting',
      status,
      ...(!draft || preview.venueName !== (draft.venueName || draft.venue || '')
        ? { venue: preview.venueName }
        : {}),
      ...(!draft || address.street !== (draft.street || '') ? { street: address.street } : {}),
      ...(!draft || address.zip !== (draft.zip || '') ? { zip: address.zip } : {}),
      ...(!draft || address.city !== (draft.city || '') ? { city: address.city } : {}),
      ...(addressChanged ? { lat: coordinates?.lat ?? null, lng: coordinates?.lng ?? null } : {}),
      event_date: preview.eventDate,
      applicationEndsAtDate: values.applicationEndsAtDate,
      applicationEndsAtTime: values.applicationEndsAtTime,
      votingEndsAtDate: values.votingEndsAtDate,
      votingEndsAtTime: values.votingEndsAtTime,
      createdAt: createdAt || now,
      updatedAt: now,
      isDemo: false,
    };
  }

  async function handleSaveVoting() {
    if (!preview) return;
    if (!profileId) {
      setSaveError('Bitte melde dich an, um ein Voting zu speichern.');
      return;
    }

    setIsSaving(true);
    setSaveError('');
    setSaveMessage('');

    try {
      const votingToSave = await createVotingRecord(savedStatus);
      if (!votingToSave) return;
      await saveVoting(votingToSave, Boolean(savedDraftId));
      setSavedDraftId(votingToSave.id);
      setCreatedAt(votingToSave.createdAt);
      setPreview(votingToSave);
      setSaveMessage(
        savedStatus === 'draft'
          ? savedDraftId
            ? 'Entwurf aktualisiert.'
            : 'Entwurf gespeichert.'
          : 'Voting aktualisiert.',
      );
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Voting konnte nicht gespeichert werden.',
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handlePublish() {
    if (!preview || savedStatus !== 'draft') return;
    if (!profileId) {
      setSaveError('Bitte melde dich an, um ein Voting zu veröffentlichen.');
      return;
    }

    setIsPublishing(true);
    setSaveError('');
    setSaveMessage('');

    try {
      const draftToPublish = await createVotingRecord('draft');
      if (!draftToPublish) return;
      await saveVoting(draftToPublish, Boolean(savedDraftId));
      const eventId = draftToPublish.id;
      setSavedDraftId(eventId);
      setCreatedAt(draftToPublish.createdAt);

      await publishVoting(eventId);
      setSavedStatus('application_open');
      setPreview((current) =>
        current ? { ...current, status: 'application_open' } : current,
      );
      setSaveMessage('Voting veröffentlicht und in der Bewerbungsphase sichtbar.');
      onPublished();
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Voting konnte nicht veröffentlicht werden.',
      );
    } finally {
      setIsPublishing(false);
    }
  }

  return (
    <div className={isModal ? 'text-white' : `${isWorkspace ? '' : 'min-h-screen'} bg-[#030816] px-4 py-8 text-white sm:px-6 lg:py-12`}>
      <main className={`relative mx-auto flex max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-slate-950/95 shadow-2xl backdrop-blur-xl ${isModal ? 'max-h-[90vh]' : ''}`}>
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl" />
        <header className="relative flex shrink-0 items-start justify-between gap-4 border-b border-white/10 p-5 sm:px-6">
          <div>
          <p className="mb-1 text-xs font-mono font-semibold uppercase tracking-widest text-emerald-400">
            // GIGSDA VOTING
          </p>
          <h1 tabIndex={isWorkspace ? -1 : undefined} className="text-2xl font-black tracking-tight">
            {savedDraftId
              ? savedStatus === 'draft'
                ? 'Voting-Entwurf bearbeiten'
                : 'Veröffentlichtes Voting bearbeiten'
              : 'Neues Voting erstellen'}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Lege die Eventdaten und Fristen fest. Speichere das Voting als privaten Entwurf;
            es wird dadurch nicht veröffentlicht.
          </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            aria-label={isModal ? 'Schließen' : backLabel}
            className="shrink-0 rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 font-mono text-xs text-slate-400 transition hover:border-white/20 hover:text-white"
          >
            ✕ {isModal ? 'Schließen' : backLabel}
          </button>
        </header>

        <form
          noValidate
          onSubmit={handleSubmit}
          className="relative flex min-h-0 flex-col"
        >
          <div className={`min-h-0 space-y-4 p-5 sm:px-6 ${isModal ? 'overflow-y-auto' : ''}`}>
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
            <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-emerald-400">01 // Was (Event-Details)</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClassName}>
              Titel
              <input
                className={inputClassName}
                type="text"
                maxLength={100}
                value={values.title}
                onChange={(event) => updateField('title', event.target.value)}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? 'title-error' : undefined}
                placeholder="z. B. Indie Night – Dein Moment auf der Bühne"
                required
              />
              <FieldError id="title-error" message={errors.title} />
            </label>

            <label className={labelClassName}>
              Genre / Kategorie
              <select
                className={inputClassName}
                value={values.genre}
                onChange={(event) => updateField('genre', event.target.value)}
                aria-invalid={Boolean(errors.genre)}
                aria-describedby={errors.genre ? 'genre-error' : undefined}
                required
              >
                <option value="">Bitte auswählen</option>
                <option>Indie &amp; Alternative</option>
                <option>Rock</option>
                <option>Pop</option>
                <option>Electronic</option>
                <option>Hip-Hop</option>
                <option>Jazz &amp; Soul</option>
                <option>Alle Genres</option>
                <option>Sonstiges</option>
              </select>
              <FieldError id="genre-error" message={errors.genre} />
            </label>

            <label className={labelClassName}>
              Kapazität
              <input
                className={inputClassName}
                type="number"
                min={1}
                max={100000}
                step={1}
                value={values.capacity}
                onChange={(event) => updateField('capacity', event.target.value)}
                aria-invalid={Boolean(errors.capacity)}
                aria-describedby={errors.capacity ? 'capacity-error' : undefined}
                placeholder="z. B. 250 Personen"
                required
              />
              <FieldError id="capacity-error" message={errors.capacity} />
            </label>

            <label className={`${labelClassName} sm:col-span-2`}>
              Beschreibung
              <textarea
                className={`${inputClassName} min-h-32 resize-y`}
                maxLength={120}
                value={values.description}
                onChange={(event) => updateField('description', event.target.value)}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={errors.description ? 'description-error' : 'description-hint'}
                placeholder="Was macht den Abend besonders?"
                required
              />
              <span id="description-hint" className="mt-1 block text-right text-xs font-normal text-slate-500">
                {values.description.length} / 120
              </span>
              <FieldError id="description-error" message={errors.description} />
            </label>
          </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-purple-400 shadow-[0_0_8px_rgba(192,132,252,0.6)]" />
              <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-purple-400">02 // Wo (Location &amp; Adresse)</h2>
            </div>
            {profileError && <p role="alert" className="text-sm text-amber-300">{profileError}</p>}
            <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClassName}>
              Venue / Location
              <input
                className={inputClassName}
                type="text"
                maxLength={100}
                value={values.venueName}
                onChange={(event) => updateField('venueName', event.target.value)}
                aria-invalid={Boolean(errors.venueName)}
                aria-describedby={errors.venueName ? 'venue-error' : undefined}
                placeholder="z. B. Club Neon"
                required
              />
              <FieldError id="venue-error" message={errors.venueName} />
            </label>
            <label className={labelClassName}>
              Straße &amp; Hausnummer
              <input
                className={inputClassName}
                type="text"
                value={values.street}
                onChange={(event) => updateField('street', event.target.value)}
                autoComplete="street-address"
              />
            </label>

            <label className={labelClassName}>
              PLZ
              <input
                className={inputClassName}
                type="text"
                value={values.zip}
                onChange={(event) => updateField('zip', event.target.value)}
                autoComplete="postal-code"
              />
            </label>

            <label className={labelClassName}>
              Ort
              <input
                className={inputClassName}
                type="text"
                value={values.city}
                onChange={(event) => updateField('city', event.target.value)}
                autoComplete="address-level2"
              />
            </label>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4 [&_label]:mb-1.5 [&_label]:block [&_label]:font-mono [&_label]:text-[11px] [&_label]:font-normal [&_label]:uppercase [&_label]:tracking-wider [&_label]:text-slate-400 [&_input[type=text]]:!mt-0 [&_input[type=text]]:!border-white/10 [&_input[type=text]]:!bg-slate-900/90 [&_input[type=text]]:!px-3.5 [&_input[type=text]]:!py-2.5 [&_input[type=text]]:!pr-12 [&_input[type=text]]:font-normal [&_input[type=text]]:placeholder:!text-slate-500 [&_input[type=text]]:focus:!border-cyan-400/60 [&_input[type=text]]:focus:!ring-0">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
              <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-amber-400">03 // Wann (Terminierung)</h2>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4 text-sm text-slate-300">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
              <p>Die Bewerbungsfrist muss in der Zukunft liegen. Das Voting endet danach, aber noch vor dem Event. Wähle das Eventdatum, um Vorschläge für die Fristen zu erhalten.</p>
            </div>

            <div>
              <GermanDateTimeField
                id="application-deadline"
                dateLabel="Bewerbungs-Ende · Datum"
                timeLabel="Bewerbungs-Ende · Uhrzeit"
                dateValue={values.applicationEndsAtDate}
                timeValue={values.applicationEndsAtTime}
                onDateChange={(value) => updateField('applicationEndsAtDate', value)}
                onTimeChange={(value) => updateField('applicationEndsAtTime', value)}
                minDate={today}
                dateError={errors.applicationEndsAtDate}
                timeError={errors.applicationEndsAtTime}
              />
            </div>

            <div>
              <GermanDateTimeField
                id="voting-deadline"
                dateLabel="Voting-Ende · Datum"
                timeLabel="Voting-Ende · Uhrzeit"
                dateValue={values.votingEndsAtDate}
                timeValue={values.votingEndsAtTime}
                onDateChange={(value) => updateField('votingEndsAtDate', value)}
                onTimeChange={(value) => updateField('votingEndsAtTime', value)}
                minDate={votingMinDate}
                dateError={errors.votingEndsAtDate}
                timeError={errors.votingEndsAtTime}
              />
            </div>

            <div>
              <GermanDateTimeField
                id="event"
                dateLabel="Event-Start · Datum"
                timeLabel="Startzeit / Einlass"
                dateValue={values.eventDate}
                timeValue={values.startTime}
                onDateChange={(value) => updateField('eventDate', value)}
                onTimeChange={(value) => updateField('startTime', value)}
                minDate={eventMinDate}
                dateError={errors.eventDate}
                timeError={errors.startTime}
              />
              <p className="mt-2 text-xs text-slate-500">
                Die Startzeit wird für die vollständige Event-Vorschau benötigt.
              </p>
            </div>

          </section>

        {preview && (
          <section ref={previewRef} className="mt-8 space-y-4" aria-labelledby="voting-preview-title">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
                {savedStatus === 'application_open'
                  ? 'Veröffentlicht · Bewerbungsphase'
                  : savedDraftId
                    ? 'Entwurf · nicht veröffentlicht'
                    : 'Vorschau · noch nicht gespeichert'}
              </p>
              <h2 id="voting-preview-title" className="mt-2 text-2xl font-black">
                Vorschau des Votings
              </h2>
            </div>
            <SpotHeader spot={preview} />
            <VotingProgress
              phase={preview.phase}
              applicationEndsAt={preview.applicationEndsAt}
              votingEndsAt={preview.votingEndsAt}
              totalVotes={0}
              candidateCount={0}
            />
            <details className="rounded-2xl border border-slate-800 bg-[#07101f] p-5">
              <summary className="cursor-pointer text-sm font-semibold text-cyan-300">
                Vollständiges Voting-Objekt anzeigen
              </summary>
              <pre className="mt-4 overflow-x-auto rounded-xl bg-[#030816] p-4 text-xs leading-relaxed text-slate-300">
                {JSON.stringify(preview, null, 2)}
              </pre>
            </details>
            {saveError && (
              <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
                {saveError}
              </p>
            )}
            {saveMessage && (
              <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                {saveMessage}
              </p>
            )}
            {!profileId && (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
                Melde dich an, um den Entwurf dauerhaft zu speichern.
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-3">
              {savedStatus === 'draft' && (
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={!profileId || isSaving || isPublishing}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-5 py-3 text-sm font-bold text-emerald-200 transition hover:bg-emerald-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {isPublishing ? 'Wird veröffentlicht …' : 'Veröffentlichen'}
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveVoting}
                disabled={!profileId || isSaving || isPublishing}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#030816] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {isSaving
                  ? 'Wird gespeichert …'
                  : savedStatus === 'application_open'
                    ? 'Änderungen speichern'
                    : savedDraftId
                      ? 'Entwurf aktualisieren'
                      : 'Als Entwurf speichern'}
              </button>
            </div>
          </section>
        )}
          <p className="text-xs text-slate-500">
            Die Vorschau speichert noch nichts. Speichere das Voting als Entwurf oder veröffentliche es direkt.
          </p>
          </div>
          <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-white/10 p-5 sm:flex-row sm:px-6">
            <button type="button" onClick={onBack} className="h-12 rounded-xl border border-white/10 bg-slate-900/80 px-5 text-sm font-semibold text-slate-300 transition hover:border-white/20 hover:text-white sm:w-1/3">
              Abbrechen
            </button>
            <button type="submit" className="h-12 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 text-sm font-black uppercase tracking-wider text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 sm:flex-1">
              Vorschau erstellen
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

import {
  AudioLines,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MapPin,
  Music2,
  Plus,
  Trash2,
  Users,
  Vote,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatISODate } from '../../components/GermanDateTimeField';
import {
  loadVotingDrafts,
  loadPublishedVotings,
  removeVoting,
} from '../../services/votingDraftService';
import { areVotingApplicationsOpen } from '../../services/votingApplications';
import { isArtistRole } from '../../services/votingRole';
import type { VotingDraft, VotingRecord } from '../../types/voting';

type VotingPhase = 'voting_live' | 'application_open' | 'finished';

type VotingGroup = {
  title: string;
  phase: VotingPhase;
  emptyMessage: string;
};

type VotingDashboardPageProps = {
  onCreateVoting: () => void;
  onOpenDraft: (draft: VotingDraft) => void;
  onViewVoting: (voting: VotingRecord) => void;
  onOpenVoting: (voting: VotingRecord) => void;
  profileId?: string | number | null;
  profileType?: string | null;
  isModal?: boolean;
  onVotingCancelled?: () => void;
};

const votingGroups: VotingGroup[] = [
  {
    title: 'Aktive Votings',
    phase: 'voting_live',
    emptyMessage: 'Keine aktiven Votings',
  },
  {
    title: 'Bewerbungsphase',
    phase: 'application_open',
    emptyMessage: 'Keine Votings in Bewerbungsphase',
  },
  {
    title: 'Abgeschlossen',
    phase: 'finished',
    emptyMessage: 'Keine abgeschlossenen Votings',
  },
];

const phaseStyles: Record<VotingPhase, string> = {
  voting_live: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  application_open: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  finished: 'border-slate-700 bg-slate-800/70 text-slate-300',
};

const phaseLabels: Record<VotingPhase, string> = {
  voting_live: 'Live Voting',
  application_open: 'Bewerbungsphase',
  finished: 'Abgeschlossen',
};

function PublishedVotingCard({
  voting,
  isOwner,
  isArtist,
  isCancelling,
  onView,
  onEdit,
  onCancel,
}: {
  voting: VotingRecord;
  isOwner: boolean;
  isArtist: boolean;
  isCancelling: boolean;
  onView: () => void;
  onEdit: () => void;
  onCancel: () => void;
}) {
  const isLiveVoting = voting.status === 'voting_live';
  const isFinished = voting.status === 'finished';
  const cardPhase: VotingPhase = isFinished
    ? 'finished'
    : isLiveVoting
      ? 'voting_live'
      : 'application_open';
  const canApply =
    voting.status === 'application_open'
    && !isOwner
    && isArtist
    && areVotingApplicationsOpen(voting);

  return (
    <article className="rounded-2xl border border-slate-800 bg-[#07101f] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-white">
            <button
              type="button"
              onClick={onView}
              className="text-left transition hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {voting.title}
            </button>
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-slate-500" />
              {voting.venueName || voting.venue || 'Venue nicht angegeben'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4 text-slate-500" />
              {formatISODate(voting.eventDate || voting.event_date || '')}
            </span>
          </div>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${phaseStyles[cardPhase]}`}>
          {isLiveVoting ? (
            <AudioLines className="h-3.5 w-3.5" />
          ) : isFinished ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <Clock3 className="h-3.5 w-3.5" />
          )}
          {phaseLabels[cardPhase]}
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-slate-800 pt-4 text-sm">
        <span className="inline-flex items-center gap-2 text-slate-400">
          <Users className="h-4 w-4 text-purple-300" />
          <strong className="font-semibold text-white">{voting.applicantCount || 0}</strong>
          Bewerber
        </span>
        <span className="inline-flex items-center gap-2 text-slate-400">
          <Vote className="h-4 w-4 text-cyan-300" />
          <strong className="font-semibold text-white">{voting.totalVoteCount ?? 0}</strong>
          Stimmen
        </span>
      </div>

      {(isOwner || isArtist) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {isArtist && !isOwner && voting.status === 'application_open' && (
            <button
              type="button"
              onClick={onView}
              disabled={!canApply}
              className="rounded-lg border border-cyan-500/30 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/10 disabled:cursor-not-allowed disabled:border-slate-700 disabled:text-slate-500 disabled:hover:bg-transparent"
            >
              {canApply ? 'Jetzt bewerben' : 'Bewerbung geschlossen'}
            </button>
          )}
          {isOwner && (
            <>
              {voting.status === 'application_open' && areVotingApplicationsOpen(voting) && (
                <button
                  type="button"
                  onClick={onEdit}
                  className="rounded-lg border border-cyan-500/30 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/10"
                >
                  Bearbeiten
                </button>
              )}
              {!isFinished && (
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={isCancelling}
                  className="rounded-lg border border-rose-500/30 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/10 disabled:cursor-wait disabled:opacity-50"
                >
                  {isCancelling ? 'Wird abgebrochen …' : 'Voting abbrechen'}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </article>
  );
}

function formatUpdatedAt(value: number | string | undefined) {
  if (value === undefined) return 'Nicht verfügbar';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Nicht verfügbar';
  return date.toLocaleString('de-AT', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function VotingDashboardPage({
  onCreateVoting,
  onOpenDraft,
  onViewVoting,
  onOpenVoting,
  profileId,
  profileType,
  isModal = false,
  onVotingCancelled,
}: VotingDashboardPageProps) {
  const [drafts, setDrafts] = useState<VotingDraft[]>([]);
  const [publishedVotings, setPublishedVotings] = useState<VotingRecord[]>([]);
  const [isLoadingDrafts, setIsLoadingDrafts] = useState(false);
  const [deletingDraftId, setDeletingDraftId] = useState<string | null>(null);
  const [cancellingVotingId, setCancellingVotingId] = useState<string | null>(null);
  const [draftError, setDraftError] = useState('');
  const [publishedError, setPublishedError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let transitionTimer: number | undefined;

    function loadVotings() {
      loadPublishedVotings()
        .then((loadedVotings) => {
          if (cancelled) return;

          const published = loadedVotings.filter(
            (voting: VotingRecord) =>
              ['application_open', 'voting_live', 'finished'].includes(voting.status),
          );
          setPublishedVotings(published);
          setPublishedError('');

          const nextDeadline = published
            .filter((voting) => voting.status !== 'finished')
            .map((voting) =>
              Date.parse(
                voting.status === 'application_open'
                  ? voting.applicationEndsAt || ''
                  : voting.votingEndsAt || '',
              ),
            )
            .filter(Number.isFinite)
            .reduce((earliest, deadline) => Math.min(earliest, deadline), Infinity);

          if (!Number.isFinite(nextDeadline)) return;

          function refreshAtDeadline() {
            const remaining = nextDeadline - Date.now();
            if (remaining <= 0) {
              loadVotings();
              return;
            }

            transitionTimer = window.setTimeout(
              refreshAtDeadline,
              Math.min(remaining, 2_147_483_647),
            );
          }

          refreshAtDeadline();
        })
        .catch((error: unknown) => {
          if (!cancelled) {
            setPublishedError(
              error instanceof Error
                ? error.message
                : 'Veröffentlichte Votings konnten nicht geladen werden.',
            );
          }
        });
    }

    loadVotings();

    return () => {
      cancelled = true;
      if (transitionTimer !== undefined) {
        window.clearTimeout(transitionTimer);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!profileId) {
      setDrafts([]);
      setIsLoadingDrafts(false);
      setDraftError('');
      return () => {
        cancelled = true;
      };
    }

    setDrafts([]);
    setIsLoadingDrafts(true);
    setDraftError('');
    loadVotingDrafts()
      .then((loadedDrafts) => {
        if (!cancelled) {
          setDrafts(loadedDrafts.filter((draft: VotingDraft) => draft.status === 'draft'));
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setDraftError(
            error instanceof Error
              ? error.message
              : 'Voting-Entwürfe konnten nicht geladen werden.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingDrafts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [profileId]);

  async function handleDeleteDraft(id: string) {
    setDeletingDraftId(id);
    setDraftError('');
    try {
      await removeVoting(id);
      setDrafts((current) => current.filter((draft) => draft.id !== id));
    } catch (error) {
      setDraftError(
        error instanceof Error
          ? error.message
          : 'Voting-Entwurf konnte nicht gelöscht werden.',
      );
    } finally {
      setDeletingDraftId(null);
    }
  }

  async function handleCancelVoting(id: string) {
    setCancellingVotingId(id);
    setPublishedError('');
    try {
      await removeVoting(id);
      setPublishedVotings((current) =>
        current.filter((voting) => String(voting.id) !== id),
      );
      onVotingCancelled?.();
    } catch (error) {
      setPublishedError(
        error instanceof Error
          ? error.message
          : 'Voting konnte nicht abgebrochen werden.',
      );
    } finally {
      setCancellingVotingId(null);
    }
  }

  return (
    <div className={`${isModal ? '' : 'min-h-screen'} bg-[#030816] px-4 py-8 text-white sm:px-6 lg:py-12`}>
      <main className="mx-auto max-w-6xl">
        <header className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.25em] text-cyan-400">
              <Music2 className="h-4 w-4" />
              GIGSDA · Community entscheidet
            </div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              Free Spot Voting
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
              Entdecke Bühnen, unterstütze neue Talente und verfolge die Ergebnisse.
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateVoting}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#030816]"
          >
            <Plus className="h-4 w-4" />
            Neues Voting erstellen
          </button>
        </header>

        <div className="space-y-10">
          <section aria-labelledby="my-voting-drafts">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="my-voting-drafts" className="text-xl font-bold sm:text-2xl">
                Meine Entwürfe
              </h2>
              <span className="rounded-full border border-slate-800 bg-[#07101f] px-3 py-1 text-xs font-semibold text-slate-400">
                {drafts.length} {drafts.length === 1 ? 'Entwurf' : 'Entwürfe'}
              </span>
            </div>

            {draftError && (
              <p role="alert" className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
                {draftError}
              </p>
            )}

            {isLoadingDrafts ? (
              <p className="rounded-2xl border border-slate-800 bg-[#07101f] p-5 text-sm text-slate-400">
                Entwürfe werden geladen …
              </p>
            ) : !profileId ? (
              <p className="rounded-2xl border border-slate-800 bg-[#07101f] p-5 text-sm text-slate-400">
                Melde dich an, um deine Voting-Entwürfe zu sehen.
              </p>
            ) : drafts.length === 0 ? (
              <p className="rounded-2xl border border-slate-800 bg-[#07101f] p-5 text-sm text-slate-400">
                Du hast noch keine Voting-Entwürfe gespeichert.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {drafts.map((draft) => (
                  <article
                    key={draft.id}
                    className="flex items-start gap-3 rounded-2xl border border-slate-800 bg-[#07101f] p-5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDraft(draft)}
                      className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      <span className="inline-flex rounded-full border border-slate-700 bg-slate-800/70 px-3 py-1 text-xs font-semibold text-slate-300">
                        Entwurf
                      </span>
                      <span className="mt-3 block text-lg font-bold text-white">
                        {draft.title}
                      </span>
                      <span className="mt-2 block text-sm text-slate-400">
                        {draft.venue || draft.venueName} · {formatISODate(draft.eventDate)}
                      </span>
                      <span className="mt-3 block text-xs text-slate-500">
                        Zuletzt geändert: {formatUpdatedAt(draft.updatedAt)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDraft(draft.id)}
                      disabled={deletingDraftId === draft.id}
                      aria-label={`Entwurf ${draft.title} löschen`}
                      className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-300 disabled:cursor-wait disabled:opacity-50"
                    >
                      <span className="sr-only">
                        {deletingDraftId === draft.id ? 'Wird gelöscht' : 'Entwurf löschen'}
                      </span>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          {publishedError && (
            <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
              {publishedError}
            </p>
          )}

          {votingGroups.map((group) => {
            const groupVotings = publishedVotings.filter(
              (voting) => voting.status === group.phase,
            );

            return (
              <section key={group.phase} aria-labelledby={`group-${group.phase}`}>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2
                    id={`group-${group.phase}`}
                    className="text-xl font-bold sm:text-2xl"
                  >
                    {group.title}
                  </h2>
                  <span className="rounded-full border border-slate-800 bg-[#07101f] px-3 py-1 text-xs font-semibold text-slate-400">
                    {groupVotings.length} {groupVotings.length === 1 ? 'Voting' : 'Votings'}
                  </span>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  {groupVotings.length > 0
                    ? groupVotings.map((voting) => {
                        const ownerId = voting.ownerId || voting.owner_id;
                        const isOwner =
                          Boolean(profileId) &&
                          String(ownerId) === String(profileId);

                        return (
                          <PublishedVotingCard
                            key={voting.id}
                            voting={voting}
                            isOwner={isOwner}
                            isArtist={isArtistRole(profileType)}
                            isCancelling={cancellingVotingId === String(voting.id)}
                            onView={() => onViewVoting(voting)}
                            onEdit={() => onOpenVoting(voting)}
                            onCancel={() => handleCancelVoting(String(voting.id))}
                          />
                        );
                      })
                    : !publishedError && (
                        <p className="rounded-2xl border border-slate-800 bg-[#07101f] p-5 text-sm text-slate-400 md:col-span-2">
                          {group.emptyMessage}
                        </p>
                      )}
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}

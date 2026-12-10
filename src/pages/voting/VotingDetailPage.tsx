import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  MapPin,
  Send,
  Users,
  Vote,
} from 'lucide-react';
import { formatISODate } from '../../components/GermanDateTimeField';
import VotingCandidateCard, { type CandidateProfile } from '../../components/voting/VotingCandidateCard';
import VotingFreeSpot from '../../components/voting/VotingFreeSpot';
import SpotHeader from '../../components/voting/SpotHeader';
import VotingProgress from '../../components/voting/VotingProgress';
import Countdown from '../../components/voting/Countdown';
import EventPromotionView from '../../components/EventPromotionView';
import { useShareLink } from '../../components/ShareButton';
import PortfolioRouter from '../../components/portfolio/PortfolioRouter';
import {
  castVotingVote,
  getPublicProfiles,
  getVotingApplicationDetails,
  submitVotingApplication,
  withdrawVotingApplication,
} from '../../services/apiService';
import { areVotingApplicationsOpen } from '../../services/votingApplications';
import { isArtistRole } from '../../services/votingRole';
import type {
  Spot,
  VotingApplication,
  VotingApplicationDetails,
  VotingRecord,
} from '../../types/voting';

type VotingProfile = {
  id?: string | number;
  role?: string;
  type?: string;
  name?: string;
  stageName?: string;
  artistName?: string;
  display_name?: string;
  project_name?: string;
  genre?: string;
};

type VotingDetailPageProps = {
  votingId: string;
  profile?: VotingProfile | null;
  onBack: () => void;
  onLogin: () => void;
  isModal?: boolean;
  backLabel?: string;
  onVotingChanged?: () => void;
  workspaceSlots?: ReactNode;
  workspaceSlotMessage?: ReactNode;
  workspaceProfiles?: CandidateProfile[];
};

type ApplicationForm = {
  applicantName: string;
  genre: string;
  pitch: string;
};

const emptyApplicationForm: ApplicationForm = {
  applicantName: '',
  genre: '',
  pitch: '',
};

const fieldInputClass =
  'mt-1.5 w-full rounded-lg border border-slate-800 bg-[#030816] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 outline-none transition focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/30';

function formatApplicationDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Nicht verfügbar';
  return date.toLocaleString('de-AT', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getProfileName(profile: VotingProfile | null | undefined) {
  return (
    profile?.stageName ||
    profile?.artistName ||
    profile?.display_name ||
    profile?.project_name ||
    profile?.name ||
    ''
  );
}

export default function VotingDetailPage({
  votingId,
  profile,
  onBack,
  onLogin,
  isModal = false,
  backLabel = 'Zur Voting-Übersicht',
  onVotingChanged,
  workspaceSlots,
  workspaceSlotMessage,
  workspaceProfiles,
}: VotingDetailPageProps) {
  const [details, setDetails] = useState<VotingApplicationDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState<ApplicationForm>(emptyApplicationForm);
  const [isApplicationFormOpen, setIsApplicationFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [castingCandidateProfileId, setCastingCandidateProfileId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [candidateProfiles, setCandidateProfiles] = useState<CandidateProfile[]>([]);
  const [profileLoadError, setProfileLoadError] = useState(false);
  const [profilesLoaded, setProfilesLoaded] = useState(false);
  const [portfolioProfileId, setPortfolioProfileId] = useState<string | null>(null);
  const [showEvent, setShowEvent] = useState(false);

  const voting = details?.voting as VotingRecord | undefined;
  const profileId = profile?.id == null ? '' : String(profile.id);
  const profileName = getProfileName(profile);
  const profileGenre = profile?.genre || '';
  const isArtist = isArtistRole(profile?.role || profile?.type);
  const isLiveVoting = voting?.status === 'voting_live';
  const isFinished = voting?.status === 'finished';
  const isPrivateInvitation = details?.isPrivateInvitation === true;
  const invitationAccepted = details?.invitationStatus === 'accepted';
  const phase = isFinished ? 'finished' : isLiveVoting ? 'voting_live' : 'application_open';
  const displaySpot: Spot | undefined = voting && {
    ...voting,
    phase,
    title: voting.promotionData?.title || voting.title,
    description: voting.promotionData?.shortDescription || voting.promotionData?.description || voting.description,
    venueName: voting.promotionData?.venueName || voting.venueName,
  };
  const {
    showLink: showShareLink,
    url: shareUrl,
    message: shareMessage,
    share: handleShareVoting,
    copy: handleCopyShareLink,
  } = useShareLink(`/voting/${encodeURIComponent(votingId)}`, displaySpot?.title || '');
  const countdownTarget = phase === 'application_open' ? voting?.applicationEndsAt : voting?.votingEndsAt;
  const candidates = details?.applications ?? [];
  const displayedCandidates = isFinished
    ? [...candidates].sort((a, b) =>
        Number(b.applicant_profile_id === voting?.winnerCandidateId) -
        Number(a.applicant_profile_id === voting?.winnerCandidateId))
    : candidates;
  const applicationsOpen = voting ? areVotingApplicationsOpen(voting) : false;
  const canShareVoting = !isPrivateInvitation && (
    voting?.status === 'application_open' || isLiveVoting || isFinished
  );
  const loadApplicantProfiles = Boolean(
    !isLiveVoting && !isFinished && details?.isOwner && details.applications?.length && !workspaceProfiles,
  );

  useEffect(() => {
    if (!isLiveVoting && !isFinished && !loadApplicantProfiles) return;

    let cancelled = false;
    setProfileLoadError(false);
    setProfilesLoaded(false);
    getPublicProfiles()
      .then((profiles) => {
        const normalizedProfiles = profiles.map((profile: {
          id: string | number;
          profile_json?: string;
          avatarMediaUrl?: string;
        }) => ({
          ...profile,
          ...(profile.profile_json ? JSON.parse(profile.profile_json) : {}),
          id: profile.id,
          avatarMediaUrl: profile.avatarMediaUrl,
        }));
        if (!cancelled) {
          setCandidateProfiles(normalizedProfiles);
          setProfilesLoaded(true);
        }
      })
      .catch((error: unknown) => {
        console.error('Kandidatenprofile konnten nicht geladen werden:', error);
        if (!cancelled) setProfileLoadError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [isLiveVoting, isFinished, loadApplicantProfiles]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError('');

    getVotingApplicationDetails(votingId)
      .then((result) => {
        if (!cancelled) {
          setDetails(result as VotingApplicationDetails);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Voting konnte nicht geladen werden.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [votingId, refreshKey]);

  useEffect(() => {
    const deadlineValue = voting?.status === 'application_open'
      ? voting.applicationEndsAt
      : voting?.status === 'voting_live'
        ? voting.votingEndsAt
        : null;
    if (!deadlineValue) return;

    const deadline = Date.parse(deadlineValue);
    if (!Number.isFinite(deadline)) return;

    let transitionTimer: number | undefined;
    function refreshAtDeadline() {
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        setRefreshKey((current) => current + 1);
        return;
      }

      transitionTimer = window.setTimeout(
        refreshAtDeadline,
        Math.min(remaining, 2_147_483_647),
      );
    }

    refreshAtDeadline();
    return () => {
      if (transitionTimer !== undefined) {
        window.clearTimeout(transitionTimer);
      }
    };
  }, [voting?.applicationEndsAt, voting?.status, voting?.votingEndsAt]);

  useEffect(() => {
    setForm((current) => ({
      ...current,
      applicantName:
        details?.ownApplication?.status === 'withdrawn'
          ? details.ownApplication.applicant_name
          : current.applicantName || profileName,
      genre:
        details?.ownApplication?.status === 'withdrawn'
          ? details.ownApplication.genre
          : current.genre || profileGenre,
      pitch:
        details?.ownApplication?.status === 'withdrawn'
          ? details.ownApplication.pitch
          : current.pitch,
    }));
  }, [profileName, profileGenre]);

  function handleOpenApplicationForm() {
    setActionError('');
    setActionMessage('');

    if (!profileId) {
      setActionError('Bitte melde dich mit einem Künstlerprofil an, um dich zu bewerben.');
      return;
    }
    if (!isArtist) {
      setActionError('Bewerben können sich nur Künstlerprofile.');
      return;
    }
    if (details?.isOwner) {
      setActionError('Du kannst dich nicht bei deinem eigenen Voting bewerben.');
      return;
    }

    setForm((current) => ({
      ...current,
      applicantName: current.applicantName || profileName,
      genre: current.genre || profileGenre,
    }));
    setIsApplicationFormOpen(true);
  }

  async function handleSubmitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!details || !profileId || !isArtist) return;

    setIsSubmitting(true);
    setActionError('');
    setActionMessage('');

    try {
      await submitVotingApplication({
        voting_id: votingId,
        applicant_profile_id: profileId,
        applicant_name: form.applicantName.trim(),
        genre: form.genre.trim(),
        pitch: form.pitch.trim(),
      });
      setIsApplicationFormOpen(false);
      setActionMessage('Deine Bewerbung wurde eingereicht.');
      setRefreshKey((current) => current + 1);
      window.dispatchEvent(new CustomEvent('request-sent'));
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Die Bewerbung konnte nicht gespeichert werden.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleWithdrawApplication(application: VotingApplication) {
    setIsWithdrawing(true);
    setActionError('');
    setActionMessage('');

    try {
      await withdrawVotingApplication(application.id);
      setActionMessage('Deine Bewerbung wurde zurückgezogen.');
      setRefreshKey((current) => current + 1);
      window.dispatchEvent(new CustomEvent('request-sent'));
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Die Bewerbung konnte nicht zurückgezogen werden.',
      );
    } finally {
      setIsWithdrawing(false);
    }
  }

  async function handleCastVote(candidateProfileId: string) {
    if (!profileId) {
      setActionError('Bitte melde dich mit einem Profil an, um abzustimmen.');
      return;
    }
    if (!isLiveVoting || !details || details.ownVoteCandidateProfileId) return;

    setCastingCandidateProfileId(candidateProfileId);
    setActionError('');
    setActionMessage('');

    try {
      const result = await castVotingVote(votingId, candidateProfileId);
      setDetails((current) =>
        current
          ? {
              ...current,
              voteCountsByCandidate: {
                ...current.voteCountsByCandidate,
                [candidateProfileId]: result.candidateVoteCount,
              },
              totalVoteCount: result.totalVoteCount,
              ownVoteCandidateProfileId: candidateProfileId,
            }
          : current,
      );
      setActionMessage('✓ Stimme gespeichert.');
      onVotingChanged?.();
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Die Stimme konnte nicht gespeichert werden.',
      );
      setRefreshKey((current) => current + 1);
    } finally {
      setCastingCandidateProfileId(null);
    }
  }

  return (
    <div
      className={`${
        isModal ? '' : 'min-h-screen'
      } bg-[#030816] px-4 py-6 text-white sm:px-6 lg:py-10`}
    >
      <main className={`mx-auto ${isModal ? 'max-w-6xl' : 'max-w-5xl'}`}>


        {isLoading && !voting && (
          <p className="rounded-xl border border-slate-800/90 bg-[#081120] p-5 text-sm text-slate-400">
            Voting wird geladen …
          </p>
        )}

        {loadError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200"
          >
            {loadError}
          </p>
        )}

        {voting && displaySpot && (
          <>
            <SpotHeader
              spot={displaySpot}
              featured
              imageUrl={voting.promotionData?.promoImage || voting.slide1_url}
              onShare={canShareVoting ? handleShareVoting : undefined}
              onViewEvent={!isModal && canShareVoting ? () => setShowEvent(true) : undefined}
            />
            {canShareVoting && showShareLink && (
              <div className="mt-3 rounded-xl border border-slate-800 bg-[#07101f] p-4">
                <label htmlFor="voting-share-link" className="text-sm font-bold text-white">Voting-Link</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input id="voting-share-link" readOnly value={shareUrl} onFocus={(event) => event.currentTarget.select()} className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#030816] px-3 py-2 text-sm text-slate-200" />
                  <button type="button" onClick={handleCopyShareLink} className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-sm font-bold text-cyan-300 hover:bg-cyan-500/25">Link kopieren</button>
                </div>
                {shareMessage && <p role="status" className="mt-2 text-sm text-slate-300">{shareMessage}</p>}
              </div>
            )}
            {!isPrivateInvitation && <VotingProgress
              phase={phase}
              applicationEndsAt={voting.applicationEndsAt}
              votingEndsAt={voting.votingEndsAt}
              totalVotes={details?.totalVoteCount ?? 0}
              candidateCount={details?.applicantCount ?? 0}
              showStats={false}
            />}
            {!isPrivateInvitation && <section aria-label="Voting-Kennzahlen" className="mt-5 grid gap-3 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-800 bg-[#07101f] p-5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <Clock3 className="h-4 w-4 text-cyan-400" />
                  {isFinished ? 'Abstimmung beendet' : isLiveVoting ? 'Voting endet in' : 'Bewerbung endet in'}
                </div>
                <div className="mt-3">
                  {!isFinished && countdownTarget && Number.isFinite(Date.parse(countdownTarget)) ? (
                    <Countdown target={countdownTarget} compact />
                  ) : (
                    <span className="text-sm text-slate-400">{isFinished ? 'Beendet' : 'Nicht verfügbar'}</span>
                  )}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-[#07101f] p-5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <Vote className="h-4 w-4 text-pink-400" /> Stimmen gesamt
                </div>
                <div className="mt-3 font-mono text-3xl font-bold text-white">{(details?.totalVoteCount ?? 0).toLocaleString('de-DE')}</div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-[#07101f] p-5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <Users className="h-4 w-4 text-cyan-400" /> Talente im Rennen
                </div>
                <div className="mt-3 font-mono text-3xl font-bold text-white">{(details?.applicantCount ?? 0).toLocaleString('de-DE')}</div>
              </div>
            </section>}

            <section className="mt-5 overflow-hidden rounded-xl border border-slate-800/90 bg-[#081120]">
              <div className="h-[3px] w-full bg-gradient-to-r from-cyan-400 via-cyan-300 to-sky-500" />

              <div className="p-5 sm:p-6">
              {isPrivateInvitation && (
                <p role="status" className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm text-amber-100">
                  {invitationAccepted
                    ? 'Du hast die Einladung angenommen. Dieses Voting ist noch nicht veröffentlicht und nur für dich als eingeladenes Profil sichtbar.'
                    : 'Du wurdest zu diesem Voting eingeladen. Es ist noch nicht veröffentlicht und nur für dich als eingeladenes Profil sichtbar. Deine Antwort kannst du im Postfach geben.'}
                </p>
              )}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-black uppercase tracking-tight text-white sm:text-xl">
                    {isPrivateInvitation
                      ? invitationAccepted ? 'Deine Zusage' : 'Einladung zum Voting'
                      : isLiveVoting
                        ? 'Kandidaten'
                        : isFinished
                          ? 'Ergebnis'
                          : 'Bewerbungen'}
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">
                      {isPrivateInvitation
                        ? 'Die Voting- und Promotiondaten sind für dich als eingeladene Person einsehbar.'
                        : isLiveVoting
                        ? 'Alle aktiven Bewerbungen sind jetzt als Kandidaten sichtbar.'
                        : isFinished
                          ? 'Das Community-Voting ist abgeschlossen.'
                          : 'Künstler können sich bis zum Ende der Bewerbungsfrist vorstellen.'}
                    </p>
                  </div>

                </div>

                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-800/80 pt-3.5 font-mono text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                    {displaySpot.venueName || voting.venue || 'Venue nicht angegeben'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-cyan-400" />
                    Bewerbungsfrist:{' '}
                    {voting.applicationEndsAtDate
                      ? formatISODate(voting.applicationEndsAtDate)
                      : formatApplicationDate(voting.applicationEndsAt)}
                  </span>
                  {voting.applicationEndsAtTime && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 className="h-3.5 w-3.5 text-cyan-400" />
                      {voting.applicationEndsAtTime}
                    </span>
                  )}
                </div>

                {!details?.isOwner && !isPrivateInvitation && !isLiveVoting && !isFinished && (
                  <p className="mt-4 text-sm text-slate-400">
                    Die Bewerber werden erst mit Beginn des Votings sichtbar.
                  </p>
                )}

                {actionError && (
                  <p
                    role="alert"
                    className="mt-4 rounded-lg border border-rose-500/35 bg-rose-500/10 p-3.5 text-sm text-rose-200"
                  >
                    {actionError}
                    {!profileId && (
                      <button
                        type="button"
                        onClick={onLogin}
                        className="ml-2 cursor-pointer font-bold text-white underline underline-offset-2"
                      >
                        Anmelden
                      </button>
                    )}
                  </p>
                )}

                {actionMessage && (
                  <p
                    role="status"
                    className="mt-4 rounded-lg border border-cyan-500/35 bg-cyan-500/10 p-3.5 text-sm text-cyan-200"
                  >
                    {actionMessage}
                  </p>
                )}

                {(profileLoadError || (profilesLoaded && !candidateProfiles.length && Boolean(details?.applications?.length))) && (isLiveVoting || isFinished || loadApplicantProfiles) && (
                  <p role="status" className="mt-4 text-sm text-slate-400">
                    Künstlerprofile sind derzeit nicht verfügbar.
                  </p>
                )}

                {isLiveVoting || isFinished ? (
                  <div className="mt-5 border-t border-slate-800/80 pt-5">
                    {!displayedCandidates.length && (
                      <p className="mb-4 text-sm text-slate-400">
                        {isFinished
                          ? 'Für dieses Voting gab es keine aktiven Bewerbungen und somit keinen Gewinner.'
                          : 'Es gibt aktuell keine aktiven Bewerbungen.'}
                      </p>
                    )}
                    {isLiveVoting && workspaceSlotMessage}
                    <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {displayedCandidates.map((application) => (
                        <VotingCandidateCard
                          key={application.id}
                          application={application}
                          profile={candidateProfiles.find((candidate) => String(candidate.id) === application.applicant_profile_id)}
                          voteCount={
                            details?.voteCountsByCandidate?.[application.applicant_profile_id] ?? 0
                          }
                          ownVoteCandidateProfileId={details?.ownVoteCandidateProfileId ?? null}
                          isAuthenticated={Boolean(profileId)}
                          isCastingVote={castingCandidateProfileId !== null}
                          onLogin={onLogin}
                          onPortfolio={() => setPortfolioProfileId(application.applicant_profile_id)}
                          {...(isFinished
                            ? { isFinished: true as const, isWinner: application.applicant_profile_id === voting.winnerCandidateId }
                            : { onVote: () => handleCastVote(application.applicant_profile_id) })}
                        />
                      ))}
                      {isLiveVoting && workspaceSlots ? workspaceSlots : Array.from({ length: Math.max(0, 3 - displayedCandidates.length) }, (_, index) => (
                        <VotingFreeSpot key={`placeholder-${index}`} />
                      ))}
                    </div>
                  </div>
                ) : details?.isOwner ? (
                  <div className="mt-5 border-t border-slate-800/80 pt-5">
                    <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                      Bewerberliste ({details.applications?.length ?? 0})
                    </h3>
                    {details.applications?.length ? (
                      <div className="mt-3.5 grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {details.applications.map((application) => {
                          const applicantProfile = (workspaceProfiles ?? candidateProfiles).find(
                            (candidate) => String(candidate.id) === String(application.applicant_profile_id),
                          );
                          const banner = applicantProfile?.slide1_url || applicantProfile?.bannerUrl || applicantProfile?.gallery_slot1_url;
                          const avatar = applicantProfile?.avatarMediaUrl || applicantProfile?.avatarUrl;
                          return (
                            <article
                              key={application.id}
                              className="flex flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#081120] shadow-lg"
                            >
                              <div className="h-[3px] w-full bg-cyan-400" />
                              <div className="relative h-28 overflow-hidden border-b border-slate-800/80 bg-slate-900">
                                {banner ? (
                                  <img src={banner} alt="" className="h-full w-full object-cover opacity-85" />
                                ) : (
                                  <div className="h-full w-full bg-gradient-to-br from-slate-900 via-[#0b162a] to-slate-950" />
                                )}
                              </div>
                              <div className="flex flex-1 flex-col p-4 pt-1">
                                <div className="flex items-start gap-3">
                                  <div className="relative z-10 -mt-6 h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 border-[#081120] bg-slate-900 shadow-xl">
                                    {avatar ? (
                                      <img src={avatar} alt="" className="h-full w-full object-cover" />
                                    ) : (
                                      <span aria-hidden="true" className="flex h-full w-full items-center justify-center font-mono text-sm font-black text-slate-400">
                                        {application.applicant_name.slice(0, 2).toUpperCase()}
                                      </span>
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1 pt-0.5">
                                    <h4 className="break-words text-sm font-black uppercase tracking-tight text-white">
                                      {application.applicant_name}
                                    </h4>
                                    {application.genre && <p className="mt-1 break-words font-mono text-xs text-cyan-300">{application.genre}</p>}
                                  </div>
                                </div>
                                {application.pitch && <p className="mt-3 whitespace-pre-wrap break-words border-t border-slate-800/80 pt-2.5 text-sm text-slate-300">{application.pitch}</p>}
                                <div className="mt-3 border-t border-slate-800/80 pt-2.5 font-mono text-[11px] text-slate-500">
                                  {formatApplicationDate(application.created_at)}
                                  <p className="mt-1 break-words">Profilreferenz: {application.applicant_profile_id}</p>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-slate-400">
                        Es sind noch keine Bewerbungen eingegangen.
                      </p>
                    )}
                    {workspaceSlots && (
                      <div className="mt-5">
                        {workspaceSlotMessage}
                        <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          {workspaceSlots}
                        </div>
                      </div>
                    )}
                  </div>
                ) : details?.ownApplication?.status === 'submitted' ? (
                  <div className="mt-5 rounded-xl border border-cyan-500/25 bg-[#040a14] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-white">
                          {isPrivateInvitation ? 'Deine Zusage' : 'Deine Bewerbung'}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-400">
                          {details.ownApplication.applicant_name}{details.ownApplication.genre && ` · ${details.ownApplication.genre}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleWithdrawApplication(details.ownApplication!)}
                        disabled={isWithdrawing}
                        className="cursor-pointer rounded-lg border border-rose-500/35 px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-rose-200 transition hover:bg-rose-500/10 disabled:cursor-wait disabled:opacity-50"
                      >
                        {isWithdrawing ? 'Wird zurückgezogen …' : isPrivateInvitation ? 'Teilnahme zurückziehen' : 'Bewerbung zurückziehen'}
                      </button>
                    </div>
                    {details.ownApplication.pitch && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-300">{details.ownApplication.pitch}</p>}
                  </div>
                ) : details?.isPrivateInvitation ? (
                  <div className="mt-5 rounded-xl border border-amber-500/25 bg-[#040a14] p-4">
                    <p className="text-sm font-bold text-white">Einladung ausstehend</p>
                    <p className="mt-1 text-sm text-slate-400">
                      Öffne dein Postfach, um die Einladung anzunehmen oder abzulehnen. Das Voting bleibt bis zur Veröffentlichung privat.
                    </p>
                  </div>
                ) : !details?.isOwner && applicationsOpen ? (
                  <div className="mt-5 border-t border-slate-800/80 pt-5">
                    {details?.ownApplication?.status === 'withdrawn' && (
                      <p className="mb-4 text-sm text-slate-400">
                        Deine Bewerbung wurde zurückgezogen. Du kannst sie erneut einreichen.
                      </p>
                    )}
                    {!isApplicationFormOpen ? (
                      <button
                        type="button"
                        onClick={handleOpenApplicationForm}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-cyan-200 transition hover:border-cyan-400 hover:bg-cyan-500/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {details?.ownApplication?.status === 'withdrawn'
                          ? 'Erneut bewerben'
                          : 'Jetzt bewerben'}
                      </button>
                    ) : (
                      <form onSubmit={handleSubmitApplication} className="space-y-4">
                        <h3 className="font-mono text-sm font-bold uppercase tracking-wider text-white">
                          Bewerbung einreichen
                        </h3>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                          Künstlername
                          <input
                            required
                            maxLength={255}
                            value={form.applicantName}
                            onChange={(event) =>
                              setForm((current) => ({
                                ...current,
                                applicantName: event.target.value,
                              }))
                            }
                            className={fieldInputClass}
                          />
                        </label>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                          Genre
                          <input
                            required
                            maxLength={128}
                            value={form.genre}
                            onChange={(event) =>
                              setForm((current) => ({
                                ...current,
                                genre: event.target.value,
                              }))
                            }
                            className={fieldInputClass}
                          />
                        </label>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                          Kurzbeschreibung / Pitch
                          <textarea
                            required
                            minLength={10}
                            maxLength={500}
                            rows={4}
                            value={form.pitch}
                            onChange={(event) =>
                              setForm((current) => ({
                                ...current,
                                pitch: event.target.value,
                              }))
                            }
                            className={`${fieldInputClass} resize-y`}
                          />
                          <span className="mt-1 block text-right font-mono text-[11px] font-normal text-slate-500">
                            {form.pitch.length} / 500 Zeichen
                          </span>
                        </label>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                          Profilreferenz
                          <input
                            readOnly
                            value={profileId}
                            className="mt-1.5 w-full rounded-lg border border-slate-800 bg-slate-900/90 px-3.5 py-2.5 font-mono text-sm text-slate-400 outline-none"
                          />
                        </label>
                        <div className="flex flex-wrap justify-end gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => setIsApplicationFormOpen(false)}
                            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-slate-300 transition hover:border-slate-500 hover:text-white"
                          >
                            Abbrechen
                          </button>
                          <button
                            type="submit"
                            disabled={isSubmitting}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-cyan-200 transition hover:border-cyan-400 hover:bg-cyan-500/25 hover:text-white disabled:cursor-wait disabled:opacity-50"
                          >
                            <Send className="h-3.5 w-3.5" />
                            {isSubmitting ? 'Wird eingereicht …' : 'Bewerbung senden'}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ) : details?.ownApplication?.status === 'withdrawn' ? (
                  <div className="mt-5 rounded-xl border border-slate-800/90 bg-[#030816] p-4">
                    <p className="text-sm font-bold text-white">Bewerbung zurückgezogen</p>
                    <p className="mt-1 text-sm text-slate-400">
                      Die Bewerbungsfrist ist geschlossen; eine erneute Bewerbung ist nicht mehr möglich.
                    </p>
                  </div>
                ) : !details?.isOwner ? (
                  <p className="mt-5 border-t border-slate-800/80 pt-4 text-sm text-slate-400">
                    Die Bewerbungsfrist ist abgelaufen.
                  </p>
                ) : null}
              </div>
            </section>
          </>
        )}
      </main>
      {showEvent && voting && <EventPromotionView event={voting} onClose={() => setShowEvent(false)} onNavigate={undefined} />}
      {portfolioProfileId && (
        <div
          className="fixed inset-0 z-[10003] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
          onClick={() => setPortfolioProfileId(null)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              setPortfolioProfileId(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Künstlerportfolio"
            className="relative max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl border border-cyan-500/30 bg-[#030816] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPortfolioProfileId(null)}
              aria-label="Portfolio schließen"
              className="sticky top-4 z-[10000] float-right mr-4 mt-4 flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-950/90 text-2xl text-slate-300 transition hover:border-cyan-400 hover:text-white"
              autoFocus
            >
              ×
            </button>
            <PortfolioRouter profileId={portfolioProfileId} onBack={() => setPortfolioProfileId(null)} />
          </div>
        </div>
      )}
    </div>
  );
}
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Heart, Search, Users } from 'lucide-react';
import VotingCard from '../../../components/cards/VotingCard.jsx';
import ProfileCard from '../../../components/cards/ProfileCard.jsx';
import EventPromotionView from '../../../components/EventPromotionView.jsx';
import { formatISODate } from '../../../components/GermanDateTimeField';
import VotingCreatePage from '../../../pages/voting/VotingCreatePage';
import VotingDetailPage from '../../../pages/voting/VotingDetailPage';
import VotingFreeSpot from '../../../components/voting/VotingFreeSpot';
import { getRoleSheet } from '../../../components/sheets/roleSheetMap';
import { deleteVotingInvitation, getCrewRequests, getVotingApplicationDetails, inviteVotingArtist, publishVoting } from '../../../services/apiService';
import { areVotingApplicationsOpen } from '../../../services/votingApplications';
import { isArtistRole } from '../../../services/votingRole';
import WorkspaceProfilePicker from './WorkspaceProfilePicker.jsx';
import { profileCategory, profileName } from './workspaceProfileLabels.js';

export function WorkspaceVotingContent({
  voting, details, onEdit, onPortfolioOpen, headingRef,
  activeTab = 'applicants', onTabChange,
  profiles, favoriteIds, profileStatuses, search = '', onSearchChange,
  canArrange = false, onProfileSelect, onApplicantSelect, selectedProfileId,
}) {
  const isDraft = voting.status === 'draft';
  const isLive = voting.status === 'voting_live';
  const isFinished = voting.status === 'finished';
  const applications = details?.applications || [];
  const orderedApplications = isFinished
    ? [...applications].sort((a, b) =>
        Number(String(b.applicant_profile_id) === String(voting.winnerCandidateId)) -
        Number(String(a.applicant_profile_id) === String(voting.winnerCandidateId)))
    : applications;

  return (
    <div className="workspace-tab-panel workspace-crew-panel">
      <nav className="workspace-tabs" aria-label="Voting Bereiche">
        {[
          { id: 'favorites', label: 'Favoriten', Icon: Heart },
          { id: 'search', label: 'Suche', Icon: Search },
          { id: 'applicants', label: 'Bewerber', Icon: Users },
        ].map(({ id, label, Icon }) => (
          <button
            type="button"
            key={id}
            className={`workspace-tab${activeTab === id ? ' is-active' : ''}`}
            aria-pressed={activeTab === id}
            onClick={() => onTabChange(id)}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      {(activeTab === 'search' || activeTab === 'favorites') && (
        <WorkspaceProfilePicker
          activeTab={activeTab}
          profiles={activeTab === 'search' ? profiles?.filter((profile) => isArtistRole(profile.role || profile.type)) : profiles}
          favoriteIds={favoriteIds}
          profileStatuses={profileStatuses}
          search={search}
          onSearchChange={onSearchChange}
          onProfileSelect={onProfileSelect}
          draggable={false}
          dragEnabled={canArrange}
          showDragAffordance={canArrange}
          selectedProfileId={canArrange ? selectedProfileId : undefined}
        />
      )}
      {activeTab === 'applicants' && (
        <section className="p-4 text-slate-200" aria-labelledby="workspace-voting-heading">
          <h2 id="workspace-voting-heading" ref={headingRef} tabIndex={-1} className="text-sm font-bold text-white">
            {isDraft ? 'Voting-Entwurf' : isFinished ? 'Ergebnis' : isLive ? 'Kandidaten' : 'Bewerbungen'}
          </h2>
          {areVotingApplicationsOpen(voting) && (
            <button type="button" onClick={onEdit} className="mt-3 rounded-xl border border-cyan-500/30 px-4 py-2 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/10">
              Voting bearbeiten
            </button>
          )}
          {!isDraft && !applications.length ? (
            <p className="mt-4 text-sm text-slate-400">
              {isFinished ? 'Für dieses Voting gab es keine aktiven Bewerbungen und somit keinen Gewinner.'
                : isLive ? 'Es gibt aktuell keine aktiven Bewerbungen.'
                  : 'Es sind noch keine Bewerbungen eingegangen.'}
            </p>
          ) : !isDraft && (
            <div className="mt-4 space-y-3">
              {orderedApplications.map((application) => {
                const voteCount = details.voteCountsByCandidate?.[application.applicant_profile_id] ?? 0;
                const profile = profiles?.find((item) => String(item.id) === String(application.applicant_profile_id));
                const banner = profile?.slide1_url || profile?.bannerUrl;
                const avatar = profile?.avatarMediaUrl || profile?.avatarUrl;
                return (
                  <article key={application.id} className="group flex flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#081120] shadow-lg transition-all duration-200 hover:border-cyan-400/70 hover:shadow-cyan-500/10">
                    <button type="button" onClick={() => onApplicantSelect(application)} className="w-full cursor-pointer text-left">
                      <div className="h-[3px] w-full bg-cyan-400" />
                      <div className="relative h-28 overflow-hidden border-b border-slate-800/80 bg-slate-900">
                        {banner ? (
                          <img src={banner} alt="" className="h-full w-full object-cover opacity-85 transition-all duration-500 group-hover:scale-105 group-hover:opacity-100" />
                        ) : (
                          <div className="h-full w-full bg-gradient-to-br from-slate-900 via-[#0b162a] to-slate-950" />
                        )}
                        {isFinished && String(application.applicant_profile_id) === String(voting.winnerCandidateId) && (
                          <span className="absolute right-2.5 top-2.5 rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300 backdrop-blur-sm">Gewinner</span>
                        )}
                      </div>
                      <div className="p-4 pt-1">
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
                            <strong className="block break-words text-sm font-black uppercase tracking-tight text-white transition-colors group-hover:text-cyan-300">{application.applicant_name}</strong>
                            <span className="mt-1 block text-xs text-cyan-300">{application.genre}</span>
                          </div>
                        </div>
                        {application.pitch && <span className="mt-3 block whitespace-pre-wrap break-words border-t border-slate-800/80 pt-2.5 text-sm text-slate-300">{application.pitch}</span>}
                        <span className={`mt-3 block break-words text-xs text-slate-500${application.pitch ? '' : ' border-t border-slate-800/80 pt-2.5'}`}>
                          {Number.isNaN(Date.parse(application.created_at)) ? 'Datum nicht verfügbar' : new Date(application.created_at).toLocaleString('de-AT', { dateStyle: 'medium', timeStyle: 'short' })}
                          {' · '}Profilreferenz: {application.applicant_profile_id}
                        </span>
                        {(isLive || isFinished) && <span className="mt-3 block text-xs text-slate-400">{voteCount} {voteCount === 1 ? 'Stimme' : 'Stimmen'}</span>}
                      </div>
                    </button>
                    <div className="mx-4 mb-4 flex justify-end border-t border-slate-800/80 pt-2.5">
                      <button type="button" onClick={() => onPortfolioOpen({ id: application.applicant_profile_id })} className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-300 transition-all hover:border-cyan-400 hover:bg-cyan-500/25 hover:text-white">
                        Portfolio öffnen
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default function WorkspaceVoting({
  event, profileId, onBack, onLogin, onRefresh, onPortfolioOpen, onSheetOpen, contentTarget,
  profiles, favoriteIds, profileStatuses, onProfileOpen, onShowDetails,
}) {
  const [editing, setEditing] = useState(false);
  const [sidebarTab, setSidebarTab] = useState('applicants');
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [invitations, setInvitations] = useState([]);
  const [invitationError, setInvitationError] = useState('');
  const [invitationsLoaded, setInvitationsLoaded] = useState(false);
  const [invitationBusy, setInvitationBusy] = useState(false);
  const [invitationRefreshKey, setInvitationRefreshKey] = useState(0);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [profileDetail, setProfileDetail] = useState(null);
  const [previewProfiles, setPreviewProfiles] = useState([]);
  const [previewError, setPreviewError] = useState('');
  const [loadState, setLoadState] = useState({ key: null, details: null, error: '' });
  const [refreshKey, setRefreshKey] = useState(0);
  const [detailRevision, setDetailRevision] = useState(0);
  const [previewEvent, setPreviewEvent] = useState(null);
  const headingRef = useRef(null);
  const workareaRef = useRef(null);
  const slotsRef = useRef(null);
  const profileCardRef = useRef(null);
  const actionToolbarRef = useRef(null);
  const isDraft = event.status === 'draft';
  const details = loadState.details;
  const loading = !isDraft && loadState.key !== refreshKey;
  const loadError = loading ? '' : loadState.error;
  const voting = details?.voting || event;
  const applicationsOpen = areVotingApplicationsOpen(voting);
  const canArrange = isDraft || Boolean(details && !loading && !loadError &&
    (voting.status === 'application_open' || voting.status === 'voting_live'));
  const canInviteArtists = isDraft || applicationsOpen;
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let sequence = 0;
    const loadInvitations = async () => {
      const currentSequence = ++sequence;
      try {
        const requests = await getCrewRequests({ includeVotingInvitations: true });
        if (!cancelled && currentSequence === sequence) {
          setInvitations(requests.filter((request) =>
            request.requestType === 'voting_invitation' &&
            String(request.eventId) === String(event.id) &&
            String(request.requesterProfileId) === String(profileId) &&
            ['pending', 'accepted', 'declined'].includes(request.status)
          ));
          setInvitationsLoaded(true);
          setInvitationError('');
        }
      } catch (error) {
        console.error('Workspace: Einladungen konnten nicht geladen werden.', error);
        if (!cancelled && currentSequence === sequence) {
          setInvitationsLoaded(false);
          setInvitationError('Einladungen konnten nicht geladen werden.');
        }
      }
    };
    loadInvitations();
    window.addEventListener('request-sent', loadInvitations);
    return () => {
      cancelled = true;
      window.removeEventListener('request-sent', loadInvitations);
    };
  }, [isDraft, event.id, profileId, invitationRefreshKey]);

  const pendingInvitations = invitations.filter((invitation) => invitation.status === 'pending');
  const acceptedInvitations = invitations.filter((invitation) => invitation.status === 'accepted');
  const isProfileAlreadyUsed = (profile) =>
    details?.applications?.some((application) => String(application.applicant_profile_id) === String(profile.id)) ||
    invitations.some((invitation) => ['pending', 'accepted'].includes(invitation.status) && String(invitation.requestedProfileId) === String(profile.id)) ||
    previewProfiles.some((candidate) => String(candidate.profile.id) === String(profile.id));

  const validateProfile = (profile) => {
    if (!profile || !isArtistRole(profile.role || profile.type)) {
      setPreviewError('Bitte wähle ein Künstlerprofil aus.');
      return false;
    }
    if (isProfileAlreadyUsed(profile)) {
      setPreviewError('Dieses Profil ist bereits vorhanden oder ausgewählt.');
      return false;
    }
    setPreviewError('');
    return true;
  };

  const handleProfileSelect = (profile) => {
    setProfileDetail({ profile });
    onShowDetails?.();
    setPreviewError('');
    if (canArrange && isArtistRole(profile.role || profile.type) && !isProfileAlreadyUsed(profile)) {
      setSelectedProfile(profile);
      slotsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      setSelectedProfile(null);
    }
  };

  const handleApplicantSelect = (application) => {
    const profile = profiles?.find((item) => String(item.id) === String(application.applicant_profile_id));
    if (profile) {
      handleProfileSelect(profile);
    } else {
      setSelectedProfile(null);
      setPreviewError('');
      setProfileDetail({ error: 'Das Profil dieses Bewerbers ist nicht verfügbar.' });
      onShowDetails?.();
    }
  };

  const handleInvite = async (artistId, name) => {
    if (!window.confirm(`${name} zum Voting einladen?`)) return;
    setInvitationBusy(true);
    setInvitationError('');
    try {
      const result = await inviteVotingArtist(String(event.id), String(artistId));
      setInvitations((current) => [result.request, ...current.filter((item) => item.requestId !== result.request.requestId)]);
      setPreviewProfiles((current) => current.filter((item) => String(item.profile.id) !== String(artistId)));
      setSelectedProfile(null);
      setPreviewError('');
      window.dispatchEvent(new CustomEvent('request-sent'));
    } catch (error) {
      console.error('Workspace: Voting-Einladung konnte nicht gesendet werden.', error);
      setInvitationError(error instanceof Error ? error.message : 'Einladung konnte nicht gesendet werden.');
    } finally {
      setInvitationBusy(false);
    }
  };

  const handleRemoveInvitation = async (invitation) => {
    if (!window.confirm(`Einladung für ${invitation.requestedProfileName || 'dieses Profil'} entfernen?`)) return;
    setInvitationBusy(true);
    setInvitationError('');
    try {
      await deleteVotingInvitation(invitation.requestId);
      setInvitations((current) => current.filter((item) => item.requestId !== invitation.requestId));
      window.dispatchEvent(new CustomEvent('request-sent'));
    } catch (error) {
      console.error('Workspace: Voting-Einladung konnte nicht entfernt werden.', error);
      setInvitationError(error instanceof Error ? error.message : 'Einladung konnte nicht entfernt werden.');
    } finally {
      setInvitationBusy(false);
    }
  };

  const placeProfile = (profile, slotIndex) => {
    if (!canArrange || !validateProfile(profile)) return;
    setPreviewProfiles((current) => [...current, { slotIndex, profile }]);
    setSelectedProfile(null);
  };

  const handleDrop = (dropEvent, slotIndex) => {
    dropEvent.preventDefault();
    if (!canArrange) return;
    let payload;
    try {
      payload = JSON.parse(dropEvent.dataTransfer.getData('application/x-gigsda-workspace'));
    } catch (error) {
      console.error('Workspace: Ungültige Profilauswahl.', error);
      setPreviewError('Das Profil konnte nicht übernommen werden.');
      return;
    }
    const selected = profiles?.find((profile) => String(profile.id) === String(payload?.profile?.id));
    if (payload?.type !== 'profile' || !selected) {
      setPreviewError('Bitte ziehe ein Künstlerprofil auf den freien Slot.');
      return;
    }
    placeProfile(selected, slotIndex);
  };

  useEffect(() => {
    if (profileDetail) {
      profileCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      actionToolbarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [profileDetail]);

  useEffect(() => {
    if (isDraft) return;
    let cancelled = false;
    getVotingApplicationDetails(String(event.id))
      .then((result) => {
        if (!result.isOwner) throw new Error('Das Voting kann nur vom Eigentümer verwaltet werden.');
        if (!cancelled) setLoadState({ key: refreshKey, details: result, error: '' });
      })
      .catch((error) => {
        console.error('Workspace: Voting konnte nicht geladen werden.', error);
        if (!cancelled) setLoadState({ key: refreshKey, details: null, error: error.message || 'Voting konnte nicht geladen werden.' });
      });
    return () => { cancelled = true; };
  }, [event.id, isDraft, refreshKey]);

  useEffect(() => {
    const deadlineValue = voting.status === 'application_open'
      ? voting.applicationEndsAt
      : voting.status === 'voting_live' ? voting.votingEndsAt : null;
    const deadline = Date.parse(deadlineValue || '');
    if (!Number.isFinite(deadline)) return;
    let timer;
    const schedule = () => {
      const remaining = deadline - Date.now();
      if (remaining <= 0) setRefreshKey((current) => current + 1);
      else timer = window.setTimeout(schedule, Math.min(remaining, 2_147_483_647));
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [voting.status, voting.applicationEndsAt, voting.votingEndsAt]);

  const finishEditing = () => {
    setEditing(false);
    setRefreshKey((current) => current + 1);
    setDetailRevision((current) => current + 1);
    onRefresh();
  };

  const winner = details?.applications?.find((application) =>
    String(application.applicant_profile_id) === String(voting.winnerCandidateId));
  const promotionData = voting.promotionData || event.promotionData;
  const reservedSlots = (details?.applicantCount || 0) + (isDraft ? acceptedInvitations.length : pendingInvitations.length);
  const previewSlotCount = Math.max(
    1,
    3 - reservedSlots - (isDraft ? pendingInvitations.length : 0),
    ...previewProfiles.map((candidate) => candidate.slotIndex + 2)
  );
  const displayDate = voting.displayDate || voting.date_display || voting.event_date || voting.date || voting.eventDate || '';
  const cardEvent = {
    ...event,
    ...voting,
    promotionData,
    title: promotionData?.title || voting.title,
    displayDate: formatISODate(displayDate) || displayDate,
    applicantCount: details?.applicantCount ?? voting.applicantCount,
    totalVoteCount: details?.totalVoteCount ?? voting.totalVoteCount,
    winnerName: winner?.applicant_name || voting.winnerName,
    winnerVoteCount: winner ? details.voteCountsByCandidate?.[winner.applicant_profile_id] : voting.winnerVoteCount,
  };
  const actionProfile = profileDetail?.profile;
  const roleLabel = actionProfile && profileCategory(actionProfile);
  const SheetComponent = actionProfile && getRoleSheet(roleLabel);
  const canInviteProfile = Boolean(actionProfile && (isDraft || (details && !loading && !loadError)) && canInviteArtists && invitationsLoaded && !invitationBusy &&
    isArtistRole(actionProfile.role || actionProfile.type) &&
    String(actionProfile.id) !== String(profileId) &&
    !details?.applications?.some((application) => String(application.applicant_profile_id) === String(actionProfile.id)) &&
    !invitations.some((invitation) => ['pending', 'accepted'].includes(invitation.status) && String(invitation.requestedProfileId) === String(actionProfile.id)));

  const handlePublishDraft = async () => {
    if (!isDraft || publishing) return;
    setPublishing(true);
    setPublishError('');
    try {
      await publishVoting(String(event.id));
      setRefreshKey((current) => current + 1);
      setDetailRevision((current) => current + 1);
      setInvitationsLoaded(false);
      setInvitationRefreshKey((current) => current + 1);
      await onRefresh();
    } catch (error) {
      console.error('Workspace: Voting-Entwurf konnte nicht veröffentlicht werden.', error);
      setPublishError(error instanceof Error ? error.message : 'Voting konnte nicht veröffentlicht werden.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <>
      {contentTarget && createPortal(
        <>
          {loading && <p className="p-4 text-sm text-slate-400">Voting wird geladen …</p>}
          {loadError && <p role="alert" className="p-4 text-sm text-rose-200">{loadError}</p>}
          {(isDraft || (!loading && !loadError && details)) && (
            <WorkspaceVotingContent
              voting={voting} details={details} onEdit={() => setEditing(true)}
              onPortfolioOpen={onPortfolioOpen} headingRef={headingRef}
              activeTab={sidebarTab} onTabChange={setSidebarTab}
              profiles={profiles} favoriteIds={favoriteIds} profileStatuses={profileStatuses}
              search={sidebarSearch} onSearchChange={setSidebarSearch}
              canArrange={canArrange} onProfileSelect={handleProfileSelect} onApplicantSelect={handleApplicantSelect}
              selectedProfileId={selectedProfile?.id ?? null}
            />
          )}
        </>,
        contentTarget
      )}
      <div className="workspace-promotion-container" ref={workareaRef} tabIndex={-1} aria-label="Voting-Arbeitsfläche">
        {actionProfile && (
          <div className="workspace-canvas__toolbar workspace-voting__toolbar" role="toolbar" aria-label="Profilaktionen" ref={actionToolbarRef}>
            <button type="button" className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-5 py-2.5 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-500/20" onClick={() => onPortfolioOpen(actionProfile)}>
              Portfolio
            </button>
            <button type="button" className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-5 py-2.5 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-50" disabled={!SheetComponent} title={SheetComponent ? undefined : 'Für diese Rolle ist kein Sheet verfügbar.'} onClick={() => onSheetOpen({ profile: actionProfile, SheetComponent, roleLabel })}>
              Sheet
            </button>
            <button type="button" className="rounded-lg border border-orange-500/40 bg-orange-500/10 px-5 py-2.5 text-sm font-semibold text-orange-300 transition hover:bg-orange-500/20 disabled:cursor-not-allowed disabled:opacity-50" disabled={!canInviteProfile} title={canInviteProfile ? undefined : 'Einladungen sind für verfügbare Künstler während der Bewerbungsphase oder im Entwurf möglich.'} onClick={() => handleInvite(actionProfile.id, profileName(actionProfile))}>
              Zum Voting einladen
            </button>
          </div>
        )}
        {isDraft && (
          <section aria-label="Entwurfsstatus" className="mx-4 mt-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-amber-200">Entwurf · nicht öffentlich</p>
                <p className="mt-1 text-slate-400">Suche Kandidaten aus und versende Einladungen. Angenommene Kandidaten werden nach der Veröffentlichung sichtbar.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setEditing(true)} className="rounded-lg border border-cyan-500/30 px-3 py-2 font-semibold text-cyan-200 hover:bg-cyan-500/10">
                  Entwurf bearbeiten
                </button>
                <button type="button" onClick={handlePublishDraft} disabled={publishing} className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:cursor-wait disabled:opacity-50">
                  {publishing ? 'Wird veröffentlicht …' : 'Veröffentlichen'}
                </button>
              </div>
            </div>
            {publishError && <p role="alert" className="mt-3 text-rose-300">{publishError}</p>}
          </section>
        )}
        {(
          <section aria-label="Voting-Einladungen" className="mx-4 mt-4 rounded-xl border border-slate-800 bg-[#081120] p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-white">Voting-Einladungen</h2>
              <button type="button" className="text-cyan-300 underline" onClick={() => {
                setInvitationsLoaded(false);
                setInvitationRefreshKey((current) => current + 1);
                setRefreshKey((current) => current + 1);
                setDetailRevision((current) => current + 1);
              }}>Aktualisieren</button>
            </div>
            {invitationError && <p role="alert" className="mt-2 text-rose-300">{invitationError}</p>}
            {!invitationsLoaded && !invitationError && <p className="mt-2 text-slate-400">Einladungen werden geladen …</p>}
            {invitationsLoaded && !invitations.length && <p className="mt-2 text-slate-400">Noch keine Einladungen.</p>}
            {invitations.length > 0 && (
              <ul className="mt-3 space-y-3">
                {invitations.map((invitation) => (
                  <li key={invitation.requestId} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
                    <div>
                      <strong className="text-white">{invitation.requestedProfileName || 'Künstler'}</strong>
                      <p className={invitation.status === 'accepted' ? 'text-emerald-300' : invitation.status === 'declined' ? 'text-rose-300' : 'text-amber-300'}>
                        {invitation.status === 'accepted' ? '🟢 Zugesagt' : invitation.status === 'declined' ? '🔴 Abgelehnt' : '🟡 Offen'}
                      </p>
                      <p className="text-xs text-slate-400">
                        {invitation.status === 'accepted' ? 'Künstler für das Voting freigegeben' : invitation.status === 'declined'
                          ? (invitation.responseReason === 'withdrawn' ? 'Teilnahme zurückgezogen' : 'Einladung abgelehnt')
                          : 'Einladung verschickt – wartet auf Antwort'}
                      </p>
                    </div>
                    {invitation.status === 'declined' && (
                      <div className="flex flex-wrap gap-3">
                        <button type="button" disabled={!canInviteArtists || !invitationsLoaded || invitationBusy} className="text-cyan-300 underline disabled:cursor-not-allowed disabled:opacity-50" onClick={() => handleInvite(invitation.requestedProfileId, invitation.requestedProfileName || 'Künstler')}>Erneut einladen</button>
                        <button type="button" disabled={invitationBusy} className="text-rose-300 underline disabled:cursor-not-allowed disabled:opacity-50" onClick={() => handleRemoveInvitation(invitation)}>Entfernen</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        {isDraft ? (
          <section className="p-6 text-slate-200" aria-label="Entwurfs-Kandidaten">
            <h1 className="text-xl font-black text-white">{cardEvent.title || 'Voting-Entwurf'}</h1>
            {cardEvent.description && <p className="mt-2 max-w-2xl text-sm text-slate-400">{cardEvent.description}</p>}
            <div ref={slotsRef} className="mt-5" role="status">
              <p className="mb-4 text-sm text-slate-400">Kandidaten-Setup · noch nicht öffentlich. Wähle ein Künstlerprofil links aus oder ziehe es auf einen freien Slot; zum dauerhaften Hinzufügen versende eine Einladung.</p>
              {selectedProfile && <p className="mb-3 text-sm text-cyan-300">{profileName(selectedProfile)} ausgewählt – freien Slot anklicken oder Profil ziehen.</p>}
              {previewError && <p className="mb-3 text-sm text-rose-300">{previewError}</p>}
            </div>
            <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {acceptedInvitations.map((invitation) => (
                <VotingFreeSpot key={invitation.requestId} name={invitation.requestedProfileName || 'Künstler'} status="Zugesagt · nach Veröffentlichung sichtbar" />
              ))}
              {pendingInvitations.map((invitation) => (
                <VotingFreeSpot key={invitation.requestId} name={invitation.requestedProfileName || 'Künstler'} />
              ))}
              {previewProfiles.map((candidate) => (
                <VotingFreeSpot
                  key={`preview-${candidate.slotIndex}`}
                  name={profileName(candidate.profile)}
                  status="Nur Vorschau"
                  onRemove={() => {
                    setPreviewProfiles((current) => current.filter((item) => item.slotIndex !== candidate.slotIndex));
                    setPreviewError('');
                  }}
                />
              ))}
              {Array.from({ length: Math.max(0, 3 - acceptedInvitations.length - pendingInvitations.length - previewProfiles.length) }, (_, index) => {
                const slotIndex = previewProfiles.length + index;
                return (
                  <VotingFreeSpot
                    key={`draft-slot-${slotIndex}`}
                    active={Boolean(selectedProfile)}
                    onSelect={() => {
                      if (selectedProfile) placeProfile(selectedProfile, slotIndex);
                      else setPreviewError('Bitte zuerst ein Künstlerprofil auswählen oder hierher ziehen.');
                    }}
                    onDragOver={(dragEvent) => {
                      if (Array.from(dragEvent.dataTransfer.types).includes('application/x-gigsda-workspace')) {
                        dragEvent.preventDefault();
                        dragEvent.dataTransfer.dropEffect = 'copy';
                      }
                    }}
                    onDrop={(dropEvent) => handleDrop(dropEvent, slotIndex)}
                  />
                );
              })}
            </div>
          </section>
        ) : (
          <VotingDetailPage
            key={`${event.id}-${detailRevision}`}
            isModal
            votingId={String(event.id)}
            profile={{ id: profileId }}
            workspaceProfiles={profiles}
            onBack={onBack}
            onLogin={onLogin}
            backLabel="Zurück zu Meine Events"
            onVotingChanged={() => setRefreshKey((current) => current + 1)}
            workspaceSlotMessage={canArrange && (
              <div ref={slotsRef} className="mb-4 text-sm text-slate-400" role="status">
                <p>Nur Vorschau: Nicht gespeichert, keine Bewerbung und keine Einladung.</p>
                {selectedProfile && <p className="mt-1 text-cyan-300">{profileName(selectedProfile)} ausgewählt – freien Slot anklicken oder Profil ziehen.</p>}
                {previewError && <p className="mt-1 text-rose-300">{previewError}</p>}
              </div>
            )}
            workspaceSlots={canArrange && (
              <>
                {applicationsOpen && pendingInvitations.map((invitation) => (
                  <VotingFreeSpot key={invitation.requestId} name={invitation.requestedProfileName || 'Künstler'} />
                ))}
                {Array.from({ length: previewSlotCount }, (_, index) => {
                  const candidate = previewProfiles.find((item) => item.slotIndex === index);
                  return candidate ? (
                    <VotingFreeSpot
                      key={`slot-${index}`}
                      name={profileName(candidate.profile)}
                      status="Nur Vorschau"
                      onRemove={() => {
                        setPreviewProfiles((current) => current.filter((item) => item.slotIndex !== index));
                        setPreviewError('');
                      }}
                    />
                  ) : (
                    <VotingFreeSpot
                      key={`slot-${index}`}
                      active={Boolean(selectedProfile)}
                      onSelect={() => {
                        if (selectedProfile) placeProfile(selectedProfile, index);
                        else setPreviewError('Bitte zuerst ein Künstlerprofil auswählen oder hierher ziehen.');
                      }}
                      onDragOver={(dragEvent) => {
                        if (Array.from(dragEvent.dataTransfer.types).includes('application/x-gigsda-workspace')) {
                          dragEvent.preventDefault();
                          dragEvent.dataTransfer.dropEffect = 'copy';
                        }
                      }}
                      onDrop={(dropEvent) => handleDrop(dropEvent, index)}
                    />
                  );
                })}
              </>
            )}
          />
        )}
      </div>
      <aside className="workspace-details" aria-label="Voting-Details">
        <header className="workspace-details__header">
          <div>
            <p className="workspace-details__eyebrow">VOTING DETAILS</p>
            <h2>{cardEvent.title}</h2>
          </div>
        </header>
        <div className="workspace-details__content">
          {isDraft && <p className="mb-3 text-sm text-slate-400">Privater Entwurf</p>}
          <VotingCard
            event={cardEvent}
            onViewVoting={() => workareaRef.current?.focus()}
            onViewEvent={setPreviewEvent}
          />
          {profileDetail && (
            <section className="mt-4" aria-label="Profilkarte" ref={profileCardRef}>
              {profileDetail.error ? (
                <p role="alert" className="text-sm text-rose-300">{profileDetail.error}</p>
              ) : (
                <ProfileCard
                  user={profileDetail.profile}
                  isGuest={false}
                  onProfile={() => onProfileOpen?.(profileDetail.profile)}
                  onPortfolio={() => onPortfolioOpen?.(profileDetail.profile)}
                />
              )}
            </section>
          )}
        </div>
        {previewEvent && <EventPromotionView event={previewEvent} onClose={() => setPreviewEvent(null)} />}
      </aside>
      {editing && createPortal(
        <div className="fixed inset-0 z-[10003] flex items-center justify-center bg-black/80 p-3 sm:p-6">
          <div role="dialog" aria-modal="true" aria-label="Voting bearbeiten" className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#030816]">
            <VotingCreatePage
              isModal
              isWorkspace
              draft={voting}
              profileId={profileId}
              backLabel="Zurück zum Workspace"
              onBack={finishEditing}
              onPublished={finishEditing}
            />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

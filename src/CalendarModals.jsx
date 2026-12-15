import CreateFreeSpotForm from './components/CreateFreeSpotForm';
import PortfolioRouter from './components/portfolio/PortfolioRouter';
import EventPromotionView from './components/EventPromotionView';
import { freeSpotService } from './services/freeSpotService';
import { parseEventDate } from './calendarDates';
import { formatFreeSpotTime, formatFreeSpotBudget, freeSpotMapUrl } from './freeSpotDisplay';
import VotingCreatePage from './pages/voting/VotingCreatePage';
import VotingDetailPage from './pages/voting/VotingDetailPage';
import VotingDashboardPage from './pages/voting/VotingDashboardPage';

export function CreateFreeSpotModal({
  isGuest, currentProfileType, showFreeSpotForm, editingFreeSpot, currentProfileId,
  setShowFreeSpotForm, setEditingFreeSpot, setFreeSpots, setSelectedDate, setCurrentMonth,
  setActiveFilter,
}) {
  return (
    <>
        {!isGuest &&
          currentProfileType === 'Location' &&
          showFreeSpotForm && (
            <div
              className="
                fixed
                inset-0
                z-[9999]
                bg-black/80
                backdrop-blur-sm
                flex
                items-center
                justify-center
                p-3
                sm:p-6
              "
              onClick={() => {
                setShowFreeSpotForm(false);
                setEditingFreeSpot(null);
              }}
            >
              <div
                className="
                  relative
                  w-full
                  max-w-3xl
                  max-h-[92vh]
                  overflow-y-auto
                "
                onClick={(e) => e.stopPropagation()}
              >
                <CreateFreeSpotForm
                  editSpot={editingFreeSpot}
                  currentProfileId={currentProfileId}

                  onCancel={() => {
                    setShowFreeSpotForm(false);
                    setEditingFreeSpot(null);
                  }}

                  onSubmit={async (freeSpot) => {
                    const wasEditing = !!editingFreeSpot;

                    const result = editingFreeSpot
                      ? await freeSpotService.updateFreeSpot(freeSpot)
                      : await freeSpotService.saveFreeSpot(freeSpot);

                    console.log('FREE SPOT DB SAVE ✅', result);

                    // Free Spots direkt neu aus DB laden
                    const updatedFreeSpots =
                      await freeSpotService.getFreeSpots();

                    setFreeSpots(
                      updatedFreeSpots.filter(
                        (spot) => spot && spot.title
                      )
                    );

                    // Zum Free-Spot-Datum springen
                    const newDate =
                      parseEventDate(freeSpot.spot_date);

                    if (newDate) {
                      setSelectedDate(newDate);

                      setCurrentMonth(
                        new Date(
                          newDate.getFullYear(),
                          newDate.getMonth(),
                          1
                        )
                      );
                    }

                    // Free-Spots-Filter aktivieren
                    setActiveFilter('freeSpots');

                    // Formular schließen
                    setShowFreeSpotForm(false);
                    setEditingFreeSpot(null);

                    // Erfolgsbestätigung
                    window.alert(
                      wasEditing
                        ? '✅ Free Spot wurde erfolgreich aktualisiert.'
                        : '✅ Free Spot wurde erfolgreich veröffentlicht.'
                    );
                  }}
                />
              </div>
            </div>
        )}
    </>
  );
}

export function CalendarModals({
  selectedFreeSpot, setSelectedFreeSpot, activeFreeSpotRequest, setActiveFreeSpotRequest,
  isSendingFreeSpotRequest, handleFreeSpotRequest, getFreeSpotOwner, freeSpotRequestNote,
  setFreeSpotRequestNote, freeSpotRequestError, setFreeSpotRequestError, selectedEvent, setSelectedEvent, setView,
  portfolioProfileId, setPortfolioProfileId, currentProfileId, currentProfile, setEditingFreeSpot,
  selectedVotingId, setSelectedVotingId,
  showVotingForm, setShowVotingForm, onVotingPublished, onVotingCancelled, onVotingClosed,
  showVotingOverview, setShowVotingOverview,
  setShowFreeSpotForm, setFreeSpots,
}) {
  const [editingVoting, setEditingVoting] = useState(null);
  const mapUrl = selectedFreeSpot && freeSpotMapUrl(selectedFreeSpot.lat, selectedFreeSpot.lng);
  const techLabels = { available: 'Vorhanden', partial: 'Teilweise vorhanden', none: 'Nicht vorhanden' };
  const closeVoting = () => {
    setSelectedVotingId(null);
    onVotingClosed?.();
  };
  return (
    <>
      {selectedFreeSpot && (
        <div
          className="fixed inset-0 z-[10000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedFreeSpot(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="free-spot-details-title"
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-pink-500/30 bg-[#07101f] p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-pink-400">
                  Free Spot
                </div>
                <h2 id="free-spot-details-title" className="mt-2 text-2xl font-black text-white">
                  {selectedFreeSpot.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Details schließen"
                onClick={() => setSelectedFreeSpot(null)}
                className="h-9 w-9 shrink-0 rounded-full border border-slate-700 text-slate-300 hover:border-pink-400 hover:text-white"
              >
                ×
              </button>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {[
                ['Datum', selectedFreeSpot.spot_date],
                ['Zeit', formatFreeSpotTime(selectedFreeSpot.time_from, selectedFreeSpot.time_to)],
                ['Kategorie', selectedFreeSpot.category],
                ['Ort', selectedFreeSpot.location || selectedFreeSpot.city],
                ['Straße', selectedFreeSpot.street],
                ['PLZ', selectedFreeSpot.plz],
                ['Stadt', selectedFreeSpot.location && selectedFreeSpot.city !== selectedFreeSpot.location ? selectedFreeSpot.city : ''],
                ['Region', selectedFreeSpot.region],
                ['Kosten/Gage', formatFreeSpotBudget(selectedFreeSpot)],
                ['Spieldauer', selectedFreeSpot.duration_info],
                ['Kapazität', selectedFreeSpot.capacity],
                ['Technikstatus', techLabels[selectedFreeSpot.tech_status]],
              ].filter(([, value]) => value != null && value !== '').map(([label, value]) => (
                <div key={label} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {label}
                  </div>
                  <div className="mt-1 text-sm text-slate-200">{value}</div>
                </div>
              ))}
            </div>

            {selectedFreeSpot.tech_notes && (
              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Techniknotizen</div>
                <p className="mt-2 whitespace-pre-line text-sm text-slate-300">{selectedFreeSpot.tech_notes}</p>
              </div>
            )}

            {selectedFreeSpot.description && (
              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Beschreibung
                </div>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-300">
                  {selectedFreeSpot.description}
                </p>
              </div>
            )}
            {mapUrl && (
              <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm font-semibold text-cyan-400 hover:text-cyan-300">
                📍 Standort anzeigen
              </a>
            )}
            <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-slate-800 pt-4">
              {currentProfileId && String(selectedFreeSpot.owner_id) === String(currentProfileId) && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFreeSpot(selectedFreeSpot);
                      setShowFreeSpotForm(true);
                      setSelectedFreeSpot(null);
                    }}
                    className="rounded-xl border border-pink-500/30 px-4 py-2.5 text-sm font-semibold text-pink-300 hover:text-white"
                  >
                    Bearbeiten
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm('Diesen Free Spot wirklich löschen?')) return;
                      try {
                        await freeSpotService.deleteFreeSpot(selectedFreeSpot.id, currentProfileId);
                        const updatedFreeSpots = await freeSpotService.getFreeSpots();
                        setFreeSpots(updatedFreeSpots);
                        setSelectedFreeSpot(null);
                      } catch (error) {
                        console.error('FREE SPOT DELETE FEHLER ❌', error);
                        window.alert(error.message || 'Free Spot konnte nicht gelöscht werden.');
                      }
                    }}
                    className="rounded-xl border border-red-500/30 px-4 py-2.5 text-sm font-semibold text-red-300 hover:text-white"
                  >
                    Löschen
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setPortfolioProfileId(selectedFreeSpot.owner_id);
                  setSelectedFreeSpot(null);
                }}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:text-white"
              >
                Portfolio
              </button>
              {currentProfileId && String(selectedFreeSpot.owner_id) !== String(currentProfileId) && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveFreeSpotRequest({
                      ...selectedFreeSpot,
                      id: selectedFreeSpot.id,
                      owner_id: selectedFreeSpot.owner_id,
                      booking_contact_user_id: selectedFreeSpot.booking_contact_user_id ?? null,
                    });
                    setFreeSpotRequestNote('');
                    setFreeSpotRequestError('');
                    setSelectedFreeSpot(null);
                  }}
                  className="rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400"
                >
                  Anfragen
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {activeFreeSpotRequest && (
        <div
          className="fixed inset-0 z-[10000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            if (!isSendingFreeSpotRequest) setActiveFreeSpotRequest(null);
          }}
        >
          <form
            onSubmit={handleFreeSpotRequest}
            className="w-full max-w-lg rounded-2xl border border-cyan-500/30 bg-[#07101f] p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-cyan-400">
                  Free Spot anfragen
                </div>
                <h2 className="mt-2 text-xl font-black text-white">
                  {activeFreeSpotRequest.title}
                </h2>
                <p className="mt-2 text-sm text-slate-400">
                  Deine Anfrage geht an{' '}
                  {getFreeSpotOwner(activeFreeSpotRequest)?.name ||
                    getFreeSpotOwner(activeFreeSpotRequest)?.klarname ||
                    'den Ersteller des Free Spots'}.
                </p>
              </div>
              <button
                type="button"
                aria-label="Anfrage schließen"
                disabled={isSendingFreeSpotRequest}
                onClick={() => setActiveFreeSpotRequest(null)}
                className="h-9 w-9 shrink-0 rounded-full border border-slate-700 text-slate-300 hover:border-cyan-400 hover:text-white disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <label className="mt-5 block text-sm font-semibold text-slate-300">
              Nachricht (optional)
              <textarea
                value={freeSpotRequestNote}
                onChange={(event) => setFreeSpotRequestNote(event.target.value)}
                rows={4}
                maxLength={1000}
                placeholder="Schreibe eine kurze Nachricht zu deiner Anfrage."
                className="mt-2 w-full resize-y rounded-xl border border-slate-700 bg-[#030816] p-3 text-sm text-white placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
              />
            </label>

            {freeSpotRequestError && (
              <p role="alert" className="mt-3 text-sm text-red-300">
                {freeSpotRequestError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                disabled={isSendingFreeSpotRequest}
                onClick={() => setActiveFreeSpotRequest(null)}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:text-white disabled:opacity-50"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={isSendingFreeSpotRequest}
                className="rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-wait disabled:opacity-50"
              >
                {isSendingFreeSpotRequest ? 'Wird gesendet…' : 'Anfrage senden'}
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedEvent && (
        <EventPromotionView
          event={selectedEvent}
          allowReservations
          onClose={() => setSelectedEvent(null)}
          onNavigate={setView}
        />
      )}

      {showVotingOverview && !selectedVotingId && !showVotingForm && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
          onClick={() => setShowVotingOverview(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Voting-Übersicht"
            className="relative max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl border border-emerald-500/30 bg-[#030816] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setShowVotingOverview(false);
            }}
          >
            <button
              type="button"
              aria-label="Voting-Übersicht schließen"
              className="sticky top-3 z-10 float-right mr-3 mt-3 flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-950/90 text-2xl text-slate-300 transition hover:border-emerald-400 hover:text-white"
              onClick={() => setShowVotingOverview(false)}
              autoFocus
            >
              ×
            </button>
            <VotingDashboardPage
              isModal
              profileId={currentProfileId}
              profileType={currentProfile?.role}
              onVotingCancelled={onVotingCancelled}
              onCreateVoting={() => {
                setEditingVoting(null);
                setShowVotingForm(true);
              }}
              onOpenDraft={(voting) => {
                setEditingVoting(voting);
                setShowVotingForm(true);
              }}
              onOpenVoting={(voting) => {
                setEditingVoting(voting);
                setShowVotingForm(true);
              }}
              onViewVoting={(voting) => setSelectedVotingId(voting.id)}
            />
          </div>
        </div>
      )}

      {selectedVotingId && (
        <div
          className="fixed inset-0 z-[10002] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
          onClick={closeVoting}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Voting-Details"
            className="relative max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl border border-emerald-500/30 bg-[#030816] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeVoting}
              aria-label="Voting schließen"
              className="sticky top-3 z-10 float-right mr-3 mt-3 flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-950/90 text-2xl text-slate-300 transition hover:border-emerald-400 hover:text-white"
            >
              ×
            </button>
            <VotingDetailPage
              votingId={selectedVotingId}
              profile={currentProfile}
              onBack={closeVoting}
              onLogin={() => {
                closeVoting();
                setView('login');
              }}
              isModal
              backLabel={showVotingOverview ? 'Zurück zur Voting-Übersicht' : 'Zurück zum Kalender'}
            />
          </div>
        </div>
      )}

      {showVotingForm && (
        <div
          className="fixed inset-0 z-[10001] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
          onClick={() => {
            setShowVotingForm(false);
            setEditingVoting(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingVoting ? 'Voting bearbeiten' : 'Voting erstellen'}
            className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-emerald-500/30 bg-[#030816] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <VotingCreatePage
              profileId={currentProfileId}
              draft={editingVoting}
              isModal
              onBack={() => {
                setShowVotingForm(false);
                setEditingVoting(null);
              }}
              onPublished={() => {
                setEditingVoting(null);
                onVotingPublished();
              }}
            />
          </div>
        </div>
      )}

      {/* PORTFOLIO POPUP */}
      {portfolioProfileId && (
        <div
          className="
            fixed
            inset-0
            z-[9999]
            bg-black/80
            backdrop-blur-sm
            flex
            items-center
            justify-center
            p-3
            sm:p-6
          "
          onClick={() => setPortfolioProfileId(null)}
        >
          <div
            className="
              relative
              w-full
              max-w-6xl
              max-h-[92vh]
              overflow-y-auto
              bg-[#030816]
              border border-cyan-500/30
              rounded-2xl
              shadow-2xl
            "
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPortfolioProfileId(null)}
              className="
                sticky
                top-4
                float-right
                z-[10000]
                mr-4
                mt-4
                w-10
                h-10
                rounded-full
                bg-slate-950/90
                border border-slate-700
                text-slate-300
                hover:text-white
                hover:border-cyan-400
                transition
              "
            >
              ×
            </button>

            <PortfolioRouter
              profileId={portfolioProfileId}
              onBack={() => setPortfolioProfileId(null)}
            />

          </div>
        </div>
      )}
    </>
  );
}
import { useState } from 'react';

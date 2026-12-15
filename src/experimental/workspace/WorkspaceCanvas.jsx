import { useRef, useMemo, useState, useEffect } from 'react';
import WorkspaceCard from './WorkspaceCard.jsx';

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function getStatusGroup(status) {
  if (status === 'Bestätigt') return 'Bestätigt';
  if (status === 'Verhandlung' || status === 'In Verhandlung') return 'Verhandlung';
  if (status === 'Angefragt') return 'Angefragt';
  if (status === 'Abgesagt') return 'Abgesagt';
  return 'Interessant';
}

function getCategory(profile) {
  return profile?.role || 'Sonstige';
}

export default function WorkspaceCanvas({ 
  selectedCardId, 
  profileStatuses, 
  onProfileSelect, 
  activeEvent, 
  profiles, 
  requests = [],
  onRequest,
  onWithdrawRequest,
  onAddToCrew,
  onNotNeeded,
  onSheetOpen,
  onPortfolioOpen,
  onChatOpen,
  onMessagesOpen,
  onEventOpen, 
  hidden,
  dashboard,
  populateCrew = false
}) {
  const canvasRef = useRef(null);
  const [cards, setCards] = useState([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [sortMode, setSortMode] = useState(null); // null | 'status' | 'category'
  const eventRequests = requests.filter(
      r => String(r.eventId) === String(activeEvent?.id)
  );
  const requestProfiles = eventRequests
      .map(request =>
          profiles.find(
              p => String(p.id) === String(request.requestedProfileId)
          )
      )
      .filter(Boolean);

      const uniqueRequestProfiles = Array.from(
    new Map(
        requestProfiles.map(profile => [
            String(profile.id),
            profile
        ])
    ).values()
);

  const crewProfiles = (activeEvent?.crew || [])
      .map(member =>
          profiles.find(
              p => String(p.id) === String(member.id)
          ) || member
      )
      .filter(Boolean);

  const crewIds = new Set(
      crewProfiles.map(profile => String(profile.id))
  );

  const combinedCrew = [
      ...crewProfiles,
      ...uniqueRequestProfiles.filter(
          profile => !crewIds.has(String(profile.id))
      )
  ];

  useEffect(() => {
    if (!populateCrew || !activeEvent?.crew?.length) return;

    setCards(
      combinedCrew.map((member, index) => {

        const fullProfile =
          profiles?.find(
            p => String(p.id) === String(member.id)
          ) || member;

        return {
          instanceId: `crew-${member.id}-${index}`,
          profile: fullProfile,
          left: 40 + (index % 4) * 260,
          top: 80 + Math.floor(index / 4) * 280,
          eventId: activeEvent.id,
          eventTitle: activeEvent.title,
          placedAt: new Date().toISOString()
        };
      })
    );
  }, [activeEvent, populateCrew]);

  const groupedCards = useMemo(() => {
    if (sortMode === 'status') {
      const groups = {
        Interessant: [],
        Angefragt: [],
        Verhandlung: [],
        Bestätigt: [],
        Abgesagt: []
      };

      cards.forEach((card) => {
        const status = profileStatuses?.get(String(card.profile.id)) || 'Interessant';
        const group = getStatusGroup(status);
        groups[group].push(card);
      });

      return groups;
    }

    if (sortMode === 'category') {
      const groups = {};

      cards.forEach((card) => {
        const category = getCategory(card.profile);
        if (!groups[category]) {
          groups[category] = [];
        }
        groups[category].push(card);
      });

      return groups;
    }

    return null;
  }, [cards, profileStatuses, sortMode]);

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragOver(false);

    const canvas = canvasRef.current;
    if (!canvas) return;

    let payload;
    try {
      payload = JSON.parse(event.dataTransfer.getData('application/x-gigsda-workspace'));
    } catch (error) {
      console.error('Workspace: Die gezogene Karte konnte nicht gelesen werden.', error);
      return;
    }

    const bounds = canvas.getBoundingClientRect();
    
    // Kartengröße: 240px breite + Padding
    const CARD_WIDTH = 240;
    const CARD_HEIGHT = 260;
    const PADDING = 16;
    
    // Mausposition relativ zu Canvas-Scroll-Verhalten
    // Für absolute Positionierung müssen wir die scrollLeft/scrollTop berücksichtigen
    const scrollLeft = canvas.scrollLeft || 0;
    const scrollTop = canvas.scrollTop || 0;
    
    let left = event.clientX - bounds.left + scrollLeft - (CARD_WIDTH / 2);
    let top = event.clientY - bounds.top + scrollTop - (CARD_HEIGHT / 2);
    
    // Stelle sicher, dass die Karte im sichtbaren Bereich bleibt
    // scrollWidth ist die gesamte Breite des scrollbaren Inhalts
    const maxLeft = Math.max(0, canvas.scrollWidth - CARD_WIDTH - PADDING);
    const maxTop = Math.max(0, canvas.scrollHeight - CARD_HEIGHT - PADDING);
    
    left = clamp(left, PADDING, maxLeft);
    top = clamp(top, PADDING, maxTop);

    if (payload?.type === 'profile' && payload.profile?.id != null) {
      setCards((current) => [
        ...current,
        {
          instanceId: `${payload.profile.id}-${Date.now()}-${current.length}`,
          profile: payload.profile,
          left,
          top,
          eventId: activeEvent?.id,
          eventTitle: activeEvent?.title,
          placedAt: new Date().toISOString()
        }
      ]);
      return;
    }

    if (payload?.type === 'event' && payload.event?.id) {
      console.log('Event auf Canvas gezogen:', payload.event.title);
      // Öffne das Event sofort
      onEventOpen?.(payload.event);
      return;
    }

    if (payload?.type === 'instance' && payload.instanceId) {
      setCards((current) => current.map((card) =>
        card.instanceId === payload.instanceId
          ? { ...card, left, top }
          : card
      ));
    }
  };

  const handleDeleteCard = (instanceId) => {
    setCards((current) => current.filter((card) => card.instanceId !== instanceId));
  };

  const selectedCard =
      cards.find(card =>
          card.instanceId === selectedCardId
      );

  const selectedStatus =
      selectedCard
          ? profileStatuses?.get(
              String(selectedCard.profile.id)
            )
          : null;    

  return (
    <section
      className={`workspace-canvas${isDragOver ? ' is-drag-over' : ''}`}
      style={{ display: hidden ? 'none' : undefined }}
      ref={canvasRef}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        setIsDragOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsDragOver(false);
      }}
      onDrop={handleDrop}
      aria-label="Freie Arbeitsfläche"
    >
      {cards.length > 0 && (
        <div className="workspace-canvas__toolbar">
          <button
            className={`workspace-canvas__sort-btn rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-5 py-2.5 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-500/20${sortMode === 'status' ? ' is-active' : ''}`}
            onClick={() => setSortMode(sortMode === 'status' ? null : 'status')}
            title="Nach Status sortieren"
          >
            📊 Status
          </button>
          <button
            className={`workspace-canvas__sort-btn rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-5 py-2.5 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-500/20${sortMode === 'category' ? ' is-active' : ''}`}
            onClick={() => setSortMode(sortMode === 'category' ? null : 'category')}
            title="Nach Kategorie sortieren"
          >
            🗂 Kategorie
          </button>
          {selectedCard && (
            <>
              <button
                className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-5 py-2.5 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
                onClick={() => onPortfolioOpen?.(selectedCard.profile)}
              >
                Portfolio
              </button>

              <button
                className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-5 py-2.5 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
                onClick={() => onSheetOpen?.(selectedCard.profile)}
              >
                Sheet
              </button>
            </>
          )}
          {selectedStatus === 'Interessant' && (
            <button
                className="rounded-lg border border-orange-500/40 bg-orange-500/10 px-5 py-2.5 text-sm font-semibold text-orange-300 transition hover:bg-orange-500/20"
                onClick={() =>
                    onRequest?.(selectedCard.profile)
                }
            >
                ANFRAGEN
            </button>
          )}
          {selectedStatus === 'Angefragt' && (
            <button
              type="button"
              className="rounded-lg border border-orange-500/40 bg-orange-500/10 px-5 py-2.5 text-sm font-semibold text-orange-300 transition hover:bg-orange-500/20"
              onClick={() =>
              onWithdrawRequest?.(selectedCard.profile)
            }
            >
            RÜCKZIEHEN
            </button>
          )}
          {selectedStatus === 'Zusage' && (
            <>
              <button
                type="button"
                className="rounded-lg border border-green-500/40 bg-green-500/10 px-5 py-2.5 text-sm font-semibold text-green-300 transition hover:bg-green-500/20"
                onClick={() =>
                onAddToCrew?.(selectedCard.profile)
                }
              >
                IN CREW
              </button>

              <button
                type="button"
                className="rounded-lg border border-red-500/40 bg-red-500/10 px-5 py-2.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
                onClick={() =>
                onNotNeeded?.(selectedCard.profile)
                }
              >
                NICHT BENÖTIGT
              </button>
            </>
          )}
          {selectedStatus === 'Verhandlung' && (
            <>
              <button
                type="button"
                className="rounded-lg border border-green-500/40 bg-green-500/10 px-5 py-2.5 text-sm font-semibold text-green-300 transition hover:bg-green-500/20"
                onClick={() => onChatOpen?.(selectedCard.profile)}
              >
                CHAT
              </button>

              <button
                type="button"
                className="rounded-lg border border-orange-500/40 bg-orange-500/10 px-5 py-2.5 text-sm font-semibold text-orange-300 transition hover:bg-orange-500/20"
                onClick={() => onMessagesOpen?.(selectedCard.profile)}
              >
                NACHRICHTEN
              </button>
            </>
          )}
          {selectedStatus === 'Bestätigt' && (
            <>
              <button
                type="button"
                className="rounded-lg border border-green-500/40 bg-green-500/10 px-5 py-2.5 text-sm font-semibold text-green-300 transition hover:bg-green-500/20"
                onClick={() => onChatOpen?.(selectedCard.profile)}
              >
                CHAT
              </button>

              <button
                type="button"
                className="rounded-lg border border-red-500/40 bg-red-500/10 px-5 py-2.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
                onClick={() =>
                  onNotNeeded?.(selectedCard.profile)
                }
              >
                STORNIEREN
              </button>
            </>
          )}
          {selectedStatus === 'Nicht benötigt' && (
            <button
              type="button"
              className="rounded-lg border border-green-500/40 bg-green-500/10 px-5 py-2.5 text-sm font-semibold text-green-300 transition hover:bg-green-500/20"
              onClick={() =>
                onAddToCrew(selectedCard.profile)
              }
            >
              ERNEUT ÜBERNEHMEN
            </button>
          )}

        </div>
      )}



      {cards.length === 0 && activeEvent && dashboard}
      {cards.length === 0 && (!activeEvent || !dashboard) && (
        <div className="workspace-canvas__empty">
          <span>ARBEITSFLÄCHE</span>
          <p>{activeEvent ? 'Ziehe ein Profil auf die Arbeitsfläche.' : 'Ziehe ein Event auf den Tisch, um es zu aktivieren.'}</p>
        </div>
      )}
      
      {cards.length > 0 && sortMode && (
        <div className="workspace-canvas__groups">
          {(sortMode === 'status' 
            ? ['Interessant', 'Angefragt', 'Verhandlung', 'Bestätigt', 'Abgesagt']
            : Object.keys(groupedCards).sort()
          ).map((groupName) => {
            const groupCards = groupedCards[groupName];
            if (groupCards.length === 0) return null;

            return (
              <div key={groupName} className="workspace-canvas__group">
                <h3 className="workspace-canvas__group-title">{groupName}</h3>
                <div className="workspace-canvas__group-cards">
                  {groupCards.map((card) => (
                    <WorkspaceCard
                      key={card.instanceId}
                      profile={card.profile}
                      status={profileStatuses?.get(String(card.profile.id)) || 'Interessant'}
                      eventTitle={card.eventTitle}
                      selected={card.instanceId === selectedCardId}
                      onClick={() => onProfileSelect?.(card.profile, card.instanceId)}
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = 'move';
                        event.dataTransfer.setData('application/x-gigsda-workspace', JSON.stringify({
                          type: 'instance',
                          instanceId: card.instanceId
                        }));
                      }}
                      onDelete={() => handleDeleteCard(card.instanceId)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {cards.length > 0 && !sortMode && (
        <div className="workspace-canvas__freeform">
          {cards.map((card) => (
            <WorkspaceCard
              key={card.instanceId}
              profile={card.profile}
              status={profileStatuses?.get(String(card.profile.id)) || 'Interessant'}
              eventTitle={card.eventTitle}
              selected={card.instanceId === selectedCardId}
              style={{ left: card.left, top: card.top }}
              onClick={() => onProfileSelect?.(card.profile, card.instanceId)}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('application/x-gigsda-workspace', JSON.stringify({
                  type: 'instance',
                  instanceId: card.instanceId
                }));
              }}
              onDelete={() => handleDeleteCard(card.instanceId)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

import { useState } from 'react';
import PortfolioRouter from '../../../components/portfolio/PortfolioRouter';
import SheetRouter from '../../../components/sheets/SheetRouter';
import { getRoleSheet } from '../../../components/sheets/roleSheetMap';
import EventCard from '../../../components/cards/EventCard.jsx';
import EventPromotionView from '../../../components/EventPromotionView.jsx';
import ProfileCard from '../../../components/cards/ProfileCard';
import { saveCrewRequest } from '../../../services/apiService';
import { reservationDate, reservationStatusLabel } from './reservationFilters.js';

const reservationActions = {
  RESERVED: [{ status: 'PAID', label: 'Als bezahlt markieren' }],
  PAID: [
    { status: 'CHECKED_IN', label: 'Check-In' },
    { status: 'RESERVED', label: 'Zurück zu Reserviert' },
  ],
  CHECKED_IN: [
    { status: 'CHECKED_OUT', label: 'Check-Out' },
    { status: 'PAID', label: 'Zurück zu Bezahlt' },
  ],
  CHECKED_OUT: [{ status: 'CHECKED_IN', label: 'Check-In' }],
};

function profileName(profile) {
  return profile.name || profile.display_name || profile.user_name || profile.project_name || 'Unbenanntes Profil';
}

function getCrewMemberNames(event, allProfiles = []) {
  if (!event?.crew || event.crew.length === 0) return 'Keine Crew';
  
  const crewMembers = event.crew.map(member => {
    if (typeof member === 'string') {
      const profile = allProfiles.find(p => String(p.id) === String(member));
      return profile ? profileName(profile) : `Profil ${member}`;
    }
    return member.name || profileName(member);
  });
  
  return crewMembers.join(', ');
}

export default function WorkspaceDetailsPanel({ 
  profile, 
  event,
  workspaceStatus,
  onAddToCrew,
  onNotNeeded,
  onEventEdit,
  onSheetOpen,
  onPortfolioOpen,
  onChatOpen,
  onProfileOpen,
  showEventPreview = false,
  allProfiles = [],
  selectedDocument,
  selectedTimelineItem,
  selectedTimelineOrder,
  selectedReservation,
  onReservationStatusChange,
  reservationStatusPending,
  reservationStatusError,
  onReservationRefresh,
  activeTab,
}) {
  const [previewEvent, setPreviewEvent] = useState(null);

  const ACTIONS = ['DETAILS', 'SHEET', 'PORTFOLIO', 'CHAT'];

  if (activeTab === 'timeline') {
    const responsible = selectedTimelineItem?.responsible;
    const responsibleName = typeof responsible === 'string'
      ? responsible
      : responsible?.name || selectedTimelineItem?.responsibleName;
    return (
      <aside className="workspace-details" aria-label="Programmpunktdetails">
        {selectedTimelineItem ? (
          <>
            <header className="workspace-details__header">
              <div>
                <p className="workspace-details__eyebrow">TAGESABLAUF · PUNKT {selectedTimelineOrder}</p>
                <h2>{selectedTimelineItem.task || 'Programmpunkt'}</h2>
              </div>
            </header>
            <div className="workspace-details__content">
              <dl className="workspace-details__facts">
                <div><dt>Beginn</dt><dd>{selectedTimelineItem.time || 'Nicht festgelegt'}</dd></div>
                {selectedTimelineItem.endTime && (
                  <div><dt>Ende</dt><dd>{selectedTimelineItem.endTime}</dd></div>
                )}
                {selectedTimelineItem.description && (
                  <div><dt>Beschreibung</dt><dd>{selectedTimelineItem.description}</dd></div>
                )}
                {responsibleName && (
                  <div><dt>Verantwortlich</dt><dd>{responsibleName}</dd></div>
                )}
                {(selectedTimelineItem.note || selectedTimelineItem.notes) && (
                  <div><dt>Notizen</dt><dd>{selectedTimelineItem.note || selectedTimelineItem.notes}</dd></div>
                )}
                <div><dt>Reihenfolge</dt><dd>{selectedTimelineOrder}</dd></div>
              </dl>
            </div>
          </>
        ) : (
          <div className="workspace-details__empty">
            <span className="workspace-details__empty-icon" aria-hidden="true">+</span>
            <h2>Programmpunkt auswählen</h2>
            <p>Wähle einen Programmpunkt aus der Ablauf-Liste aus.</p>
          </div>
        )}
      </aside>
    );
  }

  if (activeTab === 'reservations') {
    return (
      <aside className="workspace-details" aria-label="Reservierungsdetails">
        {selectedReservation ? (
          <>
            <header className="workspace-details__header">
              <div>
                <p className="workspace-details__eyebrow">RESERVIERUNG</p>
                <h2>{selectedReservation.name}</h2>
              </div>
            </header>
            <div className="workspace-details__content">
              <dl className="workspace-details__facts">
                <div><dt>Tickets</dt><dd>{selectedReservation.quantity}</dd></div>
                <div><dt>Status</dt><dd>{reservationStatusLabel(selectedReservation.status)}</dd></div>
                <div><dt>Reserviert am</dt><dd>{reservationDate(selectedReservation.created_at)}</dd></div>
                <div><dt>E-Mail</dt><dd>{selectedReservation.email}</dd></div>
                <div><dt>Telefon</dt><dd>{selectedReservation.phone || 'Nicht angegeben'}</dd></div>
              </dl>
              {reservationStatusError && (
                <div className="mt-4 text-sm text-rose-400">
                  <p role="alert">{reservationStatusError}</p>
                  <button type="button" className="mt-2 underline" onClick={onReservationRefresh}>Reservierungen aktualisieren</button>
                </div>
              )}
              {reservationActions[selectedReservation.status] && (
                <div className="workspace-details__actions mt-4">
                  <div className="workspace-details__action-grid">
                    {reservationActions[selectedReservation.status].map((action) => (
                      <button
                        key={action.status}
                        type="button"
                        disabled={reservationStatusPending}
                        onClick={() => onReservationStatusChange(action.status)}
                      >
                        {reservationStatusPending ? 'Wird gespeichert …' : action.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="workspace-details__empty">
            <span className="workspace-details__empty-icon" aria-hidden="true">+</span>
            <h2>Reservierung auswählen</h2>
            <p>Wähle eine Reservierung aus der Liste aus.</p>
          </div>
        )}
      </aside>
    );
  }

  if (workspaceStatus === 'Interessant') {
      ACTIONS.push('ANFRAGE');
      ACTIONS.push('FAVORIT');
  }

  if (workspaceStatus === 'Zusage') {
      ACTIONS.push('IN CREW');
      ACTIONS.push('NICHT BENÖTIGT');
  }
  if (
      activeTab === 'documents' &&
      selectedDocument
  ) {
  return (
    <aside
        className="workspace-details"
        aria-label="Dokumentdetails"
      >
      <header className="workspace-details__header">
          <div>
              <p className="workspace-details__eyebrow">
                  DOKUMENT
              </p>
              <h2>{selectedDocument.name}</h2>
          </div>
      </header>
      <div className="workspace-details__content">

          <div className="workspace-details__info-row">
              <label>Kategorie</label>
              <span>{selectedDocument.category}</span>
          </div>

          <div className="workspace-details__info-row">
              <label>Größe</label>
              <span>{selectedDocument.size}</span>
          </div>

          <div className="workspace-details__info-row">
              <label>Datum</label>
              <span>{selectedDocument.uploadedAt}</span>
          </div>

      </div>
    </aside>
    );
  }
  // FALLBACK: Wenn kein Profil und kein Event: leer
  if (!profile && !event) {
    return (
      <aside className="workspace-details" aria-label="Projektmappe">
        <div className="workspace-details__empty">
          <span className="workspace-details__empty-icon" aria-hidden="true">+</span>
          <h2>Objekt auswählen</h2>
          <p>Klicke eine Karte auf dem Workspace an, um die Detailmappe zu öffnen.</p>
        </div>
      </aside>
    );
  }


  // PRIORITÄT: Wenn Profil ausgewählt ist, zeige Profil-Details
  if (profile) {
    const name = profileName(profile);
    const category = profile.role || profile.type || profile.gewerk || 'Nicht angegeben';
    const location = profile.city || profile.ort || profile.location || profile.standort || 'Nicht angegeben';
    const status = profile.status || profile.availability || profile.verfuegbarkeit || 'Nicht angegeben';
    const description =
      profile.short_description ||
      profile.shortDescription ||
      profile.bio ||
      profile.description ||
      profile.about ||
      'Keine Kurzbeschreibung vorhanden.';
    const avatar = profile.avatarMediaUrl || profile.avatarUrl;

    const handleSheetClick = () => {
      const role = String(category).trim().toLowerCase();
      const SheetComponent = getRoleSheet(role);
      onSheetOpen?.({ profile, SheetComponent, roleLabel: category });
    };

    const handlePortfolioClick = () => {
      onPortfolioOpen?.(profile);
    };

    const handleProfileClick = () => {
        onProfileOpen?.(profile);
    }

    const handleActionClick = async (action) => {
      if (action === 'IN CREW') {
          onAddToCrew?.(profile);
          return;
      }
      if (action === 'NICHT BENÖTIGT') {
          onNotNeeded?.(profile);
          return;
      }
      if (action === 'SHEET') {
        handleSheetClick();
      } else if (action === 'PORTFOLIO') {
        handlePortfolioClick();
      } else if (action === 'DETAILS') {
        handleProfileClick();
      } else if (action === 'CHAT') {
        onChatOpen?.(profile);
      } else if (action === 'ANFRAGE') {
          if (!event || !profile) return;
          const requesterProfileId =
              localStorage.getItem('gigsda_profile_id') || '';
          const requesterProfileName =
              localStorage.getItem('gigsda_user_name') || 'Veranstalter';
          const now = Date.now();
          const newRequest = {
              requestId: 'REQ-' + Math.floor(Math.random() * 9000 + 1000),
              eventId: event.id,
              eventName: event.title,
              date: event.date || 'Termin auf Anfrage',
              requestedProfileId: profile.id,
              requestedProfileName: profile.name,
              requestedProfileRole:
                  profile.role ||
                  profile.type ||
                  profile.gewerk ||
                  'Crew',
              requestedProfileCity:
                  profile.city ||
                  profile.ort ||
                  '',
              requesterProfileId,
              requesterProfileName,
              requesterName: requesterProfileName,
              status: 'pending',
              note: `Hallo ${profile.name},
              wir möchten dich gerne für unser Event "${event.title}" anfragen.
              Rolle: ${profile.role || profile.type || profile.gewerk || 'Crew'}
              Viele Grüße
              ${requesterProfileName}`,
              source: 'workspace',
              createdAt: now,
              updatedAt: now
          };
          await saveCrewRequest(newRequest);
          setRequests(current => [
              newRequest,
              ...current
          ]);
          alert(`Anfrage an ${profile.name} gesendet`);
      }
    };

    return (
      <>
        <aside className="workspace-details" aria-label={`Projektmappe: ${name}`}>
          
          <header className="workspace-details__header">
            <div>
              <p className="workspace-details__eyebrow">PROJEKT WORKSPACE</p>
              <h2>DETAILMAPPE</h2>
            </div>
            <span className="workspace-details__file-mark" aria-hidden="true">01</span>
          </header>
          <ProfileCard
            user={profile}
            isGuest={false}
            onProfile={() => handleActionClick('DETAILS')}
            onPortfolio={() => handleActionClick('PORTFOLIO')}
            onRequest={() => handleActionClick('ANFRAGE')}
          />
          <div className="workspace-details__content">
            <div className="workspace-details__identity">
              {avatar ? (
                <img className="workspace-details__avatar" src={avatar} alt="" />
              ) : (
                <span className="workspace-details__avatar workspace-details__avatar--empty">
                  {name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <div>
                <h3>{name}</h3>
                <p>{category}</p>
              </div>
            </div>

            <dl className="workspace-details__facts">
              <div>
                <dt>Kategorie</dt>
                <dd>{category}</dd>
              </div>
              <div>
                <dt>Standort</dt>
                <dd>{location}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd><span className="workspace-details__status-dot" />{status}</dd>
              </div>
            </dl>

            <section className="workspace-details__description">
              <h4>KURZBESCHREIBUNG</h4>
              <p>{description}</p>
            </section>

            <section className="workspace-details__actions">
              <h4>AKTIONEN</h4>
              <div className="workspace-details__action-grid">
                {ACTIONS.map((action) => (
                  <button
                    type="button"
                    key={action}
                    onClick={() => handleActionClick(action)}
                  >
                    {action}
                  </button>
                ))}
              </div>
            </section>
          </div>
        </aside>
      </>
    );
  }

  // FALLBACK: Wenn nur Event ausgewählt ist, zeige Event-Details
  if (event) {
    const eventName = event.title || 'Unbenanntes Event';
    const eventDate = event.date ? new Date(event.date).toLocaleDateString('de-DE', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    }) : 'Kein Datum';
    const eventLocation = event.location || event.city || 'Kein Ort';
    const eventOwner = event.owner || event.organizer || 'Nicht angegeben';
    const eventStatus = event.status || 'Geplant';
    const votingLocked = (event.type === 'voting' || event.event_type === 'voting') && (
      ['voting_live', 'finished'].includes(event.status) ||
      (event.status === 'application_open' && Number.isFinite(Date.parse(event.applicationEndsAt)) &&
        Date.parse(event.applicationEndsAt) <= Date.now())
    );
    const eventCrew = getCrewMemberNames(event, allProfiles);
    const eventDescription = event.description || event.info || 'Keine Beschreibung vorhanden.';
    const promo = event.promotionData || {};
    const promoLocation = [
      promo.venueName,
      promo.street,
      [promo.zip, promo.city].filter(Boolean).join(' ')
    ].filter(Boolean).join(', ');
    const cardEvent = {
      ...event,
      title: promo.title || event.title,
      category: promo.category || event.category || event.type || event.event_type,
      shortDescription: promo.shortDescription,
      description: promo.description || event.description,
      slide1_url: promo.promoImage || event.slide1_url,
      entryTime: promo.entryTime,
      startTime: promo.startTime,
      endTime: promo.endTime,
      ticketPrice: promo.ticketPrice,
      ticketStatus: promo.ticketStatus,
      fsk: promo.fsk,
      lineup: promo.lineup,
      amenities: promo.amenities,
      city: promoLocation || event.venue || event.location || event.city || ''
    };

    return (
      <aside className="workspace-details" aria-label={`Projektmappe: ${eventName}`}>
        <header className="workspace-details__header">
          <div>
            <p className="workspace-details__eyebrow">EVENT DETAILS</p>
            <h2>{eventName}</h2>
          </div>
          <span className="workspace-details__file-mark" aria-hidden="true">📅</span>
        </header>

        <div className="workspace-details__content">
          {showEventPreview && (
            <section className="workspace-promotion__preview mb-4" aria-label="Eventvorschau">
              <EventCard key={event.id} event={cardEvent} onViewEvent={setPreviewEvent} />
            </section>
          )}
          <div className="workspace-details__event-info">
{/*  
            <div className="workspace-details__info-row">
              <label>Datum</label>
              <span>{eventDate}</span>
            </div>
            <div className="workspace-details__info-row">
              <label>Ort</label>
              <span>{eventLocation}</span>
            </div>
            <div className="workspace-details__info-row">
              <label>Veranstalter</label>
              <span>{eventOwner}</span>
            </div>
            <div className="workspace-details__info-row">
              <label>Crew</label>
              <span>{eventCrew}</span>
            </div>
*/}

            <div className="workspace-details__info-section">
              <label>Beschreibung</label>
              <p className="workspace-details__description">{eventDescription}</p>
            </div>
            <div className="workspace-details__info-row">
              <label>Status</label>
              <span>{eventStatus}</span>
            </div>

          </div>

          <div className="workspace-details__actions">
            <button
              type="button"
              className="workspace-details__action-btn workspace-details__action-btn--primary"
              onClick={() => onEventEdit?.(event)}
              disabled={votingLocked}
              title={votingLocked ? 'Votingdaten sind ab Live-Voting gesperrt. Promotion kann im Promotion-Tab bearbeitet werden.' : undefined}
            >
              Bearbeiten
            </button>
            <button
              type="button"
              className="workspace-details__action-btn"
              disabled
              title="Noch nicht verfügbar"
            >
              Duplizieren
            </button>
            <button
              type="button"
              className="workspace-details__action-btn"
              disabled
              title="Noch nicht verfügbar"
            >
              Archivieren
            </button>
          </div>
        </div>
        {previewEvent && (
          <EventPromotionView event={previewEvent} onClose={() => setPreviewEvent(null)} />
        )}
      </aside>
    );
  }

  return null;
}

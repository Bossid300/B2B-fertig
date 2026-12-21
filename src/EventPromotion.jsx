import React, { useState, useEffect, useRef } from 'react';
import EventCard from './components/cards/EventCard';
import FahrplanMetrics from './FahrplanMetrics';
import EventHeaderBox from "./components/EventHeaderBox";
import { eventService } from './services/eventService';
import { getProfilesDb } from './services/apiService';

import { subscriptionService }
from '../moduls/subscriptions/subscriptionService';

import { FEATURES }
from '../moduls/subscriptions/featureGates';
import PromotionTab from './experimental/workspace/tabs/PromotionTab.jsx';
import { getTicketPriceRows, getTicketPricing } from './utils/ticketPrices.js';
import { isValidReservationCapacity } from './utils/reservationCapacity.js';
import { AmenitySelector } from './components/AmenityTags.jsx';
import { geocodeAddress } from './services/geoService';
import { uploadEventBanner, uploadEventFlyer, uploadEventTicket, discardUnusedEventBanner, discardUnusedEventFlyer, discardUnusedEventTicket } from './services/mediaService';

const imageRoles = {
  banner: { field: 'promoImage', upload: uploadEventBanner, discard: discardUnusedEventBanner },
  flyer: { field: 'flyerImage', upload: uploadEventFlyer, discard: discardUnusedEventFlyer },
  ticket: { field: 'ticketImage', upload: uploadEventTicket, discard: discardUnusedEventTicket }
};

function getPromotionAddress(event, workspace) {
  const promo = event?.promotionData || {};
  const venueParts = workspace ? (event?.venue || '').split(',').map(part => part.trim()) : [];
  const postalAddress = venueParts.length >= 2
    ? venueParts[venueParts.length - 1].match(/^(\d{4,5})\s+(.+)$/)
    : null;

  return {
    venueName: promo.venueName || event?.venueName ||
      (workspace ? (postalAddress ? venueParts[0] : event?.venue) : '') || '',
    street: promo.street || event?.street || (postalAddress && venueParts.length >= 3 ? venueParts[1] : '') || '',
    zip: promo.zip || event?.zip || postalAddress?.[1] || '',
    city: promo.city || event?.city || postalAddress?.[2] || '',
  };
}

export default function EventPromotion({
  onBack,
  progress,
  setProgress,
  onNavigateToStep, 
  activeEvent,
  workspace = false,
  onPromotionSaved,
  promotionCheckTarget,
  promotionPreviewTarget
}) {


const [profiles, setProfiles] = useState([]);
useEffect(() => {
  getProfilesDb()
    .then(data => {
      const normalized = data.map(profile => {
        try {
          return {
            ...profile,
            ...(profile.profile_json
              ? JSON.parse(profile.profile_json)
              : {})
          };
        } catch {
          return profile;
        }
      });

      setProfiles(normalized);
    })
    .catch(console.error);
}, []);


const [promoData, setPromoDataState] = useState(
  activeEvent?.promotionData || {
    title: '',
    category: '',
    venueName: '',
    street: '',
    zip: '',
    city: '',
    shortDescription: '',
    description: '',
    promoImage: '',
    ticketLink: '',
    entryTime: '',
    startTime: '',
    endTime: '',
    ticketPrice: '',
    ticketStatus: '',
    fsk: '',
    lineup: '',
    amenities: '',
    is_demo: false
  }
);
const [previewDistanceLocation, setPreviewDistanceLocation] = useState(() => {
  const savedAddress = getPromotionAddress(activeEvent, workspace);
  return workspace
    ? [savedAddress.venueName, savedAddress.street, [savedAddress.zip, savedAddress.city].filter(Boolean).join(' ')]
      .filter(Boolean).join(', ')
    : activeEvent?.venue || activeEvent?.city || activeEvent?.location || '';
});
const promotionDirty = useRef(false);
const promotionRevision = useRef(0);
const setPromoData = (value) => {
  promotionDirty.current = true;
  promotionRevision.current += 1;
  setPromoDataState(value);
};
const [workspaceSaveError, setWorkspaceSaveError] = useState('');
const workspaceSaveSequence = useRef(0);
const votingPromotionQueue = useRef(Promise.resolve());
const ordinaryPromotionQueue = useRef(Promise.resolve());
const adoptingBanner = useRef(false);
const [bannerStatusUnknown, setBannerStatusUnknown] = useState(false);
const imageVersions = useRef({ banner: activeEvent?.imageRevisions?.banner ?? 0, flyer: activeEvent?.imageRevisions?.flyer ?? 0, ticket: activeEvent?.imageRevisions?.ticket ?? 0 });
const imageQueues = useRef({ banner: Promise.resolve(), flyer: Promise.resolve(), ticket: Promise.resolve() });
const imageTimers = useRef({});
const pendingImageUrls = useRef({});
const [savedAvailability, setSavedAvailability] = useState(null);
const currentUserId = localStorage.getItem('gigsda_profile_id');
const isOwner = Boolean(activeEvent?.ownerId) && String(activeEvent.ownerId) === String(currentUserId);
const isVoting = (activeEvent?.type || activeEvent?.event_type) === 'voting';
const promotionDeadline = Date.parse(activeEvent?.promotionEditableUntil || '');
const [deadlineClock, setDeadlineClock] = useState(Date.now);
const promotionEnded = isVoting && Number.isFinite(promotionDeadline) && deadlineClock >= promotionDeadline;
const promotionDateUnavailable = isVoting && activeEvent?.promotionEditableUntil === null;
const canEditPromotion = isOwner && !promotionEnded && !promotionDateUnavailable;
const automaticStatus = (savedAvailability?.eventId === String(activeEvent?.id)
  ? savedAvailability.availability
  : activeEvent?.reservationAvailability)?.status || '';
const displayedTicketStatus = isVoting ? promoData.ticketStatus : automaticStatus;
const [promotionDate, setPromotionDate] = useState(activeEvent?.date || activeEvent?.event_date || '');
const promotionDateRef = useRef(promotionDate);
const promotionDateDirty = useRef(false);
const promotionDateValid = /^\d{4}-\d{2}-\d{2}$/.test(promotionDate) && promotionDate >= '1000-01-01';

useEffect(() => () => {
  Object.values(imageTimers.current).forEach(clearTimeout);
}, []);

useEffect(() => {
  let timer;
  const updateClock = () => {
    const now = Date.now();
    setDeadlineClock(now);
    if (isVoting && Number.isFinite(promotionDeadline) && promotionDeadline > now) {
      timer = setTimeout(updateClock, Math.min(promotionDeadline - now, 2_147_483_647));
    }
  };
  updateClock();
  return () => clearTimeout(timer);
}, [isVoting, promotionDeadline]);

useEffect(() => {
  if (!workspace || promotionDateDirty.current) return;
  const date = activeEvent?.date || activeEvent?.event_date || '';
  promotionDateRef.current = date;
  setPromotionDate(date);
}, [workspace, activeEvent?.id, activeEvent?.date, activeEvent?.event_date]);

const handlePromotionDateChange = (date) => {
  promotionDateDirty.current = true;
  promotionRevision.current += 1;
  promotionDateRef.current = date;
  setPromotionDate(date);
};

const promoChecks = [
  promoData.title,
  promoData.category || activeEvent?.category,
  promoData.venueName,
  promoData.street,
  promoData.zip,
  promoData.city,
  activeEvent?.date,
  promoData.promoImage,
  promoData.shortDescription,
  promoData.description,
  promoData.ticketLink,

  getTicketPriceRows({ promotionData: promoData }).length > 0,
  displayedTicketStatus,
  promoData.fsk,
  promoData.lineup
];

const completedPromoChecks =
  promoChecks.filter(Boolean).length;

const promoProgress = Math.round(
  (completedPromoChecks / promoChecks.length) * 100
);

useEffect(() => {
  setProgress(prev => ({
    ...prev,
    promotion: promoProgress
  }));
}, [promoProgress, setProgress]);


useEffect(() => {
  if ((workspace || isVoting) && !canEditPromotion) return;
  if (!promotionDirty.current && !promotionDateDirty.current) return;
  const timer = setTimeout(() => {
    handleSavePromotion();
  }, 1000);
  return () => clearTimeout(timer);
}, [promoData, promotionDate, canEditPromotion]);


useEffect(() => {

  const promo =
    activeEvent?.promotionData || {};

    setPromoDataState({
    ...promo,
    title:
      promo.title ||
      activeEvent?.title ||
      '',
    category:
      promo.category ||
      activeEvent?.category ||
      activeEvent?.type ||
      '',
    ...getPromotionAddress(activeEvent, workspace),
    shortDescription:
      promo.shortDescription || '',
    description:
      promo.description || '',
    promoImage:
      promo.promoImage || '',
    flyerImage:
      promo.flyerImage || '',
    ticketImage:
      promo.ticketImage || '',
    ticketLink:
      promo.ticketLink || '',
    entryTime:
      promo.entryTime || '',
    startTime:
      promo.startTime || '',
    endTime:
      promo.endTime || '',
    ticketPrice:
      promo.ticketPrice ?? '',
    ticketStatus:
      promo.ticketStatus || '',
    fsk:
      promo.fsk || '',
    lineup:
      promo.lineup || '',
    amenities:
      promo.amenities || '',
    is_demo:
      promo.is_demo === true
  });

}, [activeEvent?.id]);


const handleSavePromotion = async () => {

  if (!activeEvent) return;
  if ((workspace || isVoting) && !canEditPromotion) return;
  if (adoptingBanner.current) return;
  const promotionToSave = promoData;
  if (!isVoting && !isValidReservationCapacity(promoData.ticketCapacity)) {
    setWorkspaceSaveError('Das Kontingent muss eine positive ganze Zahl sein.');
    return;
  }
  const savePromotionDate = workspace && promotionDateDirty.current && promotionDateValid;
  const saveSequence = ++workspaceSaveSequence.current;
  const saveRevision = promotionRevision.current;
  const events =
    eventService.getEvents();


    const savedEvent = events.find(event => event.id === activeEvent.id) || activeEvent;
    const previousAddress = getPromotionAddress(savedEvent, workspace);
    const addressFields = ['street', 'zip', 'city'];
    const normalizeAddressPart = value => String(value ?? '').trim();
    const address = addressFields.map(field => normalizeAddressPart(promoData[field])).filter(Boolean).join(' ');
    const addressChanged = addressFields.some(field =>
      normalizeAddressPart(promoData[field]) !== normalizeAddressPart(previousAddress[field])
    );
    let geo;
    try {
      geo = address && addressChanged ? await geocodeAddress(address) : null;
    } catch (error) {
      if (saveSequence !== workspaceSaveSequence.current || saveRevision !== promotionRevision.current) return;
      console.error('Promotion: Adresse konnte nicht aufgelöst werden.', error);
      setWorkspaceSaveError('Die Adresse konnte nicht verarbeitet werden. Bitte versuche es erneut.');
      return;
    }
    if (saveSequence !== workspaceSaveSequence.current || saveRevision !== promotionRevision.current) return;

    const updatedEvents = events.map(event => {
      if (event.id !== activeEvent.id) {
        return event;
      }
      return {
        ...event,

        ...(savePromotionDate ? {
          date: promotionDate,
          event_date: promotionDate,
          displayDate: promotionDate.split('-').reverse().join('.')
        } : {}),
        venueName: promoData.venueName,
        street: promoData.street,
        zip: promoData.zip,
        city: promoData.city,

        venue: [
          promoData.venueName,
          promoData.street,
          `${promoData.zip} ${promoData.city}`
        ]
        .filter(workspace ? value => String(value).trim() : Boolean)
        .join(', '),

        lat: addressChanged ? (geo?.lat ?? null) : event.lat,
        lng: addressChanged ? (geo?.lng ?? null) : event.lng,

        promotionData: promotionToSave
      };

    });

   
  const changedEvent =
    updatedEvents.find(event =>
      event.id === activeEvent.id
    );

  if (!changedEvent) {
    setWorkspaceSaveError('Das Event konnte im lokalen Cache nicht gefunden werden.');
    return;
  }

  if (changedEvent) {
    if (isVoting) {
      const save = votingPromotionQueue.current.then(() => {
        if (saveSequence !== workspaceSaveSequence.current || saveRevision !== promotionRevision.current) return null;
        return eventService.saveEvent(changedEvent, {
          updateOnly: true,
          promotionOnly: true,
          promotionDateChanged: savePromotionDate
        });
      });
      votingPromotionQueue.current = save.catch(() => {});
      try {
        const result = await save;
        if (saveSequence !== workspaceSaveSequence.current || saveRevision !== promotionRevision.current || !result) return;
        if (!result.success) throw new Error(result.error?.message || result.error || 'Die Promotion konnte nicht gespeichert werden.');
        setWorkspaceSaveError(addressChanged && address && !geo
          ? 'Adresse gespeichert, aber die Kartenposition konnte nicht ermittelt werden.'
          : '');
        if (addressChanged) setPreviewDistanceLocation(address);
        promotionDirty.current = false;
        if (savePromotionDate && promotionDateRef.current === promotionDate) {
          promotionDateDirty.current = false;
        }
        onPromotionSaved?.(result.event);
      } catch (error) {
        if (saveSequence !== workspaceSaveSequence.current || saveRevision !== promotionRevision.current) return;
        console.error('Promotion konnte nicht gespeichert werden.', error);
        setWorkspaceSaveError(error instanceof Error ? error.message : 'Die Promotion konnte nicht gespeichert werden.');
        return;
      }
    } else {
      const save = ordinaryPromotionQueue.current.then(() => {
        if (saveSequence !== workspaceSaveSequence.current || saveRevision !== promotionRevision.current) return null;
        return eventService.saveEvent(changedEvent, { optimistic: false });
      });
      ordinaryPromotionQueue.current = save.catch(() => {});
      try {
        const result = await save;
        if (saveSequence !== workspaceSaveSequence.current || saveRevision !== promotionRevision.current || !result) return;
        if (!result.success) throw new Error(result.error?.message || result.error || 'Die Promotion konnte nicht gespeichert werden.');
        setWorkspaceSaveError(result.cacheError || (addressChanged && address && !geo
          ? 'Adresse gespeichert, aber die Kartenposition konnte nicht ermittelt werden.'
          : ''));
        if (addressChanged) setPreviewDistanceLocation(address);
        promotionDirty.current = false;
        if (savePromotionDate && promotionDateRef.current === promotionDate) {
          promotionDateDirty.current = false;
        }
        if (result.reservationAvailability) {
          setSavedAvailability({ eventId: String(activeEvent.id), availability: result.reservationAvailability });
        }
        const savedEvent = result.event || changedEvent;
        onPromotionSaved?.(savedEvent);
      } catch (error) {
        if (saveSequence !== workspaceSaveSequence.current || saveRevision !== promotionRevision.current) return;
        console.error('Promotion konnte nicht gespeichert werden.', error);
        setWorkspaceSaveError(error instanceof Error ? error.message : 'Die Promotion konnte nicht gespeichert werden.');
        return;
      }
    }
  }

  setSaveMessage(true);

  setTimeout(() => {
    setSaveMessage(false);
  }, 3000);

  return true;
};

const saveImageUrl = (role, url) => {
  const save = imageQueues.current[role].then(async () => {
    const result = await eventService.saveEventImage(activeEvent.id, role, url, imageVersions.current[role]);
    imageVersions.current[role] = result.version;
    if (result.event) onPromotionSaved?.(result.event);
    if (result.cacheError) {
      setBannerStatusUnknown(true);
      setWorkspaceSaveError(result.cacheError);
    }
    return result;
  });
  imageQueues.current[role] = save.catch(() => {});
  return save;
};

const handleImageUrlChange = (role, url) => {
  const field = imageRoles[role]?.field;
  if (!field) throw new Error('Ungültige Eventbild-Rolle.');
  setPromoDataState((current) => ({ ...current, [field]: url }));
  pendingImageUrls.current[role] = url;
  clearTimeout(imageTimers.current[role]);
  imageTimers.current[role] = setTimeout(() => {
    delete pendingImageUrls.current[role];
    saveImageUrl(role, url).catch((error) => {
      console.error('Eventbild konnte nicht gespeichert werden.', error);
      setBannerStatusUnknown(true);
      setWorkspaceSaveError(`${error.message} Bitte lade das Event neu.`);
    });
  }, 1000);
};

const handleAdoptImage = async (file, role) => {
  if (adoptingBanner.current || !canEditPromotion || bannerStatusUnknown) throw new Error('Das Eventbild kann derzeit nicht übernommen werden.');
  const imageRole = imageRoles[role];
  if (!imageRole) throw new Error('Ungültige Eventbild-Rolle.');
  const pendingUrl = pendingImageUrls.current[role];
  clearTimeout(imageTimers.current[role]);
  delete pendingImageUrls.current[role];
  adoptingBanner.current = true;
  promotionRevision.current += 1;
  let asset;
  let saved = false;
  let statusUnknown = false;
  const { field, upload, discard } = imageRole;
  try {
    asset = await upload(file, activeEvent.id);
    if (!asset?.id || asset.media_type !== 'image' ||
        asset[`${role}_url`] !== `/api/media.php?event_${role}=${encodeURIComponent(asset.id)}`) {
      throw new Error('Der Server hat keine gültige Eventbild-URL zurückgegeben.');
    }
    await saveImageUrl(role, asset[`${role}_url`]);
    saved = true;
    setPromoDataState((current) => ({ ...current, [field]: asset[`${role}_url`] }));
  } catch (error) {
    if (asset?.id) {
      let cleanup;
      try {
        cleanup = await discard(asset.id, activeEvent.id);
      } catch (cleanupError) {
        console.error('Nicht übernommenes Banner konnte nicht bereinigt werden.', cleanupError);
        statusUnknown = true;
        setBannerStatusUnknown(true);
        setWorkspaceSaveError('Der Bildstatus ist unklar. Bitte lade das Event neu, bevor du die Promotion weiter bearbeitest.');
        throw new Error(`${error.message} Der Bildstatus ist unklar. Bitte lade das Event neu: ${cleanupError.message}`, { cause: cleanupError });
      }
      if (cleanup.in_use) {
        saved = true;
        setBannerStatusUnknown(true);
        setPromoDataState((current) => ({ ...current, [field]: asset[`${role}_url`] }));
        setWorkspaceSaveError('Das Bild wurde bereits zugeordnet. Bitte lade das Event neu und prüfe das Ergebnis.');
        throw new Error('Das Bild wurde bereits zugeordnet. Bitte lade das Event neu und prüfe das Ergebnis.', { cause: error });
      }
    }
    if (pendingUrl !== undefined && !statusUnknown && !saved) {
      handleImageUrlChange(role, pendingUrl);
    }
    throw error;
  } finally {
    adoptingBanner.current = statusUnknown;
    if (!saved && !statusUnknown && (promotionDirty.current || promotionDateDirty.current)) {
      handleSavePromotion().catch((error) => {
        console.error('Ausstehende Promotion konnte nicht gespeichert werden.', error);
        setWorkspaceSaveError('Ausstehende Promotion-Änderungen konnten nicht gespeichert werden.');
      });
    }
  }
};

const ownerLead =
  profiles.find(
    p => p.id === activeEvent?.ownerId
  );
const ownerName =
  ownerLead?.name || "Unbekannt";

const [saveMessage, setSaveMessage] = useState(false);






const formatPromotionDate = (value) => {
  if (!value) return '';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }

  const [year, month, day] = value.split('-');

  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day)
  );

  const weekdays = [
    'So.',
    'Mo.',
    'Di.',
    'Mi.',
    'Do.',
    'Fr.',
    'Sa.'
  ];

  return `${weekdays[date.getDay()]} ${day}.${month}.${year}`;
};

if (workspace) {
  return (
    <PromotionTab
      activeEvent={activeEvent}
      promoData={promoData}
      setPromoData={setPromoData}
      isOwner={Boolean(activeEvent?.ownerId) && String(activeEvent.ownerId) === currentUserId}
      canEdit={canEditPromotion && !bannerStatusUnknown}
      promotionRestriction={promotionEnded
        ? 'Die Promotion kann nach dem Eventende nicht mehr bearbeitet werden.'
        : promotionDateUnavailable
          ? 'Das Eventende ist nicht verfügbar. Bitte prüfe Eventdatum und Endzeit.'
          : ''}
      saveError={workspaceSaveError}
      ticketStatus={displayedTicketStatus}
      isVoting={isVoting}
      promotionDate={promotionDate}
      promotionDateValid={promotionDateValid}
      onPromotionDateChange={handlePromotionDateChange}
      distanceLocation={previewDistanceLocation}
      checkTarget={promotionCheckTarget}
      previewTarget={promotionPreviewTarget}
      onImageUrlChange={handleImageUrlChange}
      onAdoptImage={handleAdoptImage}
    />
  );
}








return (

  <>
    {(workspaceSaveError || (isOwner && (promotionEnded || promotionDateUnavailable))) && (
      <p role="alert" className="mx-auto mb-4 max-w-6xl rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200">
        {workspaceSaveError || (promotionEnded
          ? 'Die Promotion kann nach dem Eventende nicht mehr bearbeitet werden.'
          : 'Das Eventende ist nicht verfügbar. Bitte prüfe Eventdatum und Endzeit.')}
      </p>
    )}
    {saveMessage && (
      <div
        className="
          fixed
          top-6
          right-6
          z-[9999]
          px-6
          py-4
          rounded-2xl
          border
          border-cyan-500/30
          bg-slate-950/95
          backdrop-blur-sm
          shadow-[0_0_30px_rgba(6,182,212,0.35)]
        "
      >
        <div className="text-cyan-400 font-black uppercase tracking-wider">
          🚀 Promotion eingebrannt
        </div>

        <div className="text-slate-400 text-xs mt-1">
          Event-Radar aktualisiert.
        </div>
      </div>
    )}


    
    <div className="max-w-6xl mx-auto space-y-6 my-6 p-4 text-xs text-slate-300 font-mono animate-fade-in">


      {/* 📊 GLOBALER B2B-FORTSCHRITTS-FAHRPLAN (DIREKT IM COCKPIT INTEGRIERT) */}
      <FahrplanMetrics 
        progress={progress} 
        activeStep="promotion" 
        onNavigate={onNavigateToStep} 
      />

      {/* Event-Promotion & Sichtbarkeit */}
      <EventHeaderBox
        activeEvent={activeEvent}
        promoImage={promoData?.promoImage}
        title="Event-Promotion & Sichtbarkeit"
        subtitle="Verifiziere Promotion mit Vorschau auf die Radar-Search-Card."
        isOwner={isOwner}
        ownerName={ownerName}
        onBack={onBack}
      />


      {/* Promotion Status */}
      <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">
            Promotion Status
          </h3>
          <span className="text-cyan-400 font-black">
            {promoProgress}%
          </span>
        </div>
        <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden mb-4">
          <div
            className="h-full bg-cyan-400"
            style={{ width: `${promoProgress}%` }}
          />
        </div>
          <div className="grid md:grid-cols-2 gap-2 text-sm">

            <div>{promoData.title ? '✅' : '🔴'} Eventtitel</div>

            <div>{promoData.category || activeEvent?.category ? '✅' : '🔴'} Kategorie</div>

            <div>
              {
                promoData.venueName &&
                promoData.street &&
                promoData.zip &&
                promoData.city
                  ? '✅'
                  : '🔴'
              } Veranstaltungsort
            </div>

            <div>{activeEvent?.date ? '✅' : '🔴'} Datum</div>

            <div>{promoData.promoImage ? '✅' : '🔴'} Promobild</div>

            <div>{promoData.shortDescription ? '✅' : '🔴'} Kurzbeschreibung</div>

            <div>{promoData.description ? '✅' : '🔴'} Beschreibung</div>

            <div>{promoData.ticketLink ? '✅' : '🔴'} Ticketlink</div>

            <div>{getTicketPriceRows({ promotionData: promoData }).length ? '✅' : '🔴'} Ticketpreis</div>

            <div>{displayedTicketStatus ? '✅' : '🔴'} Eventstatus</div>

            <div>{promoData.fsk ? '✅' : '🔴'} FSK</div>

            <div>{promoData.lineup ? '✅' : '🔴'} Line-Up</div>
            
          </div>
      </div>







      <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-6 space-y-5">

        <div className="mt-3 flex gap-2">

          <button
            type="button"
            disabled={!canEditPromotion}
            onClick={() => setPromoData(prev => ({
              ...prev,
              is_demo: !prev.is_demo
            }))}
            title={promoData.is_demo ? 'DEMO' : 'LIVE'}
            aria-label={`Promotion auf ${promoData.is_demo ? 'LIVE' : 'DEMO'} umstellen`}
            aria-pressed={promoData.is_demo}
            className="flex items-center"
          >
            <span
              className={
                promoData.is_demo
                  ? 'w-4 h-4 rounded-full bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.8)]'
                  : 'w-4 h-4 rounded-full bg-green-500 shadow-[0_0_12px_rgba(34,197,94,0.8)]'
              }
            />
          </button>

        </div>

        <div>
          <label className="block text-xs uppercase text-slate-500 mb-2">
            Eventtitel
          </label>

          <input
            type="text"
            value={promoData.title}
            disabled={!canEditPromotion}
            onChange={(e) =>
              setPromoData({
                ...promoData,
                title: e.target.value
              })
            }
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white"
          />
        </div>



  <div className="space-y-5">

      <div className="space-y-4">

      <div>
        <label className="block text-xs uppercase text-slate-500 mb-2">
          Kategorie
        </label>

          <input
          type="text"
          value={promoData.category}
          disabled={!canEditPromotion}
          onChange={(e) =>
              setPromoData({
              ...promoData,
              category: e.target.value
              })
          }
          className="
              w-full
              bg-slate-950
              border
              border-slate-800
              rounded-xl
              p-3
              text-white
          "
          />
      </div>

    </div>

    <div className="space-y-4">

      <div>
        <label className="block text-xs uppercase text-slate-500 mb-2">
          Locationname
        </label>

        <input
          type="text"
          value={promoData.venueName}
          disabled={!canEditPromotion}
          onChange={(e) =>
            setPromoData(prev => ({
              ...prev,
              venueName: e.target.value
            }))
          }
          className="
            w-full
            bg-slate-950
            border
            border-slate-800
            rounded-xl
            p-3
            text-white
          "
        />
      </div>


      <div>
        <label className="block text-xs uppercase text-slate-500 mb-2">
          Adresse
        </label>

        <input
          type="text"
          value={promoData.street}
          disabled={!canEditPromotion}
          onChange={(e) =>
            setPromoData(prev => ({
              ...prev,
              street: e.target.value
            }))
          }
          className="
            w-full
            bg-slate-950
            border
            border-slate-800
            rounded-xl
            p-3
            text-white
          "
        />
      </div>



      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs uppercase text-slate-500 mb-2">
            PLZ
          </label>

          <input
            type="text"
            value={promoData.zip}
            disabled={!canEditPromotion}
            onChange={(e) =>
              setPromoData(prev => ({
                ...prev,
                zip: e.target.value
              }))
            }
            className="
              w-full
              bg-slate-950
              border
              border-slate-800
              rounded-xl
              p-3
              text-white
            "
          />
        </div>

        <div>
          <label className="block text-xs uppercase text-slate-500 mb-2">
            Ort
          </label>

          <input
            type="text"
            value={promoData.city}
            disabled={!canEditPromotion}
            onChange={(e) =>
              setPromoData(prev => ({
                ...prev,
                city: e.target.value
              }))
            }
            className="
              w-full
              bg-slate-950
              border
              border-slate-800
              rounded-xl
              p-3
              text-white
            "
          />
        </div>
      </div>

    </div>
  </div>









<div className="grid md:grid-cols-2 gap-5">

  <div>

    <label className="block text-xs uppercase text-slate-500 mb-2">
      Datum
    </label>

    <input
      type="text"
      value={formatPromotionDate(activeEvent?.date)}
      disabled={!canEditPromotion}
      readOnly
      className="
        w-full
        bg-slate-950
        border
        border-slate-800
        rounded-xl
        p-3
        text-white
      "
    />

  </div>

















<div className="grid md:grid-cols-2 gap-5">

  <div>
    <label className="block text-xs uppercase text-slate-500 mb-2">
      Einlass
    </label>
    <input
      type="time"
      value={promoData.entryTime}
      disabled={!canEditPromotion}
      onChange={(e) =>
        setPromoData({
          ...promoData,
          entryTime: e.target.value
        })
      }
    className="
      w-full
      bg-slate-950
      border
      border-slate-800
      rounded-xl
      p-3
      text-white
    "
  />


  </div>

  <div>
    <label className="block text-xs uppercase text-slate-500 mb-2">
      Beginn
    </label>
    <input
      type="time"
      value={promoData.startTime}
      disabled={!canEditPromotion}
      onChange={(e) =>
        setPromoData({
          ...promoData,
          startTime: e.target.value
        })
      }
      className="
        w-full
        bg-slate-950
        border
        border-slate-800
        rounded-xl
        p-3
        text-white
      "
    />
  </div>

  <div>
    <label className="block text-xs uppercase text-slate-500 mb-2">
      Ende
    </label>
    <input
      type="time"
      value={promoData.endTime}
      disabled={!canEditPromotion}
      onChange={(e) =>
        setPromoData({
          ...promoData,
          endTime: e.target.value
        })
      }
      className="
        w-full
        bg-slate-950
        border
        border-slate-800
        rounded-xl
        p-3
        text-white
      "
    />
  </div>
</div>











<div>

  <label className="block text-xs uppercase text-slate-500 mb-2">
    Veranstalter
  </label>

  <input
    type="text"
    value={ownerLead?.name || ""}
    disabled={!canEditPromotion}
    readOnly
    className="
      w-full
      bg-slate-950
      border
      border-slate-800
      rounded-xl
      p-3
      text-white
    "
  />

</div>















  <div>

    <label className="block text-xs uppercase text-slate-500 mb-2">
      Ticketlink
    </label>

        <input
        type="text"
        placeholder="https://..."
        value={promoData.ticketLink}
        readOnly={!canEditPromotion || bannerStatusUnknown}
        onChange={(e) =>
            setPromoData({
            ...promoData,
            ticketLink: e.target.value
            })
        }
        className="
            w-full
            bg-slate-950
            border
            border-slate-800
            rounded-xl
            p-3
            text-white
        "
        />
        {workspaceSaveError && <p role="alert" className="text-sm text-rose-400">{workspaceSaveError}</p>}

  </div>

</div>





<div className="grid md:grid-cols-3 gap-5">

  <div>
    <label className="block text-xs uppercase text-slate-500 mb-2" htmlFor="promotion-ticket-pricing">
      Eintritt
    </label>
    <select
      id="promotion-ticket-pricing"
      value={getTicketPricing(promoData)}
      disabled={!canEditPromotion}
      onChange={(e) => setPromoData({ ...promoData, ticketPricing: e.target.value })}
      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white"
    >
      <option value="paid">Ticketpreise</option>
      <option value="free">Eintritt frei</option>
      <option value="donation">Freiwillige Spende</option>
    </select>
  </div>

  {getTicketPricing(promoData) === 'paid' && (
    <>
  <div>
    <label className="block text-xs uppercase text-slate-500 mb-2" htmlFor="promotion-presale-price">
      Vorverkauf
    </label>
    <input
      id="promotion-presale-price"
      type="text"
      value={promoData.ticketPrice ?? ""}
      disabled={!canEditPromotion}
      onChange={(e) =>
        setPromoData({
          ...promoData,
          ticketPricing: 'paid',
          ticketPrice: e.target.value
        })
      }
      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white"
      placeholder="z.B. 39,50 € zzgl. Gebühren"
    />
  </div>
  <div>
    <label className="block text-xs uppercase text-slate-500 mb-2" htmlFor="promotion-box-office-price">
      Abendkasse
    </label>
    <input
      id="promotion-box-office-price"
      type="text"
      value={promoData.boxOfficePrice ?? ""}
      readOnly={!canEditPromotion}
      onChange={(e) =>
        setPromoData({
          ...promoData,
          ticketPricing: 'paid',
          boxOfficePrice: e.target.value
        })
      }
      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white"
      placeholder="z.B. 45,00 €"
    />
  </div>
    </>
  )}





  {!isVoting && (
  <div>
    <label className="block text-xs uppercase text-slate-500 mb-2" htmlFor="promotion-ticket-capacity">Kontingent</label>
    <input id="promotion-ticket-capacity" type="number" min="1" max="4294967295" step="1" value={promoData.ticketCapacity ?? ''} disabled={!canEditPromotion} onChange={(e) => setPromoData({ ...promoData, ticketCapacity: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white" placeholder="Anzahl Tickets" />
  </div>
  )}
  <div>
    <label className="block text-xs uppercase text-slate-500 mb-2">
      Eventstatus
    </label>
    {isVoting ? (
    <select
      value={promoData.ticketStatus || ""}
      disabled={!canEditPromotion}
      onChange={(e) =>
        setPromoData({
          ...promoData,
          ticketStatus: e.target.value
        })
      }
      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white"
    >
      <option value="">Bitte wählen</option>
      <option value="Verfügbar">Verfügbar</option>
      <option value="Fast ausverkauft">Fast ausverkauft</option>
      <option value="Ausverkauft">Ausverkauft</option>
    </select>
    ) : (
      <div className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white">{displayedTicketStatus || 'Kein Kontingent'}</div>
    )}
  </div>






  <div>
    <label className="block text-xs uppercase text-slate-500 mb-2">
      FSK
    </label>
    <select
      value={promoData.fsk || ""}
      disabled={!canEditPromotion}
      onChange={(e) =>
        setPromoData({
          ...promoData,
          fsk: e.target.value
        })
      }
      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white"
    >
      <option value="">Keine Angabe</option>
      <option value="Ohne Altersbeschränkung">0</option>
      <option value="Ab 12 Jahren">12</option>
      <option value="Ab 16 Jahren">16</option>
      <option value="Ab 18 Jahren">18</option>
    </select>
  </div>

</div>









<div>
  <label className="block text-xs uppercase text-slate-500 mb-2">
    Line-Up
  </label>

  <textarea
    rows={4}
    value={promoData.lineup || ""}
    disabled={!canEditPromotion}
    onChange={(e) =>
      setPromoData({
        ...promoData,
        lineup: e.target.value
      })
    }
    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white resize-none"
    placeholder={`The Foos
DJ Spark
Electro Giants
Local Heroes`}
  />
</div>











<div>
  <div className="block text-xs uppercase text-slate-500 mb-2">
    Fan-Annehmlichkeiten
  </div>

  <AmenitySelector promoData={promoData} setPromoData={setPromoData} disabled={!canEditPromotion} />

  <label className="block text-xs uppercase text-slate-500 mt-3 mb-2" htmlFor="promotion-amenity-specials">
    Weitere Annehmlichkeiten / Specials
  </label>
  <textarea
    id="promotion-amenity-specials"
    rows={3}
    value={promoData.amenities || ""}
    disabled={!canEditPromotion}
    onChange={(e) =>
      setPromoData({
        ...promoData,
        amenities: e.target.value
      })
    }
    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white resize-none"
    placeholder="Barrierefrei, kostenlose Parkplätze, VIP-Bereich ..."
  />
</div>















<div>
  <label className="block text-xs uppercase text-slate-500 mb-2">
    Promobild
  </label>
    <input
    type="text"
    placeholder="https://..."
    value={promoData.promoImage}
    readOnly={!canEditPromotion}
    onChange={(e) => handleImageUrlChange('banner', e.target.value)}
    className="
        w-full
        bg-slate-950
        border
        border-slate-800
        rounded-xl
        p-3
        text-white
        "
        />
        <div className="mt-4 w-full h-64 md:h-80 rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden">
        {promoData.promoImage ? (
            <img 
            src={promoData.promoImage} 
            alt="Promobild Vorschau" 
            className="w-full h-full object-cover"
            />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-slate-500">
            Füge eine Bild-URL hinzu, um die Vorschau anzuzeigen
          </div>
        )
        }
        </div>

</div>












<div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-6">

  <div className="flex justify-between items-center mb-4">

    <h3 className="text-xs font-bold text-white uppercase tracking-wider">
      Promotion Status
    </h3>

    <span className="text-cyan-400 font-black">
      {promoProgress}%
    </span>

  </div>

  <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden mb-5">

    <div
      className="h-full bg-cyan-400 transition-all duration-500"
      style={{ width: `${promoProgress}%` }}
    />

  </div>

  <div className="grid md:grid-cols-2 gap-2 text-sm">

    <div>{promoData.title ? '✅' : '🔴'} Eventtitel</div>

    <div>{promoData.category || activeEvent?.category ? '✅' : '🔴'} Kategorie</div>

    <div>{activeEvent?.venue ? '✅' : '🔴'} Veranstaltungsort</div>

    <div>{activeEvent?.date ? '✅' : '🔴'} Datum</div>

    <div>{promoData.promoImage ? '✅' : '🔴'} Promobild</div>

    <div>{promoData.shortDescription ? '✅' : '🔴'} Kurzbeschreibung</div>

    <div>{promoData.description ? '✅' : '🔴'} Beschreibung</div>

    <div>{promoData.ticketLink ? '✅' : '🔴'} Ticketlink</div>

    <div>{getTicketPriceRows({ promotionData: promoData }).length ? '✅' : '🔴'} Ticketpreis</div>

    <div>{displayedTicketStatus ? '✅' : '🔴'} Eventstatus</div>

    <div>{promoData.fsk ? '✅' : '🔴'} FSK</div>

    <div>{promoData.lineup ? '✅' : '🔴'} Line-Up</div>

  </div>

</div>










    {/* EVENT-RADAR VORSCHAU - LIVE PREVIEW */}
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider">
          Event-Radar Vorschau
        </h3>
        <span className="text-[10px] text-cyan-400 font-black uppercase">
          Live Preview
        </span>
      </div>

      <div className="
        rounded-2xl
        border
        border-slate-900
        bg-slate-900/40
        p-4
      ">
        {/* Hier kommt eure bestehende Suchkarte rein */}
        <EventCard
          distanceLocation={previewDistanceLocation}
          event={{
            ...activeEvent,
            promotionData: promoData,

            title: promoData.title || activeEvent?.title,
            category: promoData.category || activeEvent?.category,
            shortDescription: promoData.shortDescription,

            entryTime: promoData.entryTime,
            startTime: promoData.startTime,
            endTime: promoData.endTime,

            ticketPrice: promoData.ticketPrice,
            ticketStatus: displayedTicketStatus,
            fsk: promoData.fsk,
            lineup: promoData.lineup,
            amenities: promoData.amenities,

            city: activeEvent?.venue,

            slide1_url:
              promoData.promoImage ||
              "https://placehold.co/1200x600/png"
          }}
        />
      </div>
    </div>

























        <div>

          <label className="block text-xs uppercase text-slate-500 mb-2">
            Kurzbeschreibung
          </label>

          <textarea
            rows={3}
            value={promoData.shortDescription}
            disabled={!canEditPromotion}
            onChange={(e) =>
              setPromoData({
                ...promoData,
                shortDescription: e.target.value
              })
            }
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white resize-none"
          />

        </div>

        <div>

          <label className="block text-xs uppercase text-slate-500 mb-2">
            Ausführliche Beschreibung
          </label>

          <textarea
            rows={8}
            value={promoData.description}
            disabled={!canEditPromotion}
            onChange={(e) =>
              setPromoData({
                ...promoData,
                description: e.target.value
              })
            }
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white resize-none"
          />

        </div>












    {/* EVENT-PROMOTION + Aboteil */}

<div className="bg-slate-900/40 border border-cyan-500/20 rounded-2xl p-6 mt-8">

  <div className="flex items-center gap-2 mb-4">
    <span className="text-cyan-400">🚀</span>
    <h3 className="text-cyan-400 font-bold uppercase">
      PROMOTION+
    </h3>
  </div>

  <p className="text-slate-400 text-sm mb-6">
    Erweiterte Vermarktungsoptionen für mehr Reichweite.
    Dieser Bereich befindet sich aktuell im Aufbau.
  </p>

  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

    <button
      type="button"
      className="bg-slate-800 border border-cyan-500/20 rounded-xl p-4 text-left"
    >
      <div className="font-bold text-cyan-300">
        🖨 PRINT
      </div>

      <div className="text-xs text-slate-400 mt-2">
        Flyer, Plakate und Druckprodukte
      </div>
    </button>

    <button
      type="button"
      className="bg-slate-800 border border-cyan-500/20 rounded-xl p-4 text-left"
    >
      <div className="font-bold text-cyan-300">
        📢 MEDIEN
      </div>

      <div className="text-xs text-slate-400 mt-2">
        Presse, Magazine und Eventportale
      </div>
    </button>

    <button
      type="button"
      className="bg-slate-800 border border-cyan-500/20 rounded-xl p-4 text-left"
    >
      <div className="font-bold text-cyan-300">
        📈 BOOST
      </div>

      <div className="text-xs text-slate-400 mt-2">
        Zusätzliche Sichtbarkeit und Reichweite
      </div>
    </button>

  </div>

</div>
















        {canEditPromotion && (
        <button
        onClick={() => handleSavePromotion()}
          type="button"
          className="
            h-11
            px-6
            rounded-xl
            bg-cyan-500
            text-slate-950
            font-black
            uppercase
            tracking-wider
            transform
            transition-all
            hover:scale-[1.02]
            active:scale-[0.98]
            shadow-[0_0_20px_rgba(6,182,212,0.2)]
          "
        >
          Speichern 💾
        </button>
        )}
      </div>

      {/* FINALER HEBEL ZUM LIVE-COUNTDOWN */}
       <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={() => onNavigateToStep && onNavigateToStep('countdown')}
          className="bg-gradient-to-r from-cyan-500 to-purple-500 text-slate-950 font-mono font-black text-[10px] uppercase tracking-wider px-6 h-11 rounded-xl transition-all shadow-[0_0_20px_rgba(6,182,212,0.2)] hover:scale-[1.02] active:scale-[0.98] flex items-center gap-1.5 cursor-pointer"
        >
          Nächster Meilenstein: Live-Countdown
        </button>
      </div>
      
    </div>
  </>
  );

}
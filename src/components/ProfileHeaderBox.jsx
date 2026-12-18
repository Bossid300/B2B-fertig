import { useState, useEffect, useRef } from 'react';
import { X, Shield, Music, Landmark, Briefcase, MessageSquare, Eye, EyeOff, Image } from 'lucide-react';
import { eventService } from '../services/eventService';
import { saveProfile, getProfilesDb, saveCrewRequest } from '../services/apiService';
import { subscriptionService } from '../../moduls/subscriptions/subscriptionService';
import { achievementService } from '../../moduls/achievements/achievementService';
import { getMediaAssets, getMediaPreviewUrl, uploadMediaFile } from '../services/mediaService';
import PortfolioRouter from './portfolio/PortfolioRouter';
import SheetRouter from './sheets/SheetRouter';
import { getRoleSheet } from './sheets/roleSheetMap';
import { getRolePlaceholder } from '../utils/profilePlaceholders';

const TICKER_VISIBILITY_FIELDS = [
  'slide1_image', 'slide1_line1', 'slide1_line2',
  'slide2_image', 'slide2_line1', 'slide2_line2',
  'slide3_image', 'slide3_line1', 'slide3_line2',
  'slide4_image', 'slide4_line1', 'slide4_line2'
];
const FALLBACK_LOGO_URL = '/logos/gigsda-logo-1.svg';

const isValidImageSource = (value) => {
  if (typeof value !== 'string') return false;
  const source = value.trim();
  if (!source) return false;
  if (source.startsWith('/') || source.startsWith('blob:') || source.startsWith('data:image/')) {
    return true;
  }

  try {
    const url = new URL(source);
    const isHttpImageUrl = url.protocol === 'http:' || url.protocol === 'https:';
    const isUnsplashHomePage =
      (url.hostname === 'unsplash.com' || url.hostname === 'www.unsplash.com') &&
      url.pathname === '/';
    return isHttpImageUrl && !isUnsplashHomePage;
  } catch {
    return false;
  }
};

export default function ProfileHeaderBox({
  currentProfileId, 
  localFields, 
  isFavorite,
  handleToggleFavorite,
  isOwner,
  setView 
}) {
  
  const [currentSlide, setCurrentSlide] = useState(0);
  const [fallbackLogoSource, setFallbackLogoSource] = useState('');
  const [activeProfileModal, setActiveProfileModal] = useState(null);
  const [isRequestMaskOpen, setIsRequestMaskOpen] = useState(false);
  const [isSliderMaskOpen, setIsSliderMaskOpen] = useState(false);
  const [myProjects, setMyProjects] = useState([]);
  const [profileData, setProfileData] = useState(null);

  const [isSliderEditorOpen, setIsSliderEditorOpen] = useState(false);

  const [isSliderChooserOpen, setIsSliderChooserOpen] = useState(false);
  const [sliderAssets, setSliderAssets] = useState([]);
  const [selectedSliderAssetId, setSelectedSliderAssetId] = useState('');
  const [selectedSlide, setSelectedSlide] = useState(null);

  const sliderFileInputRef = useRef(null);

  const openSliderPicker = async (position) => {
    try {
      setSelectedSlide(position);
      const assets = await getMediaAssets();
      setSliderAssets(
        assets.filter(
          a => a.media_type === 'image'
        )
      );
      setIsSliderChooserOpen(true);
    } catch (err) {
      console.error('SLIDER PICKER ERROR', err);
    }
  };

  const handleSliderUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const asset =
        await uploadMediaFile(file);
      const assets =
        await getMediaAssets();
      setSliderAssets(
        assets.filter(
          asset => asset.media_type === 'image'
        )
      );
      setSelectedSliderAssetId(
        asset.id
      );
    } catch (err) {
      console.error(err);
    }
  };

  // Eigerer Zustand für das flache Mitschreiben der Ticker-Inputs
  const [tickerFields, setTickerFields] = useState({
    slide1_url: '',
    slide1_media_url: '',
    slide1_line1: '',
    slide1_line2: '',

    slide2_url: '',
    slide2_media_url: '',
    slide2_line1: '',
    slide2_line2: '',

    slide3_url: '',
    slide3_media_url: '',
    slide3_line1: '',
    slide3_line2: '',

    slide4_url: '',
    slide4_media_url: '',
    slide4_line1: '',
    slide4_line2: '',
  });
  const [tickerVisibility, setTickerVisibility] = useState({
    slide1_image: true, slide1_line1: true, slide1_line2: true,
    slide2_image: true, slide2_line1: true, slide2_line2: true,
    slide3_image: true, slide3_line1: true, slide3_line2: true,
    slide4_image: true, slide4_line1: true, slide4_line2: true
  });

  const displayName = localStorage.getItem('gigsda_user_name') || '';
  const loggedInProfileId = localStorage.getItem('gigsda_profile_id');
  const isMyOwnProfile = Boolean(currentProfileId && loggedInProfileId)
    && String(currentProfileId) === String(loggedInProfileId);
  const canEditSlider = isMyOwnProfile;
  const activeFields = profileData || localFields || { name: displayName, role: "Künstler" };
  const allEvents =  eventService.getEvents();
  const myCompletedEvents =
    allEvents.filter(
      ev =>
        ev &&
        ev.archived === true &&
        ev.ownerId === currentProfileId
    );

  const currentAchievement =  achievementService.getCurrentAchievement(myCompletedEvents);
  const sheetProfile = activeFields;
  const SheetComponent = getRoleSheet(
    sheetProfile?.role || sheetProfile?.type
  );

  useEffect(() => {
    if (!activeProfileModal) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setActiveProfileModal(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeProfileModal]);


  // 1. DATABASE PIPELINE: Lädt die Profildaten für Fremdprofile & befüllt die Inputs
  useEffect(() => {
    getProfilesDb(currentProfileId)
      .then(profiles => {

        const found = profiles.find(
          p => String(p?.id) === String(currentProfileId)
        );

        if (!found) return;

        const profileData =
          found.profile_json
            ? JSON.parse(found.profile_json)
            : {};
        delete profileData.profile_json;

        const profileFields = { ...found };
        delete profileFields.profile_json;

        setProfileData({
          ...profileFields,
          ...profileData,
          id: found.id,
          role: found.role,
          type: found.type
        });

      localStorage.setItem(
        'gigsda_plan',
        found.subscription_plan || 'COMMUNITY'
      );

      })
      .catch(console.error);
      
  }, [currentProfileId]);

  // Synchronisiert die Eingabefelder, sobald die Maske geöffnet wird
  useEffect(() => {
    if (isSliderMaskOpen && activeFields) {
      setTickerFields({
        slide1_url: activeFields.slide1_url || '',
        slide1_media_url: activeFields.slide1_media_url || '',
        slide1_line1: activeFields.slide1_line1 || '',
        slide1_line2: activeFields.slide1_line2 || '',

        slide2_url: activeFields.slide2_url || '',
        slide2_media_url: activeFields.slide2_media_url || '',
        slide2_line1: activeFields.slide2_line1 || '',
        slide2_line2: activeFields.slide2_line2 || '',

        slide3_url: activeFields.slide3_url || '',
        slide3_media_url: activeFields.slide3_media_url || '',
        slide3_line1: activeFields.slide3_line1 || '',
        slide3_line2: activeFields.slide3_line2 || '',

        slide4_url: activeFields.slide4_url || '',
        slide4_media_url: activeFields.slide4_media_url || '',
        slide4_line1: activeFields.slide4_line1 || '',
        slide4_line2: activeFields.slide4_line2 || '',
      });
      setTickerVisibility(Object.fromEntries(
        TICKER_VISIBILITY_FIELDS.map(field => [
          field,
          activeFields[`show_${field}`] !== false
        ])
      ));
    }
  }, [isSliderMaskOpen, profileData]);

  // Lädt die B2B-Projekte für die Anfragemaske
  useEffect(() => {
    if (isRequestMaskOpen) {
      try {

        const savedEvents = eventService.getEvents();

const currentProfileId =
  profileData?.id ||
  localStorage.getItem('gigsda_profile_id');

const myEvents = savedEvents.filter(
  ev =>
    ev &&
    ev.archived !== true &&
    (
      ev.ownerId === currentProfileId ||
      ev.crewIds?.includes(currentProfileId)
    )
);

        setMyProjects(myEvents);

      } catch (e) {
        console.error(e);
      }
    }
}, [isRequestMaskOpen, profileData]);

  const handleTickerChange = (e) => {
    const { name, value } = e.target;
    setTickerFields(prev => ({ ...prev, [name]: value }));
  };
  const toggleTickerVisibility = (field) => {
    setTickerVisibility(prev => ({ ...prev, [field]: !prev[field] }));
  };
  const renderTickerToggle = (field) => (
    <button
      type="button"
      onClick={() => toggleTickerVisibility(field)}
      aria-label={`Sichtbarkeit ${field} umschalten`}
      title={tickerVisibility[field] ? 'Für andere sichtbar' : 'Für andere ausgeblendet'}
      className="text-slate-400 hover:text-white"
    >
      {tickerVisibility[field] ? <Eye size={13} /> : <EyeOff size={13} />}
    </button>
  );

  // 2. SAVE PIPELINE: Brennt Daten autark in die DB ein
  const handleTickerSave = async (e) => {
    e.preventDefault();
    try {
      const baseProfile = profileData || localFields || {};
      const profileId = String(
        currentProfileId ||
        baseProfile.id ||
        baseProfile.profileId ||
        localStorage.getItem('gigsda_profile_id') ||
        ''
      );

      const profilePatch = {
        ...tickerFields,
        ...Object.fromEntries(
          Object.entries(tickerVisibility).map(([field, visible]) => [`show_${field}`, visible])
        )
      };

      if (!profileId) {
        throw new Error('Profil-ID fehlt; Slider-Angaben können nicht gespeichert werden.');
      }

      const result = await saveProfile({
        profileId,
        profile: profilePatch
      });

      if (!result?.success) {
        throw new Error(result?.error || 'Slider-Angaben konnten nicht gespeichert werden.');
      }

      setProfileData({
        ...baseProfile,
        ...profilePatch,
        id: profileId
      });
      alert("Slider-Angaben erfolgreich gespeichert! 💾🔥");
      setIsSliderMaskOpen(false);

      } catch (err) {

        console.error(err);
        alert("Die Slider-Angaben konnten nicht gespeichert werden. Bitte prüfe deine Verbindung und versuche es erneut.");

      }
  };



const submitB2BRequest = async (project) => {
  try {
    const now = Date.now();

    const requesterProfileId =
      profileData?.id ||
      localStorage.getItem('gigsda_profile_id') ||
      '';

    const requesterProfileName =
      profileData?.name ||
      localStorage.getItem('gigsda_user_name') ||
      "Veranstalter";

    const requestedProfileId =
      activeFields?.id || '';

    if (!requestedProfileId) {
      alert("Zielprofil konnte nicht eindeutig geladen werden.");
      return;
    }

    const newRequest = {
      requestId:
        "REQ-" + Math.floor(Math.random() * 9000 + 1000),

      eventId:
        project.id ||
        project.eventId ||
        project._id ||
        '',

      eventName:
        project.title ||
        project.name ||
        "B2B Event",

      date:
        project.date ||
        "Termin folgt",

      requestedProfileId:
        requestedProfileId,

      requestedProfileName:
        activeFields.display_name ||
        activeFields.name ||
        displayName,

      requestedProfileRole:
        activeFields.role ||
        activeFields.type ||
        activeFields.user_type ||
        "Crew",

      requestedProfileCity:
        activeFields.city ||
        activeFields.ort ||
        "",

      requesterProfileId:
        requesterProfileId,

      requesterProfileName:
        requesterProfileName,

      requesterName:
        requesterProfileName,

      status: "pending",

      source: "profile_direct",

      createdAt: now,
      updatedAt: now,

      note:
      `Direktanfrage über Profil von ${
        activeFields.display_name ||
        activeFields.name ||
        displayName
      }`
    };

    const saveResult =
      await saveCrewRequest(newRequest);

    const savedEvents = eventService.getEvents();

    const eventIndex = savedEvents.findIndex(ev =>
      ev &&
      (
        ev.id === newRequest.eventId ||
        ev.eventId === newRequest.eventId ||
        ev._id === newRequest.eventId ||
        ev.title === newRequest.eventName ||
        ev.name === newRequest.eventName
      )
    );

    if (eventIndex > -1) {
      if (!savedEvents[eventIndex].crew) {
        savedEvents[eventIndex].crew = [];
      }

      const alreadyInCrew =
        savedEvents[eventIndex].crew.some(
          member =>
            member &&
            member.id === requestedProfileId
        );

      if (!alreadyInCrew) {
        savedEvents[eventIndex].crew.push({
          id: requestedProfileId,
          name: newRequest.requestedProfileName,
          role: newRequest.requestedProfileRole,
          status: "pending",
          city: newRequest.requestedProfileCity,
          addedAt: new Date().toLocaleDateString('de-DE')
        });

        eventService.saveEvents(savedEvents);
      }
    }

    window.dispatchEvent(
      new CustomEvent('request-sent')
    );

    window.dispatchEvent(
      new CustomEvent('route-change')
    );

    alert(
      `B2B-Anfrage an ${newRequest.requestedProfileName} erfolgreich gesendet! ⚡`
    );

    setIsRequestMaskOpen(false);

  } catch (err) {
    console.error(
      "Fehler beim Senden der Profil-Direktanfrage:",
      err
    );
  }
};




  const getRoleBadge = (role) => {
    const cleanRole = role ? role.trim().toLowerCase() : 'künstler';
    if (
      cleanRole.includes('security')) 
      return { 
      text: 'SECURITY SERVICE', 
      icon: <Shield size={12} className="text-rose-400" />, 
      style: 
        'border-rose-900/50 bg-rose-950/20 text-rose-400' };
    if (
      cleanRole.includes('location') || 
      cleanRole.includes('ort')) 
      return { 
      text: 'EVENT LOCATION', 
      icon: <Landmark size={12} className="text-cyan-400" />, 
      style: 
        'border-cyan-900/50 bg-cyan-950/20 text-cyan-400' };
    if (
      cleanRole.includes('veranstalter') || 
      cleanRole.includes('business')) 
      return { 
      text: 'PROMOTER SERVICE', 
      icon: <Briefcase size={12} className="text-amber-400" />, 
      style: 
        'border-amber-900/50 bg-amber-950/20 text-amber-400' };
    if (
      cleanRole.includes('techniker') || 
      cleanRole.includes('technik')) { 
      return { 
      text: 'TECHNICIAN SERVICE', 
      icon: <Briefcase size={12} className="text-purple-400" />, 
      style: 
        'border-purple-900/50 bg-purple-950/20 text-purple-400'};}
    if (
      cleanRole.includes('logistik')) {
      return {
        text: 'LOGISTICS SERVICE',
        icon: <Briefcase size={12} className="text-blue-400" />,
        style:
          'border-blue-900/50 bg-blue-950/20 text-blue-400'
      };
    }
    if (
      cleanRole.includes('design')) {
      return {
        text: 'DESIGN SERVICE',
        icon: <Briefcase size={12} className="text-violet-400" />,
        style:
          'border-violet-900/50 bg-violet-950/20 text-violet-400'
      };
    }
    if (
      cleanRole.includes('catering')) {
      return {
        text: 'CATERING SERVICE',
        icon: <Briefcase size={12} className="text-amber-400" />,
        style:
          'border-amber-900/50 bg-amber-950/20 text-amber-400'
      };
    }
    if (
      cleanRole.includes('verleiher') ||
      cleanRole.includes('material')
    ) {
      return {
        text: 'RENTAL PARTNER',
        icon: <Briefcase size={12} className="text-yellow-400" />,
        style:
          'border-yellow-900/50 bg-yellow-950/20 text-yellow-400'
      };
    }
    if (cleanRole.includes('fan')) {
      return {
        text: 'FAN COMMUNITY MEMBER',
        icon: <Music size={12} className="text-slate-300" />,
        style:
          'border-slate-700/50 bg-slate-900/20 text-slate-300'
      };
    }
    return { 
      text: 'ARTIST MEMBERSHIP', 
      icon: <Music size={12} className="text-emerald-400" />, 
      style: 'border-emerald-900/50 bg-emerald-950/20 text-emerald-400' };
  };

  const badge = getRoleBadge(activeFields.role || activeFields.user_type);
  const rolePlaceholder = getRolePlaceholder(activeFields.role || activeFields.user_type || 'Künstler');
  const slides = [1, 2, 3, 4].map((slideNumber, index) => {
    const defaults = [
      ['WILLKOMMEN AUF MEINEM PROFIL', 'GIGSDA LIVE PROTOCOL 2026'],
      ['LIVE IMPRESSIONEN', 'FESTIVAL TOURNEE 2026'],
      ['BOOKING & ANFRAGEN', 'JETZT TERMIN SICHERN'],
      ['NEXT GIGS', 'CHECK DEN EVENT RADAR']
    ][index];
    const rawImageUrl = activeFields[`show_slide${slideNumber}_image`] === false
      ? ''
      : activeFields[`slide${slideNumber}_media_url`] || activeFields[`slide${slideNumber}_url`];
    const imageUrl = typeof rawImageUrl === 'string' ? rawImageUrl.trim() : '';
    const isValidImageUrl = isValidImageSource(imageUrl);

    return {
      url: isValidImageUrl ? imageUrl : rolePlaceholder,
      isPlaceholder: !isValidImageUrl,
      l1: activeFields[`show_slide${slideNumber}_line1`] === false
        ? ''
        : activeFields[`slide${slideNumber}_line1`] || defaults[0],
      l2: activeFields[`show_slide${slideNumber}_line2`] === false
        ? ''
        : activeFields[`slide${slideNumber}_line2`] || defaults[1]
    };
  });
  const currentSlideImageKey = `${currentSlide}:${slides[currentSlide].url}`;
  const isFallbackLogo =
    slides[currentSlide].url === FALLBACK_LOGO_URL ||
    fallbackLogoSource === currentSlideImageKey;
  const isRolePlaceholder = slides[currentSlide].isPlaceholder && !isFallbackLogo;
  const isMissingSlideImage =
    slides[currentSlide].isPlaceholder ||
    fallbackLogoSource === currentSlideImageKey;


  return (
    <div className="profile-box-header w-full mx-auto space-y-3 mb-6 text-white select-none font-mono">
      
      {/* CONTROLLER BAR */}
      <div className="w-full bg-slate-950 border border-slate-900 p-3 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xl">
        <div className="flex items-center gap-2.5">
            <span className="text-lg">
            ⭐
            </span>
          <div className="flex flex-col">
            <span className="text-[9px] font-mono text-purple-400 tracking-widest uppercase">
              BACKSTAGE CONTROLLER
            </span>
            <span className="text-white font-black text-xs tracking-wide uppercase">
              GIGSDA BOARD
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap justify-center sm:justify-end">
          <div className="px-3 py-1.5 rounded-xl border border-cyan-500/30 bg-slate-950 text-cyan-300 text-[10px] font-mono uppercase tracking-widest">
          💎 {subscriptionService.getPlan()}
        </div>

        <div className="px-3 py-1.5 rounded-xl border border-amber-500/30 bg-slate-950 text-amber-300 text-[10px] font-mono uppercase tracking-widest">
          {currentAchievement.badge}
        </div>
          {isOwner && (
          <button
            type="button"
            onClick={() => setView('billing')}
            className="px-3 py-1.5 rounded-xl border border-emerald-500/30 bg-slate-950 text-emerald-300 text-[10px] font-mono uppercase tracking-widest hover:border-emerald-400 cursor-pointer"
          >
            📄 BILLING
          </button>
          )}
          <button type="button" onClick={() => setIsRequestMaskOpen(true)} 
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-950/40 border border-purple-900/50 text-purple-400 text-[10px] 
            font-mono hover:border-purple-500 transition-all cursor-pointer shadow-md uppercase font-black tracking-wider whitespace-nowrap">
            <MessageSquare size={10} /> 
              Anfrage
          </button>
     
          <button type="button" onClick={handleToggleFavorite} 
          className={`flex items-center gap-1 px-3 py-1.5 rounded-xl border text-[10px] font-mono transition-all cursor-pointer 
          shadow-md uppercase font-black tracking-wider whitespace-nowrap 
          ${isFavorite ? 'bg-amber-950/40 border-amber-500 text-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.1)]' : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:border-slate-700'}`}>
            <span>{isFavorite ? '★' : '☆'}</span> {isFavorite ? 'Aktiv' : 'Favorit'}
          </button>
          {isMyOwnProfile && (
          <button type="button" onClick={() => { localStorage.setItem('gigsda_current_view', 'crewfavoriten'); 
            if (typeof setView === 'function') { setView('crewfavoriten'); } window.location.reload(); }} 
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-cyan-900/50 bg-cyan-950/20 text-cyan-400 
            text-[10px] font-mono hover:border-cyan-500 transition-all cursor-pointer shadow-md uppercase font-black tracking-wider whitespace-nowrap">
              ⭐ Pool
          </button>
          )}

          <button
            type="button"
            onClick={() => setActiveProfileModal('sheet')}
            className="
              px-4 py-1.5
              rounded-lg
              border border-purple-500/40
              bg-purple-500/10
              text-purple-300
              text-xs
              font-bold
              uppercase
              tracking-wider
              hover:bg-purple-500/20
              transition
            "
          >
            SHEET
          </button>

          <button
            type="button"
            onClick={() => setActiveProfileModal('portfolio')}
            className="
              px-4 py-1.5
              rounded-lg
              border border-cyan-500/40
              bg-cyan-500/10
              text-cyan-300
              text-xs
              font-bold
              uppercase
              tracking-wider
              hover:bg-cyan-500/20
              hover:border-cyan-400
              transition
            "
          >
            PORTFOLIO
          </button>


        </div>
      </div>

      {activeProfileModal && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-3 sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setActiveProfileModal(null);
            }
          }}
        >
          <button
            type="button"
            onClick={() => setActiveProfileModal(null)}
            aria-label="Ansicht schließen"
            className="absolute right-4 top-4 z-[10000] flex h-10 w-10 items-center justify-center rounded-full border border-cyan-500/30 bg-slate-900 text-white transition hover:border-cyan-400"
          >
            <X size={18} />
          </button>
          <div className="h-full max-h-[calc(100vh-1.5rem)] w-full overflow-auto rounded-2xl sm:max-h-[calc(100vh-3rem)]">
            {activeProfileModal === 'portfolio' ? (
              <PortfolioRouter
                profileId={currentProfileId}
                onBack={() => setActiveProfileModal(null)}
                setView={setView}
              />
            ) : SheetComponent ? (
              <SheetRouter
                profile={sheetProfile}
                SheetComponent={SheetComponent}
                roleLabel={sheetProfile?.role || sheetProfile?.type || 'Profil'}
                backLabel="Zurück zum Profil"
                onBack={() => setActiveProfileModal(null)}
                setView={setView}
              />
            ) : (
              <div className="mx-auto mt-20 max-w-lg rounded-2xl border border-slate-800 bg-slate-950 p-8 text-center">
                <h2 className="text-lg font-semibold text-white">Sheet nicht verfügbar</h2>
                <p className="mt-2 text-sm text-slate-400">
                  Für diese Profilrolle ist kein Sheet hinterlegt.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SLIDER BLOCK */}
      <div className="relative w-full bg-slate-950 border border-slate-900 rounded-3xl overflow-hidden shadow-2xl">
        <div className="relative h-[550px] w-full bg-slate-900 group">
          <img
            src={slides[currentSlide].url}
            alt=""
            data-fallback-logo={isFallbackLogo ? '1' : undefined}
            onError={(event) => {
              event.currentTarget.onerror = null;
              event.currentTarget.dataset.fallbackLogo = '1';
              event.currentTarget.src = FALLBACK_LOGO_URL;
              setFallbackLogoSource(currentSlideImageKey);
            }}
            className={`w-full h-full transition-all duration-500 ${
              isFallbackLogo
                ? 'object-contain p-4 opacity-35'
                : isRolePlaceholder
                  ? 'object-contain p-4 opacity-90'
                : 'object-cover opacity-60'
            }`}
          />
          <div className="absolute inset-0 flex flex-col justify-end p-8 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent pointer-events-none space-y-2">
            <p className="text-cyan-400 text-xs tracking-widest uppercase">{slides[currentSlide].l1}</p>
            <h1 className="text-white font-black text-2xl md:text-3xl tracking-tight uppercase leading-tight">{slides[currentSlide].l2}</h1>
            <h2 className="text-slate-200 text-base font-bold">{activeFields.display_name || activeFields.Klarname || 'UNBENANNTE ENTITÄT'}</h2>
            <div className="pt-1"><div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded border text-[10px] font-bold uppercase tracking-wider ${badge.style}`}>{badge.icon} {badge.text}</div></div>
          </div>

          <button type="button" onClick={() => setCurrentSlide(p => (p - 1 + slides.length) % slides.length)} className="absolute left-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-950/60 border border-slate-800 text-white hover:bg-slate-900 opacity-0 group-hover:opacity-100 z-20 cursor-pointer">&lt;</button>
          <button type="button" onClick={() => setCurrentSlide(p => (p + 1) % slides.length)} className="absolute right-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-950/60 border border-slate-800 text-white hover:bg-slate-900 opacity-0 group-hover:opacity-100 z-20 cursor-pointer">&gt;</button>

          {isMissingSlideImage && (
            canEditSlider ? (
              <button
                type="button"
                onClick={() => {
                  setIsRequestMaskOpen(false);
                  setIsSliderMaskOpen(true);
                }}
                title="Dieses Bild erscheint auch als Titelbild in der Suche (ProfileCard). Klicken, um den Slider zu bearbeiten."
                className="absolute top-3 left-3 z-20 rounded-md border border-cyan-400/30 bg-slate-950/85 px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-cyan-200/95 backdrop-blur-sm hover:border-cyan-300 cursor-pointer"
              >
                SLIDER-BILD FEHLT
              </button>
            ) : (
              <span
                title="Dieses Bild erscheint auch als Titelbild in der Suche (ProfileCard)."
                className="absolute top-3 left-3 z-20 rounded-md border border-cyan-400/30 bg-slate-950/85 px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-cyan-200/95 backdrop-blur-sm"
              >
                SLIDER-BILD FEHLT
              </span>
            )
          )}

          {canEditSlider && !isSliderMaskOpen && (
            <button type="button" data-profile-edit-trigger onClick={() => { setIsRequestMaskOpen(false); setIsSliderMaskOpen(true); }}
              className="absolute top-4 right-4 flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900/80 
              border border-slate-700 text-cyan-400 text-xs hover:border-cyan-500 shadow-lg backdrop-blur-sm z-30 cursor-pointer"
              >
              ✏️ SLIDER EDITIEREN
            </button>
          )}
        </div>

        {/* B2B ANFRAGEMASKE */}
        {isRequestMaskOpen && (
          <div className="absolute inset-0 z-50 bg-slate-950/95 backdrop-blur-md p-6 font-mono text-sm text-slate-300 overflow-y-auto rounded-3xl">
            <div className="flex items-center justify-between mb-4 border-b border-slate-900 pb-2"><h3 className="text-purple-400 text-xs tracking-widest font-bold uppercase">
              // CREW-REQUISITION PROTOCOL</h3><button type="button" onClick={() => setIsRequestMaskOpen(false)} className="text-slate-500 hover:text-white cursor-pointer">✕</button></div>
            <div className="space-y-4">
              <div className="p-4 bg-purple-950/10 border border-purple-900/30 rounded-xl text-xs text-purple-300">Wähle das B2B-Zielprojekt aus, für das du <span className="text-white font-bold">{activeFields.display_name || activeFields.name}</span> anfragen möchtest.</div>
              <div className="grid grid-cols-1 gap-2 max-h-[180px] overflow-y-auto pr-1">
                {myProjects.length > 0 ? (myProjects.map((proj, idx) => (
                  <button key={idx} type="button" onClick={() => submitB2BRequest(proj)} className="w-full text-left p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-white hover:border-purple-500 hover:bg-purple-950/10 transition-all cursor-pointer">
                    📐 Projekt: 
                    <span className="text-purple-400 font-bold">{proj.title || proj.name}</span>
                  </button>
                ))) : (<div className="text-slate-500 text-xs">// KEINE AKTIVEN PROJEKTE GEFOUNDEN</div>)}
              </div>
            </div>
          </div>
        )}

        {/* CLOUD-TICKER MASK (DIREKTE, FEHLERFREIE ZUWEISUNG AN tickerFields) */}
        {isSliderMaskOpen && canEditSlider && (
          <div
            className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setIsSliderMaskOpen(false)}
          >
            <div
              className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-3xl border border-cyan-500/30 bg-slate-950 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >

            <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950">
              <h3 className="text-cyan-400 text-xs tracking-widest font-bold uppercase">// CLOUD-TICKER CONFIGURATION MASKE</h3>
              <button type="button" onClick={() => setIsSliderMaskOpen(false)} className="text-slate-500 hover:text-white cursor-pointer">✕</button>
            </div>
            
            <form
                onSubmit={handleTickerSave}
                className="space-y-4 p-6"
              >
              {/* SLIDE 1 */}
              <div className="p-3 bg-slate-900/50 border border-slate-800 rounded-xl space-y-2">
                <div className="text-cyan-400 text-[9px] tracking-wide font-bold">// SLIDE 1 PARAMETER</div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <div className="space-y-2">
                    <div className="flex gap-1"><input type="text" name="slide1_url" placeholder="Bild URL" value={tickerFields.slide1_url || ''} onChange={handleTickerChange} className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-xs text-white focus:outline-none focus:border-cyan-500" />{renderTickerToggle('slide1_image')}</div>
                    <button type="button" onClick={() => openSliderPicker(1)} title="Bild aus der Medienbibliothek auswählen" className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-bold uppercase tracking-wider text-cyan-300 transition hover:border-cyan-400 hover:bg-cyan-500/20 cursor-pointer">
                      <Image size={14} /> Bild wählen
                    </button>
                  </div>
                  <div className="flex gap-1"><input type="text" name="slide1_line1" placeholder="WILLKOMMEN AUF MEINEM PROFIL" value={tickerFields.slide1_line1 || ''} onChange={handleTickerChange} className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-xs text-white focus:outline-none focus:border-cyan-500" />{renderTickerToggle('slide1_line1')}</div>
                  <div className="flex gap-1"><input type="text" name="slide1_line2" placeholder="GIGSDA LIVE PROTOCOL 2026" value={tickerFields.slide1_line2 || ''} onChange={handleTickerChange} className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-xs text-white focus:outline-none focus:border-cyan-500" />{renderTickerToggle('slide1_line2')}</div>
                </div>
              </div>

              {/* SLIDE 2 */}
              <div className="p-3 bg-slate-900/50 border border-slate-800 rounded-xl space-y-2">
                <div className="text-cyan-400 text-[9px] tracking-wide font-bold">// SLIDE 2 PARAMETER</div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <div className="space-y-2">
                    <div className="flex gap-1"><input type="text" name="slide2_url" placeholder="Bild URL" value={tickerFields.slide2_url || ''} onChange={handleTickerChange} className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-xs text-white focus:outline-none focus:border-cyan-500" />{renderTickerToggle('slide2_image')}</div>
                    <button type="button" onClick={() => openSliderPicker(2)} title="Bild aus der Medienbibliothek auswählen" className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-bold uppercase tracking-wider text-cyan-300 transition hover:border-cyan-400 hover:bg-cyan-500/20 cursor-pointer">
                      <Image size={14} /> Bild wählen
                    </button>
                  </div>
                  <div className="flex gap-1"><input type="text" name="slide2_line1" placeholder="LIVE IMPRESSIONEN" value={tickerFields.slide2_line1 || ''} onChange={handleTickerChange} className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-xs text-white focus:outline-none focus:border-cyan-500" />{renderTickerToggle('slide2_line1')}</div>
                  <div className="flex gap-1"><input type="text" name="slide2_line2" placeholder="FESTIVAL TOURNEE 2026" value={tickerFields.slide2_line2 || ''} onChange={handleTickerChange} className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-xs text-white focus:outline-none focus:border-cyan-500" />{renderTickerToggle('slide2_line2')}</div>
                </div>
              </div>

              {/* SLIDE 3 */}
              <div className="p-3 bg-slate-900/50 border border-slate-800 rounded-xl space-y-2">
                <div className="text-cyan-400 text-[9px] tracking-wide font-bold">// SLIDE 3 PARAMETER</div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <div className="space-y-2">
                    <div className="flex gap-1"><input type="text" name="slide3_url" placeholder="Bild URL" value={tickerFields.slide3_url || ''} onChange={handleTickerChange} className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-xs text-white focus:outline-none focus:border-cyan-500" />{renderTickerToggle('slide3_image')}</div>
                    <button type="button" onClick={() => openSliderPicker(3)} title="Bild aus der Medienbibliothek auswählen" className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-bold uppercase tracking-wider text-cyan-300 transition hover:border-cyan-400 hover:bg-cyan-500/20 cursor-pointer">
                      <Image size={14} /> Bild wählen
                    </button>
                  </div>
                  <div className="flex gap-1"><input type="text" name="slide3_line1" placeholder="BOOKING & ANFRAGEN" value={tickerFields.slide3_line1 || ''} onChange={handleTickerChange} className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-xs text-white focus:outline-none focus:border-cyan-500" />{renderTickerToggle('slide3_line1')}</div>
                  <div className="flex gap-1"><input type="text" name="slide3_line2" placeholder="JETZT TERMIN SICHERN" value={tickerFields.slide3_line2 || ''} onChange={handleTickerChange} className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-xs text-white focus:outline-none focus:border-cyan-500" />{renderTickerToggle('slide3_line2')}</div>
                </div>
              </div>

              {/* SLIDE 4 */}
              <div className="p-3 bg-slate-900/50 border border-slate-800 rounded-xl space-y-2">
                <div className="text-cyan-400 text-[9px] tracking-wide font-bold">// SLIDE 4 PARAMETER</div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <div className="space-y-2">
                    <div className="flex gap-1"><input type="text" name="slide4_url" placeholder="Bild URL" value={tickerFields.slide4_url || ''} onChange={handleTickerChange} className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-xs text-white focus:outline-none focus:border-cyan-500" />{renderTickerToggle('slide4_image')}</div>
                    <button type="button" onClick={() => openSliderPicker(4)} title="Bild aus der Medienbibliothek auswählen" className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-bold uppercase tracking-wider text-cyan-300 transition hover:border-cyan-400 hover:bg-cyan-500/20 cursor-pointer">
                      <Image size={14} /> Bild wählen
                    </button>
                  </div>
                  <div className="flex gap-1"><input type="text" name="slide4_line1" placeholder="NEXT GIGS" value={tickerFields.slide4_line1 || ''} onChange={handleTickerChange} className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-xs text-white focus:outline-none focus:border-cyan-500" />{renderTickerToggle('slide4_line1')}</div>
                  <div className="flex gap-1"><input type="text" name="slide4_line2" placeholder="CHECK DEN EVENT RADAR" value={tickerFields.slide4_line2 || ''} onChange={handleTickerChange} className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-xs text-white focus:outline-none focus:border-cyan-500" />{renderTickerToggle('slide4_line2')}</div>
                </div>
              </div>

              <div className="sticky bottom-0 flex justify-end gap-3 px-6 py-4 border-t border-slate-800 bg-slate-950">
                <button type="button" data-profile-action="cancel" onClick={() => setIsSliderMaskOpen(false)} className="px-4 py-2 rounded border border-slate-800 text-slate-400 text-xs uppercase hover:text-white cursor-pointer">Abbrechen</button>
                <button type="submit" data-profile-action="save" className="px-5 py-2 rounded bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider hover:bg-amber-300 shadow-[0_0_15px_rgba(251,191,36,0.3)] cursor-pointer">Speichern</button>
              </div>
            </form>

            {isSliderChooserOpen && (
            <div className="fixed inset-0 z-[10000] bg-black/70 backdrop-blur-sm flex items-center justify-center">

              <div className="
                w-full
                max-w-5xl
                bg-slate-950
                border border-cyan-500/30
                rounded-3xl
                p-6
                max-h-[90vh]
                overflow-y-auto
              ">

                <h3 className="text-white text-xl mb-4">
                  Sliderbild wählen
                </h3>

                <input
                  ref={sliderFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleSliderUpload}
                />

                <button
                  type="button"
                  onClick={() => sliderFileInputRef.current?.click()}
                  className="w-full rounded-xl border border-cyan-500/40 p-3 text-cyan-300 mb-6"
                >
                  Neues Bild hochladen
                </button>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">

                  {sliderAssets.map(asset => (

                    <button
                      key={asset.id}
                      type="button"
                      onClick={() =>
                        setSelectedSliderAssetId(asset.id)
                      }
                      className={`overflow-hidden rounded-xl border ${
                        selectedSliderAssetId === asset.id
                          ? 'border-cyan-400'
                          : 'border-slate-800'
                      }`}
                    >
                      <img
                        src={getMediaPreviewUrl(asset.id)}
                        alt={asset.original_filename}
                        className="aspect-square w-full object-cover"
                      />

                      <span className="block truncate p-2 text-[10px] text-slate-300">
                        {asset.original_filename}
                      </span>

                    </button>

                  ))}

                </div>
                <div className="mt-6 flex justify-end gap-3">

                  <button
                    type="button"
                    onClick={() =>
                      setIsSliderChooserOpen(false)
                    }
                    className="rounded-xl border border-slate-700 px-4 py-2"
                  >
                    Schließen
                  </button>
                  <button
                    type="button"
                    disabled={!selectedSliderAssetId}
                    onClick={() => {

                      const asset =
                        sliderAssets.find(
                          a => a.id === selectedSliderAssetId
                        );

                      if (!asset) return;

                      const mediaUrl =
                        getMediaPreviewUrl(asset.id);

                      setTickerFields(prev => ({
                        ...prev,

                        ...(selectedSlide === 1 && {
                          slide1_media_url: mediaUrl,
                          slide1_url: mediaUrl
                        }),

                        ...(selectedSlide === 2 && {
                          slide2_media_url: mediaUrl,
                          slide2_url: mediaUrl
                        }),

                        ...(selectedSlide === 3 && {
                          slide3_media_url: mediaUrl,
                          slide3_url: mediaUrl
                        }),

                        ...(selectedSlide === 4 && {
                          slide4_media_url: mediaUrl,
                          slide4_url: mediaUrl
                        })

                      }));

                      setIsSliderChooserOpen(false);

                    }}
                    className="rounded-xl bg-cyan-500 px-4 py-2 text-slate-950 font-bold"
                  >
                    Übernehmen
                  </button>
                </div>

              </div>

            </div>

            )}


          </div>
          </div>
        )}

      </div>

    </div>
  );
}

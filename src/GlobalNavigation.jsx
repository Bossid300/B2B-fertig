import React, { useState, useEffect, useRef } from 'react';
import { Menu, X } from 'lucide-react';
import {
  getProfilesDb,
  getCrewRequests,
  getMessages,
  getPersonalMessages
} from './services/apiService';
import { subscriptionService }
from '../moduls/subscriptions/subscriptionService';

import { FEATURES }
from '../moduls/subscriptions/featureGates';


export default function GlobalNavigation({ view, setView, onLogout }) {
  // Lokaler Zustand für das mobile Aufklapp-Menü (Burger)
  const [isOpen, setIsOpen] = useState(false);
    const triggerNav = (targetView) => {
    if (typeof setView === 'function') {
      setView(targetView);
    }
    setIsOpen(false);
  };
  const [incomingCount, setIncomingCount] = useState(0);
  const [unreadChatChannels, setUnreadChatChannels] = useState({});
  const [unreadPersonalChannels, setUnreadPersonalChannels] = useState({});
  const [profileData, setProfileData] = useState(null);
  const knownChatMessagesRef = useRef({ eventId: null, ids: null });
  const knownPersonalMessagesRef = useRef({ profileId: null, ids: null });
  const personalChatErrorLoggedRef = useRef(false);
  const [avatarUrl, setAvatarUrl] = useState('https://via.placeholder.com/32');
  const regRole = localStorage.getItem('gigsda_reg_role') || "Gast";
  const currentProfileId = localStorage.getItem('gigsda_profile_id');
  const unreadChatCount =
    Object.keys(unreadChatChannels).length + Object.keys(unreadPersonalChannels).length;
  const notificationCount = incomingCount + unreadChatCount;
  const latestUnreadChatTarget = [
    ...Object.entries(unreadChatChannels)
    .filter(([channelId]) => channelId !== 'all')
      .map(([channelId, createdAt]) => ({ scope: 'event', channelId, createdAt })),
    ...Object.entries(unreadPersonalChannels)
      .map(([channelId, createdAt]) => ({ scope: 'personal', channelId, createdAt }))
  ].sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))[0]
    || (unreadChatChannels.all ? { scope: 'event', channelId: 'all' } : null);

  // ✅ Badge zählen
  useEffect(() => {
    getProfilesDb()
      .then(profiles => {
        const found = profiles.find(
          p => p.id === currentProfileId
        );

        if (!found) return;

        const profile =
          found?.profile_json
            ? JSON.parse(found.profile_json)
            : found;

        setProfileData({ ...profile, id: found.id });

        setAvatarUrl(
          profile.avatarMediaUrl ||
          profile.avatarUrl ||
          profile.avatar_url ||
          'https://via.placeholder.com/32'
        );
      })
      .catch(console.error);
  }, [currentProfileId]);


useEffect(() => {
  const checkRequests = async () => {
    try {
      const currentUserId =
        profileData?.id;

      if (!currentUserId) {
        setIncomingCount(0);
        return;
      }

      const dbRequests =
        await getCrewRequests({ includeVotingInvitations: true });

      const open = dbRequests.filter(r =>
        r &&
        (
          r.status === 'pending' ||
          r.status === 'counter_offer'
        ) &&
        String(r.requestedProfileId) === String(currentUserId)
      );

      setIncomingCount(open.length);
    } catch (e) {
      console.error(
        "Badge Fehler:",
        e
      );
    }
  };

  checkRequests();

  window.addEventListener(
    'request-sent',
    checkRequests
  );

  window.addEventListener(
    'route-change',
    checkRequests
  );

  return () => {
    window.removeEventListener(
      'request-sent',
      checkRequests
    );

    window.removeEventListener(
      'route-change',
      checkRequests
    );
  };
}, [profileData]);

useEffect(() => {
  let cancelled = false;
  let checking = false;

  const checkChatMessages = async () => {
    if (checking) return;
    checking = true;

    let activeEvent;
    try {
      activeEvent = JSON.parse(localStorage.getItem('gigsda_active_event') || 'null');
    } catch (error) {
      console.error('Aktives Event für Chat-Benachrichtigungen konnte nicht gelesen werden:', error);
      knownChatMessagesRef.current = { eventId: null, ids: null };
      setUnreadChatChannels({});
      checking = false;
      return;
    }

    const profileId = currentProfileId ? String(currentProfileId) : '';
    if (!profileId || !activeEvent?.id) {
      knownChatMessagesRef.current = { eventId: null, ids: null };
      setUnreadChatChannels({});
      checking = false;
      return;
    }

    const eventId = String(activeEvent.id);
    try {
      const result = await getMessages(activeEvent.id);
      if (result?.success === false) {
        throw new Error(result.error || 'Chatnachrichten konnten nicht geladen werden.');
      }

      const messages = (result.messages || []).map((message) => ({
        id: String(message.id),
        senderId: String(message.sender_profile_id ?? ''),
        channel: String(message.channel ?? 'all'),
        createdAt: message.created_at || ''
      }));
      if (cancelled) return;

      const getIncomingChannel = (message) => {
        if (message.senderId === profileId) return null;
        if (message.channel === 'all') return 'all';
        return message.channel === profileId ? message.senderId : null;
      };
      const known = knownChatMessagesRef.current;

      if (known.eventId !== eventId || !known.ids) {
        knownChatMessagesRef.current = {
          eventId,
          ids: new Set(messages.map((message) => message.id))
        };
        const initialUnread = {};
        if (view !== 'communitychat') {
          messages.forEach((message) => {
            const channel = getIncomingChannel(message);
            if (channel) initialUnread[channel] = message.createdAt;
          });
        }
        setUnreadChatChannels(initialUnread);
        return;
      }

      const newUnread = {};
      messages.forEach((message) => {
        if (known.ids.has(message.id)) return;
        known.ids.add(message.id);
        const channel = getIncomingChannel(message);
        if (channel) newUnread[channel] = message.createdAt;
      });

      if (view === 'communitychat') {
        setUnreadChatChannels({});
      } else if (Object.keys(newUnread).length > 0) {
        setUnreadChatChannels((current) => ({ ...current, ...newUnread }));
      }
    } catch (error) {
      if (!cancelled) {
        console.error('Chat-Benachrichtigungen konnten nicht geladen werden:', error);
      }
    } finally {
      checking = false;
    }
  };

  const handleChatChannelRead = (event) => {
    const { eventId, channelId, profileId, scope = 'event' } = event.detail || {};
    if (String(profileId) !== String(currentProfileId) || channelId == null) return;

    if (scope === 'personal') {
      setUnreadPersonalChannels((current) => {
        if (!current[String(channelId)]) return current;
        const next = { ...current };
        delete next[String(channelId)];
        return next;
      });
      return;
    }

    if (String(eventId) !== knownChatMessagesRef.current.eventId) return;

    setUnreadChatChannels((current) => {
      if (!current[String(channelId)]) return current;
      const next = { ...current };
      delete next[String(channelId)];
      return next;
    });
  };

  checkChatMessages();
  const interval = setInterval(checkChatMessages, 5000);
  window.addEventListener('route-change', checkChatMessages);
  window.addEventListener('active-event-updated', checkChatMessages);
  window.addEventListener('chat-channel-read', handleChatChannelRead);

  return () => {
    cancelled = true;
    clearInterval(interval);
    window.removeEventListener('route-change', checkChatMessages);
    window.removeEventListener('active-event-updated', checkChatMessages);
    window.removeEventListener('chat-channel-read', handleChatChannelRead);
  };
}, [currentProfileId, view]);

useEffect(() => {
  let cancelled = false;
  let checking = false;

  const checkPersonalMessages = async () => {
    if (checking) return;
    checking = true;
    const profileId = currentProfileId ? String(currentProfileId) : '';
    if (!profileId) {
      knownPersonalMessagesRef.current = { profileId: null, ids: null };
      setUnreadPersonalChannels({});
      checking = false;
      return;
    }

    try {
      const result = await getPersonalMessages();
      if (result?.success === false) {
        throw new Error(result.error || 'Persönliche Nachrichten konnten nicht geladen werden.');
      }
      personalChatErrorLoggedRef.current = false;
      const messages = (result.messages || []).map((message) => ({
        id: String(message.id),
        senderId: String(message.sender_profile_id ?? ''),
        recipientId: String(message.recipient_profile_id ?? ''),
        createdAt: message.created_at || ''
      }));
      if (cancelled) return;

      const known = knownPersonalMessagesRef.current;
      const incomingConversation = (message) => (
        message.recipientId === profileId && message.senderId !== profileId
          ? message.senderId
          : null
      );
      if (known.profileId !== profileId || !known.ids) {
        knownPersonalMessagesRef.current = {
          profileId,
          ids: new Set(messages.map((message) => message.id))
        };
        const initialUnread = {};
        if (view !== 'communitychat') {
          messages.forEach((message) => {
            const conversationId = incomingConversation(message);
            if (conversationId) initialUnread[conversationId] = message.createdAt;
          });
        }
        setUnreadPersonalChannels(initialUnread);
        return;
      }

      const newUnread = {};
      messages.forEach((message) => {
        if (known.ids.has(message.id)) return;
        known.ids.add(message.id);
        const conversationId = incomingConversation(message);
        if (conversationId) newUnread[conversationId] = message.createdAt;
      });

      if (view === 'communitychat') {
        setUnreadPersonalChannels({});
      } else if (Object.keys(newUnread).length > 0) {
        setUnreadPersonalChannels((current) => ({ ...current, ...newUnread }));
      }
    } catch (error) {
      if (!cancelled && !personalChatErrorLoggedRef.current) {
        console.error('Persönliche Chat-Benachrichtigungen konnten nicht geladen werden:', error);
        personalChatErrorLoggedRef.current = true;
      }
    } finally {
      checking = false;
    }
  };

  checkPersonalMessages();
  const interval = setInterval(checkPersonalMessages, 5000);
  window.addEventListener('route-change', checkPersonalMessages);

  return () => {
    cancelled = true;
    clearInterval(interval);
    window.removeEventListener('route-change', checkPersonalMessages);
  };
}, [currentProfileId, view]);


  
  // ✅ Exit-Button: Entfernt alle relevanten LocalStorage-Einträge und öffnet die Startseite
  const handleLogoutClick = (e) => {
    e.stopPropagation();

    localStorage.removeItem('gigsda_logged_in');
    localStorage.removeItem('gigsda_user_name');
    localStorage.removeItem('gigsda_reg_role');

    localStorage.removeItem('gigsda_session');
    localStorage.removeItem('gigsda_profile_id');

    localStorage.setItem('gigsda_current_view', 'landing');

    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    window.location.replace('/');
  };


  // Dein originaler, flacher Desktop-Look ohne klobige Rahmen
  const desktopBase = "uppercase text-xs font-black tracking-wider transition-all cursor-pointer font-mono";
  const activeClass = "text-purple-400 font-bold";
  const inactiveClass = "text-slate-400 hover:text-white";

  // Der saubere Mobile-Style für die ausgeklappten Punkte untereinander
  const mobileBase = "w-full text-left px-3 py-2 rounded-xl text-[10px] font-mono tracking-widest border border-slate-900 uppercase";
  
  return (
    <div className="no-print w-full backdrop-blur-md border-slate-900 shadow-xl select-none sticky top-0 z-50 font-mono">
      <div className="w-full max-w-7xl mx-auto px-4 py-1.0 flex items-center justify-between sm:justify-end gap-6">

      {/* NAV */}
      <div className="hidden sm:flex items-center gap-6 select-none ml-auto shrink-0">
        {
          subscriptionService.hasFeature(
            FEATURES.MATRIX_SEARCH
          ) && (

            <span
              onClick={() => triggerNav('artists')}
              className={`${desktopBase} ${
                view === 'artists'
                  ? activeClass
                  : inactiveClass
              }`}
            >
              MATRIX
            </span>

          )
        }

       
        <span
          onClick={() => triggerNav('radar')}
          className={`${desktopBase} ${view === 'radar' ? activeClass : inactiveClass}`}
        >
          SUCHE
        </span>
        <span
          onClick={() => triggerNav('guestEvents')}
          className={`${desktopBase} ${view === 'guestEvents' ? activeClass : inactiveClass}`}
        >
          EVENTS
        </span>
        <span
          onClick={() => triggerNav('calendar')}
          className={`${desktopBase} ${
            view === 'calendar'
              ? activeClass
              : inactiveClass
          }`}
        >
          KALENDER
        </span>
        <span
          onClick={() => triggerNav('projects')}
          className={`${desktopBase} ${view === 'projects' ? activeClass : inactiveClass}`}
        >
          PROJEKTE
        </span>

{/* Freischaltung Arbeitsplatz erst wenn Feature fertig ist 

        <span
          onClick={() => {
            // Arbeitsplatz neutral öffnen: activeEvent zurücksetzen
            localStorage.removeItem('gigsda_active_event');
            triggerNav('workspace');
          }}
          className={`${desktopBase} ${view === 'workspace' ? activeClass : inactiveClass}`}
        >
          ARBEITSPLATZ
        </span>
*/}

        <span
          onClick={() => triggerNav('mediaLibrary')}
          className={`${desktopBase} ${view === 'mediaLibrary' ? activeClass : inactiveClass}`}
        >
          MEDIEN
        </span>

{/*  
        <span
          onClick={() => triggerNav('pricing')}
          className={`${desktopBase} ${
            view === 'pricing'
              ? activeClass
              : inactiveClass
          }`}
        >
          PREISE
        </span>
*/}

        <span
          onClick={() => triggerNav('features')}
          className={`${desktopBase} ${view === 'features' ? activeClass : inactiveClass}`}
        >
          FEATURES
        </span>
      </div>

      {/* RECHTS */}
      <div className="flex items-center gap-3 ml-auto">

        {/* ✅ AVATAR + BADGE FIX */}
        <div style={{ position: 'relative', display: 'inline-block' }}>

          <button
            onClick={() => triggerNav('userProfile')}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <img
              src={avatarUrl}
              alt="avatar"
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                border: '2px solid cyan',
                objectFit: 'cover'
              }}
            />
          </button>

          {/* 🔴 BADGE */}
          {notificationCount > 0 && (
            <span
              onClick={(e) => {
                e.stopPropagation();

                if (unreadChatCount > 0) {
                  localStorage.setItem(
                    'gigsda_chat_target_profile_id',
                    latestUnreadChatTarget?.channelId || 'all'
                  );
                  localStorage.setItem(
                    'gigsda_chat_target_scope',
                    latestUnreadChatTarget?.scope || 'event'
                  );
                  triggerNav('communitychat');
                  return;
                }

                triggerNav('projects');
                setTimeout(() => {
                  const el = document.getElementById('incoming-requests');

                  if (el) {
                    el.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start'
                    });

                    // 🔥 dein Neon Effekt
                    el.style.boxShadow = `
                      0 0 0 2px rgba(34,211,238,0.7),
                      0 0 12px rgba(34,211,238,0.6),
                      0 0 20px rgba(236,72,153,0.4)
                    `;

                    setTimeout(() => {
                      el.style.boxShadow = '';
                    }, 1200);
                  }
                }, 400);
              }}

              aria-label={`${notificationCount} ungelesene Nachrichten oder offene Anfragen`}
              title={unreadChatCount > 0 ? 'Ungelesene Chatnachrichten öffnen' : 'Offene Anfragen öffnen'}
              className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full animate-pulse cursor-pointer"
            >
              {notificationCount}
            </span>

          )}

        </div>

        {/* EXIT */}
        <button
          onClick={handleLogoutClick}
          className="px-3 py-1 text-xs border border-red-500 text-red-400 rounded hover:bg-red-500/10"
        >
          EXIT
        </button>

          {/* DIE VIER STRICHE (BURGER-BUTTON): Nur sichtbar auf Handys */}
          <button 
            type="button"
            onClick={() => setIsOpen(!isOpen)} 
            className="sm:hidden p-1.5 rounded-md bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-all cursor-pointer"
          >
            {isOpen ? <X size={14} /> : <Menu size={14} />}
          </button>
      </div>

    </div>
    {/* ── MOBILE DROP-DOWN (KLAPPT SAUBER UNTEREINANDER RECHTSBÜNDIG AUF) ── */}
      {isOpen && (
        <div className="sm:hidden w-full bg-slate-950 border-t border-slate-900 p-3 flex flex-col gap-1.5 animate-fadeIn">
        
          {
            subscriptionService.hasFeature(
              FEATURES.MATRIX_SEARCH
            ) && (

              <button
                onClick={() => triggerNav('artists')}
                className={`${mobileBase} ${
                  view === 'artists'
                    ? 'bg-purple-500/10 border-purple-500/40 text-purple-400 font-bold'
                    : 'text-slate-400 border-transparent'
                }`}
              >
                🔮 MATRIX
              </button>

          )
          }

          <button onClick={() => triggerNav('radar')} className={`${mobileBase} ${view === 'radar' ? "bg-purple-500/10 border-purple-500/40 text-purple-400 font-bold" : "text-slate-400 border-transparent"}`}>
            🗣 SUCHE
          </button>

          <button onClick={() => triggerNav('guestEvents')} className={`${mobileBase} ${view === 'guestEvents' ? "bg-purple-500/10 border-purple-500/40 text-purple-400 font-bold" : "text-slate-400 border-transparent"}`}>
            📅 EVENTS
          </button>

          <button
            onClick={() => triggerNav('calendar')}
            className={`${mobileBase} ${
              view === 'calendar'
                ? 'bg-purple-500/10 border-purple-500/40 text-purple-400 font-bold'
                : 'text-slate-400 border-transparent'
            }`}
          >
            📅 KALENDER
          </button>

          <button onClick={() => triggerNav('projects')} className={`${mobileBase} ${view === 'projects' ? "bg-purple-500/10 border-purple-500/40 text-purple-400 font-bold" : "text-slate-400 border-transparent"}`}>
            📁 PROJEKTE
          </button>

          <button 
            onClick={() => {
              // Arbeitsplatz neutral öffnen: activeEvent zurücksetzen
              localStorage.removeItem('gigsda_active_event');
              triggerNav('workspace');
            }}
            className={`${mobileBase} ${view === 'workspace' ? "bg-purple-500/10 border-purple-500/40 text-purple-400 font-bold" : "text-slate-400 border-transparent"}`}
          >
            🏢 ARBEITSPLATZ
          </button>

          <button
            onClick={() => triggerNav('mediaLibrary')}
            className={`${mobileBase} ${view === 'mediaLibrary' ? "bg-purple-500/10 border-purple-500/40 text-purple-400 font-bold" : "text-slate-400 border-transparent"}`}
          >
            🖼️ MEDIEN
          </button>
{/*  
          <button
            onClick={() => triggerNav('pricing')}
            className={`${mobileBase} ${
              view === 'pricing'
                ? "bg-purple-500/10 border-purple-500/40 text-purple-400 font-bold"
                : "text-slate-400 border-transparent"
            }`}
          >
            💎 PREISE
          </button>
*/}
          <button
            onClick={() => triggerNav('features')}
            className={`${mobileBase} ${
              view === 'features'
                ? "bg-purple-500/10 border-purple-500/40 text-purple-400 font-bold"
                : "text-slate-400 border-transparent"
            }`}
          >
            ✨ FEATURES
          </button>

        </div>
      )}
  </div>

  );
}
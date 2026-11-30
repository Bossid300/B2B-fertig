import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Hash,
  ShieldCheck,
  Sparkles,
  ArrowLeft,
  Users,
  Search,
  CheckCheck
} from 'lucide-react';

import { eventService } from './services/eventService';
import { getProfilesDb, saveMessage, getMessages } from './services/apiService';

export default function CommunityChat({
  onBack,
  progress,
  onNavigateToStep,
  isVisible = true,
  onUnreadChange
}) {
  const currentProfileId = localStorage.getItem('gigsda_profile_id');

  const [allProfiles, setAllProfiles] = useState([]);
  const [currentProfileData, setCurrentProfileData] = useState(null);
  const [chatHistory, setChatHistory] = useState([]);
  const [activeChannel, setActiveChannel] = useState('all'); // Fix: Startet im Haupt-Kanal statt 'USR-8717'
  const [message, setMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [unreadChannels, setUnreadChannels] = useState({});

  const messagesContainerRef = useRef(null);
  // Der Polling-Interval liest diese Werte, damit er nie mit veraltetem State arbeitet
  const knownMessagesRef = useRef({ eventId: null, ids: null });
  const activeChannelRef = useRef('all');
  const isVisibleRef = useRef(isVisible);
  const currentUserIdRef = useRef('');

  const currentUserId = currentProfileData?.id || '';
  currentUserIdRef.current = currentUserId;
  isVisibleRef.current = isVisible;
  const activeStub = JSON.parse(localStorage.getItem('gigsda_active_event') || 'null');
  const events = eventService.getEvents();
  const activeEvent = events.find((e) => e.id === activeStub?.id);

  // Auto-Scroll nach unten bei neuen Nachrichten
  const scrollToBottom = () => {
    const messagesContainer = messagesContainerRef.current;
    if (messagesContainer) {
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatHistory, activeChannel, isVisible]);

  // Kanal, dem eine Nachricht zugeordnet wird (bei Direktnachrichten der Gesprächspartner)
  const getConversationKey = (msg, userId) => {
    if (msg.channel === 'all') return 'all';
    if (msg.senderId === userId) return msg.channel;
    if (msg.channel === userId) return msg.senderId;
    return msg.channel;
  };

  const handleChannelChange = (channelId) => {
    activeChannelRef.current = channelId;
    setActiveChannel(channelId);

    setUnreadChannels((prev) => {
      if (!prev[channelId]) return prev;
      const copy = { ...prev };
      delete copy[channelId];
      return copy;
    });
  };

  useEffect(() => {
    if (!isVisible) return;
    setUnreadChannels((prev) => {
      if (!prev[activeChannel]) return prev;
      const copy = { ...prev };
      delete copy[activeChannel];
      return copy;
    });
  }, [isVisible, activeChannel]);

  const hasCommunicationNotifications = Object.keys(unreadChannels).length > 0;

  useEffect(() => {
    onUnreadChange?.(hasCommunicationNotifications);
  }, [hasCommunicationNotifications, onUnreadChange]);

  useEffect(() => () => onUnreadChange?.(false), [onUnreadChange]);

  const loadMessages = async () => {
    if (!activeEvent?.id) return;
    try {
      const result = await getMessages(activeEvent.id);
      const dbMessages = (result.messages || []).map((msg) => ({
        id: msg.id,
        senderId: msg.sender_profile_id,
        channel: msg.channel,
        text: msg.message_text,
        time: msg.created_at
      }));
      const userId = currentUserIdRef.current;
      if (userId) {
        const known = knownMessagesRef.current;
        if (known.eventId !== activeEvent.id || !known.ids) {
          // Erster Abruf für dieses Event: Verlauf zählt nicht als ungelesen
          knownMessagesRef.current = {
            eventId: activeEvent.id,
            ids: new Set(dbMessages.map((m) => m.id))
          };
          setUnreadChannels({});
        } else {
          const newUnread = {};
          dbMessages.forEach((msg) => {
            if (known.ids.has(msg.id)) return;
            known.ids.add(msg.id);
            if (msg.senderId === userId) return;
            const key = getConversationKey(msg, userId);
            const isViewing = isVisibleRef.current && key === activeChannelRef.current;
            if (!isViewing) newUnread[key] = true;
          });
          if (Object.keys(newUnread).length > 0) {
            setUnreadChannels((prev) => ({ ...prev, ...newUnread }));
          }
        }
      }
      setChatHistory(dbMessages);
    } catch (e) {
      console.error('CHAT LOAD DB FEHLER ❌', e);
    }
  };

  useEffect(() => {
    getProfilesDb()
      .then((profiles) => {
        const normalizedProfiles = profiles.map((profile) => {
          let profileData = {};
          try {
            profileData = profile.profile_json ? JSON.parse(profile.profile_json) : {};
          } catch (e) {
            console.error('COMMUNITYCHAT JSON FEHLER ❌', e);
          }
          return { ...profile, ...profileData };
        });

        setAllProfiles(normalizedProfiles);
        const found = normalizedProfiles.find((p) => p.id === currentProfileId);
        setCurrentProfileData(found || null);
      })
      .catch(console.error);
  }, [currentProfileId]);

  const hasAccess =
    activeEvent &&
    (activeEvent.ownerId === currentUserId || activeEvent.crewIds?.includes(currentUserId));

  // Teilnehmerliste für Sidebar
  const crewChannels = (() => {
    const members = (activeEvent?.crewIds || [])
      .map((id) => allProfiles.find((p) => p.id === id))
      .filter(Boolean);

    return [
      {
        id: 'all',
        name: 'Haupt-Kanal',
        role: 'Alle Crewmitglieder',
        isGroup: true,
        unread: false
      },
      ...members.map((m) => ({
        id: m.id,
        name: m.name,
        role: m.role || 'Crew',
        isGroup: false,
        unread: false
      }))
    ];
  })();

  const filteredChannels = crewChannels.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

  useEffect(() => {
    loadMessages();
  }, [activeEvent?.id]);

  useEffect(() => {
    const timer = setInterval(() => {
      loadMessages();
    }, 3000);
    return () => clearInterval(timer);
  }, [activeEvent?.id]);

  const currentChannelInfo =
    crewChannels.find((c) => c.id === activeChannel) || crewChannels[0];

  // Hilfsfunktion für Initialen & Rollenfarben
  const getInitials = (name = '') =>
    name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  const getRoleBadgeStyle = (role = '') => {
    const r = role.toLowerCase();
    if (r.includes('künstler')) return 'text-fuchsia-400 bg-fuchsia-500/10 border-fuchsia-500/20';
    if (r.includes('techniker')) return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    if (r.includes('location')) return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
    if (r.includes('veranstalter')) return 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20';
    return 'text-slate-400 bg-slate-800/60 border-slate-700/50';
  };

  const sendTextMessage = async (textToSend) => {
    if (!textToSend.trim() || !activeEvent) return;

    const tempMsg = {
      id: `TEMP-${Date.now()}`,
      senderId: currentUserId,
      channel: activeChannel,
      text: textToSend,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    // Optimistisches UI-Update
    setChatHistory((prev) => [...prev, tempMsg]);
    setMessage('');

    await saveMessage({
      id: `MSG-${Date.now()}`,
      eventId: activeEvent.id,
      senderProfileId: currentUserId,
      channel: activeChannel,
      messageText: textToSend
    });

    await loadMessages();

    // LocalStorage Backup
    const chats = JSON.parse(localStorage.getItem('gigsda_chats') || '[]');
    let eventChat = chats.find((c) => c.eventId === activeEvent.id);
    if (!eventChat) {
      eventChat = { eventId: activeEvent.id, messages: [] };
      chats.push(eventChat);
    }
    eventChat.messages.push({
      id: Date.now(),
      senderId: currentUserId,
      channel: activeChannel,
      text: textToSend,
      time: new Date().toLocaleTimeString().slice(0, 5)
    });
    localStorage.setItem('gigsda_chats', JSON.stringify(chats));

    // Intelligenter Gigsda-Dispatcher
    setTimeout(() => {
      const queryText = textToSend.toLowerCase();
      let botAnswer =
        'Verstanden. Ich habe das Protokoll aktualisiert. Benötigst du weitere Daten zur Pipeline?';

      if (queryText.includes('budget') || queryText.includes('geld') || queryText.includes('finanz')) {
        botAnswer =
          '📊 REAKTIVES BUDGET-CLEARING: Das verfügbare Budget beträgt aktuell 14.500,00 €. 8.320,00 € sind fest für Gagen gebunden.';
      } else if (
        queryText.includes('crew') ||
        queryText.includes('shortlist') ||
        queryText.includes('musiker')
      ) {
        botAnswer =
          "🚨 CREW-WARNUNG: Bei 'Winston Jud - Live & Unplugged' hakt es noch in Meilenstein 1. Es stehen noch 3 Zusagen aus.";
      } else if (
        queryText.includes('rider') ||
        queryText.includes('bühne') ||
        queryText.includes('tech')
      ) {
        botAnswer =
          "⚙️ RIDER-CHECKED: Die Bühnenanweisungen für das 'Stadtpark OpenAir Fest' wurden vom Künstler zu 100 % freigegeben.";
      } else if (queryText.includes('hallo') || queryText.includes('hi ') || queryText.includes('moin')) {
        botAnswer =
          '🛸 GIGSDA COCKPIT ACTIVE: Hallo Manager! Ich scanne die Event-Daten. Wonach suchst du? (Budgets, Crew, Rider...)';
      }

      const botMsg = {
        id: Date.now() + 1,
        senderId: 'BOT-DISPATCHER',
        channel: activeChannel,
        user: 'Gigsda Dispatcher',
        isBot: true,
        text: botAnswer,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setChatHistory((prev) => [...prev, botMsg]);
    }, 800);
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    sendTextMessage(message);
  };

  const filteredMessages = chatHistory.filter(
    (m) => getConversationKey(m, currentUserId) === activeChannel
  );

  if (!currentProfileData) {
    return (
      <div className="w-full p-12 text-center font-mono text-xs text-cyan-400 animate-pulse">
        // COMMUNITY CHAT PROFILE SYNC...
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="w-full p-12 text-center text-slate-400 bg-slate-950/60 border border-slate-800/80 rounded-2xl">
        <p className="text-base font-bold text-white">🔒 Zugriff verweigert</p>
        <p className="text-xs mt-1 text-slate-500">Du bist kein Teil dieses Projekts.</p>
      </div>
    );
  }

  return (
    <div className="w-full h-[calc(100vh-230px)] min-h-[560px] flex flex-col bg-[#080d17] border border-slate-800/80 rounded-2xl overflow-hidden shadow-2xl">
      
      {/* KOMPAKTER TOP-HEADER */}
      <div className="px-5 py-3.5 bg-[#0b111e] border-b border-slate-800/80 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-2 h-8 rounded-full bg-gradient-to-b from-cyan-400 to-blue-600" />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest">
                // Ebene 3b
              </span>
              <span className="text-slate-700">•</span>
              <span className="text-[10px] font-mono text-slate-400">
                {activeEvent?.title || 'Event-Workspace'}
              </span>
            </div>
            <h2 className="text-base font-bold text-white tracking-tight">
              Crew-Kommunikation & Absprachen
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 bg-slate-900/90 hover:bg-slate-800 border border-slate-700/70 text-slate-300 hover:text-white px-3.5 py-2 rounded-xl text-xs font-semibold transition-all"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-cyan-400" />
          Dashboard
        </button>
      </div>

      {/* HAUPTBEREICH: SIDEBAR & CHAT */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* LINKE SIDEBAR: KANÄLE & CREW */}
        <div className="w-72 lg:w-80 bg-[#070b14] border-r border-slate-800/80 flex flex-col shrink-0">
          {/* Suchleiste */}
          <div className="p-3 border-b border-slate-800/60">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Crew oder Rolle suchen..."
                className="w-full bg-slate-900/80 border border-slate-800 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
              />
            </div>
          </div>

          {/* Kanal-Liste */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
            <div className="px-2 pt-1 pb-1.5 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-500">
              <span>Kanäle & Direkt</span>
              <span>{crewChannels.length}</span>
            </div>

            {filteredChannels.map((channel) => {
              const isSelected = activeChannel === channel.id;
              const hasUnread = unreadChannels[channel.id];
              return (
                <button
                  key={channel.id}
                  type="button"
                  onClick={() => handleChannelChange(channel.id)}
                  className={`w-full text-left p-2.5 rounded-xl transition-all flex items-center gap-3 group relative ${
                    isSelected
                      ? 'bg-gradient-to-r from-cyan-500/15 to-blue-500/5 border border-cyan-500/40 text-white shadow-sm'
                      : 'border border-transparent text-slate-400 hover:bg-slate-900/70 hover:text-slate-200'
                  }`}
                >
                  {/* Aktiver Indikator-Balken links */}
                  {isSelected && (
                    <span className="absolute left-0 top-2.5 bottom-2.5 w-1 bg-cyan-400 rounded-r-full" />
                  )}

                  {/* Avatar oder Channel-Icon */}
                  {channel.isGroup ? (
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        isSelected
                          ? 'bg-cyan-500/20 border-cyan-400/40 text-cyan-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      <Hash className="w-4 h-4" />
                    </div>
                  ) : (
                    <div className="relative shrink-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold border ${
                          isSelected
                            ? 'bg-cyan-950 border-cyan-500/50 text-cyan-300'
                            : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        {getInitials(channel.name)}
                      </div>
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-[#070b14] absolute -bottom-0.5 -right-0.5" />
                    </div>
                  )}

                  {/* Name & Rolle */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold truncate">{channel.name}</span>
                      {hasUnread && (
                        <span className="w-3 h-3 rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.8)] animate-pulse shrink-0" />
                      )}
                    </div>
                    <span
                      className={`inline-block mt-1 text-[9px] font-mono px-1.5 py-0.5 rounded border truncate max-w-full ${getRoleBadgeStyle(
                        channel.role
                      )}`}
                    >
                      {channel.role}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* RECHTER BEREICH: AKTIVES CHATFENSTER */}
        <div className="flex-1 flex flex-col bg-[#0a101c] min-w-0">
          
          {/* Kanal-Subheader */}
          <div className="px-5 py-3 bg-[#0b1220]/90 border-b border-slate-800/70 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 font-bold text-xs">
                {currentChannelInfo?.isGroup ? (
                  <Users className="w-4 h-4" />
                ) : (
                  getInitials(currentChannelInfo?.name)
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">
                    {currentChannelInfo?.name || 'Kanal'}
                  </h3>
                  <span
                    className={`text-[9px] font-mono px-2 py-0.5 rounded-full border ${getRoleBadgeStyle(
                      currentChannelInfo?.role
                    )}`}
                  >
                    {currentChannelInfo?.role}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {currentChannelInfo?.isGroup
                    ? 'Projektweiter Broadcast an alle bestätigten Crewmitglieder'
                    : 'Direkte 1:1 Projektabsprache'}
                </p>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>E2E Event-Sync</span>
            </div>
          </div>

          {/* Nachrichten-Stream */}
          <div ref={messagesContainerRef} className="flex-1 p-5 overflow-y-auto space-y-4">
            {filteredMessages.length > 0 ? (
              filteredMessages.map((msg) => {
                const isMe = msg.senderId === currentUserId;
                const isBot = msg.isBot || msg.senderId === 'BOT-DISPATCHER';
                const senderProfile = allProfiles.find((p) => p.id === msg.senderId);
                const senderName = isMe
                  ? `${currentProfileData?.name || 'Du'} (Du)`
                  : senderProfile?.name || msg.user || 'Unbekannt';

                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 max-w-[80%] ${
                      isMe ? 'ml-auto flex-row-reverse' : 'mr-auto'
                    }`}
                  >
                    {/* Avatar neben Bubble */}
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-[10px] font-bold shrink-0 mt-1 border ${
                        isBot
                          ? 'bg-purple-500/20 border-purple-500/40 text-purple-300'
                          : isMe
                          ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                          : 'bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      {isBot ? <Sparkles className="w-3.5 h-3.5" /> : getInitials(senderName)}
                    </div>

                    {/* Nachrichten-Inhalt */}
                    <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 mb-1 px-1">
                        <span
                          className={`font-semibold ${
                            isBot
                              ? 'text-purple-400'
                              : isMe
                              ? 'text-cyan-400'
                              : 'text-slate-300'
                          }`}
                        >
                          {senderName}
                        </span>
                        <span>•</span>
                        <span className="font-mono">{msg.time}</span>
                      </div>

                      <div
                        className={`px-4 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap shadow-sm ${
                          isBot
                            ? 'bg-purple-950/40 border border-purple-500/30 text-purple-100 rounded-tl-sm'
                            : isMe
                            ? 'bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/40 text-cyan-50 rounded-tr-sm'
                            : 'bg-slate-900/90 border border-slate-800 text-slate-200 rounded-tl-sm'
                        }`}
                      >
                        {msg.text}
                      </div>

                      {isMe && (
                        <div className="flex items-center gap-1 text-[9px] text-cyan-500/70 mt-1 px-1">
                          <CheckCheck className="w-3 h-3" />
                          <span>Gesendet</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-cyan-400 mb-3 shadow-inner">
                  <Sparkles className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-slate-200">
                  Starte die Absprache in „{currentChannelInfo?.name}“
                </p>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  Alle Nachrichten werden direkt diesem Event zugeordnet. Nutze unten die
                  Schnellbefehle für Budget-, Crew- oder Rider-Checks.
                </p>
              </div>
            )}
          </div>

          {/* QUICK-ACTIONS & EINGABEZEILE */}
          <div className="p-3.5 bg-[#070b14] border-t border-slate-800/80 shrink-0 space-y-2.5">
            {/* Dispatcher Quick-Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <span className="text-[10px] font-mono text-slate-500 shrink-0">
                Dispatcher:
              </span>
              {[
                { label: '📊 Budget-Status', cmd: 'Wie steht das aktuelle Budget?' },
                { label: '🚨 Crew-Check', cmd: 'Gibt es offene Zusagen bei der Crew?' },
                { label: '⚙️ Rider-Freigabe', cmd: 'Ist der Tech-Rider schon freigegeben?' }
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => sendTextMessage(chip.cmd)}
                  className="text-[10px] font-mono bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-cyan-300 border border-slate-800 hover:border-cyan-500/40 px-2.5 py-1 rounded-lg transition-all shrink-0"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Input Form */}
            <form onSubmit={handleSendMessage} className="flex items-center gap-2.5">
              <input
                type="text"
                placeholder={`Nachricht an ${currentChannelInfo?.name || 'Kanal'} schreiben...`}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="flex-1 bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 transition-colors"
              />
              <button
                type="submit"
                disabled={!message.trim()}
                className="bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 disabled:hover:bg-cyan-500 text-slate-950 px-4 py-3 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all active:scale-95 shadow-lg shadow-cyan-500/15"
              >
                <span>Senden</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
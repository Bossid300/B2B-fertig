import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Play, Pause, Edit3, Check, Plus, Trash2,
  Disc, Music, Clock, Volume2, FileAudio, ExternalLink, Upload
} from 'lucide-react';
import { saveProfile, getProfilesDb } from '../services/apiService';
import {
  attachProfileAudioAsset,
  getMediaAssets,
  getProfileAudioUrl,
  uploadProfileAudio
} from '../services/mediaService';
import { getSavedAudioSourceType, getSpotifyEmbedUrl, getYouTubeEmbedUrl } from '../utils/audioSources';
import YouTubeAudioEmbed from './YouTubeAudioEmbed';

const AUDIO_TYPES = [
  'audio/mpeg',
  'audio/mp4',
  'audio/aac',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/flac',
  'audio/x-flac'
];
const MAX_AUDIO_SIZE = 100 * 1024 * 1024;
export default function ArtistAudioBox({ currentProfileId, isOwner }) {
  const [isEditing, setIsEditing] = useState(false);
  const [albums, setAlbums] = useState([]);
  const [profileData, setProfileData] = useState(null);
  const [audioAssets, setAudioAssets] = useState([]);
  const [isAudioChooserOpen, setAudioChooserOpen] = useState(false);
  const [audioChooserLoading, setAudioChooserLoading] = useState(false);
  const [audioChooserError, setAudioChooserError] = useState('');
  const [selectedAudioAssetId, setSelectedAudioAssetId] = useState('');
  const [targetAudioTrack, setTargetAudioTrack] = useState(null);
  const [isAudioUploading, setAudioUploading] = useState(false);
  const [isAudioSelecting, setAudioSelecting] = useState(false);
  const [playingTrack, setPlayingTrack] = useState({ albumIdx: null, trackIdx: null });
  const [currentTime, setCurrentTime] = useState(0);

  const audioRef = useRef(new Audio());
  const timerRef = useRef(null);
  const fadeRef = useRef(null);
  const audioFileInputRef = useRef(null);

  const canEdit = isOwner || currentProfileId === localStorage.getItem('gigsda_profile_id');

  const getTrackNameFromUrl = (url, fallback) => {
    if (!url) return '';
    try {
      const decodedUrl = decodeURIComponent(url);
      const filename = decodedUrl.substring(decodedUrl.lastIndexOf('/') + 1);
      const nameWithoutExt = filename.substring(0, filename.lastIndexOf('.')) || filename;
      return nameWithoutExt.replace(/[-_]/g, ' ');
    } catch {
      return fallback;
    }
  };

  useEffect(() => {
    getProfilesDb(currentProfileId)
      .then(profiles => {
        const found = profiles.find(p => p?.id === currentProfileId);
        if (!found) return;

        const currentProfile = found.profile_json
          ? JSON.parse(found.profile_json)
          : found;

        setProfileData(currentProfile);

        const loadedAlbums = [];
        let index = 1;

        while (
          index === 1 ||
          currentProfile[`album${index}_title`] !== undefined ||
          currentProfile[`album${index}_cover`] !== undefined
        ) {
          let t1_url = '', t2_url = '', t3_url = '', t4_url = '';
          let t1_name = '', t2_name = '', t3_name = '', t4_name = '';

          if (index === 1) {
            t1_url = currentProfile.audio1_url || '';
            t2_url = currentProfile.audio2_url || '';
            t3_url = currentProfile.audio3_url || '';
            t4_url = currentProfile.audio4_url || '';

            t1_name = currentProfile.audio1_name || getTrackNameFromUrl(t1_url, 'Hörbeispiel 1');
            t2_name = currentProfile.audio2_name || getTrackNameFromUrl(t2_url, 'Hörbeispiel 2');
            t3_name = currentProfile.audio3_name || getTrackNameFromUrl(t3_url, 'Hörbeispiel 3');
            t4_name = currentProfile.audio4_name || getTrackNameFromUrl(t4_url, 'Hörbeispiel 4');
          } else {
            t1_url = currentProfile[`album${index}_track1_url`] || '';
            t2_url = currentProfile[`album${index}_track2_url`] || '';
            t3_url = currentProfile[`album${index}_track3_url`] || '';
            t4_url = currentProfile[`album${index}_track4_url`] || '';

            t1_name = currentProfile[`album${index}_track1_name`] || getTrackNameFromUrl(t1_url, 'Track 1');
            t2_name = currentProfile[`album${index}_track2_name`] || getTrackNameFromUrl(t2_url, 'Track 2');
            t3_name = currentProfile[`album${index}_track3_name`] || getTrackNameFromUrl(t3_url, 'Track 3');
            t4_name = currentProfile[`album${index}_track4_name`] || getTrackNameFromUrl(t4_url, 'Track 4');
          }

          const trackUrls = [t1_url, t2_url, t3_url, t4_url];
          const trackSourceTypes = trackUrls.map((url, trackIndex) => {
            const typeKey = index === 1
              ? `audio${trackIndex + 1}_type`
              : `album${index}_track${trackIndex + 1}_type`;
            return getSavedAudioSourceType(currentProfile[typeKey], url);
          });

          loadedAlbums.push({
            index,
            title: currentProfile[`album${index}_title`] || (index === 1 ? 'Haupt Releases / Demos' : `Zusatz Album ${index}`),
            cover: currentProfile[`album${index}_cover`] || currentProfile.avatarMediaUrl || currentProfile.avatarUrl || '',
            limit: parseInt(currentProfile[`album${index}_limit`], 10) || 30,
            tracks: [
              { name: t1_name, url: t1_url, sourceType: trackSourceTypes[0] },
              { name: t2_name, url: t2_url, sourceType: trackSourceTypes[1] },
              { name: t3_name, url: t3_url, sourceType: trackSourceTypes[2] },
              { name: t4_name, url: t4_url, sourceType: trackSourceTypes[3] }
            ]
          });

          index++;
          if (index > 20) break;
        }

        setAlbums(loadedAlbums);
      })
      .catch(console.error);
  }, [currentProfileId, isEditing]);

  const startFadeOut = () => {
    fadeRef.current = setInterval(() => {
      if (audioRef.current) {
        const nextVol = audioRef.current.volume - 0.15;
        if (nextVol <= 0) {
          audioRef.current.volume = 0;
          stopAudio();
        } else {
          audioRef.current.volume = nextVol;
        }
      }
    }, 200);
  };

  const stopAudio = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (fadeRef.current) clearInterval(fadeRef.current);
    timerRef.current = null;
    fadeRef.current = null;

    audioRef.current.pause();
    setPlayingTrack({ albumIdx: null, trackIdx: null });
    setCurrentTime(0);
  };

  const handlePlayPause = (albumIdx, trackIdx, url) => {
    if (!url) return;

    if (playingTrack.albumIdx === albumIdx && playingTrack.trackIdx === trackIdx) {
      stopAudio();
      return;
    }

    stopAudio();

    const targetAlbum = albums.find(a => a.index === albumIdx);
    const timeLimit = targetAlbum ? targetAlbum.limit : 30;

    audioRef.current.src = url;
    audioRef.current.volume = 1.0;

    audioRef.current.play().then(() => {
      setPlayingTrack({ albumIdx, trackIdx });

      timerRef.current = setInterval(() => {
        const curTime = audioRef.current.currentTime;
        setCurrentTime(curTime);

        if (curTime >= timeLimit - 2 && !fadeRef.current) {
          startFadeOut();
        }

        if (curTime >= timeLimit) {
          stopAudio();
        }
      }, 100);
    }).catch(err => console.error('Audio-Playback abgebrochen:', err));
  };

  useEffect(() => {
    return () => stopAudio();
  }, []);

  const handleAlbumChange = (index, field, value) => {
    setAlbums(prev => prev.map(al => (al.index === index ? { ...al, [field]: value } : al)));
  };

  const handleTrackChange = (albumIndex, trackIndex, field, value) => {
    setAlbums(prev => prev.map(al => {
      if (al.index === albumIndex) {
        const newTracks = [...al.tracks];
        newTracks[trackIndex] = { ...newTracks[trackIndex], [field]: value };
        return { ...al, tracks: newTracks };
      }
      return al;
    }));
  };

  const openAudioChooser = async (albumIndex, trackIndex) => {
    setTargetAudioTrack({ albumIndex, trackIndex });
    setAudioAssets([]);
    setSelectedAudioAssetId('');
    setAudioChooserError('');
    setAudioChooserOpen(true);
    setAudioChooserLoading(true);

    try {
      setAudioAssets((await getMediaAssets()).filter(asset => asset.media_type === 'audio'));
    } catch (error) {
      console.error('Audiodateien konnten nicht geladen werden.', error);
      setAudioChooserError(error.message || 'Audiodateien konnten nicht geladen werden.');
    } finally {
      setAudioChooserLoading(false);
    }
  };

  const applyAudioAsset = (asset, url) => {
    if (!targetAudioTrack) return;
    const { albumIndex, trackIndex } = targetAudioTrack;
    const currentTrack = albums
      .find(album => album.index === albumIndex)
      ?.tracks[trackIndex];
    const filename = asset.original_filename || '';
    const defaultName = filename.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');

    handleTrackChange(albumIndex, trackIndex, 'url', url);
    handleTrackChange(albumIndex, trackIndex, 'sourceType', 'direct');
    if (!currentTrack?.name) {
      handleTrackChange(albumIndex, trackIndex, 'name', defaultName);
    }
    setAudioChooserOpen(false);
  };

  const handleAudioUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setAudioChooserError('');
    if ((file.type && !AUDIO_TYPES.includes(file.type)) || file.size < 1 || file.size > MAX_AUDIO_SIZE) {
      setAudioChooserError('Bitte eine Audiodatei (MP3, M4A, AAC, WAV, OGG oder FLAC) mit maximal 100 MB auswählen.');
      return;
    }

    setAudioUploading(true);
    try {
      const asset = await uploadProfileAudio(file);
      if (!asset?.id || asset.media_type !== 'audio' ||
          asset.audio_url !== getProfileAudioUrl(asset.id)) {
        throw new Error('Der Server hat keine gültige Audio-URL zurückgegeben.');
      }
      setAudioAssets(current => [
        asset,
        ...current.filter(existing => existing.id !== asset.id)
      ]);
      applyAudioAsset(asset, asset.audio_url);
    } catch (error) {
      console.error('Hörprobe konnte nicht hochgeladen werden.', error);
      setAudioChooserError(error.message || 'Hörprobe konnte nicht hochgeladen werden.');
    } finally {
      setAudioUploading(false);
    }
  };

  const handleAudioSelection = async () => {
    const asset = audioAssets.find(item => item.id === selectedAudioAssetId);
    if (!asset) return;

    setAudioChooserError('');
    setAudioSelecting(true);
    try {
      const result = await attachProfileAudioAsset(asset.id);
      const audioUrl = getProfileAudioUrl(asset.id);
      if (!result.success || result.audio_url !== audioUrl) {
        throw new Error('Die ausgewählte Audiodatei konnte nicht zugeordnet werden.');
      }
      applyAudioAsset(asset, audioUrl);
    } catch (error) {
      console.error('Audiodatei konnte nicht zugeordnet werden.', error);
      setAudioChooserError(error.message || 'Audiodatei konnte nicht zugeordnet werden.');
    } finally {
      setAudioSelecting(false);
    }
  };

  const handleAddAlbum = () => {
    const nextIndex = albums.length > 0 ? Math.max(...albums.map(a => a.index)) + 1 : 1;
    setAlbums([...albums, {
      index: nextIndex,
      title: `Zusatz Release ${nextIndex}`,
      cover: '',
      limit: 30,
      tracks: [
        { name: '', url: '', sourceType: 'direct' },
        { name: '', url: '', sourceType: 'direct' },
        { name: '', url: '', sourceType: 'direct' },
        { name: '', url: '', sourceType: 'direct' }
      ]
    }]);
  };

  const handleRemoveAlbum = (indexToRemove) => {
    if (window.confirm('Möchtest du dieses Album und alle Verlinkungen löschen?')) {
      stopAudio();
      setAlbums(albums.filter(al => al.index !== indexToRemove));
    }
  };

  const handleSave = async () => {
    if (!currentProfileId) return;

    const updatedProfile = { ...profileData };

    Object.keys(updatedProfile).forEach(key => {
      if (key.startsWith('album') && (key.includes('_title') || key.includes('_cover') || key.includes('_limit') || key.includes('_track'))) {
        delete updatedProfile[key];
      }
    });

    albums.forEach((album) => {
      const i = album.index;
      updatedProfile[`album${i}_title`] = album.title;
      updatedProfile[`album${i}_cover`] = album.cover;
      updatedProfile[`album${i}_limit`] = album.limit;

      album.tracks.forEach((track, trackIndex) => {
        const typeKey = i === 1
          ? `audio${trackIndex + 1}_type`
          : `album${i}_track${trackIndex + 1}_type`;
        updatedProfile[typeKey] = track.sourceType || 'direct';
      });

      if (i === 1) {
        updatedProfile.audio1_url = album.tracks[0].url;
        updatedProfile.audio2_url = album.tracks[1].url;
        updatedProfile.audio3_url = album.tracks[2].url;
        updatedProfile.audio4_url = album.tracks[3].url;

        updatedProfile.audio1_name = album.tracks[0].name;
        updatedProfile.audio2_name = album.tracks[1].name;
        updatedProfile.audio3_name = album.tracks[2].name;
        updatedProfile.audio4_name = album.tracks[3].name;
      } else {
        updatedProfile[`album${i}_track1_name`] = album.tracks[0].name;
        updatedProfile[`album${i}_track1_url`] = album.tracks[0].url;
        updatedProfile[`album${i}_track2_name`] = album.tracks[1].name;
        updatedProfile[`album${i}_track2_url`] = album.tracks[1].url;
        updatedProfile[`album${i}_track3_name`] = album.tracks[2].name;
        updatedProfile[`album${i}_track3_url`] = album.tracks[2].url;
        updatedProfile[`album${i}_track4_name`] = album.tracks[3].name;
        updatedProfile[`album${i}_track4_url`] = album.tracks[3].url;
      }
    });

    const saveProfileId = updatedProfile.id || updatedProfile.profileId || currentProfileId;

    await saveProfile({
      profileId: saveProfileId,
      profile: updatedProfile
    });

    setIsEditing(false);
  };

  return (
    <div className="w-full mx-auto bg-slate-950 border border-slate-900 p-6 rounded-3xl shadow-xl font-mono text-white select-none mt-4">      {/* OBERER CYAN-FARBBALKEN */}
      
      <div className="p-4 sm:p-5">
        
        {/* HEADER */}
        <div className="mb-4 flex flex-col justify-between gap-3 border-b border-slate-800/80 pb-3 sm:flex-row sm:items-center">
          
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-400">
              // DISCOGRAPHY &amp; AUDIO SHOWCASE
            </span>
            <h2 className="mt-0.5 text-sm font-black uppercase tracking-tight text-white">
              Releases &amp; Showcase Hörbeispiele
            </h2>
          </div>

          {canEdit && (
            isEditing ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddAlbum}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-200 transition hover:border-cyan-400/60 hover:text-white"
                >
                  <Plus size={12} className="text-cyan-400" /> Album
                </button>
                <button
                  type="button"
                  data-profile-action="cancel"
                  onClick={() => setIsEditing(false)}
                  className="cursor-pointer rounded-lg border border-slate-800 bg-[#030816] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 transition hover:border-slate-700 hover:text-white"
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  data-profile-action="save"
                  onClick={handleSave}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-200 transition hover:border-cyan-400 hover:bg-cyan-500/25 hover:text-white"
                >
                  <Check size={12} /> Speichern
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-profile-edit-trigger
                onClick={() => setIsEditing(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-200 transition hover:border-cyan-400 hover:bg-cyan-500/25 hover:text-white"
              >
                <Edit3 size={12} /> Bearbeiten
              </button>
            )
          )}
        </div>

        {/* ALBEN */}
        <div className="space-y-4 divide-y divide-slate-800/70">
          {albums.map((album) => (
            <div
              key={album.index}
              className="relative flex flex-col items-start gap-4 pt-4 first:pt-0 md:flex-row md:items-center"
            >
              {isEditing && album.index > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveAlbum(album.index)}
                  aria-label="Album löschen"
                  className="absolute right-0 top-3 z-10 cursor-pointer rounded-lg border border-rose-500/35 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/20"
                >
                  <Trash2 size={12} />
                </button>
              )}

              {/* LINKE SPALTE: COVER & SNIPPET-LIMIT */}
              <div className="mx-auto flex w-36 shrink-0 flex-col gap-2 md:mx-0">
                <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-slate-400">
                  <Disc size={10} className="text-cyan-400" /> Release Cover
                </span>

                <div className="relative h-36 w-36 overflow-hidden rounded-lg border border-slate-800/90 bg-[#030816]">
                  {album.cover ? (
                    <img
                      src={album.cover}
                      alt={album.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center text-center">
                      <Disc size={22} className="mb-1 text-slate-600" />
                      <span className="text-[10px] text-slate-500">Kein Cover</span>
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={album.title}
                      placeholder="Albumtitel"
                      onChange={(e) => handleAlbumChange(album.index, 'title', e.target.value)}
                      className="w-full rounded-lg border border-slate-800 bg-[#030816] px-2.5 py-1 text-[11px] text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={album.cover}
                      placeholder="Cover URL"
                      onChange={(e) => handleAlbumChange(album.index, 'cover', e.target.value)}
                      className="w-full rounded-lg border border-slate-800 bg-[#030816] px-2.5 py-1 text-[10px] text-slate-300 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                    />
                    <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#030816] px-2 py-1 text-[10px]">
                      <span className="flex items-center gap-1 text-slate-400">
                        <Clock size={10} className="text-cyan-400" /> Limit:
                      </span>
                      <div className="flex rounded bg-slate-900 p-0.5 border border-slate-800">
                        {[30, 45].map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => handleAlbumChange(album.index, 'limit', sec)}
                            className={`cursor-pointer rounded px-1.5 py-0.5 text-[9px] font-bold transition ${
                              album.limit === sec
                                ? 'bg-cyan-400 text-slate-950'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center md:text-left">
                    <h3 className="truncate text-xs font-bold uppercase tracking-wide text-white">
                      {album.title}
                    </h3>
                    <span className="mt-1 inline-flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-cyan-300">
                      <Clock size={9} /> Snippet: {album.limit}s
                    </span>
                  </div>
                )}
              </div>

              {/* RECHTE SPALTE: TRACKLISTE */}
              <div className="w-full flex-1 space-y-1.5">
                <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-slate-400">
                  <Music size={10} className="text-cyan-400" /> Audio-Showcase Tracks (Max. 4)
                </span>

                <div className="space-y-1.5">
                  {album.tracks.map((track, trackIdx) => {
                    const isCurrent = playingTrack.albumIdx === album.index && playingTrack.trackIdx === trackIdx;
                    const progressPct = isCurrent ? Math.min(100, (currentTime / album.limit) * 100) : 0;
                    const sourceType = getSavedAudioSourceType(track.sourceType, track.url);
                    const spotifyEmbedUrl = sourceType === 'spotify'
                      ? getSpotifyEmbedUrl(track.url)
                      : null;
                    const youtubeEmbedUrl = sourceType === 'youtube'
                      ? getYouTubeEmbedUrl(track.url)
                      : null;
                    const isSpotifyTrack = sourceType === 'spotify';
                    const isYouTubeTrack = sourceType === 'youtube';
                    const hasPlayableAudio = Boolean(track.url) && !getSpotifyEmbedUrl(track.url) && !getYouTubeEmbedUrl(track.url);

                    return (
                      <div
                        key={trackIdx}
                        className={`rounded-lg border px-3 py-2 transition-all ${
                          isSpotifyTrack || isYouTubeTrack
                            ? 'flex flex-col items-stretch gap-2'
                            : 'flex flex-col justify-between gap-2 sm:flex-row sm:items-center'
                        } ${
                          isCurrent
                            ? 'border-cyan-400/60 bg-cyan-500/10'
                            : hasPlayableAudio
                              ? 'border-slate-800/90 bg-[#030816] hover:border-slate-700'
                              : 'border-slate-800/60 bg-[#030816]/60'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          {isEditing ? (
                            <span className="w-4 shrink-0 text-[10px] font-bold text-slate-500">
                              {trackIdx + 1}.
                            </span>
                          ) : isSpotifyTrack || isYouTubeTrack ? (
                            <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${isSpotifyTrack ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-red-500/30 bg-red-500/10 text-red-300'}`}>
                              {isSpotifyTrack ? 'Spotify' : 'YouTube'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!hasPlayableAudio}
                              onClick={() => handlePlayPause(album.index, trackIdx, track.url)}
                              aria-label={isCurrent ? 'Pause' : 'Abspielen'}
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                                !hasPlayableAudio
                                  ? 'cursor-not-allowed border-slate-800/70 bg-slate-900/50 text-slate-600'
                                  : isCurrent
                                    ? 'cursor-pointer border-cyan-400 bg-cyan-400 text-slate-950'
                                    : 'cursor-pointer border-cyan-500/35 bg-cyan-500/10 text-cyan-300 hover:border-cyan-400 hover:bg-cyan-500/20 hover:text-white'
                              }`}
                            >
                              {isCurrent
                                ? <Pause size={11} fill="currentColor" />
                                : <Play size={11} className="ml-0.5" fill="currentColor" />}
                            </button>
                          )}

                          <div className="min-w-0 flex-1">
                            {isEditing ? (
                              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                <select
                                  value={sourceType}
                                  onChange={(e) => handleTrackChange(album.index, trackIdx, 'sourceType', e.target.value)}
                                  className="col-span-full w-full rounded-lg border border-slate-800 bg-[#081120] px-2.5 py-1 text-[11px] text-slate-200 focus:border-cyan-400 focus:outline-none"
                                  aria-label={`Quelle für Hörprobe ${trackIdx + 1}`}
                                >
                                  <option value="direct">Direktlink / Audiodatei</option>
                                  <option value="spotify">Spotify-Link</option>
                                  <option value="youtube">YouTube-Link</option>
                                </select>
                                <input
                                  type="text"
                                  value={track.name}
                                  placeholder="Musik- / Tracktitel"
                                  onChange={(e) => handleTrackChange(album.index, trackIdx, 'name', e.target.value)}
                                  className="w-full rounded-lg border border-slate-800 bg-[#081120] px-2.5 py-1 text-[11px] text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                                />
                                <input
                                  type="url"
                                  value={track.url}
                                  placeholder={isSpotifyTrack ? 'https://open.spotify.com/track/…' : isYouTubeTrack ? 'https://www.youtube.com/watch?v=…' : 'Direkter Audio-Link (.mp3)'}
                                  onChange={(e) => handleTrackChange(album.index, trackIdx, 'url', e.target.value)}
                                  className="w-full rounded-lg border border-slate-800 bg-[#081120] px-2.5 py-1 text-[11px] text-slate-300 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                                />
                                {sourceType === 'spotify' ? (
                                  track.url && !spotifyEmbedUrl && (
                                    <span className="col-span-full text-[10px] text-rose-400">
                                      Bitte einen Spotify-Link zu Track, Album oder Playlist eingeben.
                                    </span>
                                  )
                                ) : isYouTubeTrack ? (
                                  track.url && !youtubeEmbedUrl && (
                                    <span className="col-span-full text-[10px] text-rose-400">
                                      Bitte einen gültigen YouTube-Videolink eingeben.
                                    </span>
                                  )
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openAudioChooser(album.index, trackIdx)}
                                    className="col-span-full inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-300 transition hover:border-cyan-400 hover:bg-cyan-500/20"
                                  >
                                    <FileAudio size={12} /> Medien auswählen oder hochladen
                                  </button>
                                )}
                              </div>
                            ) : (
                              <div>
                                <h4 className={`truncate text-xs font-bold tracking-wide ${
                                  isCurrent
                                    ? 'text-cyan-300'
                                    : hasPlayableAudio
                                      ? 'text-white'
                                      : 'text-slate-500'
                                }`}>
                                  {track.name || `Hörbeispiel ${trackIdx + 1}`}
                                </h4>

                                {isCurrent && (
                                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-900">
                                    <div
                                      className="h-full bg-cyan-400 transition-all duration-100"
                                      style={{ width: `${progressPct}%` }}
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {!isEditing && !isSpotifyTrack && !isYouTubeTrack && (
                          <div className="flex shrink-0 items-center justify-end gap-2 text-[10px] font-bold uppercase tracking-wider">
                            {track.url ? (
                              getSpotifyEmbedUrl(track.url) ? (
                                <span className="text-rose-400">Quelle auf Spotify stellen</span>
                              ) : isCurrent ? (
                                <span className="inline-flex items-center gap-1 text-cyan-300">
                                  <Volume2 size={11} /> {Math.floor(currentTime)}s / {album.limit}s
                                </span>
                              ) : (
                                <span className="rounded border border-cyan-500/25 bg-cyan-500/10 px-2 py-0.5 text-cyan-300">
                                  Ready ({album.limit}s)
                                </span>
                              )
                            ) : (
                              <span className="text-slate-600">Kein Audio</span>
                            )}
                          </div>
                        )}

                        {isSpotifyTrack && (
                          spotifyEmbedUrl ? (
                            <>
                              <iframe
                                title={`${track.name || 'Spotify-Hörprobe'} auf Spotify`}
                                src={spotifyEmbedUrl}
                                width="100%"
                                height={/\/embed\/(track|episode)\//.test(spotifyEmbedUrl) ? 152 : 352}
                                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                                loading="lazy"
                                className="w-full rounded-lg border-0"
                              />
                              {track.url && (
                                <a
                                  href={track.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 self-end text-[10px] font-bold uppercase tracking-wider text-emerald-400 hover:text-emerald-300"
                                >
                                  <span>Auf Spotify öffnen</span>
                                  <ExternalLink size={11} />
                                </a>
                              )}
                            </>
                          ) : (
                            <span className="text-[11px] text-rose-400">
                              Ungültiger Spotify-Link.
                            </span>
                          )
                        )}
                        {isYouTubeTrack && track.url && (
                          youtubeEmbedUrl ? (
                            <YouTubeAudioEmbed key={youtubeEmbedUrl} embedUrl={youtubeEmbedUrl} name={track.name} />
                          ) : (
                            <span className="text-[11px] text-rose-400">Ungültiger YouTube-Videolink.</span>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AUDIO-AUSWAHL / UPLOAD MODAL */}
      {isAudioChooserOpen && createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center overflow-y-auto bg-black/80 p-4 font-mono text-white backdrop-blur-xs">
          <div role="dialog" aria-modal="true" aria-labelledby="audio-chooser-title" className="max-h-full w-full max-w-md overflow-y-auto rounded-xl border border-slate-800 bg-[#081120] shadow-2xl">
            <div className="h-[3px] w-full bg-gradient-to-r from-cyan-400 via-cyan-300 to-sky-500" />
            <div className="p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between border-b border-slate-800/80 pb-2.5">
                <h3 id="audio-chooser-title" className="text-xs font-black uppercase tracking-wider text-white">
                  Hörprobe wählen oder hochladen
                </h3>
                <button
                  type="button"
                  onClick={() => setAudioChooserOpen(false)}
                  className="cursor-pointer text-sm text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <input
                ref={audioFileInputRef}
                type="file"
                accept={AUDIO_TYPES.join(',')}
                onChange={handleAudioUpload}
                className="hidden"
              />

              <button
                type="button"
                disabled={isAudioUploading}
                onClick={() => audioFileInputRef.current?.click()}
                className="mb-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-bold uppercase tracking-wider text-cyan-200 transition hover:border-cyan-400 hover:bg-cyan-500/25 disabled:opacity-50"
              >
                <Upload size={13} />
                {isAudioUploading ? 'Wird hochgeladen…' : 'Neue Audiodatei hochladen'}
              </button>

              {audioChooserLoading ? (
                <p className="py-4 text-center text-xs text-slate-400">Lade Audiodateien…</p>
              ) : audioAssets.length > 0 ? (
                <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {audioAssets.map(asset => (
                    <label
                      key={asset.id}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition ${
                        selectedAudioAssetId === asset.id
                          ? 'border-cyan-400 bg-cyan-500/15 text-white'
                          : 'border-slate-800 bg-[#030816] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="audioAsset"
                        value={asset.id}
                        checked={selectedAudioAssetId === asset.id}
                        onChange={() => setSelectedAudioAssetId(asset.id)}
                        className="accent-cyan-400"
                      />
                      <span className="truncate">{asset.original_filename || asset.id}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="py-3 text-center text-xs text-slate-500">
                  Noch keine Audiodateien in deinen Medien vorhanden.
                </p>
              )}

              {audioChooserError && (
                <p className="mt-3 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {audioChooserError}
                </p>
              )}

              <div className="mt-4 flex justify-end gap-2 border-t border-slate-800/80 pt-3">
                <button
                  type="button"
                  onClick={() => setAudioChooserOpen(false)}
                  className="cursor-pointer rounded-lg border border-slate-800 bg-[#030816] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-white"
                >
                  Schließen
                </button>
                <button
                  type="button"
                  disabled={!selectedAudioAssetId || isAudioSelecting}
                  onClick={handleAudioSelection}
                  className="cursor-pointer rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-cyan-200 transition hover:border-cyan-400 hover:bg-cyan-500/25 disabled:opacity-40"
                >
                  {isAudioSelecting ? 'Zuordnen…' : 'Übernehmen'}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
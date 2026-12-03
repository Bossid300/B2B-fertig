import { useState } from 'react';

const playlist = [
  { type: 'video', title: 'GIGSDA in deiner Region', src: '/videos/gigsda_video_in_deiner_region.mp4' },
  { type: 'video', title: 'Event Promo Tanzarena', src: '/videos/promo_tanzarena_11_12_2026.mp4' },
  { type: 'video', title: 'Event Promo Deadly Insects', src: '/videos/promo_deadly_insects_22_jan_2027.mp4' },
  { type: 'video', title: 'Stahlhammer', src: '/videos/gigsda_video_stahlhammer.mp4' },
];

export default function LandingVideoPanel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [videoError, setVideoError] = useState(false);
  const activeVideo = playlist[activeIndex];

  const selectVideo = (index) => {
    setVideoError(false);
    setActiveIndex(index);
  };

  return (
    <div className="w-full md:w-5/12 aspect-video md:aspect-auto md:h-64 p-[2px] bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 rounded-2xl shadow-[0_0_20px_rgba(6,182,212,0.15)] relative overflow-hidden">
      <div className="relative w-full h-full rounded-[14px] overflow-hidden bg-[#0b0f19]">
        <video
          src={activeVideo.src}
          autoPlay
          muted={muted}
          loop={playlist.length === 1}
          playsInline
          onEnded={() => selectVideo((activeIndex + 1) % playlist.length)}
          onError={(event) => {
            console.error('Video konnte nicht geladen werden:', activeVideo.src, event.currentTarget.error);
            setVideoError(true);
          }}
          className="w-full h-full object-cover"
          aria-label={activeVideo.title}
        />

        {videoError && (
          <p role="alert" className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-slate-300 bg-slate-950/80">
            Das Video konnte nicht geladen werden.
          </p>
        )}

        <button
          type="button"
          onClick={() => setMuted((previous) => !previous)}
          aria-label={muted ? 'Ton einschalten' : 'Ton ausschalten'}
          aria-pressed={!muted}
          className="absolute top-3 right-3 px-2 py-1 rounded-lg bg-black/40 border border-cyan-500/30 text-cyan-400 text-[10px] font-mono uppercase hover:bg-cyan-500/10"
        >
          {muted ? '🔇 Ton' : '🔊 Ton'}
        </button>

        {playlist.length > 1 && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1 rounded-full bg-black/60 py-2">
            {playlist.map((video, index) => (
              <button
                key={video.src}
                type="button"
                onClick={() => selectVideo(index)}
                aria-label={`Video ${index + 1}: ${video.title}`}
                aria-current={index === activeIndex ? 'true' : undefined}
                className="flex h-8 w-8 items-center justify-center cursor-pointer"
              >
                <span className={`h-2 w-2 rounded-full ${index === activeIndex ? 'bg-cyan-400' : 'bg-slate-400'}`} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

import { useState } from 'react';

export default function YouTubeAudioEmbed({ embedUrl, name }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const videoUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(embedUrl.split('/').pop())}`;

  return (
    <div className="space-y-2">
      {isLoaded ? (
        <iframe
          title={`${name || 'Hörprobe'} auf YouTube`}
          src={embedUrl}
          className="aspect-video w-full rounded-lg border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      ) : (
        <div className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs text-slate-300">
          <p>Beim Laden des Videos wird eine Verbindung zu YouTube hergestellt und Daten werden an YouTube übertragen.</p>
          <button
            type="button"
            onClick={() => setIsLoaded(true)}
            className="mt-2 rounded-lg border border-red-500/40 px-3 py-1.5 font-bold text-red-300 hover:bg-red-500/10"
          >
            YouTube-Video laden
          </button>
        </div>
      )}
      <p className="text-[10px] text-slate-400">Das Snippet-Limit gilt nicht für YouTube-Videos.</p>
      <a
        href={videoUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block text-right text-xs text-red-300 hover:text-red-200"
      >
        Auf YouTube öffnen
      </a>
    </div>
  );
}

import { useId, useState } from 'react';
import { Share2 } from 'lucide-react';

/**
 * @param {string} path
 * @param {string} title
 */
export function useShareLink(path, title) {
  const [fallback, setFallback] = useState(null);
  const [message, setMessage] = useState('');
  const showLink = fallback?.path === path;

  const getUrl = () => new URL(path, window.location.origin).href;

  async function share() {
    setMessage('');
    const url = getUrl();
    if (!navigator.share) {
      setFallback({ path, url });
      return;
    }

    try {
      await navigator.share({ title, url });
      setFallback(null);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      console.error('Teilen fehlgeschlagen:', error);
      setFallback({ path, url });
      setMessage('Teilen nicht möglich. Du kannst den Link unten kopieren.');
    }
  }

  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Zwischenablage nicht verfügbar');
      await navigator.clipboard.writeText(getUrl());
      setMessage('Link kopiert.');
    } catch (error) {
      console.error('Link konnte nicht kopiert werden:', error);
      setMessage('Kopieren nicht möglich. Bitte den Link markieren und kopieren.');
    }
  }

  return { showLink, url: showLink ? fallback.url : '', message, share, copy, close: () => setFallback(null) };
}

export default function ShareButton({ path, title, className, placement = 'bottom' }) {
  const inputId = useId();
  const { showLink, url, message, share, copy, close } = useShareLink(path, title);

  return (
    <span className="relative inline-flex">
      <button type="button" onClick={share} className={className}>
        <Share2 aria-hidden="true" size={14} /> Teilen
      </button>
      {showLink && (
        <span className={`fixed bottom-4 left-4 right-4 z-50 rounded-lg border border-slate-700 bg-slate-950 p-3 text-left text-slate-200 shadow-xl sm:absolute sm:left-auto sm:right-0 sm:w-72 ${placement === 'top' ? 'sm:bottom-full sm:mb-2' : 'sm:bottom-auto sm:top-full sm:mt-2'}`}>
          <span className="flex items-center justify-between gap-2">
            <label htmlFor={inputId} className="block text-xs font-bold">Link zum Teilen</label>
            <button type="button" onClick={close} aria-label="Teilen schließen" className="text-sm text-slate-400 hover:text-white">✕</button>
          </span>
          <input id={inputId} readOnly value={url} onFocus={(event) => event.currentTarget.select()} className="mt-2 w-full rounded border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-white" />
          <button type="button" onClick={copy} className="mt-2 rounded border border-cyan-500/40 px-3 py-1.5 text-xs font-bold text-cyan-300 hover:bg-cyan-500/15">Link kopieren</button>
          {message && <span role="status" className="mt-2 block text-xs text-slate-300">{message}</span>}
        </span>
      )}
    </span>
  );
}

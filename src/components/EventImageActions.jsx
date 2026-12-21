import { useEffect, useRef, useState } from 'react';

export default function EventImageActions({ banner, flyer, ticket, className = '', buttonClassName = '', onDialogChange }) {
  const [selected, setSelected] = useState(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!selected) return undefined;
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, [selected]);

  const openImage = (src, label) => {
    setSelected({ src, label });
    onDialogChange?.(true);
  };
  const closeImage = () => {
    setSelected(null);
    onDialogChange?.(false);
  };
  const hasBanner = typeof banner === 'string' && banner.trim() !== '';
  const hasFlyer = typeof flyer === 'string' && flyer.trim() !== '';
  const hasTicket = typeof ticket === 'string' && ticket.trim() !== '';

  if (!hasBanner && !hasFlyer && !hasTicket && !selected) return null;

  return (
    <>
      {(hasBanner || hasFlyer || hasTicket) && (
        <div className={className}>
          {hasBanner && <button type="button" className={buttonClassName} onClick={() => openImage(banner, 'Eventbanner')}>Banner ansehen</button>}
          {hasFlyer && <button type="button" className={buttonClassName} onClick={() => openImage(flyer, 'Eventflyer')}>Flyer ansehen</button>}
          {hasTicket && <button type="button" className={buttonClassName} onClick={() => openImage(ticket, 'Vorverkaufsticket')}>Ticket ansehen</button>}
        </div>
      )}
      {selected && (
        <dialog
          ref={dialogRef}
          aria-label={selected.label}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              closeImage();
            }
          }}
          onCancel={(event) => {
            event.preventDefault();
            closeImage();
          }}
          className="m-auto max-h-[92vh] w-[calc(100%-2rem)] max-w-6xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-4 text-white shadow-2xl backdrop:bg-black/85"
        >
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold">{selected.label}</h2>
            <button type="button" onClick={closeImage} aria-label={`${selected.label} schließen`} className="rounded-lg border border-slate-700 px-3 py-1 text-slate-300 hover:border-white hover:text-white">✕</button>
          </div>
          <img src={selected.src} alt={selected.label} className="mx-auto block h-auto max-h-[calc(92vh-6rem)] w-full object-contain" />
        </dialog>
      )}
    </>
  );
}

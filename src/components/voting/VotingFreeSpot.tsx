import { Mic2 } from 'lucide-react';
import { useState, type DragEventHandler } from 'react';

type Props = {
  name?: string;
  status?: string;
  active?: boolean;
  onSelect?: () => void;
  onRemove?: () => void;
  onDragOver?: DragEventHandler<HTMLElement>;
  onDrop?: DragEventHandler<HTMLElement>;
};

export default function VotingFreeSpot({ name, status = 'Einladung ausstehend', active, onSelect, onRemove, onDragOver, onDrop }: Props) {
  const [draggingOver, setDraggingOver] = useState(false);
  const className = `flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center ${
    active || draggingOver ? 'border-cyan-400 bg-cyan-950/60 ring-2 ring-cyan-400/40' : 'border-slate-700 bg-[#081120]'
  }`;
  const content = (
    <>
      <span className="flex h-16 w-16 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-500">
        <Mic2 className="h-7 w-7" />
      </span>
      <h3 className="mt-4 font-mono text-sm font-bold uppercase tracking-wider text-slate-400">
        {name || 'Nächster Free Spot?'}
      </h3>
      {name && <span className="mt-2 text-sm text-cyan-300">{status}</span>}
      {onSelect && <span className="mt-2 text-sm text-slate-400">{active ? 'Hier klicken oder Profil ablegen' : 'Profil auswählen oder hier ablegen'}</span>}
    </>
  );
  if (onSelect) {
    return (
      <button
        type="button"
        className={`${className} w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400`}
        aria-label="Freien Kandidaten-Slot auswählen"
        onClick={onSelect}
        onDragEnter={(event) => {
          if (Array.from(event.dataTransfer.types).includes('application/x-gigsda-workspace')) setDraggingOver(true);
        }}
        onDragLeave={(event) => {
          if (!event.relatedTarget || !event.currentTarget.contains(event.relatedTarget as Node)) setDraggingOver(false);
        }}
        onDragOver={onDragOver}
        onDrop={(event) => {
          setDraggingOver(false);
          onDrop?.(event);
        }}
      >
        {content}
      </button>
    );
  }
  return (
    <article className={className}>
      {content}
      {onRemove && (
        <button type="button" onClick={onRemove} className="mt-3 text-sm text-cyan-200 underline">
          Auswahl entfernen
        </button>
      )}
    </article>
  );
}

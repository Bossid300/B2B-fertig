import { useEffect, useState } from 'react';

type CountdownProps = {
  target: string;
  compact?: boolean;
};

function getTimeUnits(target: string, now: number) {
  const secondsLeft = Math.max(0, Math.floor((Date.parse(target) - now) / 1000));

  return [
    { value: Math.floor(secondsLeft / 86400), label: 'Tage' },
    { value: Math.floor(secondsLeft / 3600) % 24, label: 'Std' },
    { value: Math.floor(secondsLeft / 60) % 60, label: 'Min' },
    { value: secondsLeft % 60, label: 'Sek' },
  ];
}

export default function Countdown({ target, compact = false }: CountdownProps) {
  const [now, setNow] = useState(() => Date.now());
  const timeUnits = getTimeUnits(target, now);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <div className="flex gap-2 sm:gap-3" aria-label="Countdown">
      {timeUnits.map(({ value, label }) => (
        <div
          key={label}
          className={`rounded-xl border border-slate-800 bg-[#030816] py-2 text-center ${
            compact ? 'min-w-0 flex-1 px-1' : 'min-w-14 px-2 sm:min-w-16 sm:px-3'
          }`}
        >
          <span className={`block font-mono font-bold text-white ${compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'}`}>
            {String(value).padStart(2, '0')}
          </span>
          <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}

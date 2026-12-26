import { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays, Clock3 } from 'lucide-react';

type GermanDateTimeFieldProps = {
  id: string;
  dateLabel: string;
  timeLabel: string;
  dateValue: string;
  timeValue: string;
  onDateChange: (value: string) => void;
  onTimeChange: (value: string) => void;
  minDate?: string;
  dateError?: string;
  timeError?: string;
};

const inputClassName =
  'mt-2 w-full rounded-xl border border-slate-700 bg-[#030816] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20';

function displayValue(type: 'date' | 'time', value: string) {
  if (type === 'date') return formatISODate(value);
  return /^\d{2}:\d{2}:\d{2}$/.test(value) ? value.slice(0, 5) : value;
}

export function formatGermanDateDraft(value: string) {
  const cleaned = value.replace(/[^\d./-]/g, '').slice(0, 10);

  if (/[./-]/.test(cleaned)) {
    return cleaned
      .split(/[./-]/)
      .slice(0, 3)
      .map((part, index) => part.slice(0, index === 2 ? 4 : 2))
      .join('.');
  }

  const digits = cleaned.slice(0, 8);
  if (digits.length < 8) return digits;
  return `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4)}`;
}

export function parseGermanDateInput(value: string): string | null {
  const input = value.trim();
  let match: RegExpExecArray | null;

  if (/[./-]/.test(input)) {
    match = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(input);
  } else {
    match = /^(\d{2})(\d{2})(\d{4})$/.exec(input);
  }

  if (!match) return null;

  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);

  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const calendarDate = new Date(0);
  calendarDate.setUTCHours(0, 0, 0, 0);
  calendarDate.setUTCFullYear(year, month - 1, day);

  if (
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() !== month - 1 ||
    calendarDate.getUTCDate() !== day
  ) {
    return null;
  }

  return `${yearText}-${monthText.padStart(2, '0')}-${dayText.padStart(2, '0')}`;
}

export function formatISODate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : '';
}

function formatTimeDraft(value: string) {
  const cleaned = value.replace(/[^\d:]/g, '').slice(0, 5);

  if (cleaned.includes(':')) {
    const parts = cleaned.split(':').slice(0, 2);
    return parts.map((part) => part.slice(0, 2)).join(':');
  }

  const digits = cleaned.slice(0, 4);
  if (digits.length < 4) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function parseTimeInput(value: string): string | null {
  const input = value.trim();
  let match = /^(\d{1,2}):(\d{1,2})$/.exec(input);

  if (!match) {
    match = /^(\d{2})(\d{2})$/.exec(input) ?? /^(\d)(\d{2})$/.exec(input);
  }

  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function GermanInput({
  id,
  label,
  type,
  value,
  onChange,
  error,
  min,
  max,
  required = false,
  disabled = false,
  hideLabel = false,
  inputClass = inputClassName,
  labelClass = '',
}: {
  id?: string;
  label: string;
  type: 'date' | 'time';
  value: string;
  onChange: (nextValue: string) => void;
  error?: string;
  min?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  hideLabel?: boolean;
  inputClass?: string;
  labelClass?: string;
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const inputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(() => displayValue(type, value));
  const previousValue = useRef(value);
  const lastEmittedValue = useRef(value);
  const supportsPicker =
    typeof HTMLInputElement !== 'undefined' && 'showPicker' in HTMLInputElement.prototype;
  const Icon = type === 'date' ? CalendarDays : Clock3;
  const errorId = `${inputId}-error`;
  const pickerLabel = `${type === 'date' ? 'Kalender' : 'Uhrzeit-Auswahl'} öffnen: ${label}`;

  useEffect(() => {
    if (value === previousValue.current) return;
    previousValue.current = value;

    if (value !== lastEmittedValue.current) {
      lastEmittedValue.current = value;
      setDraft(displayValue(type, value));
      inputRef.current?.setCustomValidity('');
    }
  }, [type, value]);

  function handleChange(nextDraft: string) {
    const formatted = type === 'date'
      ? formatGermanDateDraft(nextDraft)
      : formatTimeDraft(nextDraft);
    const parsed = type === 'date'
      ? parseGermanDateInput(formatted)
      : parseTimeInput(formatted);

    inputRef.current?.setCustomValidity(
      formatted && !parsed
        ? type === 'date' ? 'Bitte ein gültiges Datum eingeben.' : 'Bitte eine gültige Uhrzeit eingeben.'
        : '',
    );
    setDraft(parsed && type === 'date' ? formatISODate(parsed) : formatted);
    lastEmittedValue.current = parsed ?? '';
    onChange(parsed ?? '');
  }

  function handleBlur() {
    const parsed = type === 'date' ? parseGermanDateInput(draft) : parseTimeInput(draft);
    if (!parsed) return;

    setDraft(type === 'date' ? formatISODate(parsed) : parsed);
    lastEmittedValue.current = parsed;
    if (parsed !== value) onChange(parsed);
  }

  function handlePickerChange(nextValue: string) {
    inputRef.current?.setCustomValidity('');
    setDraft(type === 'date' ? formatISODate(nextValue) : nextValue);
    lastEmittedValue.current = nextValue;
    onChange(nextValue);
  }

  return (
    <div className="block min-w-0 text-sm font-semibold text-slate-200">
      <label htmlFor={inputId} className={hideLabel ? 'sr-only' : labelClass}>{label}</label>
      <div className="relative">
        <input
          ref={inputRef}
          id={inputId}
          className={`${inputClass} min-w-0 pr-12`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={type === 'date' ? 10 : 5}
          value={draft}
          onChange={(event) => handleChange(event.target.value)}
          onBlur={handleBlur}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          placeholder={type === 'date' ? 'TT.MM.JJJJ' : 'HH:mm'}
          required={required}
          disabled={disabled}
        />
        <input
          ref={pickerRef}
          type={type}
          min={min}
          max={max}
          lang="de-DE"
          className={`absolute bottom-0 right-0 h-11 w-11 opacity-0 [color-scheme:dark] ${
            supportsPicker ? 'pointer-events-none' : 'cursor-pointer'
          }`}
          value={value}
          onChange={(event) => handlePickerChange(event.target.value)}
          disabled={disabled}
          aria-label={supportsPicker ? undefined : pickerLabel}
          aria-hidden={supportsPicker ? true : undefined}
          tabIndex={supportsPicker ? -1 : undefined}
        />
        {supportsPicker ? (
          <button
            type="button"
            className="absolute bottom-0 right-0 flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            aria-label={pickerLabel}
            onClick={() => pickerRef.current?.showPicker()}
            disabled={disabled}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : (
          <span className="pointer-events-none absolute bottom-0 right-0 flex h-11 w-11 items-center justify-center text-slate-400">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
      </div>
      {error && (
        <span id={errorId} role="alert" className="mt-2 block text-xs font-medium text-rose-300">
          {error}
        </span>
      )}
    </div>
  );
}

export default function GermanDateTimeField({
  id,
  dateLabel,
  timeLabel,
  dateValue,
  timeValue,
  onDateChange,
  onTimeChange,
  minDate,
  dateError,
  timeError,
}: GermanDateTimeFieldProps) {
  return (
    <div lang="de-AT" className="grid gap-5 sm:grid-cols-2">
      <GermanInput
        id={`${id}-date`}
        label={dateLabel}
        type="date"
        min={minDate}
        value={dateValue}
        onChange={onDateChange}
        error={dateError}
        required
      />
      <GermanInput
        id={`${id}-time`}
        label={timeLabel}
        type="time"
        value={timeValue}
        onChange={onTimeChange}
        error={timeError}
        required
      />
    </div>
  );
}

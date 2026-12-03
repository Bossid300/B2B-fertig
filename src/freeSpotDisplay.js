import { googleMapsUrl } from './components/maps/googleMapsUrl.js';

export function budgetInputStep(value, original) {
  const saved = Number(original);
  return original != null && original !== '' && value !== '' &&
    Number.isFinite(saved) && !Number.isInteger(saved) && Number(value) === saved
    ? 'any'
    : '1';
}

export function formatFreeSpotTime(from, to) {
  const times = [from, to].filter(Boolean).map((time) => String(time).slice(0, 5));
  return times.length ? `${times.join(' - ')} Uhr` : '';
}

export function formatFreeSpotBudget(spot) {
  const amount = (value) => value != null && value !== '' && Number.isFinite(Number(value))
    ? new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(Number(value))
    : '';
  if (spot.budget_type === 'free') return 'Kostenlos';
  if (spot.budget_type === 'fixed') return amount(spot.budget_min);
  if (spot.budget_type === 'range') {
    const min = amount(spot.budget_min);
    const max = amount(spot.budget_max);
    if (min && max) return `${min} - ${max}`;
    if (min) return `Ab ${min}`;
    if (max) return `Bis ${max}`;
  }
  return '';
}

export function freeSpotMapUrl(lat, lng) {
  if (lat == null || lng == null || String(lat).trim() === '' || String(lng).trim() === '') return '';
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return '';
  return googleMapsUrl(lat, lng);
}


export function isValidReservationCapacity(value) {
  if (value === '' || value == null) return true;
  const text = String(value);
  return /^[0-9]{1,10}$/.test(text) && Number(text) >= 1 && Number(text) <= 4294967295;
}

export function hasReservationCapacity(value) {
  return value !== '' && value != null && isValidReservationCapacity(value);
}

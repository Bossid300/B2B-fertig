function addressParts(spot) {
  return {
    street: (spot?.street || '').trim(),
    plz: (spot?.plz || '').trim(),
    city: (spot?.city || spot?.location || '').trim(),
  };
}

export async function resolveFreeSpotAddress(form, editSpot, geocodeAddress) {
  const address = {
    street: form.street.trim(),
    plz: form.plz.trim(),
    city: form.city.trim(),
  };
  const previous = addressParts(editSpot);
  const changed = !editSpot || Object.keys(address).some((key) => address[key] !== previous[key]);
  const location = typeof form.location === 'string'
    ? form.location.trim() || address.city
    : editSpot && address.city === previous.city
      ? (editSpot.location || address.city)
      : address.city;

  if (!changed) {
    return { ...address, location, lat: editSpot.lat ?? null, lng: editSpot.lng ?? null };
  }

  const query = [address.street, [address.plz, address.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  if (!query) return { ...address, location, lat: null, lng: null };

  const coordinates = await geocodeAddress(query);
  if (!coordinates || !Number.isFinite(coordinates.lat) || !Number.isFinite(coordinates.lng)) {
    throw new Error('Die Adresse konnte nicht auf Google Maps gefunden werden. Bitte überprüfe Straße, PLZ und Ort.');
  }
  return { ...address, location, ...coordinates };
}

export function initialFreeSpotCity(spot) {
  return addressParts(spot).city;
}

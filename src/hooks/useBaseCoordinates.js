import { useEffect, useState } from 'react';
import { geocodeAddress } from '../services/geoService';

export function useBaseCoordinates(baseLocation, { retryToken = 0, onError, onResolved } = {}) {
  const [baseCoordinates, setBaseCoordinates] = useState(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (!baseLocation?.trim()) return;

      try {
        onError?.('');
        const geo = await geocodeAddress(baseLocation);
        if (active) {
          setBaseCoordinates(geo);
          onResolved?.(geo ? baseLocation.trim().toLowerCase() : '');
          if (!geo) onError?.('Der Standort konnte nicht gefunden werden.');
        }
      } catch (error) {
        if (active) {
          console.error(error);
          if (error?.status === 429 || error?.status === 503) {
            setBaseCoordinates(null);
          }
          onError?.(error?.status === 429 || error?.status === 503
            ? error.message
            : 'Der Standort konnte nicht ermittelt werden. Bitte versuche es erneut.');
        }
      }
    }, 500);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [baseLocation, retryToken, onError, onResolved]);

  return baseCoordinates;
}

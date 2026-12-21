import { useEffect, useState } from 'react';
import { geocodeAddress } from '../services/geoService';

export function useBaseCoordinates(baseLocation) {
  const [baseCoordinates, setBaseCoordinates] = useState(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (!baseLocation?.trim()) return;

      try {
        const geo = await geocodeAddress(baseLocation);
        if (active) setBaseCoordinates(geo);
      } catch (error) {
        if (active) {
          console.error(error);
          if (error.status === 429 || error.status === 503) {
            setBaseCoordinates(null);
          }
        }
      }
    }, 500);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [baseLocation]);

  return baseCoordinates;
}

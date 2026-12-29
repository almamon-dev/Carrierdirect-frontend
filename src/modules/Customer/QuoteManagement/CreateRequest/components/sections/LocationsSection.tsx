import React, { useState, useEffect, useCallback } from 'react';
import { MapPin, Navigation, Plane, LocateFixed, AlertTriangle } from 'lucide-react';
import TabHeader from '@/components/ui/tab-header';
import { QuoteFormData } from '../../types/formTypes';
import { resolveQuoteDistance } from '@/utils/geoDistance';
import LocationDetailFields from './LocationDetailFields';

type GeoPermissionStatus = 'checking' | 'granted' | 'prompt' | 'denied' | 'unsupported';
const USER_GEO_CACHE_KEY = 'cd_user_geo_v1';
const USER_GEO_CACHE_TTL_MS = 10 * 60 * 1000;

function readCachedUserGeo(): { lat: number; lng: number } | null {
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(USER_GEO_CACHE_KEY) : null;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      typeof parsed.ts === 'number' &&
      Date.now() - parsed.ts < USER_GEO_CACHE_TTL_MS
    ) {
      return { lat: parsed.lat, lng: parsed.lng };
    }
  } catch {}
  return null;
}

interface SectionProps {
  formData: QuoteFormData;
  handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  handleLocationSelect?: (prefix: 'pickup' | 'delivery', locationData: any) => void;
  onLocationSelect?: (prefix: 'pickup' | 'delivery', locationData: any) => void;
  getFieldError?: (field: string) => string | undefined;
  markTouched?: (field: string) => void;
}

export const LocationsSection: React.FC<SectionProps> = ({
  formData,
  handleChange,
  handleLocationSelect,
  onLocationSelect,
  getFieldError = () => undefined,
  markTouched = () => {},
}) => {
  const distInfo = resolveQuoteDistance(formData);
  const hasDistance = distInfo.distanceStr && distInfo.distanceStr !== '—';
  const locationHandler = handleLocationSelect || onLocationSelect;

  const cachedGeo = readCachedUserGeo();
  const [geoStatus, setGeoStatus] = useState<GeoPermissionStatus>(cachedGeo ? 'granted' : 'checking');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(cachedGeo);

  const requestBrowserLocation = useCallback((silent = false) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('unsupported');
      return;
    }
    if (!silent) {
      setGeoStatus((prev) => (prev === 'granted' ? 'granted' : 'checking'));
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserCoords(coords);
        setGeoStatus('granted');
        try {
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.setItem(USER_GEO_CACHE_KEY, JSON.stringify({ ...coords, ts: Date.now() }));
          }
        } catch {}
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGeoStatus('denied');
          setUserCoords(null);
          try {
            if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(USER_GEO_CACHE_KEY);
          } catch {}
        } else if (!silent) {
          setGeoStatus('prompt');
        }
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
    );
  }, []);

  useEffect(() => {
    requestBrowserLocation(Boolean(cachedGeo));

    let permStatusObj: PermissionStatus | null = null;
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((status) => {
          permStatusObj = status;
          status.onchange = () => {
            if (status.state === 'granted') {
              requestBrowserLocation();
            } else if (status.state === 'denied') {
              setGeoStatus('denied');
            }
          };
        })
        .catch(() => {});
    }
    return () => {
      if (permStatusObj) permStatusObj.onchange = null;
    };
  }, [requestBrowserLocation]);

  const isLocationRequiredBlocked = geoStatus !== 'granted' && geoStatus !== 'unsupported';

  const handleLocationSelectInternal = (prefix: 'pickup' | 'delivery', data: any) => {
    if (locationHandler) {
      locationHandler(prefix, data);
    }
    if (data.company) handleChange({ target: { name: `${prefix}Company`, value: data.company } } as any);
    if (data.city) handleChange({ target: { name: `${prefix}City`, value: data.city } } as any);
    if (data.state) handleChange({ target: { name: `${prefix}State`, value: data.state } } as any);
    if (data.country) handleChange({ target: { name: `${prefix}Country`, value: data.country } } as any);
    if (data.zip) handleChange({ target: { name: `${prefix}Zip`, value: data.zip } } as any);
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-2">
        <div className="col-span-1 md:col-span-2 flex items-center justify-between">
          <TabHeader title="Location Information" icon={MapPin} />
          {hasDistance && (
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] text-xs font-semibold border ${
                distInfo.isAirDistance
                  ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200/60 dark:border-sky-800/60'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-800/60'
              }`}
            >
              {distInfo.isAirDistance ? (
                <Plane size={13} className="text-sky-500" />
              ) : (
                <Navigation size={13} className="text-[#ff4a1f]" />
              )}
              <span>Estimated Distance: {distInfo.distanceStr}</span>
            </div>
          )}
        </div>

        {isLocationRequiredBlocked && (
          <div className="col-span-1 md:col-span-2 rounded-md border border-amber-300 dark:border-amber-700/70 bg-amber-50/90 dark:bg-amber-950/30 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 dark:text-amber-200">
                <p className="font-semibold">
                  Location Access Required for Address Search
                </p>
                <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                  {geoStatus === 'denied'
                    ? 'Location permission was blocked or cancelled. Please allow Location access in your browser address bar settings and click Retry so nearby addresses are prioritized accurately.'
                    : 'Please allow browser location access to enable smart, nearby address suggestions (along with your selected Country).'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => requestBrowserLocation(false)}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-semibold bg-[#ff4a1f] hover:bg-[#e63e15] text-white transition-colors cursor-pointer"
            >
              <LocateFixed size={13} />
              <span>{geoStatus === 'denied' ? 'Retry Location Access' : 'Allow Location Access'}</span>
            </button>
          </div>
        )}

        <LocationDetailFields
          prefix="pickup"
          title="Pickup Details"
          formData={formData}
          handleChange={handleChange}
          onLocationSelect={(data) => handleLocationSelectInternal('pickup', data)}
          getFieldError={getFieldError}
          markTouched={markTouched}
          userCoords={userCoords}
          locationBlocked={isLocationRequiredBlocked}
          onRequestLocation={requestBrowserLocation}
        />

        <LocationDetailFields
          prefix="delivery"
          title="Delivery Details"
          formData={formData}
          handleChange={handleChange}
          onLocationSelect={(data) => handleLocationSelectInternal('delivery', data)}
          getFieldError={getFieldError}
          markTouched={markTouched}
          userCoords={userCoords}
          locationBlocked={isLocationRequiredBlocked}
          onRequestLocation={requestBrowserLocation}
        />
      </div>
    </div>
  );
};

export default LocationsSection;

import apiClient from "@/lib/axios";
import { getCountries } from "react-phone-number-input";
import enLabels from "react-phone-number-input/locale/en.json";
import { SuggestionItem, LocationData } from "./googlePlacesTypes";

const COUNTRY_NAME_TO_ISO: Record<string, string> = (() => {
    const map: Record<string, string> = {
        uk: "gb",
        "great britain": "gb",
        england: "gb",
        usa: "us",
        "united states": "us",
        "united states of america": "us",
        uae: "ae",
        "united arab emirates": "ae",
    };
    for (const code of getCountries()) {
        const iso = code.toLowerCase();
        map[iso] = iso;
        const label = (enLabels as Record<string, string>)[code];
        if (label) {
            map[label.toLowerCase()] = iso;
        }
    }
    return map;
})();

export const resolveCountryCode = (country?: string | null): string | null => {
    const clean = (country || "").trim().toLowerCase();
    if (!clean) return null;
    if (COUNTRY_NAME_TO_ISO[clean]) return COUNTRY_NAME_TO_ISO[clean];
    for (const [name, iso] of Object.entries(COUNTRY_NAME_TO_ISO)) {
        if (name.length > 3 && (name.includes(clean) || clean.includes(name))) {
            return iso;
        }
    }
    return null;
};

const GMAPS_KEY_CACHE_KEY = "cd_gmaps_key_v1";
let cachedGoogleMapsApiKey: string | null = null;
let apiKeyFetchPromise: Promise<string | null> | null = null;
export const memorySuggestionCache = new Map<string, SuggestionItem[]>();
const placeDetailsCache = new Map<string, LocationData>();
const inflightDetailsPrefetch = new Map<string, Promise<LocationData | null>>();

export const getGoogleMapsApiKey = async (): Promise<string | null> => {
    if (cachedGoogleMapsApiKey) return cachedGoogleMapsApiKey;
    try {
        const stored = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(GMAPS_KEY_CACHE_KEY) : null;
        if (stored) {
            cachedGoogleMapsApiKey = stored;
            return stored;
        }
    } catch {}
    if (apiKeyFetchPromise) return apiKeyFetchPromise;

    apiKeyFetchPromise = (async () => {
        try {
            const res = await apiClient.get("/maps-config", { silent: true });
            const key = res?.google_maps_key || res?.data?.google_maps_key;
            if (key) {
                cachedGoogleMapsApiKey = key;
                try {
                    if (typeof sessionStorage !== "undefined") sessionStorage.setItem(GMAPS_KEY_CACHE_KEY, key);
                } catch {}
                return key;
            }
        } catch (err) {
            console.warn("Failed to load Google Maps key from backend:", err);
            apiKeyFetchPromise = null;
        }

        const envFallback =
            (import.meta as any).env?.VITE_GOOGLE_MAPS_KEY ||
            (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY;
        if (envFallback) {
            cachedGoogleMapsApiKey = envFallback;
            return envFallback;
        }

        return null;
    })();

    return apiKeyFetchPromise;
};

export const fetchDirectGoogleSuggestions = async (
    query: string,
    apiKey: string,
    signal: AbortSignal,
    biasCoords?: { lat: number; lng: number } | null,
    country?: string | null,
    sessionToken?: string | null
): Promise<SuggestionItem[] | null> => {
    try {
        const regionCode = resolveCountryCode(country);
        const hasBias =
            biasCoords &&
            !isNaN(Number(biasCoords.lat)) &&
            !isNaN(Number(biasCoords.lng));

        const body: Record<string, any> = {
            input: query,
            includeQueryPredictions: false,
        };

        if (sessionToken) {
            body.sessionToken = sessionToken;
        }

        if (regionCode) {
            body.includedRegionCodes = [regionCode];
        }

        if (hasBias) {
            const centerLat = Number(biasCoords!.lat);
            const centerLng = Number(biasCoords!.lng);
            body.origin = { latitude: centerLat, longitude: centerLng };
            if (!regionCode) {
                body.locationBias = {
                    circle: {
                        center: {
                            latitude: centerLat,
                            longitude: centerLng,
                        },
                        radius: 50000.0,
                    },
                };
            }
        }

        const response = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Goog-Api-Key": apiKey,
            },
            body: JSON.stringify(body),
            signal,
        });

        if (response.ok) {
            const data = await response.json();
            if (data?.suggestions && Array.isArray(data.suggestions)) {
                return data.suggestions
                    .map((sug: any) => {
                        const pred = sug?.placePrediction;
                        if (!pred) return null;
                        const mainText = pred?.structuredFormat?.mainText?.text || pred?.text?.text || query;
                        const secondaryText = pred?.structuredFormat?.secondaryText?.text || "";
                        const fullText = pred?.text?.text || (secondaryText ? `${mainText}, ${secondaryText}` : mainText);
                        return {
                            id: pred?.placeId || `pl-${mainText}`,
                            name: mainText,
                            subtitle: secondaryText,
                            fullAddress: fullText,
                            types: pred?.types || [],
                            source: "google_direct",
                            distanceMeters: typeof pred?.distanceMeters === "number" ? pred.distanceMeters : null,
                        };
                    })
                    .filter(Boolean) as SuggestionItem[];
            }
        }
    } catch (err: any) {
        if (err?.name === "AbortError") throw err;
    }
    return null;
};

export const fetchPlaceDetailsFromGoogle = async (
    placeId: string,
    apiKey: string,
    fallbackAddress: string,
    sessionToken?: string | null
): Promise<LocationData | null> => {
    try {
        const url = sessionToken
            ? `https://places.googleapis.com/v1/places/${placeId}?sessionToken=${encodeURIComponent(sessionToken)}`
            : `https://places.googleapis.com/v1/places/${placeId}`;
        const res = await fetch(url, {
            headers: {
                "Content-Type": "application/json",
                "X-Goog-Api-Key": apiKey,
                "X-Goog-FieldMask": "id,displayName,formattedAddress,location,addressComponents",
            },
        });

        if (res.ok) {
            const data = await res.json();
            const placeLat = data?.location?.latitude ?? null;
            const placeLng = data?.location?.longitude ?? null;
            const displayName = data?.displayName?.text || "";
            let formattedAddress = data?.formattedAddress || fallbackAddress;

            // Preserve establishment / place name if not in formatted address
            if (displayName && !formattedAddress.toLowerCase().includes(displayName.toLowerCase())) {
                formattedAddress = `${displayName}, ${formattedAddress}`;
            }

            let city = "";
            let state = "";
            let country = "";
            let zip = "";

            if (Array.isArray(data?.addressComponents)) {
                for (const comp of data.addressComponents) {
                    const types: string[] = comp.types || [];
                    const text = comp.longText || comp.shortText || "";
                    if (types.includes("locality") || types.includes("postal_town") || types.includes("sublocality")) {
                        if (!city) city = text;
                    }
                    if (types.includes("administrative_area_level_1")) {
                        state = text;
                    }
                    if (types.includes("country")) {
                        country = text;
                    }
                    if (types.includes("postal_code")) {
                        zip = text;
                    }
                }
            }

            return {
                address: formattedAddress,
                lat: placeLat,
                lng: placeLng,
                city,
                state,
                country,
                zip,
                placeId,
            };
        }
    } catch {}
    return null;
};

export const prefetchPlaceDetails = (item: SuggestionItem, sessionToken?: string | null): void => {
    if (!item?.id || item.id.startsWith("geo-") || item.id.startsWith("pl-")) return;
    if (placeDetailsCache.has(item.id) || inflightDetailsPrefetch.has(item.id)) return;

    const promise = (async () => {
        const apiKey = await getGoogleMapsApiKey();
        if (!apiKey) return null;
        const details = await fetchPlaceDetailsFromGoogle(
            item.id,
            apiKey,
            item.fullAddress || item.name,
            sessionToken
        );
        if (details) {
            if (item.name && !details.address.toLowerCase().includes(item.name.toLowerCase())) {
                details.address = `${item.name}, ${details.address}`;
            }
            placeDetailsCache.set(item.id, details);
        }
        return details;
    })().finally(() => {
        inflightDetailsPrefetch.delete(item.id);
    });

    inflightDetailsPrefetch.set(item.id, promise);
};

export const resolveLocationDetails = async (item: SuggestionItem, sessionToken?: string | null): Promise<LocationData> => {
    if (item.id && placeDetailsCache.has(item.id)) {
        return placeDetailsCache.get(item.id)!;
    }

    if (item.id && inflightDetailsPrefetch.has(item.id)) {
        const prefetched = await inflightDetailsPrefetch.get(item.id)!;
        if (prefetched) return prefetched;
    }

    if (item.lat && item.lng && item.country) {
        return {
            address: item.fullAddress || item.name,
            lat: item.lat,
            lng: item.lng,
            city: item.city,
            state: item.state,
            country: item.country,
            zip: item.zip,
            placeId: item.id,
        };
    }

    const apiKey = await getGoogleMapsApiKey();
    if (apiKey && item.id && !item.id.startsWith("geo-") && !item.id.startsWith("pl-")) {
        const googleDetails = await fetchPlaceDetailsFromGoogle(
            item.id,
            apiKey,
            item.fullAddress || item.name,
            sessionToken
        );
        if (googleDetails) {
            if (item.name && !googleDetails.address.toLowerCase().includes(item.name.toLowerCase())) {
                googleDetails.address = `${item.name}, ${googleDetails.address}`;
            }
            placeDetailsCache.set(item.id, googleDetails);
            return googleDetails;
        }
    }

    if (item.id && !item.id.startsWith("geo-")) {
        try {
            const res = await apiClient.get("/locations/place-details", {
                params: { place_id: item.id },
                silent: true,
            });
            const details = res?.data?.data || res?.data;
            if (details) {
                let resolvedAddress = details.address || item.fullAddress || item.name;
                if (item.name && !resolvedAddress.toLowerCase().includes(item.name.toLowerCase())) {
                    resolvedAddress = `${item.name}, ${resolvedAddress}`;
                }
                return {
                    address: resolvedAddress,
                    lat: details.lat,
                    lng: details.lng,
                    city: details.city,
                    state: details.state,
                    country: details.country,
                    zip: details.zip,
                    placeId: item.id,
                };
            }
        } catch {}
    }

    return {
        address: item.fullAddress || item.name,
        lat: item.lat,
        lng: item.lng,
        city: item.city,
        state: item.state,
        country: item.country,
        zip: item.zip,
        placeId: item.id,
    };
};

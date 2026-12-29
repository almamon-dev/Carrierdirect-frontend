import { useState, useRef, useEffect, useCallback } from "react";
import apiClient from "@/lib/axios";
import { SuggestionItem } from "./googlePlacesTypes";
import {
    getGoogleMapsApiKey,
    memorySuggestionCache,
    fetchDirectGoogleSuggestions,
    prefetchPlaceDetails,
} from "./googlePlacesService";

const createSessionToken = () =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export function usePlacesAutocomplete(
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void,
    options?: {
        lat?: number | string | null;
        lng?: number | string | null;
        biasLat?: number | string | null;
        biasLng?: number | string | null;
        country?: string;
    }
) {
    const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);

    const debounceTimerRef = useRef<any>(null);
    const abortControllerRef = useRef<AbortController | null>(null);
    const justSelectedRef = useRef(false);
    const sessionTokenRef = useRef<string>(createSessionToken());
    const lastQueryRef = useRef<string>("");
    const lastCountryRef = useRef<string>("");
    const lastSuggestionsRef = useRef<SuggestionItem[]>([]);

    useEffect(() => {
        getGoogleMapsApiKey();
    }, [options?.lat, options?.lng, options?.biasLat, options?.biasLng, options?.country]);

    const fetchSuggestions = useCallback(async (query: string) => {
        const trimmed = (query || "").trim();
        if (!trimmed || justSelectedRef.current) {
            setSuggestions([]);
            setIsDropdownOpen(false);
            setIsSearching(false);
            return;
        }

        const effLat = options?.biasLat ?? options?.lat;
        const effLng = options?.biasLng ?? options?.lng;
        const validCoords =
            effLat !== undefined &&
            effLat !== null &&
            effLat !== "" &&
            effLng !== undefined &&
            effLng !== null &&
            effLng !== "" &&
            !isNaN(Number(effLat)) &&
            !isNaN(Number(effLng))
                ? { lat: Number(effLat), lng: Number(effLng) }
                : null;

        const countryKey = (options?.country || "").trim().toLowerCase();
        const coordKey = validCoords ? `${validCoords.lat.toFixed(2)},${validCoords.lng.toFixed(2)}` : "";
        const cacheKey = `${trimmed.toLowerCase()}|${countryKey}|${coordKey}`;
        if (memorySuggestionCache.has(cacheKey)) {
            const cached = memorySuggestionCache.get(cacheKey) || [];
            if (!justSelectedRef.current) {
                setSuggestions(cached);
                setIsDropdownOpen(cached.length > 0);
            }
            setIsSearching(false);
            return;
        }

        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
        abortControllerRef.current = new AbortController();
        setIsSearching(true);

        const apiKey = await getGoogleMapsApiKey();

        if (apiKey) {
            try {
                const directResults = await fetchDirectGoogleSuggestions(
                    trimmed,
                    apiKey,
                    abortControllerRef.current.signal,
                    validCoords,
                    options?.country,
                    sessionTokenRef.current
                );
                if (directResults) {
                    memorySuggestionCache.set(cacheKey, directResults);
                    lastQueryRef.current = trimmed.toLowerCase();
                    lastCountryRef.current = countryKey;
                    lastSuggestionsRef.current = directResults;
                    if (directResults.length > 0) {
                        prefetchPlaceDetails(directResults[0], sessionTokenRef.current);
                    }
                    if (!justSelectedRef.current) {
                        setSuggestions(directResults);
                        setIsDropdownOpen(directResults.length > 0);
                    }
                    setIsSearching(false);
                    return;
                }
            } catch (err: any) {
                if (err?.name === "AbortError") return;
            }
        }

        try {
            const res = await apiClient.get("/locations/autocomplete", {
                params: {
                    q: trimmed,
                    ...(options?.country ? { country: options.country } : {}),
                    ...(validCoords ? { lat: validCoords.lat, lng: validCoords.lng } : {}),
                },
                silent: true,
            });
            const data = res.data?.data || res.data || [];
            if (Array.isArray(data) && data.length > 0) {
                memorySuggestionCache.set(cacheKey, data);
                if (!justSelectedRef.current) {
                    setSuggestions(data);
                    setIsDropdownOpen(true);
                }
            } else {
                memorySuggestionCache.set(cacheKey, []);
                setSuggestions([]);
                setIsDropdownOpen(false);
            }
        } catch {
            setSuggestions([]);
            setIsDropdownOpen(false);
        } finally {
            setIsSearching(false);
        }
    }, [options?.lat, options?.lng, options?.biasLat, options?.biasLng, options?.country]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        justSelectedRef.current = false;
        onChange(e);
        const query = e.target.value;
        if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

        if (!query.trim()) {
            setSuggestions([]);
            setIsDropdownOpen(false);
            lastQueryRef.current = "";
            lastSuggestionsRef.current = [];
            return;
        }

        const lowerQ = query.trim().toLowerCase();
        const currentCountry = (options?.country || "").trim().toLowerCase();
        if (
            lastQueryRef.current &&
            lastCountryRef.current === currentCountry &&
            lowerQ.startsWith(lastQueryRef.current) &&
            lastSuggestionsRef.current.length > 0
        ) {
            const instantMatches = lastSuggestionsRef.current.filter(
                (item) =>
                    item.name.toLowerCase().includes(lowerQ) ||
                    item.fullAddress.toLowerCase().includes(lowerQ)
            );
            if (instantMatches.length > 0) {
                setSuggestions(instantMatches);
                setIsDropdownOpen(true);
            }
        }

        debounceTimerRef.current = setTimeout(() => {
            if (!justSelectedRef.current) {
                fetchSuggestions(query);
            }
        }, 90);
    };

    const clearSuggestions = () => {
        justSelectedRef.current = true;
        if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
        if (abortControllerRef.current) abortControllerRef.current.abort();
        setIsDropdownOpen(false);
        setSuggestions([]);
        sessionTokenRef.current = createSessionToken();
        lastQueryRef.current = "";
        lastSuggestionsRef.current = [];
    };

    return {
        suggestions,
        isSearching,
        isDropdownOpen,
        setIsDropdownOpen,
        justSelectedRef,
        sessionTokenRef,
        handleInputChange,
        clearSuggestions,
    };
}

import { useEffect, useState } from 'react';
import apiClient from '@/lib/axios';

let cachedSetting: boolean | null = null;
let inflightPromise: Promise<boolean> | null = null;

export function useAddressConfirmationSetting(): boolean {
    const [enabled, setEnabled] = useState<boolean>(cachedSetting ?? true);

    useEffect(() => {
        if (cachedSetting !== null) {
            setEnabled(cachedSetting);
            return;
        }

        if (!inflightPromise) {
            inflightPromise = apiClient
                .get('/settings')
                .then((res: any) => {
                    const data = res?.data?.data || res?.data || {};
                    const raw = data?.require_address_confirmation;
                    const resolved =
                        raw === undefined || raw === null
                            ? true
                            : raw === true || raw === 'true' || raw === 1 || raw === '1';
                    cachedSetting = resolved;
                    return resolved;
                })
                .catch(() => true);
        }

        inflightPromise.then((val) => setEnabled(val));
    }, []);

    return enabled;
}


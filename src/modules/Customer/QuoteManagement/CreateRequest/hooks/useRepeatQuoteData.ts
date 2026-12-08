import { useState, useEffect } from 'react';
import { ENDPOINTS } from '@/config/api';
import apiClient from '@/lib/axios';
import { DimensionItem, QuoteFormData } from '../types/formTypes';

const hasAddressValue = (val: unknown): boolean => {
    if (typeof val !== 'string') return false;
    const t = val.trim();
    return t !== '' && t !== '-' && t !== '—';
};

const normalizeTime = (val: unknown, fallback: string): string => {
    if (typeof val !== 'string' || !val.trim()) return fallback;
    return val.trim().slice(0, 5);
};

export const useRepeatQuoteData = (
    repeatData: any,
    setFormData: React.Dispatch<React.SetStateAction<QuoteFormData>>,
    repeatIdParam?: string | null
) => {
    const [isRepeatMode, setIsRepeatMode] = useState(false);
    const [repeatSource, setRepeatSource] = useState('');

    useEffect(() => {
        if (!repeatData && !repeatIdParam) return;

        let cancelled = false;

        const applyRepeatPayload = (src: any) => {
            if (!src || cancelled) return;

            setIsRepeatMode(true);
            const sourceId = src.id || src.requestId || repeatIdParam || 'Previous Order';
            const origOrderId = src.rawId || src.order_id || src.id || repeatIdParam;
            const origOrderNum = src.order_number || src.orderNumber || sourceId;
            setRepeatSource(String(origOrderNum));

            const qReq = src.quote_request || src.quoteRequest || {};

            const pickupAddress =
                src.pickupAddress ||
                src.pickup_address ||
                src.pickup?.address ||
                src.logistics?.pickupAddress ||
                qReq.pickup_address ||
                '';

            const deliveryAddress =
                src.deliveryAddress ||
                src.delivery_address ||
                src.delivery?.address ||
                src.logistics?.deliveryAddress ||
                qReq.delivery_address ||
                '';

            const pickupCityName =
                src.pickup?.city ||
                src.pickupCity ||
                src.pickup_city ||
                qReq.pickup_city ||
                (typeof src.pickup === 'string' ? src.pickup : '') ||
                (src.route ? src.route.split('→')[0]?.trim() : '') ||
                (hasAddressValue(pickupAddress) ? String(pickupAddress).split(',')[0]?.trim() : '') ||
                '';

            const deliveryCityName =
                src.delivery?.city ||
                src.deliveryCity ||
                src.delivery_city ||
                qReq.delivery_city ||
                (typeof src.delivery === 'string' ? src.delivery : '') ||
                (src.route ? src.route.split('→')[1]?.trim() : '') ||
                (hasAddressValue(deliveryAddress) ? String(deliveryAddress).split(',')[0]?.trim() : '') ||
                '';

            const rawBudget =
                src.budget
                    ? String(src.budget).replace(/[^0-9.]/g, '')
                    : src.pricing?.total
                      ? String(src.pricing.total)
                      : src.amount_raw
                        ? String(src.amount_raw)
                        : src.amount
                          ? String(src.amount).replace(/[^0-9.]/g, '')
                          : src.lowestBid
                            ? String(src.lowestBid)
                            : '';

            const rawItems = Array.isArray(src.dimensions) && src.dimensions.length > 0
                ? src.dimensions
                : Array.isArray(src.items) && src.items.length > 0
                  ? src.items
                  : Array.isArray(src.product_items) && src.product_items.length > 0
                    ? src.product_items
                    : Array.isArray(qReq.items) && qReq.items.length > 0
                      ? qReq.items
                      : null;

            const mappedDimensions: DimensionItem[] | undefined = rawItems
                ? rawItems.map((item: any, idx: number) => ({
                      id: item.id ?? idx + 1,
                      length: item.length !== undefined && item.length !== null ? String(item.length) : '',
                      width: item.width !== undefined && item.width !== null ? String(item.width) : '',
                      height: item.height !== undefined && item.height !== null ? String(item.height) : '',
                      qty: item.qty !== undefined && item.qty !== null
                          ? String(item.qty)
                          : item.quantity !== undefined && item.quantity !== null
                            ? String(item.quantity)
                            : '1',
                      unit: item.unit || 'cm',
                  }))
                : undefined;

            const rawWeight = src.weight_raw ?? src.weight ?? qReq.weight;
            const cleanWeight = rawWeight !== undefined && rawWeight !== null
                ? String(rawWeight).replace(/[^0-9.]/g, '')
                : '';

            const rawVolume = src.volume ?? qReq.volume;
            const cleanVolume = rawVolume !== undefined && rawVolume !== null
                ? String(rawVolume).replace(/[^0-9.]/g, '')
                : '';

            setFormData((prev) => ({
                ...prev,
                originalOrderId: origOrderId,
                isRepeatOrder: true,
                requestTitle:
                    src.requestTitle ||
                    (src.request_title ? `Repeat: ${src.request_title}` : '') ||
                    (src.route ? `Repeat Shipment: ${src.route}` : `Repeat Order Request (${origOrderNum})`),
                priority: src.priority || qReq.priority || prev.priority || 'Normal',
                shipmentType: src.shipmentType || src.shipment_type || qReq.shipment_type || prev.shipmentType || 'One Way',
                serviceType: src.serviceType || src.service_type || qReq.service_type || prev.serviceType || 'Standard',
                pickupDate: '',
                pickupTime: normalizeTime(src.pickupTime || src.pickup_time_from || qReq.pickup_time_from, prev.pickupTime || '09:00'),
                pickupTimeTill: normalizeTime(src.pickupTimeTill || src.pickup_time_till || qReq.pickup_time_till, prev.pickupTimeTill || '18:00'),
                deliveryDate: '',
                deliveryTime: normalizeTime(src.deliveryTime || src.delivery_time_from || qReq.delivery_time_from, prev.deliveryTime || '09:00'),
                deliveryTimeTill: normalizeTime(src.deliveryTimeTill || src.delivery_time_till || qReq.delivery_time_till, prev.deliveryTimeTill || '18:00'),
                expectedTransitTime:
                    src.expectedTransitTime ||
                    src.expected_transit_time ||
                    src.logistics?.transitTime ||
                    qReq.expected_transit_time ||
                    prev.expectedTransitTime ||
                    '',

                pickupCompany: src.pickup?.company || src.pickupCompany || src.pickup_company || qReq.pickup_company || prev.pickupCompany || '',
                pickupContactName: src.pickup?.contact || src.pickupContactName || src.pickup_contact_name || qReq.pickup_contact_name || prev.pickupContactName || '',
                pickupPhone: src.pickup?.phone || src.pickupPhone || src.pickup_phone || qReq.pickup_phone || prev.pickupPhone || '',
                pickupEmail: src.pickup?.email || src.pickupEmail || src.pickup_email || qReq.pickup_email || prev.pickupEmail || '',
                pickupCountry: src.pickup?.country || src.pickupCountry || src.pickup_country || qReq.pickup_country || prev.pickupCountry || 'Ireland',
                pickupState: src.pickup?.state || src.pickupState || src.pickup_state || qReq.pickup_state || prev.pickupState || '',
                pickupCity: pickupCityName || prev.pickupCity || '',
                pickupZip: src.pickup?.zip || src.pickupZip || src.pickup_zip || qReq.pickup_zip || prev.pickupZip || '',
                pickupAddress: hasAddressValue(pickupAddress) ? String(pickupAddress) : prev.pickupAddress || '',
                pickupInstructions: src.pickup?.instructions || src.pickupInstructions || src.pickup_instructions || qReq.pickup_instructions || prev.pickupInstructions || '',
                pickupLat: src.pickupLat ?? src.pickup_lat ?? src.pickup?.lat ?? qReq.pickup_lat ?? prev.pickupLat ?? null,
                pickupLng: src.pickupLng ?? src.pickup_lng ?? src.pickup?.lng ?? qReq.pickup_lng ?? prev.pickupLng ?? null,

                deliveryCompany: src.delivery?.company || src.deliveryCompany || src.delivery_company || qReq.delivery_company || prev.deliveryCompany || '',
                deliveryContactName: src.delivery?.contact || src.deliveryContactName || src.delivery_contact_name || qReq.delivery_contact_name || prev.deliveryContactName || '',
                deliveryPhone: src.delivery?.phone || src.deliveryPhone || src.delivery_phone || qReq.delivery_phone || prev.deliveryPhone || '',
                deliveryEmail: src.delivery?.email || src.deliveryEmail || src.delivery_email || qReq.delivery_email || prev.deliveryEmail || '',
                deliveryCountry: src.delivery?.country || src.deliveryCountry || src.delivery_country || qReq.delivery_country || prev.deliveryCountry || 'Ireland',
                deliveryState: src.delivery?.state || src.deliveryState || src.delivery_state || qReq.delivery_state || prev.deliveryState || '',
                deliveryCity: deliveryCityName || prev.deliveryCity || '',
                deliveryZip: src.delivery?.zip || src.deliveryZip || src.delivery_zip || qReq.delivery_zip || prev.deliveryZip || '',
                deliveryAddress: hasAddressValue(deliveryAddress) ? String(deliveryAddress) : prev.deliveryAddress || '',
                deliveryInstructions: src.delivery?.instructions || src.deliveryInstructions || src.delivery_instructions || qReq.delivery_instructions || prev.deliveryInstructions || '',
                deliveryLat: src.deliveryLat ?? src.delivery_lat ?? src.delivery?.lat ?? qReq.delivery_lat ?? prev.deliveryLat ?? null,
                deliveryLng: src.deliveryLng ?? src.delivery_lng ?? src.delivery?.lng ?? qReq.delivery_lng ?? prev.deliveryLng ?? null,
                distanceKm: src.distanceKm ?? src.distance_km ?? qReq.distance_km ?? prev.distanceKm ?? null,
                estimatedDurationMinutes: src.estimatedDurationMinutes ?? src.estimated_duration_minutes ?? qReq.estimated_duration_minutes ?? prev.estimatedDurationMinutes ?? null,

                vehicleType: src.vehicleType || src.vehicle_type || src.vehicle || src.logistics?.vehicleType || qReq.vehicle_type || prev.vehicleType || '',
                loadType: src.loadType || src.load_type || src.pallet_type || src.load || qReq.load_type || prev.loadType || '',
                itemsCount: src.itemsCount ? String(src.itemsCount) : (src.items_count ? String(src.items_count) : (qReq.items_count ? String(qReq.items_count) : prev.itemsCount)),
                palletsCount: src.palletsCount ? String(src.palletsCount) : (src.pallets_count ? String(src.pallets_count) : (qReq.pallets_count ? String(qReq.pallets_count) : prev.palletsCount)),
                weight: cleanWeight || prev.weight || '',
                volume: cleanVolume || prev.volume || '',
                dimensions: mappedDimensions ?? prev.dimensions,

                stackable: Boolean(src.stackable ?? qReq.stackable ?? prev.stackable),
                fragile: Boolean(src.fragile ?? qReq.fragile ?? prev.fragile),
                hazardous: Boolean(src.hazardous ?? qReq.hazardous ?? prev.hazardous),
                tempControlled: Boolean(src.tempControlled ?? src.temp_controlled ?? qReq.temp_controlled ?? prev.tempControlled),
                oversized: Boolean(src.oversized ?? qReq.oversized ?? prev.oversized),
                perishable: Boolean(src.perishable ?? qReq.perishable ?? prev.perishable),
                loadingRequired: Boolean(src.loadingRequired ?? src.loading_required ?? qReq.loading_required ?? prev.loadingRequired),
                unloadingRequired: Boolean(src.unloadingRequired ?? src.unloading_required ?? qReq.unloading_required ?? prev.unloadingRequired),
                packaging: Boolean(src.packaging ?? qReq.packaging ?? prev.packaging),
                insurance: Boolean(src.insurance ?? qReq.insurance ?? prev.insurance),
                liftGate: Boolean(src.liftGate ?? src.lift_gate ?? qReq.lift_gate ?? prev.liftGate),
                whiteGlove: Boolean(src.whiteGlove ?? src.white_glove ?? qReq.white_glove ?? prev.whiteGlove),
                assembly: Boolean(src.assembly ?? qReq.assembly ?? prev.assembly),
                insideDelivery: Boolean(src.insideDelivery ?? src.inside_delivery ?? qReq.inside_delivery ?? prev.insideDelivery),
                storage: Boolean(src.storage ?? qReq.storage ?? prev.storage),

                budget: rawBudget || prev.budget || '',
                customerNotes: src.customerNotes || src.customer_notes || src.notes || qReq.customer_notes || prev.customerNotes || '',
                specialInstructions: src.specialInstructions || src.special_instructions || qReq.special_instructions || prev.specialInstructions || '',
                internalReference: src.internalReference || `REPEAT-${origOrderNum}`,
                targetSupplierId: src.target_supplier_id || src.supplier_id || src.supplier?.id || prev.targetSupplierId || '',
                targetSupplierName: src.target_supplier_name || src.supplier_name || src.carrier_name || src.supplier?.company_name || src.supplier?.name || prev.targetSupplierName || '',
                receiveMultiple: true,
            }));
        };

        if (repeatData) {
            applyRepeatPayload(repeatData);
        }

        // If navigated via ?repeat=ID or if repeatData is a compact summary row missing full address/details,
        // fetch full order details from the API so Collection/Delivery addresses and specs populate completely.
        const missingAddresses =
            !repeatData ||
            (!hasAddressValue(repeatData.pickupAddress || repeatData.pickup_address || repeatData.pickup?.address || repeatData.logistics?.pickupAddress) &&
                !hasAddressValue(repeatData.deliveryAddress || repeatData.delivery_address || repeatData.delivery?.address || repeatData.logistics?.deliveryAddress));

        const orderLookupId = repeatIdParam || repeatData?.rawId || repeatData?.order_id || repeatData?.id;

        if (orderLookupId && missingAddresses) {
            const cleanOrderId = String(orderLookupId).replace(/^ORD-0*/i, '');
            if (cleanOrderId && /^\d+$/.test(cleanOrderId)) {
                apiClient
                    .get(`${ENDPOINTS.CUSTOMER.ORDERS}/${cleanOrderId}`)
                    .then((res) => {
                        const fullOrder = res.data?.data || res.data;
                        if (fullOrder && !cancelled) {
                            applyRepeatPayload(fullOrder);
                        }
                    })
                    .catch(() => {
                        // Keep already-applied summary fields if order lookup fails
                    });
            }
        }

        return () => {
            cancelled = true;
        };
    }, [repeatData, repeatIdParam, setFormData]);

    return { isRepeatMode, setIsRepeatMode, repeatSource, setRepeatSource };
};

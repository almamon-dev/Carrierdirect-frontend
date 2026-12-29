import { decryptId } from '@/lib/encryption';
import { resolveQuoteDistance } from '@/utils/geoDistance';

import { ExtraChargeItem, NormalizedCustomerOrder } from '../types/orderDetail.types';
import { calculateOrderPricing, calculatePayLaterDaysLeft } from './customerOrderPricingUtils';
import { resolveCustomerOrderStatus, resolveCustomerPaymentStatus } from './customerOrderStatusUtils';
import { buildCustomerOrderTimeline } from './customerOrderTimelineUtils';

export type { ExtraChargeItem, NormalizedCustomerOrder };
export { buildCustomerOrderTimeline };

export const buildNormalizedCustomerOrder = (
    paramId: string | undefined,
    foundOrder: any,
    isPodAcceptedState?: boolean,
    isPaidOverride?: boolean
): NormalizedCustomerOrder => {
    const decryptedParamId = paramId ? decryptId(paramId) : undefined;
    const rawId = foundOrder?.id || decryptedParamId || '1';
    const cleanNumericId = String(rawId).replace(/^ORD-0*/i, '') || '1';
    const formattedId = foundOrder?.order_number || foundOrder?.order_id || (
        decryptedParamId
            ? (decryptedParamId.startsWith('ORD-') ? decryptedParamId : `ORD-${String(decryptedParamId).replace(/^ORD-0*/i, '').padStart(4, '0')}`)
            : `ORD-${String(cleanNumericId).padStart(4, '0')}`
    );

    // Status Normalization
    const rawStatus = (foundOrder?.status_raw || foundOrder?.status || 'confirmed').toLowerCase().trim();
    const { displayStatus, isPodAccepted } = resolveCustomerOrderStatus(rawStatus, Boolean(isPodAcceptedState));

    // Payment Status Normalization
    const { paymentStatus, isPaid, isEscrow, isPayLater } = resolveCustomerPaymentStatus(foundOrder, cleanNumericId, isPaidOverride);

    const plInvoiceObj = foundOrder?.pay_later_invoice || null;
    const payLaterDueDate = plInvoiceObj?.due_at
        ? new Date(plInvoiceObj.due_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
        : (foundOrder?.due_date || foundOrder?.pay_later_due_date || (isPayLater ? '30 Days after POD' : ''));
    const payLaterDaysLeft = (isPayLater && plInvoiceObj?.due_at) ? calculatePayLaterDaysLeft(payLaterDueDate) : undefined;
    const payLaterTimeLeftFormatted = isPayLater
        ? (payLaterDaysLeft === 0 ? 'Due Today' : payLaterDaysLeft === 1 ? '1 Day Left' : `${payLaterDaysLeft} Days Left`)
        : undefined;

    // Address & City Normalization
    const pickupAddress = foundOrder?.pickup_address || foundOrder?.pickupAddress || foundOrder?.quote_request?.pickup_address || '-';
    const deliveryAddress = foundOrder?.delivery_address || foundOrder?.deliveryAddress || foundOrder?.quote_request?.delivery_address || '-';
    const fromCity = foundOrder?.pickup_city || foundOrder?.quote_request?.pickup_city || (pickupAddress !== 'Origin Address' ? pickupAddress.split(',')[0]?.trim() : '') || '-';
    const toCity = foundOrder?.delivery_city || foundOrder?.quote_request?.delivery_city || (deliveryAddress !== 'Destination Address' ? deliveryAddress.split(',')[0]?.trim() : '') || '-';

    // GPS Coordinates
    const pickupLat = foundOrder?.pickup_lat !== undefined && foundOrder?.pickup_lat !== null ? Number(foundOrder.pickup_lat) : (foundOrder?.quote_request?.pickup_lat ? Number(foundOrder.quote_request.pickup_lat) : null);
    const pickupLng = foundOrder?.pickup_lng !== undefined && foundOrder?.pickup_lng !== null ? Number(foundOrder.pickup_lng) : (foundOrder?.quote_request?.pickup_lng ? Number(foundOrder.quote_request.pickup_lng) : null);
    const deliveryLat = foundOrder?.delivery_lat !== undefined && foundOrder?.delivery_lat !== null ? Number(foundOrder.delivery_lat) : (foundOrder?.quote_request?.delivery_lat ? Number(foundOrder.quote_request.delivery_lat) : null);
    const deliveryLng = foundOrder?.delivery_lng !== undefined && foundOrder?.delivery_lng !== null ? Number(foundOrder.delivery_lng) : (foundOrder?.quote_request?.delivery_lng ? Number(foundOrder.quote_request.delivery_lng) : null);

    // Distance Resolution
    const resolvedDistance = resolveQuoteDistance(foundOrder);
    let distanceFormatted = '—';
    if (foundOrder?.distance && String(foundOrder.distance).trim() !== '' && foundOrder.distance !== '—') {
        distanceFormatted = String(foundOrder.distance).toLowerCase().includes('km') || String(foundOrder.distance).toLowerCase().includes('mi')
            ? String(foundOrder.distance)
            : `${foundOrder.distance} km`;
    } else if (foundOrder?.distance_km !== undefined && foundOrder?.distance_km !== null && !isNaN(Number(foundOrder.distance_km)) && Number(foundOrder.distance_km) > 0) {
        distanceFormatted = `${Number(foundOrder.distance_km).toLocaleString()} km`;
    } else if (resolvedDistance.distanceStr && resolvedDistance.distanceStr !== '—') {
        distanceFormatted = resolvedDistance.distanceStr;
    }

    const distanceKmVal = Number(foundOrder?.distance_km ?? resolvedDistance.distanceKm ?? 0);

    // Pricing calculation
    const { pricing } = calculateOrderPricing(foundOrder, isPaid, isPayLater);

    // Supplier Info
    const supplierObj = foundOrder?.supplier || {};
    const supplierName = foundOrder?.supplier_name || foundOrder?.carrier_name || supplierObj?.company_name || supplierObj?.name || '';
    const supplierAvatar = foundOrder?.supplier_avatar || foundOrder?.carrier_avatar || supplierObj?.profile_picture || supplierObj?.avatar;
    const supplierRating = Number(foundOrder?.carrier_rating ?? supplierObj?.rating ?? foundOrder?.rating ?? 0.0);
    const rawCompletedLoads = supplierObj?.completed_orders_count ?? supplierObj?.completed_orders ?? foundOrder?.completed_orders_count ?? foundOrder?.completed_orders;
    const completedOrders = typeof rawCompletedLoads === "string" ? (rawCompletedLoads.replace(/\D/g, "") || rawCompletedLoads) : (rawCompletedLoads ?? 0);

    // Vehicle Info
    const vehicleType = foundOrder?.vehicle || foundOrder?.vehicle_type || foundOrder?.truck_type || '-';
    const vehicleNumber = foundOrder?.vehicle_plate || foundOrder?.vehicle_number || foundOrder?.driver_plate || '-';
    const cargoWeight = foundOrder?.weight || foundOrder?.cargo_weight || foundOrder?.total_weight || '-';
    const goodsType = foundOrder?.type_of_pallets || foundOrder?.pallets || foundOrder?.items_summary || foundOrder?.goods_type || '-';

    // Driver Info & Live GPS Telemetry
    const driverName = foundOrder?.driver_name || foundOrder?.driver?.name;
    const driverPhone = foundOrder?.driver_phone || foundOrder?.driver?.phone;
    const driverEmail = foundOrder?.driver_email || foundOrder?.driver?.email;
    const rawDriverLat = foundOrder?.driver_lat ?? foundOrder?.driver?.latitude ?? foundOrder?.tracking?.driver_lat;
    const rawDriverLng = foundOrder?.driver_lng ?? foundOrder?.driver?.longitude ?? foundOrder?.tracking?.driver_lng;
    const driverLat = rawDriverLat !== undefined && rawDriverLat !== null && !isNaN(Number(rawDriverLat)) ? Number(rawDriverLat) : null;
    const driverLng = rawDriverLng !== undefined && rawDriverLng !== null && !isNaN(Number(rawDriverLng)) ? Number(rawDriverLng) : null;
    const driverCurrentLocation = foundOrder?.driver_current_location || foundOrder?.driver?.current_location || foundOrder?.tracking?.current_location || '';
    const driverLocationUpdatedHuman = foundOrder?.driver_location_updated_human || foundOrder?.driver?.last_location_updated_human || foundOrder?.tracking?.updated_human || 'Just now';
    const lastLocationUpdatedAt = foundOrder?.driver_location_updated_at || foundOrder?.driver?.last_location_updated_at || foundOrder?.product_location?.updated_at;
    const rawGpsStatus = foundOrder?.tracking_metrics?.gps_status || foundOrder?.driver?.gps_status || foundOrder?.product_location?.gps_status;
    const isLiveGps = foundOrder?.driver?.is_live_gps ?? (rawGpsStatus === 'live' || (driverLat !== null && driverLng !== null && !foundOrder?.driver?.is_stale_gps));
    const isStaleGps = foundOrder?.driver?.is_stale_gps ?? (rawGpsStatus === 'stale');

    // Product Current Location & Stage
    const prodLocObj = foundOrder?.product_location || {};
    const isCompletedOrDelivered = rawStatus === 'completed' || rawStatus === 'pod_accepted' || rawStatus === 'delivered' || rawStatus === 'pod_uploaded' || rawStatus === 'pod_review';
    const isInTransitStage = !isCompletedOrDelivered && (rawStatus === 'picked_up' || rawStatus === 'in_transit');
    const resolvedStage: 'at_pickup' | 'in_transit' | 'delivered' =
        prodLocObj.stage || (isCompletedOrDelivered ? 'delivered' : isInTransitStage ? 'in_transit' : 'at_pickup');

    const resolvedStatusLabel: string =
        prodLocObj.status_label ||
        (resolvedStage === 'delivered'
            ? 'Delivered at Destination'
            : resolvedStage === 'in_transit'
            ? 'In Transit — En Route to Destination'
            : driverName
            ? 'At Pickup Facility (Driver Assigned)'
            : 'At Pickup Facility (Ready for Dispatch)');

    const resolvedCurrentAddress: string =
        prodLocObj.current_address ||
        (resolvedStage === 'delivered'
            ? (deliveryAddress !== '-' ? deliveryAddress : toCity)
            : resolvedStage === 'in_transit'
            ? (driverCurrentLocation || `In Transit (${fromCity} → ${toCity})`)
            : (pickupAddress !== '-' ? pickupAddress : fromCity));

    const resolvedCurrentCity: string =
        prodLocObj.current_city ||
        (resolvedStage === 'delivered'
            ? toCity
            : resolvedStage === 'in_transit'
            ? (driverCurrentLocation || fromCity)
            : fromCity);

    const resolvedProductLat =
        prodLocObj.latitude !== undefined && prodLocObj.latitude !== null
            ? Number(prodLocObj.latitude)
            : (resolvedStage === 'delivered' ? deliveryLat : (resolvedStage === 'in_transit' && driverLat ? driverLat : pickupLat));

    const resolvedProductLng =
        prodLocObj.longitude !== undefined && prodLocObj.longitude !== null
            ? Number(prodLocObj.longitude)
            : (resolvedStage === 'delivered' ? deliveryLng : (resolvedStage === 'in_transit' && driverLng ? driverLng : pickupLng));

    // Product / Cargo Items
    const rawItemsList = Array.isArray(foundOrder?.product_items)
        ? foundOrder.product_items
        : Array.isArray(foundOrder?.items)
        ? foundOrder.items
        : [];
    const productItems = rawItemsList.length > 0
        ? rawItemsList.map((it: any, idx: number) => ({
              id: it.id ?? idx + 1,
              itemType: it.item_type || it.itemType || goodsType || 'Freight Cargo',
              quantity: Number(it.quantity ?? 1),
              dimensions: it.dimensions || (it.length && it.width && it.height ? `${it.length} × ${it.width} × ${it.height} cm` : foundOrder?.dimensions || null),
              weight: it.weight !== undefined && it.weight !== null ? Number(it.weight) : null,
              weightFormatted: it.weight_formatted || (it.weight ? `${it.weight} KG` : (cargoWeight !== '-' ? String(cargoWeight) : null)),
          }))
        : [
              {
                  id: 1,
                  itemType: goodsType !== '-' ? goodsType : (foundOrder?.load_type || 'Freight Cargo'),
                  quantity: 1,
                  dimensions: foundOrder?.dimensions || null,
                  weight: foundOrder?.weight_raw ? Number(foundOrder.weight_raw) : null,
                  weightFormatted: cargoWeight !== '-' ? (String(cargoWeight).toUpperCase().includes('KG') ? String(cargoWeight) : `${cargoWeight} KG`) : null,
              },
          ];

    const estimatedDurationMinutes = foundOrder?.estimated_duration_minutes ? Number(foundOrder.estimated_duration_minutes) : null;

    // POD Info
    const rawPod = String(foundOrder?.pod_status || foundOrder?.tracking?.pod_status || '').toLowerCase().trim();
    const podReviewObj = foundOrder?.pod_review || null;
    const isPodFlagged = rawPod === 'flagged' || Boolean(podReviewObj?.is_flagged);
    const isPodDisputed = rawPod === 'disputed' || Boolean(foundOrder?.active_dispute);
    const isPodRejected = rawPod === 'rejected' || Boolean(foundOrder?.pod_replacement_requested);
    const hasPodDoc = Boolean(
        foundOrder?.proof_of_delivery || foundOrder?.pod?.file_url || foundOrder?.pod?.proof ||
        foundOrder?.pod_url || foundOrder?.pod_file || foundOrder?.pod_document_url ||
        foundOrder?.tracking?.proof || foundOrder?.signature || foundOrder?.pod_signature
    );

    const isPodAcceptedCalculated = Boolean(
        !isPodRejected && !isPodDisputed && !isPodFlagged && (
            isPodAccepted || rawStatus === 'completed' || rawStatus === 'pod_accepted' ||
            rawPod === 'confirmed' || rawPod === 'accepted' || rawPod === 'approved'
        )
    );

    const isDeliveredStage = rawStatus === 'delivered' || rawStatus === 'pod_uploaded' || rawStatus === 'pod_review';
    const isPodAvailable = !isPodAcceptedCalculated && !isPodRejected && (hasPodDoc || isDeliveredStage || isPodFlagged || isPodDisputed);

    return {
        id: formattedId,
        rawId: cleanNumericId,
        orderNumber: formattedId,
        status: displayStatus,
        rawStatus: rawStatus,
        rawMilestoneStatus: foundOrder?.raw_milestone_status ? String(foundOrder.raw_milestone_status).toLowerCase().trim() : rawStatus,
        isRelay: Boolean(foundOrder?.is_relay),
        currentActiveLeg: foundOrder?.current_active_leg ? Number(foundOrder.current_active_leg) : 1,
        hubLocation: foundOrder?.hub_location || undefined,
        handover: foundOrder?.handover || null,
        shipmentLegs: Array.isArray(foundOrder?.shipment_legs) ? foundOrder.shipment_legs : [],
        paymentStatus: paymentStatus,
        isPaid: isPaid,
        isEscrow: isEscrow,
        isPayLater: isPayLater || foundOrder?.payment_term === 'pay_later',
        paymentModel: foundOrder?.payment_model,
        paymentTerm: foundOrder?.payment_term,
        payoutStatus: foundOrder?.payout_status || null,
        activeDispute: foundOrder?.active_dispute || null,
        payLaterInvoice: plInvoiceObj,
        payLaterDueDate: payLaterDueDate,
        payLaterDaysLeft: payLaterDaysLeft,
        payLaterTimeLeftFormatted: payLaterTimeLeftFormatted,
        pickup: {
            city: fromCity,
            address: pickupAddress,
            company: foundOrder?.pickup_company || foundOrder?.quote_request?.pickup_company || '',
            contactName: foundOrder?.pickup_contact_name || foundOrder?.quote_request?.pickup_contact_name || '-',
            contactPhone: foundOrder?.pickup_phone || foundOrder?.pickup_contact_phone || foundOrder?.quote_request?.pickup_phone || '-',
            contactEmail: foundOrder?.pickup_email || foundOrder?.quote_request?.pickup_email || '',
            date: foundOrder?.pickup_date || foundOrder?.created_at?.slice(0, 10) || new Date().toISOString().slice(0, 10),
            time: foundOrder?.pickup_time || (foundOrder?.quote_request?.pickup_time_from ? foundOrder.quote_request.pickup_time_from.slice(0, 5) : ''),
            lat: pickupLat,
            lng: pickupLng,
            instructions: foundOrder?.pickup_instructions || foundOrder?.quote_request?.pickup_instructions || '',
        },
        delivery: {
            city: toCity,
            address: deliveryAddress,
            company: foundOrder?.delivery_company || foundOrder?.quote_request?.delivery_company || '',
            contactName: foundOrder?.delivery_contact_name || foundOrder?.quote_request?.delivery_contact_name || '-',
            contactPhone: foundOrder?.delivery_phone || foundOrder?.delivery_contact_phone || foundOrder?.quote_request?.delivery_phone || '-',
            contactEmail: foundOrder?.delivery_email || foundOrder?.quote_request?.delivery_email || '',
            date: foundOrder?.delivery_date || foundOrder?.delivery_date_to || new Date().toISOString().slice(0, 10),
            time: foundOrder?.delivery_time || (foundOrder?.quote_request?.delivery_time_to ? foundOrder.quote_request.delivery_time_to.slice(0, 5) : ''),
            lat: deliveryLat,
            lng: deliveryLng,
            instructions: foundOrder?.delivery_instructions || foundOrder?.quote_request?.delivery_instructions || '',
        },
        route: `${fromCity} → ${toCity}`,
        distance: distanceFormatted,
        distanceKm: distanceKmVal,
        estimatedDurationMinutes: estimatedDurationMinutes,
        pickupLat: pickupLat,
        pickupLng: pickupLng,
        deliveryLat: deliveryLat,
        deliveryLng: deliveryLng,
        driverLat: driverLat,
        driverLng: driverLng,
        driverCurrentLocation: driverCurrentLocation,
        driverLocationUpdatedHuman: driverLocationUpdatedHuman,
        productLocation: {
            stage: resolvedStage,
            statusLabel: resolvedStatusLabel,
            currentAddress: resolvedCurrentAddress,
            currentCity: resolvedCurrentCity,
            latitude: resolvedProductLat,
            longitude: resolvedProductLng,
            hasLiveGps: Boolean(driverLat !== null && driverLng !== null && isLiveGps),
            isStaleGps: Boolean(driverLat !== null && driverLng !== null && isStaleGps),
            gpsStatus: (rawGpsStatus as any) || (driverLat && driverLng ? (isLiveGps ? 'live' : 'stale') : 'unavailable'),
            updatedAt: lastLocationUpdatedAt || foundOrder?.updated_at,
            updatedHuman: prodLocObj.updated_human || driverLocationUpdatedHuman,
        },
        productItems: productItems,
        estArrival: foundOrder?.estimated_delivery || foundOrder?.estimated_time || foundOrder?.eta || 'Scheduled',
        vehicle: {
            type: vehicleType,
            number: vehicleNumber,
            capacity: cargoWeight ? (String(cargoWeight).toUpperCase().includes('KG') ? String(cargoWeight) : `${cargoWeight} kg`) : '-',
            goodsType: goodsType,
            dimensions: foundOrder?.dimensions || '-',
        },
        driver: driverName ? {
            name: driverName,
            phone: driverPhone || '',
            email: driverEmail || '',
            plate: vehicleNumber,
            latitude: driverLat,
            longitude: driverLng,
            currentLocation: driverCurrentLocation,
            lastLocationUpdatedAt: lastLocationUpdatedAt,
            lastUpdatedHuman: driverLocationUpdatedHuman,
            isLiveGps: isLiveGps,
            isStaleGps: isStaleGps,
            gpsStatus: (rawGpsStatus as any) || (driverLat && driverLng ? (isLiveGps ? 'live' : 'stale') : 'unavailable'),
        } : undefined,
        hubLat: foundOrder?.hub_lat !== undefined && foundOrder?.hub_lat !== null ? Number(foundOrder.hub_lat) : null,
        hubLng: foundOrder?.hub_lng !== undefined && foundOrder?.hub_lng !== null ? Number(foundOrder.hub_lng) : null,
        nextDestination: foundOrder?.next_destination,
        trackingMetrics: foundOrder?.tracking_metrics ? {
            totalDistanceKm: foundOrder.tracking_metrics.total_distance_km !== undefined ? Number(foundOrder.tracking_metrics.total_distance_km) : null,
            totalDistanceFormatted: foundOrder.tracking_metrics.total_distance_formatted,
            distanceToNextKm: foundOrder.tracking_metrics.distance_to_next_destination_km !== undefined ? Number(foundOrder.tracking_metrics.distance_to_next_destination_km) : null,
            distanceToNextFormatted: foundOrder.tracking_metrics.distance_to_next_destination_formatted,
            estimatedTravelTimeMinutes: foundOrder.tracking_metrics.estimated_travel_time_minutes !== undefined ? Number(foundOrder.tracking_metrics.estimated_travel_time_minutes) : null,
            estimatedTravelTimeFormatted: foundOrder.tracking_metrics.estimated_travel_time_formatted,
            gpsStatus: foundOrder.tracking_metrics.gps_status,
            gpsLastUpdatedAt: foundOrder.tracking_metrics.gps_last_updated_at,
            gpsLastUpdatedHuman: foundOrder.tracking_metrics.gps_last_updated_human,
        } : undefined,
        supplier: {
            id: supplierObj?.id || foundOrder?.supplier_id || 2,
            name: supplierName || '',
            avatar: supplierAvatar,
            verified: Boolean(supplierObj?.is_verified ?? foundOrder?.supplier?.is_verified ?? true),
            rating: supplierRating > 0 ? supplierRating : 0.0,
            reviews: Number(supplierObj?.reviews_count ?? foundOrder?.supplier?.reviews_count ?? foundOrder?.reviews_count ?? 0),
            completedOrders: (supplierObj?.completed_orders_count ?? supplierObj?.completed_orders ?? completedOrders ?? 0),
            successRate: supplierObj?.success_rate || foundOrder?.supplier?.success_rate || foundOrder?.success_rate || "100%",
            responseTime: supplierObj?.response_time || foundOrder?.supplier?.response_time || foundOrder?.response_time || "< 15 mins",
            location: supplierObj?.location || foundOrder?.supplier_location || (supplierObj?.city ? (supplierObj.city + (supplierObj.country ? ", " + supplierObj.country : "")) : "Dhaka, Bangladesh"),
            memberSince: supplierObj?.member_since || foundOrder?.supplier?.member_since || "----",
            phone: supplierObj?.phone || foundOrder?.supplier_phone || '',
            email: supplierObj?.email || foundOrder?.supplier_email || '',
        },
        pricing: pricing,
        pod: {
            status: rawPod,
            isAvailable: isPodAvailable,
            isAccepted: isPodAcceptedCalculated,
            isRejected: isPodRejected,
            isFlagged: isPodFlagged,
            flagReason: podReviewObj?.flag_reason || null,
            autoApproveAt: podReviewObj?.auto_approve_at || null,
            secondsUntilAutoApproval: podReviewObj?.seconds_until_auto_approval ?? null,
            distanceMeters: podReviewObj?.distance_meters ?? null,
            rejectionReason: foundOrder?.pod_rejection_reason || foundOrder?.pod?.rejection_reason || '',
            rejectedAt: foundOrder?.pod_rejected_at || '',
            acceptedAt: foundOrder?.pod_accepted_at || '',
            replacementRequested: Boolean(foundOrder?.pod_replacement_requested),
            podHistory: Array.isArray(foundOrder?.pod_history) ? foundOrder.pod_history : [],
            fileUrl: foundOrder?.pod_document_url || foundOrder?.proof_of_delivery || foundOrder?.pod?.file_url || foundOrder?.pod_url || '',
            fileName: foundOrder?.pod_file_name || 'POD_Receipt.pdf',
            signatureUrl: foundOrder?.signature || foundOrder?.pod_signature || foundOrder?.pod?.signature || '',
            receiverName: foundOrder?.receiver_name || foundOrder?.pod?.receiver_name || '',
            note: foundOrder?.pod?.note || foundOrder?.pod_note || '',
            uploadedAt: foundOrder?.pod_uploaded_at || foundOrder?.pod?.uploaded_at || '',
        },
        isRated: Boolean(foundOrder?.is_rated || foundOrder?.customer_review || foundOrder?.rating_given),
        isGuestSupplier: Boolean(
            foundOrder?.is_guest_supplier ||
            supplierObj?.is_guest_supplier ||
            supplierObj?.supplier_access_mode === 'shipment_scoped'
        ),
        quoteId: foundOrder?.quote_id || foundOrder?.quote_request_id || cleanNumericId,
        orderType: foundOrder?.order_type || 'Standard Freight',
        serviceType: foundOrder?.service_type || 'Direct Dispatch',
        reference: foundOrder?.reference || `REF-${cleanNumericId}`,
        instructions: foundOrder?.instructions || '-',
        loadType: foundOrder?.load_type || 'Full Truckload',
        createdAt: foundOrder?.created_at_formatted || foundOrder?.created_at || foundOrder?.date || '',
        trackingHistory: Array.isArray(foundOrder?.tracking?.history) ? foundOrder.tracking.history : (Array.isArray(foundOrder?.updates) ? foundOrder.updates : (Array.isArray(foundOrder?.live_updates) ? foundOrder.live_updates : [])),
        updates: Array.isArray(foundOrder?.updates) ? foundOrder.updates : (Array.isArray(foundOrder?.live_updates) ? foundOrder.live_updates : []),
    };
};

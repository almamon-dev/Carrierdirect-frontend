export interface ExtraChargeItem {
    id?: string | number;
    name: string;
    amount: number;
    amountFormatted: string;
}

export interface OrderLocationInfo {
    city: string;
    address: string;
    company?: string;
    contactName: string;
    contactPhone: string;
    contactEmail?: string;
    date: string;
    time: string;
    lat?: number | null;
    lng?: number | null;
    instructions?: string;
}

export interface OrderVehicleInfo {
    type: string;
    number: string;
    capacity: string;
    goodsType: string;
    dimensions?: string;
}

export interface OrderDriverInfo {
    name: string;
    phone: string;
    email?: string;
    plate: string;
    avatar?: string;
    latitude?: number | null;
    longitude?: number | null;
    currentLocation?: string;
    lastLocationUpdatedAt?: string;
    lastUpdatedHuman?: string;
    isLiveGps?: boolean;
    isStaleGps?: boolean;
    gpsStatus?: 'live' | 'stale' | 'unavailable';
}

export interface ProductLocationDetails {
    stage: 'at_pickup' | 'in_transit' | 'delivered';
    statusLabel: string;
    currentAddress: string;
    currentCity: string;
    latitude?: number | null;
    longitude?: number | null;
    hasLiveGps: boolean;
    isStaleGps?: boolean;
    gpsStatus?: 'live' | 'stale' | 'unavailable';
    updatedAt?: string;
    updatedHuman: string;
}

export interface OrderProductItem {
    id: number | string;
    itemType: string;
    quantity: number;
    dimensions?: string | null;
    weight?: number | null;
    weightFormatted?: string | null;
}

export interface OrderSupplierDetails {
    id?: string | number;
    name: string;
    avatar?: string;
    verified: boolean;
    rating: number;
    reviews: number;
    completedOrders: string | number;
    successRate: string;
    responseTime: string;
    location?: string;
    memberSince: string;
    phone?: string;
    email?: string;
}

export interface OrderPricingDetails {
    base: number;
    extra: number;
    extraCharges: ExtraChargeItem[];
    platformFee?: number;
    platformFeeFormatted?: string;
    platformFeePercent?: number;
    quoteAmount?: number;
    quoteFormatted?: string;
    total: number;
    baseFormatted: string;
    extraFormatted: string;
    totalFormatted: string;
    advancePaid: number;
    due: number;
    advanceFormatted: string;
    dueFormatted: string;
}

export interface OrderPodDetails {
    status?: string;
    isAvailable: boolean;
    isAccepted: boolean;
    isRejected?: boolean;
    isFlagged?: boolean;
    flagReason?: string | null;
    autoApproveAt?: string | null;
    secondsUntilAutoApproval?: number | null;
    distanceMeters?: number | null;
    rejectionReason?: string;
    rejectedAt?: string;
    acceptedAt?: string;
    replacementRequested?: boolean;
    podHistory?: Array<{
        version: number;
        file_url?: string;
        receiver_name?: string;
        uploaded_at?: string;
        uploaded_by_type?: string;
        uploaded_by_name?: string;
        status?: string;
        rejection_reason?: string;
        rejected_at?: string;
        accepted_at?: string;
        note?: string;
    }>;
    fileUrl?: string;
    fileName?: string;
    signatureUrl?: string;
    receiverName?: string;
    note?: string;
    uploadedAt?: string;
}

export interface NormalizedCustomerOrder {
    id: string;
    rawId: string | number;
    orderNumber: string;
    status: string;
    rawStatus: string;
    paymentStatus: string;
    isPaid: boolean;
    isEscrow: boolean;
    isPayLater: boolean;
    paymentModel?: string;
    paymentTerm?: string;
    payoutStatus?: string | null;
    activeDispute?: {
        id: number;
        dispute_number: string;
        type: string;
        status: string;
        reason: string;
    } | null;
    payLaterInvoice?: {
        id: number;
        invoice_number: string;
        status: string;
        total_amount_cents: number;
        due_at?: string | null;
        is_overdue?: boolean;
        requires_sca_action?: boolean;
        sca_client_secret?: string | null;
        bank_transfer_reference?: string | null;
    } | null;
    payLaterDueDate: string;
    payLaterDaysLeft?: number;
    payLaterTimeLeftFormatted?: string;
    paymentMethod?: string;
    pickup: OrderLocationInfo;
    delivery: OrderLocationInfo;
    route: string;
    distance: string;
    distanceKm?: number | null;
    estimatedDurationMinutes?: number | null;
    pickupLat?: number | null;
    pickupLng?: number | null;
    deliveryLat?: number | null;
    deliveryLng?: number | null;
    driverLat?: number | null;
    driverLng?: number | null;
    driverCurrentLocation?: string;
    driverLocationUpdatedHuman?: string;
    productLocation: ProductLocationDetails;
    productItems: OrderProductItem[];
    estArrival: string;
    vehicle: OrderVehicleInfo;
    driver?: OrderDriverInfo;
    supplier: OrderSupplierDetails;
    pricing: OrderPricingDetails;
    pod: OrderPodDetails;
    isRated: boolean;
    quoteId?: string | number;
    orderType?: string;
    serviceType?: string;
    reference?: string;
    instructions?: string;
    loadType?: string;
    createdAt?: string;
    trackingHistory?: any[];
    updates?: any[];
    rawMilestoneStatus?: string;
    isRelay?: boolean;
    currentActiveLeg?: number;
    hubLocation?: string;
    hubLat?: number | null;
    hubLng?: number | null;
    nextDestination?: {
        type: string;
        title: string;
        city: string;
        latitude?: number | null;
        longitude?: number | null;
    };
    trackingMetrics?: {
        totalDistanceKm?: number | null;
        totalDistanceFormatted?: string;
        distanceToNextKm?: number | null;
        distanceToNextFormatted?: string;
        estimatedTravelTimeMinutes?: number | null;
        estimatedTravelTimeFormatted?: string;
        gpsStatus?: 'live' | 'stale' | 'unavailable';
        gpsLastUpdatedAt?: string;
        gpsLastUpdatedHuman?: string;
    };
    handover?: {
        status?: string;
        hub_location?: string;
        handover_at?: string;
        accepted_at?: string;
    } | null;
    isGuestSupplier?: boolean;
    shipmentLegs?: Array<{
        leg_number: number;
        leg_type?: string;
        journey_leg?: string;
        driver_name?: string;
        driver_phone?: string;
        vehicle_plate?: string;
        vehicle_type?: string;
        status?: string;
        assigned_at?: string;
        completed_at?: string;
    }>;
}

export interface TimelineItem {
    id: number;
    status: string;
    time: string;
    completed: boolean;
    active: boolean;
    location?: string;
    description?: string;
    desc?: string;
    icon?: any;
    note?: string;
}

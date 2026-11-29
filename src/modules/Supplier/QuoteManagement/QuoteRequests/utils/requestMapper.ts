import { QuoteRequest } from '../../data/quoteRequestsData';
import { resolveSupplierQuoteStatus } from '../../utils/requestStatusTracker';
import { formatDisplayDate } from '@/lib/utils';
import { resolveAddress } from './addressHelpers';
import { resolveQuoteDistance } from '@/utils/geoDistance';

export function mapRawQuoteRequest(q: any): QuoteRequest {
    const numBudget = q.budget !== null && q.budget !== undefined && q.budget !== '' 
        ? parseFloat(String(q.budget).replace(/[^0-9.]/g, '')) 
        : 0;

    let budgetStr = 'Negotiable';
    if (!isNaN(numBudget) && numBudget > 0) {
        const rawB = String(q.budget);
        const hasSymbol = rawB.includes('€') || rawB.includes('$') || rawB.includes('৳') || rawB.includes('£');
        const currencySymbol = q.currency === '$' ? '$' : (q.currency === '৳' ? '৳' : (q.currency === '£' ? '£' : '€'));
        budgetStr = hasSymbol ? rawB : `${currencySymbol}${numBudget.toLocaleString()}`;
    }

    return {
        id: q.request_id || q.formatted_id || (q.id ? (String(q.id).startsWith('REQ-') ? q.id : `REQ-${String(q.id).padStart(4, '0')}`) : 'REQ-0000'),
        rawId: q.rawId || q.id,
        quoteId: q.quote_id || q.quoteId || q.my_quote?.id,
        title: q.title || q.request_title || 'Freight Load',
        request_title: q.request_title || q.title || 'Freight Load',
        my_quote: q.my_quote || null,
        myQuote: q.my_quote || null,
        slug: String(q.slug || q.id),
        requestDate: q.requestDate || formatDisplayDate(q.requested_date || q.pickup_date || q.created_at),
        pickupDate: q.pickupDate || (q.pickup_date ? String(q.pickup_date).replace('Pickup: ', '') : undefined),
        pickupDateRaw: q.pickupDateRaw || q.pickup_date_raw,
        deliveryDate: q.deliveryDate || (q.delivery_date ? String(q.delivery_date).replace('Delivery: ', '') : undefined),
        deliveryDateRaw: q.deliveryDateRaw || q.delivery_date_raw,
        customer: q.customer?.name || q.customer || q.client_name || q.user?.name || '-',
        customerAvatar: q.customerAvatar || q.customer?.profile_picture || q.user?.avatar || '',
        customerRating: q.customerRating ?? q.customer?.rating ?? q.user?.rating ?? 0.0,
        pickup: q.pickup || resolveAddress(q, 'pickup'),
        delivery: q.delivery || resolveAddress(q, 'delivery'),
        distance: resolveQuoteDistance(q).distanceStr,
        budget: budgetStr,
        priority: q.priority || 'Normal',
        status: resolveSupplierQuoteStatus({
            ...q,
            status_raw: q.supplier_status || q.raw_status || q.status,
            status: q.supplier_status || q.status,
            supplier_status: q.supplier_status,
            has_quoted: Boolean(q.has_quoted || q.quote_submitted || (q.supplier_status && q.supplier_status.toLowerCase() === 'quoted')),
        }),
        quotesCount: Number(q.quotes_count ?? q.quotesCount ?? q.quotes_received ?? 0),
        quotesReceived: Number(q.quotes_count ?? q.quotesCount ?? q.quotes_received ?? 0),
        isQuoted: Boolean(q.has_quoted || q.quote_submitted || (q.supplier_status && q.supplier_status.toLowerCase() === 'quoted')),
        hasQuoted: Boolean(q.has_quoted || q.quote_submitted || (q.supplier_status && q.supplier_status.toLowerCase() === 'quoted')),
        supplierStatus: q.supplier_status,
        vehicleType: q.vehicleType || q.vehicle_type || 'Covered Van',
        loadType: q.loadType || q.load_type || 'Pallets',
        weight: q.weight ? (String(q.weight).includes('kg') ? q.weight : `${q.weight} kg`) : '—',
        volume: q.volume ? (String(q.volume).includes('m³') ? q.volume : `${q.volume} m³`) : '—',
        notes: q.customer_notes || q.additional_notes || q.notes || '',
        customerNotes: q.customer_notes || q.additional_notes || q.notes || '',
        specialInstructions: q.special_instructions || '',
        pickupInstructions: q.pickup_instructions || '',
        deliveryInstructions: q.delivery_instructions || '',
        isToday: q.isToday ?? q.is_today,
        isUpcoming: q.isUpcoming ?? q.is_upcoming,
        isUrgent: q.isUrgent ?? q.is_urgent,
        isRepeatOrder: Boolean(q.is_repeat_order || q.original_order_id || (q.internal_reference && String(q.internal_reference).startsWith('REPEAT-'))),
        originalOrderId: q.original_order_id || q.original_order?.id,
        originalOrderNumber: q.original_order_number || q.original_order?.order_number || (q.internal_reference && String(q.internal_reference).startsWith('REPEAT-') ? String(q.internal_reference).replace('REPEAT-', '') : undefined),
        repeatIndicator: q.repeat_indicator || q.repeat_badge,
        repeatBadge: q.repeat_badge || (q.is_repeat_order ? 'Repeat Order' : undefined),
    };
}

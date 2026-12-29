import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import apiClient from '@/lib/axios';
import { encryptId, decryptId } from '@/lib/encryption';
import { toast } from '@/hooks/use-toast';
import { OrderStatusModal } from '../OrderManagement/Details/components/OrderStatusModal';
import { OrderPODModal } from '../OrderManagement/Details/components/OrderPODModal';
import { PODOrderItem } from '../OrderManagement/POD/types';
import {
    CheckCircle2,
    Clock,
    FileText,
    Loader2,
    Lock,
    MapPin,
    MessageSquare,
    Package,
    Receipt,
    RefreshCw,
    Truck,
    Upload,
    ArrowRight,
    Calendar,
    User,
    ShieldAlert,
    Landmark,
    CreditCard,
    X,
} from 'lucide-react';

interface GuestShipmentCard {
    quoteRequestId: number;
    title: string;
    pickup: string;
    delivery: string;
    pickupDate?: string;
    vehicleType?: string;
    customerName: string;
    quoteId?: number;
    quoteAmount?: number;
    quoteStatus?: string;
    orderId?: number;
    orderNumber?: string;
    orderStatus?: string;
    orderStatusRaw?: string;
    podStatus?: string;
    hasPod?: boolean;
    currency: string;
    accessFeeRequired?: boolean;
    accessFeeAmount?: number;
    inviteToken?: string;
    payoutState?: 'paid' | 'bank_requested' | 'ready_to_claim' | 'escrow';
    netPayoutAmount?: number;
    payoutBankDetails?: {
        account_holder?: string;
        iban?: string;
        bic?: string | null;
        bank_name?: string | null;
    } | null;
}

const STEP_LABELS = [
    'Invited',
    'Unlock Access',
    'Chat & Quote',
    'Transit & POD',
    'Completed',
];

function resolveStepIndex(item: GuestShipmentCard): number {
    if (item.accessFeeRequired) {
        return 1;
    }
    const orderRaw = String(item.orderStatusRaw || item.orderStatus || '').toLowerCase().trim();
    const podRaw = String(item.podStatus || '').toLowerCase().trim();
    const isPodApproved = podRaw === 'approved' || podRaw === 'accepted' || podRaw === 'confirmed';

    if (orderRaw === 'completed' || orderRaw === 'pod_accepted' || isPodApproved) {
        return 4;
    }
    if (item.orderId) {
        return 3;
    }
    if (item.quoteId) {
        return 2;
    }
    return 2;
}

export default function GuestWorkspacePage() {
    const navigate = useNavigate();
    const { shipmentId } = useParams<{ shipmentId?: string }>();
    const parsedShipmentId = shipmentId ? Number(decryptId(shipmentId) || shipmentId) : null;
    const targetShipmentId = parsedShipmentId && !isNaN(parsedShipmentId) ? parsedShipmentId : null;
    const [items, setItems] = useState<GuestShipmentCard[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [statusTarget, setStatusTarget] = useState<GuestShipmentCard | null>(null);
    const [podTarget, setPodTarget] = useState<PODOrderItem | null>(null);
    const [pendingDeliveryOrderId, setPendingDeliveryOrderId] = useState<string | null>(null);
    const [isPodSubmitting, setIsPodSubmitting] = useState(false);
    const [claimingStripeOrderId, setClaimingStripeOrderId] = useState<number | null>(null);
    const [bankModalTarget, setBankModalTarget] = useState<GuestShipmentCard | null>(null);
    const [bankForm, setBankForm] = useState({ account_holder: '', iban: '', bic: '', bank_name: '' });
    const [isBankSubmitting, setIsBankSubmitting] = useState(false);

    const handleClaimStripePayout = async (item: GuestShipmentCard) => {
        if (!item.orderId) return;
        setClaimingStripeOrderId(item.orderId);
        try {
            const returnTo = targetShipmentId
                ? `/supplier/guest-workspace/${targetShipmentId}`
                : '/supplier/guest-workspace';
            const res: any = await apiClient.post('/supplier/stripe/connect', { return_to: returnTo });
            const url = res?.data?.url || res?.url;
            if (url) {
                window.location.href = url;
                return;
            }
            toast({ title: 'Unable to start Stripe', description: 'Please use Bank / IBAN payout below.', variant: 'destructive' });
        } catch (err: any) {
            toast({
                title: 'Stripe Connect Error',
                description: err?.response?.data?.message || err?.message || 'Could not generate Stripe Express link.',
                variant: 'destructive',
            });
        } finally {
            setClaimingStripeOrderId(null);
        }
    };

    const handleSubmitBankPayout = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!bankModalTarget?.orderId || isBankSubmitting) return;
        if (!bankForm.account_holder.trim() || !bankForm.iban.trim()) {
            toast({ title: 'Required', description: 'Account Holder Name and IBAN are required.', variant: 'destructive' });
            return;
        }
        setIsBankSubmitting(true);
        try {
            await apiClient.post('/supplier/guest-payout/bank-request', {
                order_id: bankModalTarget.orderId,
                account_holder: bankForm.account_holder.trim(),
                iban: bankForm.iban.trim(),
                bic: bankForm.bic.trim() || undefined,
                bank_name: bankForm.bank_name.trim() || undefined,
            });
            toast({
                title: 'Bank Details Saved',
                description: 'Our finance team will process your bank transfer shortly.',
                variant: 'success',
            });
            setBankModalTarget(null);
            setBankForm({ account_holder: '', iban: '', bic: '', bank_name: '' });
            await loadWorkspace(true);
        } catch (err: any) {
            toast({
                title: 'Submit Failed',
                description: err?.response?.data?.message || err?.message || 'Could not save bank payout details.',
                variant: 'destructive',
            });
        } finally {
            setIsBankSubmitting(false);
        }
    };
    const [payingInviteToken, setPayingInviteToken] = useState<string | null>(null);

    const handleStartAccessPayment = (item: GuestShipmentCard) => {
        const enc = item.inviteToken ? encryptId(item.inviteToken) : '';
        navigate(enc ? `/supplier/guest-checkout/${enc}` : '/supplier/guest-checkout');
    };

    const loadWorkspace = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);

        try {
            const [reqRes, quoteRes, orderRes, invRes, payoutRes] = await Promise.allSettled([
                apiClient.get('/supplier/available-requests'),
                apiClient.get('/supplier/quotes'),
                apiClient.get('/supplier/orders', { params: { tab: 'all', per_page: 100 } }),
                apiClient.get('/supplier/guest-invoice'),
                apiClient.get('/supplier/guest-payout/status'),
            ]);

            const extractList = (res: PromiseSettledResult<any>, keys: string[]): any[] => {
                if (res.status !== 'fulfilled') return [];
                const d = res.value?.data?.data || res.value?.data || res.value || {};
                for (const k of keys) {
                    if (Array.isArray(d?.[k]?.data)) return d[k].data;
                    if (Array.isArray(d?.[k])) return d[k];
                }
                if (Array.isArray(d)) return d;
                return [];
            };

            const requests = extractList(reqRes, ['requests', 'quote_requests']);
            const quotes = extractList(quoteRes, ['quotes']);
            const orders = extractList(orderRes, ['orders']);
            const payoutPayload = payoutRes.status === 'fulfilled'
                ? (payoutRes.value?.data?.data || payoutRes.value?.data || payoutRes.value)
                : null;
            const payoutOrders: any[] = Array.isArray(payoutPayload?.orders) ? payoutPayload.orders : [];
            const orderIdToQrId = new Map<number, number>();
            payoutOrders.forEach((po: any) => {
                if (po.order_id && po.quote_request_id) {
                    orderIdToQrId.set(Number(po.order_id), Number(po.quote_request_id));
                }
            });

            const map = new Map<number, GuestShipmentCard>();

            requests.forEach((r: any) => {
                const qrId = Number(r.id);
                if (!qrId) return;
                map.set(qrId, {
                    quoteRequestId: qrId,
                    title: r.request_title || r.title || `Shipment #${qrId}`,
                    pickup: r.pickup_city || r.pickup_address || 'Origin',
                    delivery: r.delivery_city || r.delivery_address || 'Destination',
                    pickupDate: r.pickup_date,
                    vehicleType: r.vehicle_type,
                    customerName: r.customer?.name || r.user?.name || 'Customer',
                    currency: r.currency || 'EUR',
                });
            });

            quotes.forEach((q: any) => {
                const qrId = Number(q.quote_request_id || q.quote_request?.id || 0);
                if (!qrId) return;
                const existing = map.get(qrId);
                const qr = q.quote_request || {};
                map.set(qrId, {
                    quoteRequestId: qrId,
                    title: existing?.title || qr.request_title || `Shipment #${qrId}`,
                    pickup: existing?.pickup || qr.pickup_city || qr.pickup_address || 'Origin',
                    delivery: existing?.delivery || qr.delivery_city || qr.delivery_address || 'Destination',
                    pickupDate: existing?.pickupDate || qr.pickup_date,
                    vehicleType: existing?.vehicleType || qr.vehicle_type,
                    customerName: existing?.customerName || qr.customer?.name || q.customer_name || 'Customer',
                    currency: existing?.currency || q.currency || 'EUR',
                    quoteId: Number(q.id),
                    quoteAmount: Number(q.revised_amount ?? q.amount ?? 0),
                    quoteStatus: q.status_raw || q.status,
                });
            });

            orders.forEach((o: any) => {
                const explicitQrId = Number(o.quote?.quote_request_id || o.quote_request_id || o.quoteRequestId || 0);
                const matchedByPayout = orderIdToQrId.get(Number(o.id));
                const matchedByQuote = !explicitQrId && !matchedByPayout && o.quote_id
                    ? Array.from(map.values()).find((c) => c.quoteId && Number(c.quoteId) === Number(o.quote_id))?.quoteRequestId
                    : undefined;
                const key = explicitQrId || matchedByPayout || matchedByQuote || Number(o.id);
                const existing = map.get(key);
                map.set(key, {
                    quoteRequestId: key,
                    title: existing?.title || o.quote?.quote_request?.request_title || `Order ${o.order_number || o.id}`,
                    pickup: existing?.pickup || o.pickup_address || 'Origin',
                    delivery: existing?.delivery || o.delivery_address || 'Destination',
                    pickupDate: existing?.pickupDate || o.pickup_date,
                    vehicleType: existing?.vehicleType || o.vehicle_type,
                    customerName: existing?.customerName || o.customer?.name || o.customer_name || 'Customer',
                    currency: existing?.currency || o.currency || 'EUR',
                    quoteId: existing?.quoteId || o.quote_id,
                    quoteAmount: existing?.quoteAmount ?? Number(o.total_amount ?? 0),
                    quoteStatus: existing?.quoteStatus || 'accepted',
                    orderId: Number(o.id),
                    orderNumber: o.order_number || `ORD-${o.id}`,
                    orderStatus: o.status,
                    orderStatusRaw: o.status_raw || o.status,
                    podStatus: o.pod_status || o.tracking?.pod_status,
                    hasPod: Boolean(o.proof_of_delivery || o.pod_url),
                });
            });

            if (invRes.status === 'fulfilled') {
                const invPayload = invRes.value?.data?.data || invRes.value?.data || invRes.value;
                const invList: any[] = Array.isArray(invPayload?.invitations)
                    ? invPayload.invitations
                    : invPayload && invPayload.shipment?.id
                    ? [invPayload]
                    : [];

                invList.forEach((inv: any) => {
                    const qrId = Number(inv?.shipment?.id || 0);
                    if (!qrId) return;
                    const existing = map.get(qrId);
                    if (!existing || !inv.is_paid) {
                        map.set(qrId, {
                            ...(existing || {}),
                            quoteRequestId: qrId,
                            title: existing?.title || inv.shipment?.title || `Shipment #${qrId}`,
                            pickup: existing?.pickup || inv.shipment?.pickup_address || 'Origin',
                            delivery: existing?.delivery || inv.shipment?.delivery_address || 'Destination',
                            pickupDate: existing?.pickupDate || inv.shipment?.pickup_date,
                            vehicleType: existing?.vehicleType || inv.shipment?.vehicle_type,
                            customerName: existing?.customerName || inv.customer?.name || 'Customer',
                            currency: existing?.currency || inv.currency || 'EUR',
                            accessFeeRequired: !inv.is_paid,
                            accessFeeAmount: Number(inv.amount ?? 0),
                            inviteToken: inv.token,
                        });
                    } else if (!existing.inviteToken && inv.token) {
                        map.set(qrId, {
                            ...existing,
                            inviteToken: inv.token,
                        });
                    }
                });
            }

            if (payoutOrders.length > 0) {
                payoutOrders.forEach((po: any) => {
                    const key = Number(po.quote_request_id || po.order_id);
                    const existing = map.get(key);
                    if (existing) {
                        map.set(key, {
                            ...existing,
                            payoutState: po.payout_state,
                            netPayoutAmount: po.net_amount,
                            payoutBankDetails: po.bank_details,
                        });
                    }
                });
            }

            setItems(Array.from(map.values()));
        } catch {
            toast({ title: 'Load Error', description: 'Could not load your invited shipments.', variant: 'destructive' });
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadWorkspace();
    }, [loadWorkspace]);

    const handleUpdateOrderStatus = async (newStatus: string) => {
        if (!statusTarget?.orderId) return;
        const prevTarget = statusTarget;
        if (newStatus === 'delivered') {
            setPendingDeliveryOrderId(String(prevTarget.orderId));
            setStatusTarget(null);
            setPodTarget({
                id: prevTarget.orderId!,
                slug: String(prevTarget.orderId!),
                order_id: prevTarget.orderNumber || `ORD-${prevTarget.orderId}`,
                order_no: prevTarget.orderNumber || `ORD-${prevTarget.orderId}`,
                customer_name: prevTarget.customerName,
                route: `${prevTarget.pickup} → ${prevTarget.delivery}`,
                status: 'Delivered',
                status_raw: 'delivered',
                pod_status: prevTarget.podStatus || 'not_uploaded',
            } as PODOrderItem);
            return;
        }
        try {
            await apiClient.patch(`/supplier/orders/${prevTarget.orderId}/status`, { status: newStatus });
            toast({
                title: 'Status Updated',
                description: `Shipment status updated to ${newStatus.replace(/_/g, ' ')}.`,
                variant: 'success',
            });
            setStatusTarget(null);
            await loadWorkspace(true);
        } catch (err: any) {
            toast({
                title: 'Update Failed',
                description: err?.response?.data?.message || 'Could not update order status.',
                variant: 'destructive',
            });
        }
    };

    const handleUploadPod = async (formData: FormData): Promise<void> => {
        if (!podTarget) return;
        const cleanId = String(podTarget.id).replace(/^ORD-/i, '');
        await apiClient.post(`/supplier/orders/${cleanId}/status`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        setPendingDeliveryOrderId(null);
        setPodTarget(null);
        toast({ title: 'POD & Signature Submitted', description: 'Proof of Delivery & signature submitted. Shipment marked as Delivered.', variant: 'success' });
        await loadWorkspace(true);
    };

    if (loading) {
        return (
            <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4 font-sans antialiased animate-pulse">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="space-y-1.5">
                        <div className="h-5 w-48 bg-slate-200 dark:bg-slate-800 rounded-[2px]" />
                        <div className="h-3 w-72 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="h-8 w-28 bg-slate-200 dark:bg-slate-800 rounded-[2px]" />
                        <div className="h-8 w-20 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                    </div>
                </div>
                <div className="bg-white dark:bg-[#181c24] rounded-[2px] border border-slate-200 dark:border-slate-800 px-6 py-5">
                    <div className="grid grid-cols-5 gap-4">
                        {[0, 1, 2, 3, 4].map((i) => (
                            <div key={i} className="flex flex-col items-center gap-2">
                                <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800" />
                                <div className="h-3 w-16 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                            </div>
                        ))}
                    </div>
                </div>
                <div className="bg-white dark:bg-[#181c24] rounded-[2px] border border-slate-200 dark:border-slate-800 p-6 flex flex-col lg:flex-row gap-6 justify-between">
                    <div className="flex-1 space-y-4">
                        <div className="h-5 w-24 bg-slate-200 dark:bg-slate-800 rounded-[2px]" />
                        <div className="h-6 w-64 bg-slate-200 dark:bg-slate-800 rounded-[2px]" />
                        <div className="h-4 w-80 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                    </div>
                    <div className="w-full lg:w-[340px] h-40 bg-slate-100 dark:bg-slate-800/60 rounded-[2px]" />
                </div>
            </div>
        );
    }

    const visibleItems = targetShipmentId
        ? items.filter((item) => item.quoteRequestId === targetShipmentId)
        : items;

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4 font-sans antialiased">
            {/* Clean Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Truck className="w-5 h-5 text-[#ff4a1f]" />
                        {targetShipmentId
                            ? `Shipment #REQ-${String(targetShipmentId).padStart(4, '0')}`
                            : 'My Invited Shipments'}
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Review your invited shipment details, unlock access, chat, quote, and upload POD.
                    </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {targetShipmentId && items.length > 1 && (
                        <button
                            type="button"
                            onClick={() => navigate('/supplier/guest-workspace')}
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[2px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#181c24] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                        >
                            All Shipments ({items.length})
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => {
                            const activeInv = visibleItems[0];
                            const enc = activeInv?.inviteToken ? encryptId(activeInv.inviteToken) : '';
                            navigate(enc ? `/supplier/guest-invoice/${enc}` : '/supplier/guest-invoice');
                        }}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#181c24] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                    >
                        <Receipt className="w-3.5 h-3.5 text-[#ff4a1f]" />
                        Access Invoice
                    </button>
                    <button
                        type="button"
                        onClick={() => loadWorkspace(true)}
                        disabled={refreshing}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[2px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#181c24] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#ff4a1f]' : ''}`} />
                        Refresh
                    </button>
                </div>
            </div>

            {visibleItems.length === 0 ? (
                <div className="bg-white dark:bg-[#181c24] rounded-[2px] border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
                    <Package className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">No invited shipments found</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        When a customer invites you to a shipment, it will appear right here.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {visibleItems.map((item) => {
                        const activeStep = resolveStepIndex(item);
                        const orderRaw = String(item.orderStatusRaw || item.orderStatus || '').toLowerCase().trim();
                        const isDelivered = orderRaw === 'delivered' || orderRaw === 'pod_uploaded';
                        const isCompleted = activeStep === 4;
                        const refCode = item.orderNumber || `REQ-${String(item.quoteRequestId).padStart(4, '0')}`;

                        const badgeLabel = item.accessFeeRequired
                            ? 'Access Locked'
                            : isCompleted
                            ? 'Completed'
                            : item.orderId
                            ? String(item.orderStatus || 'In Progress').replace(/_/g, ' ')
                            : item.quoteId
                            ? 'Quote Submitted'
                            : 'Unlocked • Ready to Quote';

                        const badgeClass = item.accessFeeRequired
                            ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800'
                            : isCompleted
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800'
                            : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-300 dark:border-blue-800';

                        return (
                            <div
                                key={`${item.quoteRequestId}-${item.orderId || 'req'}`}
                                className="space-y-4"
                            >
                                {/* Card 1: Separate 5-Step Progress Stepper Card */}
                                <div className="bg-white dark:bg-[#181c24] rounded-[2px] border border-slate-200 dark:border-slate-800 px-6 py-5 shadow-2xs">
                                    <div className="grid grid-cols-5 gap-2 relative">
                                        <div className="hidden sm:block absolute top-4 left-[10%] right-[10%] h-[2px] bg-slate-200 dark:bg-slate-700" />
                                        {STEP_LABELS.map((label, idx) => {
                                            const done = idx < activeStep || (idx === 4 && isCompleted);
                                            const current = idx === activeStep && !isCompleted;
                                            return (
                                                <div key={label} className="relative z-10 flex flex-col items-center text-center gap-1.5">
                                                    <div
                                                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors ${
                                                            done
                                                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                                                : current
                                                                ? 'bg-[#ff4a1f] border-[#ff4a1f] text-white ring-4 ring-orange-100 dark:ring-orange-950/50'
                                                                : 'bg-white dark:bg-[#181c24] border-slate-200 dark:border-slate-700 text-slate-400'
                                                        }`}
                                                    >
                                                        {done ? (
                                                            <CheckCircle2 className="w-4 h-4" />
                                                        ) : current ? (
                                                            <span className="w-2.5 h-2.5 rounded-full bg-white" />
                                                        ) : (
                                                            <Lock className="w-3.5 h-3.5" />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <span
                                                            className={`block text-xs leading-tight font-semibold ${
                                                                done
                                                                    ? 'text-slate-900 dark:text-white'
                                                                    : current
                                                                    ? 'text-[#ff4a1f] font-bold'
                                                                    : 'text-slate-500 dark:text-slate-400'
                                                            }`}
                                                        >
                                                            {label}
                                                        </span>
                                                        <span className="block text-[10.5px] text-slate-400 mt-0.5">
                                                            {done
                                                                ? `Step ${idx + 1}`
                                                                : current
                                                                ? `Active Step ${idx + 1}`
                                                                : `Locked • Step ${idx + 1}`}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Card 2: 2-Column Shipment Details & Right Action Box */}
                                <div className="bg-white dark:bg-[#181c24] rounded-[2px] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row gap-6 justify-between">
                                    {/* Left Column: Shipment Info */}
                                    <div className="flex-1 space-y-4">
                                        <div className="space-y-2">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-md bg-orange-50 text-[#ff4a1f] border border-orange-200 dark:bg-orange-950/40 dark:border-orange-800">
                                                    {refCode}
                                                </span>
                                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-semibold capitalize ${badgeClass}`}>
                                                    {badgeLabel}
                                                </span>
                                            </div>
                                            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                                                {item.title}
                                            </h2>
                                            <p className="text-sm text-slate-700 dark:text-slate-200 font-medium flex items-center gap-2 pt-0.5">
                                                <MapPin className="w-4 h-4 text-[#ff4a1f] shrink-0" />
                                                <span>{item.pickup}</span>
                                                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                <span>{item.delivery}</span>
                                            </p>
                                        </div>

                                        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                                            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                                                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                                                <span>Pickup Date:</span>
                                                <strong className="text-slate-900 dark:text-white">{item.pickupDate || 'Flexible'}</strong>
                                            </div>
                                            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                                                <User className="w-4 h-4 text-slate-400 shrink-0" />
                                                <span>Customer:</span>
                                                <strong className="text-slate-900 dark:text-white">{item.customerName}</strong>
                                            </div>
                                            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                                                <Truck className="w-4 h-4 text-slate-400 shrink-0" />
                                                <span>Required Vehicle:</span>
                                                <strong className="text-slate-900 dark:text-white">{item.vehicleType || 'Standard'}</strong>
                                            </div>
                                            {item.quoteAmount !== undefined && (
                                                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                                                    <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                                                    <span>Quoted Amount:</span>
                                                    <strong className="text-slate-900 dark:text-white">
                                                        {item.currency} {item.quoteAmount.toFixed(2)}
                                                    </strong>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Right Column: Action Box */}
                                    <div
                                        className={`w-full lg:w-[340px] shrink-0 rounded-[2px] border p-4 sm:p-5 flex flex-col justify-between gap-3 ${
                                            item.accessFeeRequired
                                                ? 'bg-orange-50/60 dark:bg-orange-950/20 border-orange-200/80 dark:border-orange-900/50'
                                                : 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800'
                                        }`}
                                    >
                                        {item.accessFeeRequired ? (
                                            <>
                                                <div className="flex items-start gap-2.5">
                                                    <div className="w-8 h-8 rounded-lg bg-amber-100/80 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                                                        <ShieldAlert className="w-4 h-4" />
                                                    </div>
                                                    <div>
                                                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                                                            Action Required to Proceed
                                                        </p>
                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                            This shipment is currently locked to guest carriers.
                                                        </p>
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    disabled={payingInviteToken === item.inviteToken}
                                                    onClick={() => handleStartAccessPayment(item)}
                                                    className="w-full h-10 px-4 rounded-[2px] bg-[#ff4a1f] hover:bg-[#e03e15] disabled:opacity-60 text-white text-xs font-bold shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                                                >
                                                    {payingInviteToken === item.inviteToken ? (
                                                        <>
                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                            Redirecting to Payment...
                                                        </>
                                                    ) : (
                                                        <>
                                                            Pay {item.currency} {Number(item.accessFeeAmount || 0).toFixed(2)} Access Fee to Unlock
                                                        </>
                                                    )}
                                                </button>

                                                <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                                                    Once unlocked, you can access communication and bidding
                                                </p>

                                                <div className="space-y-2">
                                                    <button
                                                        type="button"
                                                        disabled
                                                        className="w-full h-9 px-3 rounded-[2px] border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-400 flex items-center justify-center gap-1.5 cursor-not-allowed"
                                                    >
                                                        <Lock className="w-3.5 h-3.5" />
                                                        Chat with Customer
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled
                                                        className="w-full h-9 px-3 rounded-[2px] border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-400 flex items-center justify-center gap-1.5 cursor-not-allowed"
                                                    >
                                                        <Lock className="w-3.5 h-3.5" />
                                                        Submit Quote
                                                    </button>
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <div className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
                                                    {activeStep === 2 && !item.quoteId && (
                                                        <>
                                                            <Clock className="w-4 h-4 text-[#ff4a1f] shrink-0 mt-0.5" />
                                                            <span>Access unlocked. Review shipment details and submit your quotation.</span>
                                                        </>
                                                    )}
                                                    {activeStep === 2 && Boolean(item.quoteId) && (
                                                        <>
                                                            <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                                                            <span>Quote submitted. Waiting for customer to accept and pay into escrow.</span>
                                                        </>
                                                    )}
                                                    {activeStep === 3 && !isDelivered && (
                                                        <>
                                                            <Truck className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                                                            <span>
                                                                Status: <strong className="capitalize">{String(item.orderStatus || 'Confirmed').replace(/_/g, ' ')}</strong>. Update milestones as you deliver.
                                                            </span>
                                                        </>
                                                    )}
                                                    {activeStep === 3 && isDelivered && (
                                                        <>
                                                            <Upload className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                                            <span>
                                                                {item.hasPod
                                                                    ? 'POD uploaded — waiting for customer approval.'
                                                                    : 'Marked Delivered! Upload your signed POD now.'}
                                                            </span>
                                                        </>
                                                    )}
                                                    {isCompleted && (
                                                        <>
                                                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                                                Shipment completed. Read-only record &amp; invoice remain available.
                                                            </span>
                                                        </>
                                                    )}
                                                </div>

                                                <div className="space-y-2">
                                                    {activeStep === 2 && !item.quoteId && (
                                                        <button
                                                            type="button"
                                                            onClick={() => navigate(`/supplier/quotes/requests/${encryptId(item.quoteRequestId)}`)}
                                                            className="w-full h-9 px-3.5 rounded-[2px] bg-[#ff4a1f] hover:bg-[#e03e15] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                                                        >
                                                            <FileText className="w-3.5 h-3.5" />
                                                            Submit Quote
                                                            <ArrowRight className="w-3.5 h-3.5" />
                                                        </button>
                                                    )}

                                                    {activeStep === 2 && Boolean(item.quoteId) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => navigate('/supplier/quotes/my-quotes')}
                                                            className="w-full h-9 px-3 rounded-[2px] bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                                                        >
                                                            <FileText className="w-3.5 h-3.5" />
                                                            View My Quote
                                                        </button>
                                                    )}

                                                    {activeStep === 3 && item.orderId && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={() => setStatusTarget(item)}
                                                                className="w-full h-9 px-3 rounded-[2px] bg-[#ff4a1f] hover:bg-[#e03e15] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                                                            >
                                                                <RefreshCw className="w-3.5 h-3.5" />
                                                                Update Status
                                                            </button>
                                                            {isDelivered && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setPodTarget({
                                                                            id: item.orderId!,
                                                                            slug: String(item.orderId!),
                                                                            order_id: item.orderNumber || `ORD-${item.orderId}`,
                                                                            order_no: item.orderNumber || `ORD-${item.orderId}`,
                                                                            customer_name: item.customerName,
                                                                            route: `${item.pickup} → ${item.delivery}`,
                                                                            status: item.orderStatus || 'Delivered',
                                                                            status_raw: item.orderStatusRaw || 'delivered',
                                                                            pod_status: item.podStatus || 'not_uploaded',
                                                                        } as PODOrderItem)
                                                                    }
                                                                    className="w-full h-9 px-3 rounded-[2px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                                                                >
                                                                    <Upload className="w-3.5 h-3.5" />
                                                                    {item.hasPod ? 'Replace POD' : 'Upload POD'}
                                                                </button>
                                                            )}
                                                        </>
                                                    )}

                                                    {isCompleted && item.orderId && (
                                                        <>
                                                            {item.payoutState === 'paid' ? (
                                                                <div className="w-full px-3 py-2 rounded-[2px] border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center justify-center gap-1.5">
                                                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                                                    Payout Released ({item.currency} {Number(item.netPayoutAmount ?? item.quoteAmount ?? 0).toFixed(2)})
                                                                </div>
                                                            ) : item.payoutState === 'bank_requested' ? (
                                                                <div className="w-full px-3 py-2 rounded-[2px] border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-semibold text-center">
                                                                    Bank Payout Requested ({item.payoutBankDetails?.iban || 'IBAN saved'})
                                                                </div>
                                                            ) : (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        disabled={claimingStripeOrderId === item.orderId}
                                                                        onClick={() => handleClaimStripePayout(item)}
                                                                        className="w-full h-9 px-3 rounded-[2px] bg-[#ff4a1f] hover:bg-[#e03e15] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                                                                    >
                                                                        {claimingStripeOrderId === item.orderId ? (
                                                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                        ) : (
                                                                            <CreditCard className="w-3.5 h-3.5" />
                                                                        )}
                                                                        Claim Payout via Stripe
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setBankModalTarget(item)}
                                                                        className="w-full h-9 px-3 rounded-[2px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#181c24] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 cursor-pointer"
                                                                    >
                                                                        <Landmark className="w-3.5 h-3.5 text-[#ff4a1f]" />
                                                                        Receive via Bank / IBAN
                                                                    </button>
                                                                </>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => navigate(`/supplier/orders/details/${encryptId(item.orderId!)}`)}
                                                                className="w-full h-9 px-3 rounded-[2px] border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                                                            >
                                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                                View Completed Order
                                                            </button>
                                                        </>
                                                    )}

                                                    <button
                                                        type="button"
                                                        onClick={() => navigate('/supplier/messages')}
                                                        className="w-full h-9 px-3 rounded-[2px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#181c24] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 cursor-pointer"
                                                    >
                                                        <MessageSquare className="w-3.5 h-3.5 text-[#ff4a1f]" />
                                                        Chat with Customer
                                                    </button>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {statusTarget?.orderId && (
                <OrderStatusModal
                    isOpen={Boolean(statusTarget)}
                    orderId={statusTarget.orderNumber || `ORD-${statusTarget.orderId}`}
                    newStatus={String(statusTarget.orderStatusRaw || statusTarget.orderStatus || 'confirmed')}
                    onStatusChange={handleUpdateOrderStatus}
                    onClose={() => setStatusTarget(null)}
                />
            )}

            {podTarget && (
                <OrderPODModal
                    isOpen={Boolean(podTarget)}
                    orderId={String(podTarget.order_id || podTarget.id)}
                    customerName={podTarget.customer_name}
                    onClose={() => {
                        setPodTarget(null);
                        setPendingDeliveryOrderId(null);
                    }}
                    onSubmit={handleUploadPod}
                />
            )}

            {bankModalTarget && createPortal(
                <div
                    onClick={() => !isBankSubmitting && setBankModalTarget(null)}
                    className="fixed inset-0 z-[999999] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
                >
                    <form
                        onSubmit={handleSubmitBankPayout}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md bg-white dark:bg-[#181c24] border border-slate-200 dark:border-slate-800 rounded-[2px] shadow-2xl p-5 space-y-4"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                    <Landmark className="w-4 h-4 text-[#ff4a1f]" />
                                    Bank / IBAN Payout Details
                                </h3>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                    Order {bankModalTarget.orderNumber} • {bankModalTarget.currency}{' '}
                                    {Number(bankModalTarget.netPayoutAmount ?? bankModalTarget.quoteAmount ?? 0).toFixed(2)}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setBankModalTarget(null)}
                                className="text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="space-y-3 text-xs">
                            <div>
                                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                    Account Holder Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={bankForm.account_holder}
                                    onChange={(e) => setBankForm((p) => ({ ...p, account_holder: e.target.value }))}
                                    placeholder="e.g. Murphy Haulage Ltd"
                                    className="w-full h-9 px-3 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#12161c] text-slate-900 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                    IBAN / Account Number <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={bankForm.iban}
                                    onChange={(e) => setBankForm((p) => ({ ...p, iban: e.target.value }))}
                                    placeholder="e.g. IE29 AIBK 9311 5212 3456 78"
                                    className="w-full h-9 px-3 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#12161c] text-slate-900 dark:text-white font-mono"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                        BIC / SWIFT
                                    </label>
                                    <input
                                        type="text"
                                        value={bankForm.bic}
                                        onChange={(e) => setBankForm((p) => ({ ...p, bic: e.target.value }))}
                                        placeholder="e.g. AIBKIE2D"
                                        className="w-full h-9 px-3 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#12161c] text-slate-900 dark:text-white font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                        Bank Name
                                    </label>
                                    <input
                                        type="text"
                                        value={bankForm.bank_name}
                                        onChange={(e) => setBankForm((p) => ({ ...p, bank_name: e.target.value }))}
                                        placeholder="e.g. AIB Ireland"
                                        className="w-full h-9 px-3 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#12161c] text-slate-900 dark:text-white"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => setBankModalTarget(null)}
                                className="h-9 px-3 rounded-[2px] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isBankSubmitting}
                                className="h-9 px-4 rounded-[2px] bg-[#ff4a1f] hover:bg-[#e03e15] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                            >
                                {isBankSubmitting ? 'Saving...' : 'Submit Bank Details'}
                            </button>
                        </div>
                    </form>
                </div>,
                document.body
            )}
        </div>
    );
}


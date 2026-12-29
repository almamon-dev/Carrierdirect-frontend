import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import apiClient from '@/lib/axios';
import { encryptId, decryptId } from '@/lib/encryption';
import { toast } from '@/hooks/use-toast';
import { OrderStatusModal } from '../OrderManagement/Details/components/OrderStatusModal';
import { PODUploadModal } from '../OrderManagement/POD/components/PODUploadModal';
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
    ShieldCheck,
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
    const [isPodSubmitting, setIsPodSubmitting] = useState(false);

    const loadWorkspace = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);

        try {
            const [reqRes, quoteRes, orderRes, invRes] = await Promise.allSettled([
                apiClient.get('/supplier/available-requests'),
                apiClient.get('/supplier/quotes'),
                apiClient.get('/supplier/orders', { params: { tab: 'all' } }),
                apiClient.get('/supplier/guest-invoice'),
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
                const qrId = Number(o.quote?.quote_request_id || o.quote_request_id || 0);
                const key = qrId || Number(o.id);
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
        try {
            await apiClient.patch(`/supplier/orders/${statusTarget.orderId}/status`, { status: newStatus });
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

    const handleUploadPod = async (orderId: string | number, file: File): Promise<boolean> => {
        setIsPodSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('proof', file);
            const cleanId = String(orderId).replace(/^ORD-/i, '');
            await apiClient.post(`/supplier/orders/${cleanId}/pod-reupload`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            toast({ title: 'POD Uploaded', description: 'Signed Proof of Delivery submitted successfully.', variant: 'success' });
            await loadWorkspace(true);
            return true;
        } catch (err: any) {
            toast({
                title: 'Upload Failed',
                description: err?.response?.data?.message || 'Could not upload POD document.',
                variant: 'destructive',
            });
            return false;
        } finally {
            setIsPodSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="p-8 flex items-center justify-center min-h-[360px] text-slate-500 gap-2.5 text-sm">
                <Loader2 className="w-5 h-5 animate-spin text-[#ff4a1f]" />
                <span>Loading your invited shipments...</span>
            </div>
        );
    }

    const visibleItems = targetShipmentId
        ? items.filter((item) => item.quoteRequestId === targetShipmentId)
        : items;

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4 font-sans antialiased">
            {/* ERP Top Header Bar */}
            <div className="bg-white dark:bg-[#181c24] border border-slate-200 dark:border-slate-800 rounded-md px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-md bg-orange-50 dark:bg-orange-950/40 border border-orange-200/80 dark:border-orange-800/60 flex items-center justify-center shrink-0">
                        <Truck className="w-4.5 h-4.5 text-[#ff4a1f]" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight">
                                {targetShipmentId
                                    ? `Shipment #REQ-${String(targetShipmentId).padStart(4, '0')} Workspace`
                                    : 'Guest Carrier Dispatch Workspace'}
                            </h1>
                            <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                Scoped Portal
                            </span>
                        </div>
                        <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                            Manage access unlock, customer communication, quotation, transit milestones, and POD submission.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {targetShipmentId && items.length > 1 && (
                        <button
                            type="button"
                            onClick={() => navigate('/supplier/guest-workspace')}
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[4px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#12161c] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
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
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[4px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#12161c] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                    >
                        <Receipt className="w-3.5 h-3.5 text-[#ff4a1f]" />
                        Access Invoice
                    </button>
                    <button
                        type="button"
                        onClick={() => loadWorkspace(true)}
                        disabled={refreshing}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[4px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#12161c] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#ff4a1f]' : ''}`} />
                        Refresh
                    </button>
                </div>
            </div>

            {/* ERP Summary KPI Strip */}
            {visibleItems.length > 0 && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white dark:bg-[#181c24] border border-slate-200 dark:border-slate-800 rounded-md px-3.5 py-2.5 flex items-center justify-between">
                        <div>
                            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Shipments</p>
                            <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{visibleItems.length}</p>
                        </div>
                        <Package className="w-4 h-4 text-slate-400" />
                    </div>
                    <div className="bg-white dark:bg-[#181c24] border border-slate-200 dark:border-slate-800 rounded-md px-3.5 py-2.5 flex items-center justify-between">
                        <div>
                            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Access Status</p>
                            <p className={`text-xs font-bold mt-1 ${visibleItems.some((i) => i.accessFeeRequired) ? 'text-[#ff4a1f]' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                {visibleItems.some((i) => i.accessFeeRequired) ? 'Fee Payment Pending' : 'Unlocked & Active'}
                            </p>
                        </div>
                        <ShieldCheck className={`w-4 h-4 ${visibleItems.some((i) => i.accessFeeRequired) ? 'text-[#ff4a1f]' : 'text-emerald-500'}`} />
                    </div>
                    <div className="bg-white dark:bg-[#181c24] border border-slate-200 dark:border-slate-800 rounded-md px-3.5 py-2.5 flex items-center justify-between">
                        <div>
                            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Quotes</p>
                            <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                                {visibleItems.filter((i) => Boolean(i.quoteId)).length}
                            </p>
                        </div>
                        <FileText className="w-4 h-4 text-slate-400" />
                    </div>
                    <div className="bg-white dark:bg-[#181c24] border border-slate-200 dark:border-slate-800 rounded-md px-3.5 py-2.5 flex items-center justify-between">
                        <div>
                            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Active Orders</p>
                            <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                                {visibleItems.filter((i) => Boolean(i.orderId)).length}
                            </p>
                        </div>
                        <Truck className="w-4 h-4 text-slate-400" />
                    </div>
                </div>
            )}

            {visibleItems.length === 0 ? (
                <div className="bg-white dark:bg-[#181c24] rounded-md border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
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
                                className="bg-white dark:bg-[#181c24] rounded-md border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden"
                            >
                                {/* ERP Card Header */}
                                <div className="px-4 py-3 bg-slate-50/80 dark:bg-[#141820] border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 flex-wrap">
                                        <span className="text-[11px] font-bold font-mono px-2 py-0.5 rounded-[3px] bg-orange-50 text-[#ff4a1f] border border-orange-200 dark:bg-orange-950/40 dark:border-orange-800">
                                            {refCode}
                                        </span>
                                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h2>
                                    </div>
                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-sm border text-[11px] font-semibold capitalize ${badgeClass}`}>
                                        {badgeLabel}
                                    </span>
                                </div>

                                {/* ERP Metadata Grid */}
                                <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    <div className="min-w-0">
                                        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Route</p>
                                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 mt-1 flex items-center gap-1.5">
                                            <MapPin className="w-3.5 h-3.5 text-[#ff4a1f] shrink-0" />
                                            <span className="truncate">{item.pickup} → {item.delivery}</span>
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Customer</p>
                                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 mt-1 flex items-center gap-1.5">
                                            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                            <span>{item.customerName}</span>
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Pickup &amp; Vehicle</p>
                                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 mt-1 flex items-center gap-1.5">
                                            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                            <span>
                                                {item.pickupDate || 'Flexible'}
                                                {item.vehicleType ? ` • ${item.vehicleType}` : ''}
                                            </span>
                                        </p>
                                    </div>
                                    <div className="lg:text-right">
                                        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                                            {item.quoteAmount !== undefined ? 'Quoted Amount' : 'One-Off Access Fee'}
                                        </p>
                                        <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                                            {item.quoteAmount !== undefined
                                                ? `${item.currency} ${item.quoteAmount.toFixed(2)}`
                                                : item.accessFeeRequired
                                                ? `${item.currency} ${Number(item.accessFeeAmount || 0).toFixed(2)}`
                                                : 'Paid / Unlocked'}
                                        </p>
                                    </div>
                                </div>

                                {/* 5-Step Progress Stepper */}
                                <div className="px-4 sm:px-5 py-4 bg-slate-50/70 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800">
                                    <div className="grid grid-cols-5 gap-2">
                                        {STEP_LABELS.map((label, idx) => {
                                            const done = idx < activeStep || (idx === 4 && isCompleted);
                                            const current = idx === activeStep && !isCompleted;
                                            return (
                                                <div key={label} className="flex flex-col items-center text-center gap-1.5">
                                                    <div
                                                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold border ${
                                                            done
                                                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                                                : current
                                                                ? 'bg-[#ff4a1f] border-[#ff4a1f] text-white'
                                                                : 'bg-white dark:bg-[#181c24] border-slate-300 dark:border-slate-700 text-slate-400'
                                                        }`}
                                                    >
                                                        {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                                                    </div>
                                                    <span
                                                        className={`text-[10.5px] leading-tight font-medium ${
                                                            done
                                                                ? 'text-emerald-700 dark:text-emerald-400'
                                                                : current
                                                                ? 'text-[#ff4a1f] font-bold'
                                                                : 'text-slate-400'
                                                        }`}
                                                    >
                                                        {label}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Guided Next Action Bar */}
                                <div className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3">
                                    <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                                        {item.accessFeeRequired && (
                                            <>
                                                <Lock className="w-4 h-4 text-[#ff4a1f] shrink-0" />
                                                <span>
                                                    Pay the one-off{' '}
                                                    <strong>
                                                        {item.currency} {Number(item.accessFeeAmount || 0).toFixed(2)}
                                                    </strong>{' '}
                                                    access fee to unlock chat &amp; submit your quote.
                                                </span>
                                            </>
                                        )}
                                        {!item.accessFeeRequired && activeStep === 2 && !item.quoteId && (
                                            <>
                                                <Clock className="w-4 h-4 text-[#ff4a1f]" />
                                                <span>Next step: Review shipment details and submit your quotation.</span>
                                            </>
                                        )}
                                        {!item.accessFeeRequired && activeStep === 2 && Boolean(item.quoteId) && (
                                            <>
                                                <Clock className="w-4 h-4 text-amber-500" />
                                                <span>Quote submitted. Waiting for customer to accept and pay into escrow.</span>
                                            </>
                                        )}
                                        {activeStep === 3 && !isDelivered && (
                                            <>
                                                <Truck className="w-4 h-4 text-blue-500" />
                                                <span>
                                                    Current status: <strong className="capitalize">{String(item.orderStatus || 'Confirmed').replace(/_/g, ' ')}</strong>. Update milestones as you deliver.
                                                </span>
                                            </>
                                        )}
                                        {activeStep === 3 && isDelivered && (
                                            <>
                                                <Upload className="w-4 h-4 text-emerald-600" />
                                                <span>
                                                    {item.hasPod
                                                        ? 'POD uploaded — waiting for customer approval to complete.'
                                                        : 'Marked as Delivered! Upload your signed POD document now.'}
                                                </span>
                                            </>
                                        )}
                                        {isCompleted && (
                                            <>
                                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                                    Shipment completed. Read-only record &amp; invoice remain available.
                                                </span>
                                            </>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        {item.accessFeeRequired ? (
                                            <>
                                                <button
                                                    type="button"
                                                    disabled
                                                    title="Pay access fee to unlock chat"
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-400 cursor-not-allowed"
                                                >
                                                    <Lock className="w-3.5 h-3.5" />
                                                    Chat Customer
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled
                                                    title="Pay access fee to unlock quoting"
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-400 cursor-not-allowed"
                                                >
                                                    <Lock className="w-3.5 h-3.5" />
                                                    Submit Quote
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const enc = encryptId(item.inviteToken || item.quoteRequestId);
                                                        navigate(enc ? `/supplier/guest-invoice/${enc}` : '/supplier/guest-invoice');
                                                    }}
                                                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#ff4a1f] hover:bg-[#e03e15] text-white text-xs font-bold shadow-2xs cursor-pointer"
                                                >
                                                    <Receipt className="w-3.5 h-3.5" />
                                                    Pay {item.currency} {Number(item.accessFeeAmount || 0).toFixed(2)} Access Fee to Unlock
                                                    <ArrowRight className="w-3.5 h-3.5" />
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => navigate('/supplier/messages')}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                                >
                                                    <MessageSquare className="w-3.5 h-3.5 text-[#ff4a1f]" />
                                                    Chat Customer
                                                </button>

                                                {activeStep === 2 && !item.quoteId && (
                                                    <button
                                                        type="button"
                                                        onClick={() => navigate(`/supplier/quotes/requests/${encryptId(item.quoteRequestId)}`)}
                                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#ff4a1f] hover:bg-[#e03e15] text-white text-xs font-semibold cursor-pointer"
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
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 text-white text-xs font-semibold cursor-pointer"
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
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff4a1f] hover:bg-[#e03e15] text-white text-xs font-semibold cursor-pointer"
                                                >
                                                    <RefreshCw className="w-3.5 h-3.5" />
                                                    Update Status
                                                </button>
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
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                                                >
                                                    <Upload className="w-3.5 h-3.5" />
                                                    {item.hasPod ? 'Replace POD' : 'Upload POD'}
                                                </button>
                                            </>
                                        )}

                                        {isCompleted && item.orderId && (
                                            <button
                                                type="button"
                                                onClick={() => navigate(`/supplier/orders/details/${encryptId(item.orderId!)}`)}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold cursor-pointer"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                View Completed Order
                                            </button>
                                        )}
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
                <PODUploadModal
                    isOpen={Boolean(podTarget)}
                    orders={[podTarget]}
                    initialOrder={podTarget}
                    isSubmitting={isPodSubmitting}
                    onClose={() => setPodTarget(null)}
                    onUpload={handleUploadPod}
                />
            )}
        </div>
    );
}


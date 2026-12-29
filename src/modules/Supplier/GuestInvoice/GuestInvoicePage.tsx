import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import apiClient from '@/lib/axios';
import { encryptId, decryptId } from '@/lib/encryption';
import { StatusBadge } from '@/components/common/StatusBadge';
import {
    ArrowLeft,
    ArrowRight,
    Download,
    Eye,
    Loader2,
    ExternalLink,
    Building2,
    ShieldCheck,
    Mail,
    Phone,
    MapPin,
    Printer,
    Receipt,
    Truck,
} from 'lucide-react';

interface GuestInvoiceData {
    invoice_number: string;
    token: string;
    status: string;
    is_paid: boolean;
    amount: number;
    currency: string;
    paid_at?: string | null;
    created_at?: string | null;
    stripe_session_id?: string | null;
    payment_method: string;
    billed_to: {
        name: string;
        company?: string | null;
        email: string;
        phone?: string | null;
    };
    shipment: {
        id: number;
        title?: string | null;
        pickup_address?: string | null;
        delivery_address?: string | null;
        pickup_date?: string | null;
        vehicle_type?: string | null;
    };
    customer: {
        name: string;
        email?: string | null;
    };
    invitations?: GuestInvoiceData[];
}

export default function GuestInvoicePage() {
    const navigate = useNavigate();
    const { token: urlTokenParam } = useParams<{ token?: string }>();
    const [searchParams] = useSearchParams();
    const rawToken = urlTokenParam ? decryptId(urlTokenParam) || urlTokenParam : (searchParams.get('token') || '');
    const rawQuoteReqId = searchParams.get('quote_request_id') || '';
    const isDetailView = Boolean(rawToken || rawQuoteReqId);
    const [invoice, setInvoice] = useState<GuestInvoiceData | null>(null);
    const [invoices, setInvoices] = useState<GuestInvoiceData[]>([]);
    const [loading, setLoading] = useState(true);
    const [downloading, setDownloading] = useState<string | boolean>(false);
    const [paying, setPaying] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        const params: Record<string, string> = {};
        if (rawToken) params.token = rawToken;
        if (rawQuoteReqId) params.quote_request_id = rawQuoteReqId;

        apiClient
            .get('/supplier/guest-invoice', { params })
            .then((res: any) => {
                if (cancelled) return;
                const payload = res?.data?.data || res?.data || null;
                setInvoice(payload);
                const list = Array.isArray(payload?.invitations)
                    ? payload.invitations
                    : payload
                    ? [payload]
                    : [];
                setInvoices(list);
            })
            .catch((err: any) => {
                if (cancelled) return;
                setError(err?.data?.message || err?.message || 'Unable to load payment invoice.');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [rawToken, rawQuoteReqId]);

    const handleDownloadPdf = async (target?: GuestInvoiceData) => {
        const inv = target || invoice;
        if (!inv) return;
        setDownloading(inv.token);
        try {
            const res = await apiClient.get('/supplier/guest-invoice/pdf', {
                params: { token: inv.token },
                responseType: 'blob',
            });
            const blob = new Blob([res.data || res], { type: 'application/pdf' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${inv.invoice_number}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch {
            setError('Failed to download invoice PDF.');
        } finally {
            setDownloading(false);
        }
    };

    const handleCompletePayment = () => {
        if (!invoice?.token) return;
        const enc = encryptId(invoice.token);
        navigate(enc ? `/supplier/guest-checkout/${enc}` : '/supplier/guest-checkout');
    };

    if (loading) {
        return (
            <div className="p-4 sm:p-6 max-w-7xl mx-auto font-sans antialiased animate-pulse space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1.5">
                        <div className="h-4 w-44 bg-slate-200 dark:bg-slate-800 rounded-[2px]" />
                        <div className="h-3 w-64 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="h-8 w-24 bg-slate-200 dark:bg-slate-800 rounded-[2px]" />
                        <div className="h-8 w-20 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                        <div className="h-8 w-28 bg-slate-200 dark:bg-slate-800 rounded-[2px]" />
                    </div>
                </div>
                <div className="bg-white dark:bg-[#1b2027] rounded-[2px] border border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-6">
                    <div className="flex justify-between items-start pb-4 border-b border-slate-100 dark:border-slate-800">
                        <div className="space-y-2">
                            <div className="h-5 w-36 bg-slate-200 dark:bg-slate-800 rounded-[2px]" />
                            <div className="h-3 w-48 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                        </div>
                        <div className="space-y-2 flex flex-col items-end">
                            <div className="h-4 w-24 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                            <div className="h-5 w-32 bg-slate-200 dark:bg-slate-800 rounded-[2px]" />
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-4 border-b border-slate-100 dark:border-slate-800">
                        <div className="space-y-2">
                            <div className="h-3 w-20 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                            <div className="h-4 w-40 bg-slate-200 dark:bg-slate-800 rounded-[2px]" />
                            <div className="h-3 w-48 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                        </div>
                        <div className="space-y-2">
                            <div className="h-3 w-28 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                            <div className="h-4 w-44 bg-slate-200 dark:bg-slate-800 rounded-[2px]" />
                            <div className="h-3 w-56 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                        </div>
                    </div>
                    <div className="h-24 w-full bg-slate-100 dark:bg-slate-800/60 rounded-[2px]" />
                </div>
            </div>
        );
    }

    if (error && !invoice) {
        return (
            <div className="p-6 max-w-2xl mx-auto">
                <div className="rounded-[2px] border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/40 p-4 text-xs text-red-700 dark:text-red-300">
                    {error}
                </div>
            </div>
        );
    }

    if (!isDetailView) {
        return (
            <div className="p-4 sm:p-6 max-w-7xl mx-auto font-sans antialiased space-y-4 pb-16">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <Receipt className="w-5 h-5 text-[#ff4a1f]" />
                            Payment Invoices
                        </h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            View and download your shipment access fee invoices.
                        </p>
                    </div>
                </div>

                {error && (
                    <div className="rounded-[2px] border border-red-200 bg-red-50 dark:bg-red-950/20 px-4 py-3 text-xs text-red-700 dark:text-red-300">
                        {error}
                    </div>
                )}

                <div className="bg-white dark:bg-[#1b2027] rounded-[2px] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                        <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="py-3 px-4">Invoice #</th>
                                <th className="py-3 px-4">Shipment</th>
                                <th className="py-3 px-4">Route</th>
                                <th className="py-3 px-4">Date</th>
                                <th className="py-3 px-4 text-right">Amount</th>
                                <th className="py-3 px-4">Status</th>
                                <th className="py-3 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {invoices.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                                        No invoices found.
                                    </td>
                                </tr>
                            ) : (
                                invoices.map((inv) => {
                                    const enc = encryptId(inv.token);
                                    const amt = `${inv.currency} ${Number(inv.amount || 0).toFixed(2)}`;
                                    const dt = inv.created_at
                                        ? new Date(inv.created_at).toLocaleDateString('en-GB', {
                                              day: '2-digit',
                                              month: 'short',
                                              year: 'numeric',
                                          })
                                        : '—';
                                    return (
                                        <tr
                                            key={inv.invoice_number}
                                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                                        >
                                            <td className="py-3 px-4 font-bold font-mono text-slate-900 dark:text-slate-100">
                                                {inv.invoice_number}
                                            </td>
                                            <td className="py-3 px-4">
                                                <div className="font-semibold text-slate-900 dark:text-slate-100">
                                                    {inv.shipment?.title || `Shipment #${inv.shipment?.id}`}
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                    REQ-{String(inv.shipment?.id || '').padStart(4, '0')} • {inv.customer?.name}
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                                                {inv.shipment?.pickup_address || 'Origin'} → {inv.shipment?.delivery_address || 'Destination'}
                                            </td>
                                            <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">{dt}</td>
                                            <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                                                {amt}
                                            </td>
                                            <td className="py-3 px-4">
                                                <StatusBadge status={inv.is_paid ? 'Paid' : 'Pending'} label={inv.status} />
                                            </td>
                                            <td className="py-3 px-4 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => navigate(enc ? `/supplier/guest-invoice/${enc}` : `/supplier/guest-invoice?token=${encodeURIComponent(inv.token)}`)}
                                                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[2px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#181c24] hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
                                                    >
                                                        <Eye className="w-3 h-3" />
                                                        View
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={downloading === inv.token}
                                                        onClick={() => handleDownloadPdf(inv)}
                                                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[2px] bg-[#172B3F] hover:bg-[#1e3750] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                                                    >
                                                        {downloading === inv.token ? (
                                                            <Loader2 className="w-3 h-3 animate-spin" />
                                                        ) : (
                                                            <Download className="w-3 h-3" />
                                                        )}
                                                        PDF
                                                    </button>
                                                    {!inv.is_paid && (
                                                        <button
                                                            type="button"
                                                            onClick={() => navigate(enc ? `/supplier/guest-checkout/${enc}` : '/supplier/guest-checkout')}
                                                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[2px] bg-[#ff4a1f] hover:bg-[#e03e15] text-white text-[11px] font-bold cursor-pointer"
                                                        >
                                                            Pay
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    }

    if (!invoice) return null;

    const formattedAmount = `${invoice.currency} ${Number(invoice.amount || 0).toFixed(2)}`;
    const issuedDate = invoice.created_at
        ? new Date(invoice.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
        : '—';
    const paidDate = invoice.paid_at
        ? new Date(invoice.paid_at).toLocaleString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
        : null;

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto font-sans antialiased pb-16">
            {/* Simple Action Header */}
            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 print:hidden">
                <div>
                    <h1 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Payment &amp; Access Invoice
                    </h1>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        One-off platform access fee invoice for Shipment #{invoice.shipment.id}
                    </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <button
                        type="button"
                        onClick={() => navigate('/supplier/guest-invoice')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b2027] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
                        All Invoices
                    </button>
                    {invoice.is_paid && (
                        <button
                            type="button"
                            onClick={() =>
                                navigate(
                                    invoice.shipment?.id
                                        ? `/supplier/guest-workspace/${invoice.shipment.id}`
                                        : '/supplier/guest-workspace'
                                )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[#ff4a1f] hover:bg-[#e03e16] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                        >
                            Go to Shipment Workspace
                            <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                    )}

                    {!invoice.is_paid && (
                        <button
                            type="button"
                            onClick={handleCompletePayment}
                            disabled={paying}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[#ff4a1f] hover:bg-[#e03e16] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
                        >
                            {paying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ExternalLink className="w-3.5 h-3.5" />}
                            Pay {formattedAmount}
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b2027] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <Printer className="w-3.5 h-3.5 text-slate-500" />
                        Print
                    </button>

                    <button
                        type="button"
                        onClick={() => handleDownloadPdf(invoice)}
                        disabled={Boolean(downloading)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[#172B3F] hover:bg-[#1e3750] text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
                    >
                        {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                        Download PDF
                    </button>
                </div>
            </div>

            {error && (
                <div className="w-full mb-3 rounded-[2px] border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/40 px-3.5 py-2 text-xs text-red-700 dark:text-red-300">
                    {error}
                </div>
            )}

            {/* Clean Flat Invoice Sheet */}
            <div className="w-full bg-white dark:bg-[#1b2027] rounded-[2px] border border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-5">
                {/* Paper Header (matches InvoicePaperDetails) */}
                <div className="flex justify-between items-start gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div>
                        <div className="flex items-center gap-1.5 mb-1">
                            <span className="text-base font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                                Carrier<span className="text-[#FF5A1F]">Direct</span>
                            </span>
                            <span className="text-[9.5px] font-bold text-[#FF5A1F] tracking-wide bg-orange-50 dark:bg-[#FF5A1F]/15 px-1.5 py-0.5 rounded-[2px] border border-orange-200/80 dark:border-[#FF5A1F]/30 ml-1">
                                Guest Access
                            </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 leading-tight">
                            <p className="font-semibold text-slate-700 dark:text-slate-300">CarrierDirect Logistics Tech</p>
                            <p>One-Off Shipment Portal &amp; Dispatch Billing</p>
                            <div className="flex items-center gap-2 pt-0.5 text-[10.5px] text-slate-500">
                                <span className="flex items-center gap-0.5">
                                    <Mail size={10} /> support@carrierdirect.io
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="text-right space-y-1">
                        <div>
                            <span className="text-[9.5px] font-bold text-slate-500 tracking-wide bg-slate-50 dark:bg-slate-800/80 px-2 py-0.5 rounded-[2px] border border-slate-200 dark:border-slate-700 inline-block">
                                Access Invoice
                            </span>
                            <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
                                {invoice.invoice_number}
                            </h2>
                        </div>

                        <div className="space-y-0.5 text-[11px]">
                            <div className="flex justify-end gap-2 text-slate-600 dark:text-slate-400">
                                <span className="font-normal text-slate-400">Shipment:</span>
                                <span className="font-semibold text-slate-900 dark:text-slate-200">
                                    #{invoice.shipment.id}
                                </span>
                            </div>
                            <div className="flex justify-end gap-2 text-slate-600 dark:text-slate-400">
                                <span className="font-normal text-slate-400">Issue Date:</span>
                                <span className="font-semibold text-slate-900 dark:text-slate-200">{issuedDate}</span>
                            </div>
                            {paidDate && (
                                <div className="flex justify-end gap-2 text-slate-600 dark:text-slate-400">
                                    <span className="font-normal text-slate-400">Paid Date:</span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">{paidDate}</span>
                                </div>
                            )}
                            <div className="flex justify-end gap-2 items-center pt-0.5">
                                <span className="font-normal text-slate-400">Status:</span>
                                <StatusBadge status={invoice.is_paid ? 'Paid' : 'Pending'} label={invoice.status} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Clean Flat Billed To & Shipment Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-1 text-xs border-b border-slate-100 dark:border-slate-800 pb-5">
                    <div className="space-y-1">
                        <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5 mb-1.5">
                            <Building2 size={12} className="text-[#FF5A1F]" /> Billed To
                        </span>
                        <p className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                            {invoice.billed_to.company || invoice.billed_to.name}
                        </p>
                        {invoice.billed_to.company && (
                            <p className="text-slate-600 dark:text-slate-300">Attn: {invoice.billed_to.name}</p>
                        )}
                        <p className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            <Mail size={11} className="shrink-0" /> {invoice.billed_to.email}
                        </p>
                        {invoice.billed_to.phone && (
                            <p className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                <Phone size={11} className="shrink-0" /> {invoice.billed_to.phone}
                            </p>
                        )}
                    </div>

                    <div className="space-y-1">
                        <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5 mb-1.5">
                            <Truck size={12} className="text-[#FF5A1F]" /> Shipment &amp; Payment
                        </span>
                        <p className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                            {invoice.shipment.title || `Shipment #${invoice.shipment.id}`}
                        </p>
                        <p className="text-slate-600 dark:text-slate-300 flex items-start gap-1.5 leading-snug">
                            <MapPin size={11} className="text-[#FF5A1F] shrink-0 mt-0.5" />
                            <span>
                                {invoice.shipment.pickup_address || 'Origin'} → {invoice.shipment.delivery_address || 'Destination'}
                            </span>
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                            Invited by: {invoice.customer.name}
                            {invoice.shipment.pickup_date ? ` • Pickup: ${invoice.shipment.pickup_date}` : ''}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                            Method: <span className="font-semibold text-slate-700 dark:text-slate-200">{invoice.payment_method}</span>
                        </p>
                        {invoice.stripe_session_id && (
                            <p className="text-[10.5px] text-slate-400 font-mono truncate">
                                Ref: {invoice.stripe_session_id}
                            </p>
                        )}
                    </div>
                </div>

                {/* Items Table (matches InvoiceItemsAndTotals) */}
                <div className="rounded-[2px] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
                    <table className="w-full text-[11px] text-left border-collapse">
                        <thead className="bg-[#172B3F] text-white">
                            <tr>
                                <th className="py-2.5 px-3 w-10 text-center font-medium">#</th>
                                <th className="py-2.5 px-3 text-left font-medium">Description</th>
                                <th className="py-2.5 px-3 text-center w-16 font-medium">Qty</th>
                                <th className="py-2.5 px-3 text-right w-24 font-medium">Unit Price</th>
                                <th className="py-2.5 px-3 text-right w-28 font-medium">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-[#1b2027]">
                            <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                                <td className="py-3 px-3 text-center text-slate-400 font-semibold">1</td>
                                <td className="py-3 px-3 text-left">
                                    <p className="font-bold text-slate-900 dark:text-slate-100">
                                        One-Off Platform Access Fee (Shipment #{invoice.shipment.id})
                                    </p>
                                    <p className="text-[10px] text-slate-500 font-normal mt-0.5">
                                        Single-shipment portal access, quote submission, live chat &amp; POD management
                                    </p>
                                </td>
                                <td className="py-3 px-3 text-center text-slate-600 dark:text-slate-400 font-semibold">1</td>
                                <td className="py-3 px-3 text-right text-slate-600 dark:text-slate-400">{formattedAmount}</td>
                                <td className="py-3 px-3 text-right font-bold text-slate-900 dark:text-slate-100">
                                    {formattedAmount}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                {/* Clean Flat Totals */}
                <div className="flex justify-end pt-2">
                    <div className="w-full sm:w-64 space-y-1.5 text-xs">
                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                            <span>Subtotal:</span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100">{formattedAmount}</span>
                        </div>
                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                            <span>Amount Paid:</span>
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                {invoice.is_paid ? formattedAmount : `${invoice.currency} 0.00`}
                            </span>
                        </div>
                        <div className="flex justify-between items-baseline pt-2 border-t border-slate-200 dark:border-slate-700">
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                {invoice.is_paid ? 'Total Paid:' : 'Total Amount:'}
                            </span>
                            <span className="text-base font-extrabold text-[#ff4a1f]">{formattedAmount}</span>
                        </div>
                    </div>
                </div>

                {/* Footer (matches InvoiceItemsAndTotals) */}
                <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-[10.5px] text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Digitally Signed &amp; Issued by CarrierDirect SaaS Billing Engine</span>
                    </div>
                    <p className="text-slate-400">Questions? Contact support@carrierdirect.io</p>
                </div>
            </div>
        </div>
    );
}

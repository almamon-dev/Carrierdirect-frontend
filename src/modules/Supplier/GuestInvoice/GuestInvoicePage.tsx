import React, { useEffect, useState } from 'react';
import apiClient from '@/lib/axios';
import LogoBlack from '@/assets/Images/LogoBlack.png';
import LogoWhite from '@/assets/Images/Logo.png';
import {
    Download,
    CheckCircle2,
    Clock,
    CreditCard,
    MapPin,
    Loader2,
    ExternalLink,
    Calendar,
    Truck,
    ShieldCheck,
    Building2,
    Mail,
    Phone,
    Receipt,
    Printer,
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
}

export default function GuestInvoicePage() {
    const [invoice, setInvoice] = useState<GuestInvoiceData | null>(null);
    const [loading, setLoading] = useState(true);
    const [downloading, setDownloading] = useState(false);
    const [paying, setPaying] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        apiClient
            .get('/supplier/guest-invoice')
            .then((res: any) => {
                if (cancelled) return;
                setInvoice(res?.data?.data || res?.data || null);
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
    }, []);

    const handleDownloadPdf = async () => {
        if (!invoice) return;
        setDownloading(true);
        try {
            const res = await apiClient.get('/supplier/guest-invoice/pdf', { responseType: 'blob' });
            const blob = new Blob([res.data || res], { type: 'application/pdf' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${invoice.invoice_number}.pdf`;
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

    const handleCompletePayment = async () => {
        if (!invoice?.token) return;
        setPaying(true);
        setError('');
        try {
            const res: any = await apiClient.post(`/auth/supplier-invite/${encodeURIComponent(invoice.token)}/checkout`, {});
            const url = res?.data?.checkout_url || res?.checkout_url;
            if (url) {
                window.location.href = url;
            }
        } catch (err: any) {
            setError(err?.data?.message || err?.message || 'Unable to start payment checkout.');
        } finally {
            setPaying(false);
        }
    };

    if (loading) {
        return (
            <div className="p-6 flex flex-col items-center justify-center min-h-[380px] text-slate-500 gap-3 text-sm">
                <Loader2 className="w-6 h-6 animate-spin text-[#ff4a1f]" />
                <span className="font-medium">Loading payment invoice...</span>
            </div>
        );
    }

    if (error && !invoice) {
        return (
            <div className="p-6 max-w-4xl mx-auto">
                <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/40 p-5 text-sm text-red-700 dark:text-red-300">
                    {error}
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
        <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-5 font-sans antialiased">
            {/* Top Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
                <div>
                    <div className="flex items-center gap-2">
                        <Receipt className="w-5 h-5 text-[#ff4a1f]" />
                        <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                            Payment &amp; Access Invoice
                        </h1>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Official platform access fee invoice for your invited shipment.
                    </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    {!invoice.is_paid && (
                        <button
                            type="button"
                            onClick={handleCompletePayment}
                            disabled={paying}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#ff4a1f] hover:bg-[#e03e16] text-white text-xs font-bold shadow-xs transition-all disabled:opacity-60 cursor-pointer"
                        >
                            {paying ? <Loader2 className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
                            Pay Access Fee ({formattedAmount})
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#181c24] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <Printer className="w-3.5 h-3.5 text-slate-500" />
                        Print
                    </button>

                    <button
                        type="button"
                        onClick={handleDownloadPdf}
                        disabled={downloading}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#172B3F] hover:bg-[#1f3954] dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
                    >
                        {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                        Download PDF
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
                    {error}
                </div>
            )}

            {/* Main A4-Style Invoice Sheet */}
            <div className="bg-white dark:bg-[#181c24] rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden">
                {/* Brand Accent Top Strip */}
                <div className="h-1.5 w-full bg-gradient-to-r from-[#172B3F] via-[#ff4a1f] to-[#172B3F]" />

                {/* Invoice Header: Brand + Invoice Metadata */}
                <div className="p-6 sm:p-8 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-start justify-between gap-6 bg-slate-50/40 dark:bg-[#141820]/60">
                    <div className="space-y-3">
                        <div>
                            <img src={LogoBlack} alt="CarrierDirect" className="h-8 object-contain dark:hidden" />
                            <img src={LogoWhite} alt="CarrierDirect" className="h-8 object-contain hidden dark:block" />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 leading-relaxed">
                            <p className="font-semibold text-slate-700 dark:text-slate-300">CarrierDirect Logistics Platform</p>
                            <p>One-Off Shipment Access &amp; Dispatch Billing</p>
                            <p>support@carrierdirect.io</p>
                        </div>
                    </div>

                    <div className="sm:text-right space-y-2.5">
                        <div className="flex sm:justify-end items-center gap-2.5">
                            <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Invoice</span>
                            <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide border ${
                                    invoice.is_paid
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60'
                                        : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60'
                                }`}
                            >
                                {invoice.is_paid ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                                {invoice.status}
                            </span>
                        </div>

                        <p className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                            {invoice.invoice_number}
                        </p>

                        <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                            <p className="flex sm:justify-end items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                <span>Issued: <strong className="text-slate-700 dark:text-slate-200">{issuedDate}</strong></span>
                            </p>
                            {paidDate && (
                                <p className="flex sm:justify-end items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Paid: <strong>{paidDate}</strong></span>
                                </p>
                            )}
                            <p className="flex sm:justify-end items-center gap-1.5">
                                <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                                <span>Method: <strong className="text-slate-700 dark:text-slate-200">{invoice.payment_method}</strong></span>
                            </p>
                        </div>
                    </div>
                </div>

                {/* Billed To & Shipment Reference Cards */}
                <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-5 border-b border-slate-200/80 dark:border-slate-800">
                    {/* Billed To */}
                    <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-[#141820]/50 p-4 space-y-2">
                        <p className="text-[10.5px] uppercase tracking-wider font-bold text-slate-400 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-[#ff4a1f]" />
                            Billed To (Guest Carrier)
                        </p>
                        <div className="space-y-1 text-xs">
                            <p className="font-bold text-slate-900 dark:text-white text-sm">
                                {invoice.billed_to.company || invoice.billed_to.name}
                            </p>
                            {invoice.billed_to.company && (
                                <p className="text-slate-700 dark:text-slate-300 font-medium">{invoice.billed_to.name}</p>
                            )}
                            <p className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span>{invoice.billed_to.email}</span>
                            </p>
                            {invoice.billed_to.phone && (
                                <p className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span>{invoice.billed_to.phone}</span>
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Shipment Reference */}
                    <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-[#141820]/50 p-4 space-y-2">
                        <p className="text-[10.5px] uppercase tracking-wider font-bold text-slate-400 flex items-center gap-1.5">
                            <Truck className="w-3.5 h-3.5 text-[#ff4a1f]" />
                            Shipment Reference
                        </p>
                        <div className="space-y-1.5 text-xs">
                            <p className="font-bold text-slate-900 dark:text-white text-sm">
                                Shipment #{invoice.shipment.id}
                                {invoice.shipment.title ? ` — ${invoice.shipment.title}` : ''}
                            </p>
                            <p className="text-slate-700 dark:text-slate-300 flex items-start gap-1.5 leading-snug">
                                <MapPin className="w-3.5 h-3.5 text-[#ff4a1f] shrink-0 mt-0.5" />
                                <span>
                                    {invoice.shipment.pickup_address || 'Origin'} → {invoice.shipment.delivery_address || 'Destination'}
                                </span>
                            </p>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                                <span>Invited by: <strong className="text-slate-700 dark:text-slate-300">{invoice.customer.name}</strong></span>
                                {invoice.shipment.pickup_date && (
                                    <span>Pickup: <strong className="text-slate-700 dark:text-slate-300">{invoice.shipment.pickup_date}</strong></span>
                                )}
                                {invoice.shipment.vehicle_type && (
                                    <span>Vehicle: <strong className="text-slate-700 dark:text-slate-300">{invoice.shipment.vehicle_type}</strong></span>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Itemized Table & Summary */}
                <div className="p-6 sm:p-8 space-y-5">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-[#172B3F] text-white text-[11px] uppercase tracking-wider">
                                <tr>
                                    <th className="py-3 px-4 w-10 text-center font-semibold">#</th>
                                    <th className="py-3 px-4 font-semibold">Description</th>
                                    <th className="py-3 px-4 text-center w-20 font-semibold">Qty</th>
                                    <th className="py-3 px-4 text-right w-28 font-semibold">Unit Price</th>
                                    <th className="py-3 px-4 text-right w-32 font-semibold">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-[#181c24]">
                                <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                                    <td className="py-4 px-4 text-center text-slate-400 font-semibold">1</td>
                                    <td className="py-4 px-4">
                                        <p className="font-bold text-slate-900 dark:text-slate-100">
                                            One-Off Platform Access Fee (Shipment #{invoice.shipment.id})
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                            Single-shipment portal access, live messaging, quote submission &amp; POD management
                                        </p>
                                    </td>
                                    <td className="py-4 px-4 text-center text-slate-600 dark:text-slate-300 font-semibold">1</td>
                                    <td className="py-4 px-4 text-right text-slate-600 dark:text-slate-300 font-medium">
                                        {formattedAmount}
                                    </td>
                                    <td className="py-4 px-4 text-right font-bold text-slate-900 dark:text-white">
                                        {formattedAmount}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {/* Totals Box */}
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                            {invoice.stripe_session_id && (
                                <p className="font-mono text-[10.5px] bg-slate-100 dark:bg-slate-800/70 px-2.5 py-1 rounded inline-block text-slate-600 dark:text-slate-300">
                                    Transaction Ref: {invoice.stripe_session_id}
                                </p>
                            )}
                            <p className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                <span>Verified electronic invoice issued by CarrierDirect.</span>
                            </p>
                        </div>

                        <div className="w-full sm:w-72 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2 text-xs">
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                                <span>Subtotal</span>
                                <span className="font-semibold text-slate-900 dark:text-slate-100">{formattedAmount}</span>
                            </div>
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                                <span>Amount Paid</span>
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                    {invoice.is_paid ? formattedAmount : `${invoice.currency} 0.00`}
                                </span>
                            </div>
                            <div className="flex justify-between items-baseline pt-2 border-t border-slate-200 dark:border-slate-700">
                                <span className="font-bold text-slate-900 dark:text-white text-sm">
                                    {invoice.is_paid ? 'Total Paid' : 'Amount Due'}
                                </span>
                                <span className="font-extrabold text-lg text-[#ff4a1f]">
                                    {formattedAmount}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

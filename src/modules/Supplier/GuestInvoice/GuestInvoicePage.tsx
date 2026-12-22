import React, { useEffect, useState } from 'react';
import apiClient from '@/lib/axios';
import { Download, FileText, CheckCircle2, Clock, CreditCard, MapPin, Loader2, ExternalLink } from 'lucide-react';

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
            <div className="p-6 flex items-center justify-center min-h-[320px] text-slate-500 gap-2.5 text-sm">
                <Loader2 className="w-5 h-5 animate-spin text-[#ff4a1f]" />
                <span>Loading payment invoice...</span>
            </div>
        );
    }

    if (error && !invoice) {
        return (
            <div className="p-6">
                <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/40 p-5 text-sm text-red-700 dark:text-red-300">
                    {error}
                </div>
            </div>
        );
    }

    if (!invoice) return null;

    return (
        <div className="p-4 sm:p-6 space-y-5 max-w-4xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <FileText className="w-5 h-5 text-[#ff4a1f]" />
                        Payment &amp; Access Invoice
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        One-off platform access fee invoice for your invited shipment.
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    {!invoice.is_paid && (
                        <button
                            type="button"
                            onClick={handleCompletePayment}
                            disabled={paying}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#ff4a1f] hover:bg-[#e03e16] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                        >
                            {paying ? <Loader2 className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
                            Pay Access Fee
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={handleDownloadPdf}
                        disabled={downloading}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#181c24] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                    >
                        {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                        Download PDF
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
                    {error}
                </div>
            )}

            <div className="bg-white dark:bg-[#181c24] rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
                {/* Top Summary */}
                <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">Invoice Number</p>
                        <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{invoice.invoice_number}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                            <CreditCard className="w-3.5 h-3.5" />
                            {invoice.payment_method}
                        </p>
                    </div>

                    <div className="sm:text-right space-y-1">
                        <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold uppercase ${
                                invoice.is_paid
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                    : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                            }`}
                        >
                            {invoice.is_paid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                            {invoice.status}
                        </span>
                        {invoice.paid_at && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Paid on {new Date(invoice.paid_at).toLocaleString()}
                            </p>
                        )}
                        {invoice.stripe_session_id && (
                            <p className="text-[11px] text-slate-400 font-mono truncate max-w-[260px] sm:ml-auto">
                                Ref: {invoice.stripe_session_id}
                            </p>
                        )}
                    </div>
                </div>

                {/* Billed To & Shipment */}
                <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-6 border-b border-slate-200 dark:border-slate-800 text-xs">
                    <div className="space-y-1">
                        <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-1.5">Billed To (Guest Carrier)</p>
                        <p className="font-semibold text-slate-900 dark:text-white text-sm">
                            {invoice.billed_to.company || invoice.billed_to.name}
                        </p>
                        <p className="text-slate-600 dark:text-slate-300">{invoice.billed_to.name}</p>
                        <p className="text-slate-500 dark:text-slate-400">{invoice.billed_to.email}</p>
                        {invoice.billed_to.phone && (
                            <p className="text-slate-500 dark:text-slate-400">{invoice.billed_to.phone}</p>
                        )}
                    </div>

                    <div className="space-y-1">
                        <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-1.5">Shipment Reference</p>
                        <p className="font-semibold text-slate-900 dark:text-white text-sm">
                            Shipment #{invoice.shipment.id} {invoice.shipment.title ? `— ${invoice.shipment.title}` : ''}
                        </p>
                        <p className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#ff4a1f]" />
                            {invoice.shipment.pickup_address || 'Origin'} → {invoice.shipment.delivery_address || 'Destination'}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">Invited by: {invoice.customer.name}</p>
                        {invoice.shipment.pickup_date && (
                            <p className="text-slate-500 dark:text-slate-400">Pickup Date: {invoice.shipment.pickup_date}</p>
                        )}
                    </div>
                </div>

                {/* Line Items */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 uppercase text-[11px]">
                            <tr>
                                <th className="px-6 py-3 font-semibold">Description</th>
                                <th className="px-6 py-3 font-semibold text-right">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            <tr>
                                <td className="px-6 py-4 text-slate-700 dark:text-slate-200">
                                    One-Off Platform Access Fee (Shipment #{invoice.shipment.id})
                                </td>
                                <td className="px-6 py-4 text-right font-medium text-slate-900 dark:text-white">
                                    {invoice.currency} {invoice.amount.toFixed(2)}
                                </td>
                            </tr>
                            <tr className="bg-slate-50/70 dark:bg-slate-800/30">
                                <td className="px-6 py-4 font-bold text-slate-900 dark:text-white">Total</td>
                                <td className="px-6 py-4 text-right font-bold text-base text-[#ff4a1f]">
                                    {invoice.currency} {invoice.amount.toFixed(2)}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}


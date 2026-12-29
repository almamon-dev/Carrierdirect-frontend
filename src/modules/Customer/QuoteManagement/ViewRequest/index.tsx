import React, { useState } from 'react';
import {
    FileText, MapPin, Truck, Euro, Paperclip, CheckCircle2, ChevronRight,
    Edit, Copy, ArrowLeft, FileDown, Loader2, Send
} from 'lucide-react';
import Button from '@/components/ui/button';
import { apiClient } from '@/lib/axios';
import { useToastStore } from '@/stores/useToastStore';
import { QuoteViewSkeleton } from './components/QuoteViewSkeleton';
import { useViewQuoteRequest } from './hooks/useViewQuoteRequest';
import { ViewBasicInfo } from './sections/ViewBasicInfo';
import { ViewLocations } from './sections/ViewLocations';
import { ViewLoadServices } from './sections/ViewLoadServices';
import { ViewBudgetPreferences } from './sections/ViewBudgetPreferences';
import { ViewAttachmentsNotes } from './sections/ViewAttachmentsNotes';
import { ViewSummaryReview } from './sections/ViewSummaryReview';

const VIEW_TABS = [
    { id: 'general', label: 'Basic Information', icon: FileText },
    { id: 'locations', label: 'Pickup & Delivery', icon: MapPin },
    { id: 'load', label: 'Load & Services', icon: Truck },
    { id: 'preferences', label: 'Budget & Preferences', icon: Euro },
    { id: 'files', label: 'Attachments & Notes', icon: Paperclip },
    { id: 'review', label: 'Review & Summary', icon: CheckCircle2 },
];

export default function ViewRequestForm() {
    const { cleanId, activeTab, setActiveTab, isLoading, formData, servicesCount, navigate } = useViewQuoteRequest();
    const showToast = useToastStore((state) => state.showToast);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
    const [isResendingInvite, setIsResendingInvite] = useState(false);

    const handleResendGuestInvite = async () => {
        if (!cleanId || isResendingInvite) return;
        setIsResendingInvite(true);
        try {
            const res = await apiClient.post(`/customer/quote-requests/${cleanId}/resend-guest-invite`);
            const msg = res.data?.message || 'Guest carrier invitation re-sent.';
            showToast(msg, 'success');
        } catch (err: any) {
            const msg = err?.response?.data?.message || 'Failed to resend guest invitation.';
            showToast(msg, 'error');
        } finally {
            setIsResendingInvite(false);
        }
    };

    const handleDownloadPdf = async () => {
        if (!cleanId) return;
        setIsDownloadingPdf(true);
        try {
            const blob = await apiClient.getBlob(`/customer/quote-requests/${cleanId}/download-pdf`);
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `QuoteRequest-REQ-${String(cleanId).padStart(4, '0')}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => window.URL.revokeObjectURL(url), 1000);
        } catch (err) {
            console.error('Failed to download PDF:', err);
        } finally {
            setIsDownloadingPdf(false);
        }
    };

    if (isLoading) {
        return <QuoteViewSkeleton activeTab={activeTab} />;
    }

    const rawStatus = String((formData as any)?.rawStatus || (formData as any)?.status || '').toLowerCase().trim();
    const isDraft = rawStatus === 'draft';
    const isTerminal = ['won', 'booked', 'accepted', 'completed', 'expired', 'cancelled'].includes(rawStatus);
    const quotesCount = Number((formData as any)?.quotesCount || 0);
    const hasNegotiation = rawStatus === 'negotiating' || rawStatus === 'negotiation';
    const apiEditable = (formData as any)?.canEdit ?? (formData as any)?.isEditable;
    const canEdit = apiEditable !== undefined
        ? Boolean(apiEditable)
        : (isDraft || (!isTerminal && quotesCount === 0 && !hasNegotiation));

    return (
        <div className="p-4 md:p-6 mx-auto bg-[#f8f9fa] dark:bg-[#12161b] min-h-screen pb-24 font-sans antialiased">
            {/* Header Toolbar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
                <div className="flex items-center gap-3">

                    <div>
                        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mb-1">
                        Quote Request REQ-{cleanId}
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        Detailed transportation quote request specifications and cargo requirements.
                    </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isDownloadingPdf}
                        className="h-[34px] text-[12px] border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer font-medium disabled:opacity-50"
                        onClick={handleDownloadPdf}
                    >
                        {isDownloadingPdf ? (
                            <Loader2 size={14} className="animate-spin text-slate-500" />
                        ) : (
                            <FileDown size={14} className="text-slate-500" />
                        )}
                        <span>{isDownloadingPdf ? 'Downloading...' : 'Download PDF'}</span>
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-[34px] text-[12px] border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer font-medium"
                        onClick={() => navigate('/customer/quotes/create/new', { state: { repeatData: formData } })}
                    >
                        <Copy size={14} />
                        Repeat Quote
                    </Button>
                    {canEdit && (
                        <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            className="h-[34px] text-[12px] bg-[#ff4a1f] hover:bg-[#e03e15] text-white flex items-center gap-1.5 cursor-pointer font-medium shadow-2xs"
                            onClick={() => navigate(`/customer/quotes/create/edit/${cleanId}`)}
                        >
                            <Edit size={14} />
                            Edit Request
                        </Button>
                    )}
                </div>
            </div>

            {/* Invited Guest Carrier Status Card */}
            {formData.preferredSupplierInvitation && (() => {
                const inv = formData.preferredSupplierInvitation;
                const isAccepted = inv.status === 'accepted' || Boolean(inv.accepted_at) || Boolean(inv.is_paid) || Boolean(inv.has_quoted);
                const isPaid = Boolean(inv.is_paid);
                const hasQuoted = Boolean(inv.has_quoted);
                return (
                    <div className="mb-5 bg-white dark:bg-slate-900 border border-orange-200 dark:border-orange-900/60 rounded-lg p-4 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 text-[#ff4a1f] border border-orange-200 dark:bg-orange-950/40 dark:border-orange-800">
                                    Invited Guest Carrier
                                </span>
                                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                    {inv.supplier_name}
                                    {inv.supplier_company ? ` (${inv.supplier_company})` : ''}
                                </span>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
                                <span>{inv.supplier_email}</span>
                                {inv.supplier_phone && <span>• {inv.supplier_phone}</span>}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800">
                                ✓ Invited
                            </span>
                            <span className={`px-2.5 py-1 rounded-full border ${isAccepted ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800' : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800'}`}>
                                {isAccepted ? '✓ Accepted (Logged In)' : '⏳ Pending Acceptance'}
                            </span>
                            <span className={`px-2.5 py-1 rounded-full border ${isPaid ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800' : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>
                                {isPaid ? '✓ Access Fee Paid' : 'Access Fee Unpaid'}
                            </span>
                            <span className={`px-2.5 py-1 rounded-full border ${hasQuoted ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800' : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>
                                {hasQuoted ? '✓ Quote Submitted' : 'Awaiting Quote'}
                            </span>
                            <button
                                type="button"
                                onClick={handleResendGuestInvite}
                                disabled={isResendingInvite}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#ff4a1f] hover:bg-[#e03e15] disabled:opacity-50 text-white text-[11px] font-bold transition-colors cursor-pointer"
                            >
                                {isResendingInvite ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                    <Send className="w-3.5 h-3.5" />
                                )}
                                {isResendingInvite ? 'Sending...' : 'Re-invite'}
                            </button>
                        </div>
                    </div>
                );
            })()}

            {/* Layout */}
            <div className="flex flex-col lg:flex-row gap-6 items-start">
                {/* Sidebar Navigation */}
                <div
    className="w-full lg:w-[260px] shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden shadow-2xs">
                    <div
    className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50">
                        <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200  tracking-wider">Specifications</h3>
                    </div>
                    <div className="flex flex-col">
                        {VIEW_TABS.map((tab) => {
                            const Icon = tab.icon;
                            const isSelected = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium transition-colors border-l-[3px] border-b border-slate-100 dark:border-slate-800/60 last:border-b-0 cursor-pointer ${isSelected
                                            ? 'border-l-[#ff4a1f] bg-orange-50/50 dark:bg-orange-950/20 text-[#ff4a1f] font-semibold'
                                            : 'border-l-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                                        }`}
                                >
                                    <div className="flex items-center gap-2.5">
                                        <Icon size={15} className={isSelected ? 'text-[#ff4a1f]' : 'text-slate-400'} />
                                        <span>{tab.label}</span>
                                    </div>
                                    {isSelected && <ChevronRight size={14} className="text-[#ff4a1f]" />}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Main Content Area */}
                <div
    className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xs w-full p-5 md:p-6">
                    {activeTab === 'general' && <ViewBasicInfo formData={formData} cleanId={cleanId} />}
                    {activeTab === 'locations' && <ViewLocations formData={formData} />}
                    {activeTab === 'load' && <ViewLoadServices formData={formData} />}
                    {activeTab === 'preferences' && <ViewBudgetPreferences formData={formData} />}
                    {activeTab === 'files' && <ViewAttachmentsNotes formData={formData} />}
                    {activeTab === 'review' && <ViewSummaryReview formData={formData} cleanId={cleanId} servicesCount={servicesCount} />}
                </div>
            </div>
        </div>
    );
}

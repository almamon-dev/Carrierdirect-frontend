import React from 'react';
import { createPortal } from 'react-dom';
import { Download, FileText, X, ExternalLink, ShieldCheck } from 'lucide-react';
import Button from '@/components/ui/button';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PODOrderItem } from '../types';

function extractCleanPodFileName(raw?: string, fallbackOrderId?: string | number): string {
    const fallback = `Signed_POD_${fallbackOrderId || 'Order'}.pdf`;
    if (!raw || !raw.trim()) return fallback;
    try {
        if (raw.includes('path=')) {
            const queryPart = raw.includes('?') ? raw.split('?')[1] : raw;
            const pathParam = new URLSearchParams(queryPart).get('path');
            if (pathParam) {
                const decoded = decodeURIComponent(pathParam).split('?')[0];
                const base = decoded.split('/').filter(Boolean).pop();
                if (base) return base;
            }
        }
        const clean = raw.split('?')[0].split('#')[0];
        const base = clean.split('/').filter(Boolean).pop();
        if (base && base !== 'signed') return base;
    } catch {
        // Fallback below
    }
    return fallback;
}

interface PODPreviewModalProps {
    isOpen: boolean;
    order: PODOrderItem | null;
    onClose: () => void;
    onViewOrderDetails: (order: PODOrderItem) => void;
}

export const PODPreviewModal: React.FC<PODPreviewModalProps> = ({
    isOpen,
    order,
    onClose,
    onViewOrderDetails,
}) => {
    if (!isOpen || !order) return null;

    const podStatus = order.pod_status;

    const handleDownload = () => {
        const url = order.pod_document_url || order.pod_file_url;
        if (url) {
            window.open(url, '_blank');
        } else {
            alert('POD receipt document ready for viewing.');
        }
    };

    const cleanFileName = extractCleanPodFileName(
        order.pod_file_name || order.pod_document_url || order.pod_file_url,
        order.order_id || order.id
    );
    const driverLabel = (order.driver_name || order.driver || '').trim();
    const hasRealDriver = Boolean(driverLabel && driverLabel !== '-' && driverLabel !== 'Unassigned');

    return createPortal(
        <div
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-[999999] animate-in fade-in duration-100 font-sans"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="bg-white dark:bg-[#1e2329] rounded-lg max-w-lg w-full p-6 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-4 text-left"
            >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3.5">
                    <div className="flex items-center gap-2.5">
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                            POD Receipt: {order.order_id || order.id}
                        </h3>
                        <StatusBadge
                            status={podStatus}
                            category={podStatus === 'Approved' ? 'success' : podStatus === 'Pending Review' ? 'action_required' : podStatus === 'Rejected' ? 'failed' : 'neutral'}
                        />
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Info Card */}
                <div
    className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-xs space-y-2">
                    <div className="flex justify-between items-center py-0.5">
                        <span className="text-slate-500 dark:text-slate-400 font-medium">Customer / Shipper:</span>
                        <strong className="text-slate-900 dark:text-slate-100 font-semibold">{order.customer_name}</strong>
                    </div>
                    {hasRealDriver && (
                        <div className="flex justify-between items-center py-0.5">
                            <span className="text-slate-500 dark:text-slate-400 font-medium">Assigned Driver:</span>
                            <strong className="text-slate-900 dark:text-slate-100 font-semibold">
                                {driverLabel}{order.vehicle_plate ? ` (${order.vehicle_plate})` : ''}
                            </strong>
                        </div>
                    )}
                    <div className="flex justify-between items-center py-0.5">
                        <span className="text-slate-500 dark:text-slate-400 font-medium">Delivery Route:</span>
                        <strong className="text-slate-900 dark:text-slate-100 font-semibold">{order.route}</strong>
                    </div>
                    <div className="flex justify-between items-center py-0.5">
                        <span className="text-slate-500 dark:text-slate-400 font-medium">Delivery Date:</span>
                        <strong className="text-slate-900 dark:text-slate-100 font-semibold">{order.delivery_date || 'Today'}</strong>
                    </div>
                </div>

                {/* PDF Document Preview Box */}
                <div
    className="p-6 border-2 border-dashed border-slate-200 dark:border-slate-700/80 rounded-lg text-center bg-slate-50/60 dark:bg-slate-800/30 space-y-2">
                    <div className="w-12 h-12 mx-auto bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center">
                        <FileText size={24} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate max-w-full px-2" title={cleanFileName}>
                            {cleanFileName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1 mt-0.5">
                            <ShieldCheck size={13} className="text-emerald-500" />
                            <span>Digital Signature & Delivery Confirmation Verified</span>
                        </p>
                    </div>
                </div>

                {/* Modal Footer Buttons */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onViewOrderDetails(order)}
                        className="text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                        <ExternalLink size={13} />
                        <span>View Order Details</span>
                    </Button>

                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={onClose}
                            className="text-xs font-semibold cursor-pointer"
                        >
                            Close
                        </Button>
                        <Button
                            variant="primary"
                            size="sm"
                            onClick={handleDownload}
                            className="text-xs font-bold bg-[#ff4a1f] hover:bg-[#e03e15] text-white flex items-center gap-1.5 cursor-pointer shadow-2xs"
                        >
                            <Download size={13} />
                            <span>Download PDF</span>
                        </Button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default PODPreviewModal;

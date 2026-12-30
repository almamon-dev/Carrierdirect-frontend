import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { MapPin, X, CheckCircle2, ArrowRight } from 'lucide-react';
import Button from '@/components/ui/button';

interface AddressConfirmationModalProps {
    isOpen: boolean;
    pickupAddress: string;
    deliveryAddress: string;
    actionLabel?: string;
    onConfirm: () => void;
    onClose: () => void;
}

export const AddressConfirmationModal: React.FC<AddressConfirmationModalProps> = ({
    isOpen,
    pickupAddress,
    deliveryAddress,
    actionLabel = 'Confirm & Continue',
    onConfirm,
    onClose,
}) => {
    const [checked, setChecked] = useState(false);

    useEffect(() => {
        if (isOpen) setChecked(false);
    }, [isOpen]);

    if (!isOpen) return null;

    return createPortal(
        <div
            onClick={onClose}
            className="fixed inset-0 z-[999999] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150 font-sans"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="bg-white dark:bg-[#1e2329] rounded-[8px] max-w-md w-full p-5 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4"
            >
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 flex items-center justify-center text-[#ff4a1f] shrink-0">
                            <MapPin size={16} />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                Confirm Shipment Addresses
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Please verify pickup and delivery addresses before continuing.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded p-1 cursor-pointer"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="space-y-2.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/70 rounded-[6px] p-3.5 text-xs">
                    <div>
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                            Pickup Address
                        </span>
                        <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 break-words">
                            {pickupAddress || '—'}
                        </p>
                    </div>
                    <div className="border-t border-slate-200/70 dark:border-slate-700/60 pt-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                            Delivery Address
                        </span>
                        <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 break-words">
                            {deliveryAddress || '—'}
                        </p>
                    </div>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer select-none text-xs text-slate-700 dark:text-slate-300 bg-orange-50/50 dark:bg-orange-950/20 border border-orange-200/70 dark:border-orange-900/50 rounded-[5px] p-2.5">
                    <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => setChecked(e.target.checked)}
                        className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-[#ff4a1f] focus:ring-[#ff4a1f] cursor-pointer"
                    />
                    <span className="leading-snug font-medium">
                        I confirm that both the pickup and delivery addresses above are accurate and complete.
                    </span>
                </label>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onClose}
                        className="rounded-[4px] text-xs cursor-pointer"
                    >
                        Edit Address
                    </Button>
                    <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={!checked}
                        onClick={onConfirm}
                        className="bg-[#ff4a1f] hover:bg-[#e03e15] text-white rounded-[4px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                        <CheckCircle2 size={13} />
                        <span>{actionLabel}</span>
                        <ArrowRight size={12} />
                    </Button>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default AddressConfirmationModal;


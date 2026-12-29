import React from 'react';
import { UserCheck } from 'lucide-react';

interface GuestCarrierBadgeProps {
    className?: string;
}

export const GuestCarrierBadge: React.FC<GuestCarrierBadgeProps> = ({ className = '' }) => {
    return (
        <span
            title="Guest Carrier Data — Directly invited by you for this shipment with temporary scoped access."
            className={`relative inline-flex items-center group/guest shrink-0 ${className}`}
        >
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-orange-50 text-[#ea580c] border border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800/70 leading-none cursor-default">
                <UserCheck size={10} className="shrink-0" />
                <span>Guest</span>
            </span>

            <span
                role="tooltip"
                className="pointer-events-none opacity-0 group-hover/guest:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 z-50 w-52 px-2.5 py-2 rounded-md bg-slate-900 text-white dark:bg-slate-800 border border-slate-700 shadow-lg text-left whitespace-normal"
            >
                <span className="block text-[11px] font-bold text-orange-300">
                    Invited Guest Carrier
                </span>
                <span className="block text-[10px] text-slate-300 leading-snug mt-0.5">
                    Directly invited by you for this shipment with temporary scoped access.
                </span>
            </span>
        </span>
    );
};


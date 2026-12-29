import React from 'react';
import { UserCheck } from 'lucide-react';

interface GuestCarrierBadgeProps {
    className?: string;
}

export const GuestCarrierBadge: React.FC<GuestCarrierBadgeProps> = ({ className = '' }) => {
    return (
        <span
            title="Guest Carrier — Directly invited by you for this shipment with temporary scoped access."
            aria-label="Guest Carrier"
            className={`inline-flex items-center justify-center w-4 h-4 rounded-full bg-orange-50 text-[#ea580c] border border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800/70 cursor-default shrink-0 ${className}`}
        >
            <UserCheck size={10} className="shrink-0" />
        </span>
    );
};


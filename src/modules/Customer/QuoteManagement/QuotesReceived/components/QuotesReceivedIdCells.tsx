import React from 'react';
import { encryptId } from '@/lib/encryption';
import { formatDisplayDate } from '@/lib/utils';
import { GuestCarrierBadge } from '@/components/common/GuestCarrierBadge';

export const QuotesReceivedQuoteIdCell: React.FC<{ row: any; onNavigate: (path: string) => void }> = ({
  row,
  onNavigate,
}) => {
  const rawId = row.rawId || row.id;
  const quoteText =
    row.quote_id ||
    row.quoteId ||
    (rawId ? (String(rawId).startsWith('QT-') ? rawId : `QT-${String(rawId).padStart(4, '0')}`) : 'QT-0000');

  return (
    <div className="flex items-center min-h-[26px]">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onNavigate(`/customer/quotes/received/view/${encryptId(rawId)}`);
        }}
        className="font-bold text-slate-900 dark:text-slate-100 hover:text-[#ff4a1f] dark:hover:text-[#ff4a1f] text-left whitespace-nowrap cursor-pointer text-[13px] tracking-tight transition-colors leading-none"
      >
        {quoteText}
      </button>
    </div>
  );
};

export const QuotesReceivedRequestIdCell: React.FC<{ row: any; onNavigate: (path: string) => void }> = ({
  row,
  onNavigate,
}) => {
  const reqIdVal = row.quote_request_id || row.quote_request?.id || row.rawId || row.requestId || row.request_id;
  const reqIdText =
    row.request_id ||
    row.requestId ||
    (reqIdVal ? (String(reqIdVal).startsWith('REQ-') ? reqIdVal : `REQ-${String(reqIdVal).padStart(4, '0')}`) : 'REQ-0000');

  const dateVal = row.created_at || row.date || row.requestDate || row.request_date;
  const isGuest = Boolean(
    row.is_guest_supplier ||
    row.supplier?.is_guest_supplier ||
    row.is_guest_invited ||
    row.preferred_supplier_invitation ||
    row.quote_request?.preferred_supplier_invitation
  );

  return (
    <div className="flex flex-col justify-center min-h-[26px]">
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const cleanReqId = String(reqIdVal || '').replace('REQ-', '');
            if (cleanReqId) onNavigate(`/customer/quotes/create/view/${cleanReqId}`);
          }}
          className="font-bold text-slate-800 dark:text-slate-200 hover:text-[#ff4a1f] dark:hover:text-[#ff4a1f] hover:underline whitespace-nowrap cursor-pointer text-[13px] text-left leading-none transition-colors"
        >
          {reqIdText}
        </button>
        {isGuest && <GuestCarrierBadge />}
      </div>
      {dateVal && (
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1 leading-none whitespace-nowrap">
          {formatDisplayDate(dateVal)}
        </span>
      )}
    </div>
  );
};

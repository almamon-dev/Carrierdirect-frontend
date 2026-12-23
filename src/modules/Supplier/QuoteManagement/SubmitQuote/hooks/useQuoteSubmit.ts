import { useState } from 'react';
import apiClient from '@/lib/axios';
import { ENDPOINTS } from '@/config/api';
import { useHeaderNotifications } from '@/hooks/useHeaderNotifications';
import { markRequestAsQuoted } from '../../utils/requestStatusTracker';
import { decryptId } from '@/lib/encryption';
import { QuoteRequest } from '../../data/quoteRequestsData';
import { ExtraChargeItem } from '../components/ExtraChargesSection';

export interface SubmissionMeta {
    extraCharges?: Array<{ type: string; customName?: string; amount: string }>;
    validity?: string;
    paymentTerm?: string;
    basePrice?: string;
}

import { TOKEN_CONFIG } from '@/config/auth';

interface UseQuoteSubmitProps {
    slug?: string;
    requestDetails: QuoteRequest;
    price: string;
    extraCharges: ExtraChargeItem[];
    validity: string;
    customValidity: string;
    paymentTerm: string;
    customPaymentTerm: string;
    notes: string;
    acceptedPayLaterTerms?: boolean;
    isExpired: boolean;
    isStripeConnected: boolean | null;
    setShowConnectModal: (show: boolean) => void;
    setShowComplianceModal?: (show: boolean) => void;
    onSubmittedSuccess: (total: string, meta?: SubmissionMeta) => void;
}

export const useQuoteSubmit = ({
    slug,
    requestDetails,
    price,
    extraCharges,
    validity,
    customValidity,
    paymentTerm,
    customPaymentTerm,
    notes,
    acceptedPayLaterTerms = false,
    isExpired,
    isStripeConnected,
    setShowConnectModal,
    setShowComplianceModal,
    onSubmittedSuccess,
}: UseQuoteSubmitProps) => {
    const { addNotification } = useHeaderNotifications('supplier');
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const calculateBasePrice = () => parseFloat(price) || 0;
    const calculateExtras = () => extraCharges.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
    const calculateTotal = () => (calculateBasePrice() + calculateExtras()).toFixed(2);

    const handleSubmit = async () => {
        if (isExpired) {
            setErrorMessage('This quote request has expired and is no longer accepting submissions.');
            return;
        }

        try {
            const rawUser = localStorage.getItem(TOKEN_CONFIG.userKey);
            if (rawUser) {
                const u = JSON.parse(rawUser);
                if (u && u.supplier_access_mode !== 'shipment_scoped' && (u.user_type === 'supplier' || !u.user_type) && u.is_compliance_verified === false) {
                    if (setShowComplianceModal) {
                        setShowComplianceModal(true);
                        return;
                    }
                }
            }
        } catch {}

        if (isStripeConnected === false) {
            setShowConnectModal(true);
            return;
        }

        const isPayLaterOrder = Boolean(requestDetails.is_pay_later || requestDetails.payment_term === 'net_30');
        if (isPayLaterOrder && !acceptedPayLaterTerms) {
            setErrorMessage('Please confirm acceptance of Net-30 Pay Later payout terms before submitting.');
            return;
        }

        const rawCleanId = String(requestDetails.rawId || (slug ? (slug.startsWith('enc_') ? decryptId(slug) : slug) : '') || requestDetails.id || '1').replace('REQ-', '').trim();
        const cleanId = rawCleanId || '1';
        const effectiveValidity = validity === 'custom' ? (customValidity || 'Custom Duration') : validity;
        const effectivePaymentTerm = paymentTerm === 'custom' ? (customPaymentTerm || 'Custom Terms') : paymentTerm;

        setIsSubmitting(true);
        setErrorMessage(null);
        const finalTotal = calculateTotal();
        const cargoDesc = requestDetails.cargoItems?.[0]?.name || requestDetails.vehicleType || 'Cargo Shipment';

        try {
            await apiClient.post(ENDPOINTS.SUPPLIER.SUBMIT_QUOTE(cleanId), {
                amount: parseFloat(finalTotal),
                base_amount: parseFloat(price) || 0,
                estimated_time: effectiveValidity,
                payment_terms: effectivePaymentTerm,
                notes: notes || 'Standard offer',
                ...(isPayLaterOrder ? { accepted_pay_later_terms: Boolean(acceptedPayLaterTerms) } : {}),
                extra_charges: extraCharges
                    .filter(c => c.type && parseFloat(c.amount) > 0)
                    .map(c => ({
                        type: c.type,
                        custom_name: c.type === 'Custom' ? c.customName : c.type,
                        amount: parseFloat(c.amount) || 0
                    }))
            });

            addNotification({
                title: 'Quotation Submitted',
                desc: `Your quotation of € ${finalTotal} has been submitted successfully for ${cargoDesc} (${requestDetails.pickup} → ${requestDetails.delivery}).`,
                type: 'quote',
                time: 'Just now',
                link: '/supplier/quotes/requests'
            });

            const submissionPayloadMeta: SubmissionMeta = {
                extraCharges: extraCharges.filter(c => c.type && parseFloat(c.amount) > 0),
                validity: effectiveValidity,
                paymentTerm: effectivePaymentTerm,
                basePrice: price,
            };

            markRequestAsQuoted(cleanId, finalTotal, submissionPayloadMeta);
            setIsSubmitting(false);
            onSubmittedSuccess(finalTotal, submissionPayloadMeta);
        } catch (err: any) {
            console.error('Failed to submit quote via API', err);
            const errCode = err?.data?.code || err?.response?.data?.code;
            if (errCode === 'COMPLIANCE_PENDING_VERIFICATION' && setShowComplianceModal) {
                setShowComplianceModal(true);
            }
            const msg = err?.data?.message || err?.response?.data?.message || err?.message || 'Failed to submit quote.';
            setErrorMessage(msg);
            setIsSubmitting(false);
        }
    };

    return {
        isSubmitting,
        errorMessage,
        calculateTotal,
        handleSubmit,
    };
};

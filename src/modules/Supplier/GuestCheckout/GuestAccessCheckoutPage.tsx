import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
    Elements,
    CardNumberElement,
    CardExpiryElement,
    CardCvcElement,
    useElements,
    useStripe,
} from '@stripe/react-stripe-js';
import type { Stripe } from '@stripe/stripe-js';
import {
    ArrowLeft,
    CheckCircle2,
    CreditCard,
    ExternalLink,
    Lock,
    MapPin,
    ShieldCheck,
    Loader2,
} from 'lucide-react';
import apiClient from '@/lib/axios';
import { decryptId } from '@/lib/encryption';
import { getStripe } from '@/lib/stripe';
import { toast } from '@/hooks/use-toast';

interface GuestCheckoutInfo {
    token: string;
    amount: number;
    currency: string;
    is_paid: boolean;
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
    };
    billed_to?: {
        name?: string;
        email?: string;
        company?: string;
        phone?: string;
    };
}

const GuestStripeCardForm: React.FC<{
    info: GuestCheckoutInfo;
    clientSecret: string;
    paymentIntentId: string;
    onSuccess: (quoteRequestId: number) => void;
}> = ({ info, clientSecret, paymentIntentId, onSuccess }) => {
    const stripe = useStripe();
    const elements = useElements();
    const [agreedTerms, setAgreedTerms] = useState(true);
    const [cardholderName, setCardholderName] = useState(info.billed_to?.name || '');
    const [billingEmail, setBillingEmail] = useState(info.billed_to?.email || '');
    const [isProcessing, setIsProcessing] = useState(false);
    const [isElementReady, setIsElementReady] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const formattedAmount = `${info.currency} ${Number(info.amount || 0).toFixed(2)}`;

    const handleConfirm = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!stripe || !elements || !agreedTerms || isProcessing) return;

        const cardNumberElement = elements.getElement(CardNumberElement);
        if (!cardNumberElement) {
            setErrorMsg('Card input is not ready yet.');
            return;
        }

        if (!cardholderName.trim()) {
            setErrorMsg('Cardholder Name is required.');
            return;
        }

        setIsProcessing(true);
        setErrorMsg('');

        try {
            const result = await stripe.confirmCardPayment(clientSecret, {
                payment_method: {
                    card: cardNumberElement,
                    billing_details: {
                        name: cardholderName.trim(),
                        email: billingEmail.trim() || undefined,
                    },
                },
            });

            if (result.error) {
                setErrorMsg(result.error.message || 'Card payment failed. Please check your card details.');
                setIsProcessing(false);
                return;
            }

            const piId = result.paymentIntent?.id || paymentIntentId;
            await apiClient.post(`/auth/supplier-invite/${encodeURIComponent(info.token)}/confirm-payment`, {
                payment_intent_id: piId,
            });

            try {
                const rawUser = localStorage.getItem('auth_user');
                if (rawUser) {
                    const parsed = JSON.parse(rawUser);
                    parsed.guest_access_fee_required = false;
                    localStorage.setItem('auth_user', JSON.stringify(parsed));
                }
            } catch {}

            toast({
                title: 'Access Unlocked',
                description: 'Payment confirmed. Your shipment workspace is now unlocked.',
                variant: 'success',
            });
            onSuccess(info.shipment.id);
        } catch (err: any) {
            setErrorMsg(err?.response?.data?.message || err?.message || 'Unable to confirm payment.');
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <form onSubmit={handleConfirm} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Shipment Summary + Stripe Card Form */}
            <div className="lg:col-span-8 space-y-4">
                <div className="bg-white dark:bg-[#181c24] rounded-[2px] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold font-mono px-2 py-0.5 rounded-[2px] bg-orange-50 text-[#ff4a1f] border border-orange-200 dark:bg-orange-950/40 dark:border-orange-800">
                                REQ-{String(info.shipment.id).padStart(4, '0')}
                            </span>
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                                {info.shipment.title || `Shipment #${info.shipment.id}`}
                            </h2>
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            Invited by <strong className="text-slate-800 dark:text-slate-200">{info.customer.name}</strong>
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-1">
                        <span className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#ff4a1f] shrink-0" />
                            <span>
                                {info.shipment.pickup_address || 'Origin'} → {info.shipment.delivery_address || 'Destination'}
                            </span>
                        </span>
                        {info.shipment.pickup_date && (
                            <span className="text-slate-500 dark:text-slate-400">
                                Pickup: <strong className="text-slate-700 dark:text-slate-200">{info.shipment.pickup_date}</strong>
                            </span>
                        )}
                    </div>
                </div>

                <div className="bg-white dark:bg-[#181c24] rounded-[2px] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                        <div className="flex items-center gap-2">
                            <CreditCard className="w-4 h-4 text-[#ff4a1f]" />
                            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                                Card Payment Details
                            </h3>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <Lock className="w-3 h-3 text-emerald-600" />
                            Encrypted by Stripe
                        </span>
                    </div>

                    {errorMsg && (
                        <div className="rounded-[2px] border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                            {errorMsg}
                        </div>
                    )}

                    {!isElementReady && (
                        <div className="space-y-3 animate-pulse py-1">
                            <div className="h-10 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                            <div className="grid grid-cols-2 gap-3">
                                <div className="h-10 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                                <div className="h-10 bg-slate-100 dark:bg-slate-800/70 rounded-[2px]" />
                            </div>
                        </div>
                    )}

                    <div className={isElementReady ? 'space-y-3.5' : 'sr-only'}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                                    Cardholder Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={cardholderName}
                                    onChange={(e) => setCardholderName(e.target.value)}
                                    placeholder="e.g. John Doe"
                                    className="w-full h-[42px] px-3 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#12161c] text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#ff4a1f]"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                                    Billing Email
                                </label>
                                <input
                                    type="email"
                                    value={billingEmail}
                                    onChange={(e) => setBillingEmail(e.target.value)}
                                    placeholder="you@example.com"
                                    className="w-full h-[42px] px-3 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#12161c] text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#ff4a1f]"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                                Card Number <span className="text-red-500">*</span>
                            </label>
                            <div className="h-[42px] px-3 flex items-center rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#12161c]">
                                <CardNumberElement
                                    className="w-full"
                                    options={{
                                        showIcon: true,
                                        style: {
                                            base: {
                                                fontSize: '13px',
                                                color: '#0f172a',
                                                '::placeholder': { color: '#94a3b8' },
                                            },
                                        },
                                    }}
                                    onReady={() => setIsElementReady(true)}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                                    Expiry Date <span className="text-red-500">*</span>
                                </label>
                                <div className="h-[42px] px-3 flex items-center rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#12161c]">
                                    <CardExpiryElement
                                        className="w-full"
                                        options={{
                                            style: {
                                                base: {
                                                    fontSize: '13px',
                                                    color: '#0f172a',
                                                    '::placeholder': { color: '#94a3b8' },
                                                },
                                            },
                                        }}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                                    CVC <span className="text-red-500">*</span>
                                </label>
                                <div className="h-[42px] px-3 flex items-center rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#12161c]">
                                    <CardCvcElement
                                        className="w-full"
                                        options={{
                                            style: {
                                                base: {
                                                    fontSize: '13px',
                                                    color: '#0f172a',
                                                    '::placeholder': { color: '#94a3b8' },
                                                },
                                            },
                                        }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Column: Order / Fee Summary Sidebar */}
            <div className="lg:col-span-4 bg-white dark:bg-[#181c24] rounded-[2px] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    Access Fee Summary
                </h3>

                <div className="space-y-2 text-xs">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>One-Off Portal Access Fee</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{formattedAmount}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Subscription Required</span>
                        <span className="font-semibold text-emerald-600">None</span>
                    </div>
                    <div className="flex justify-between items-baseline pt-2.5 border-t border-slate-200 dark:border-slate-700">
                        <span className="font-bold text-slate-900 dark:text-white">Total Due</span>
                        <span className="text-lg font-extrabold text-[#ff4a1f]">{formattedAmount}</span>
                    </div>
                </div>

                <label className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer select-none pt-1">
                    <input
                        type="checkbox"
                        checked={agreedTerms}
                        onChange={(e) => setAgreedTerms(e.target.checked)}
                        className="mt-0.5 rounded-[2px] border-slate-300 text-[#ff4a1f] focus:ring-[#ff4a1f]"
                    />
                    <span>
                        I agree to CarrierDirect&apos;s one-off shipment access terms for Shipment #{info.shipment.id}.
                    </span>
                </label>

                <button
                    type="submit"
                    disabled={!stripe || !elements || !agreedTerms || isProcessing}
                    className="w-full h-10 px-4 rounded-[2px] bg-[#ff4a1f] hover:bg-[#e03e15] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                    {isProcessing ? (
                        <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Processing Payment...
                        </>
                    ) : (
                        <>
                            <ShieldCheck className="w-4 h-4" />
                            Pay {formattedAmount} &amp; Unlock
                        </>
                    )}
                </button>

                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5 pt-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>Instant access to Chat, Quoting &amp; POD</span>
                </div>
            </div>
        </form>
    );
};

export default function GuestAccessCheckoutPage() {
    const navigate = useNavigate();
    const { token: urlTokenParam } = useParams<{ token?: string }>();
    const [searchParams] = useSearchParams();
    const rawToken = urlTokenParam ? decryptId(urlTokenParam) || urlTokenParam : searchParams.get('token') || '';

    const [info, setInfo] = useState<GuestCheckoutInfo | null>(null);
    const [clientSecret, setClientSecret] = useState<string>('');
    const [paymentIntentId, setPaymentIntentId] = useState<string>('');
    const [stripeInstance, setStripeInstance] = useState<Stripe | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let cancelled = false;

        async function init() {
            setLoading(true);
            setError('');
            try {
                const invRes: any = await apiClient.get('/supplier/guest-invoice', {
                    params: rawToken ? { token: rawToken } : {},
                });
                const inv = invRes?.data?.data || invRes?.data || invRes;
                if (cancelled) return;

                if (!inv || !inv.token) {
                    setError('No active guest invitation found.');
                    setLoading(false);
                    return;
                }

                if (inv.is_paid) {
                    navigate(inv.shipment?.id ? `/supplier/guest-workspace/${inv.shipment.id}` : '/supplier/guest-workspace', {
                        replace: true,
                    });
                    return;
                }

                setInfo(inv);
                const piRes: any = await apiClient.post(
                    `/auth/supplier-invite/${encodeURIComponent(inv.token)}/payment-intent`,
                    {}
                );
                if (cancelled) return;

                const piData = piRes?.data?.data || piRes?.data || piRes;
                if (piData?.already_paid) {
                    navigate(inv.shipment?.id ? `/supplier/guest-workspace/${inv.shipment.id}` : '/supplier/guest-workspace', {
                        replace: true,
                    });
                    return;
                }

                const loadedStripe = await getStripe(piData?.publishable_key);
                if (cancelled) return;

                if (!loadedStripe) {
                    setError('Stripe publishable key is not configured. You can still pay via Stripe Hosted Checkout.');
                    setLoading(false);
                    return;
                }
                setStripeInstance(loadedStripe);

                if (piData?.already_paid) {
                    navigate(inv.shipment?.id ? `/supplier/guest-workspace/${inv.shipment.id}` : '/supplier/guest-workspace', {
                        replace: true,
                    });
                    return;
                }

                if (!piData?.client_secret) {
                    setError('Unable to initialize card payment form.');
                } else {
                    setClientSecret(piData.client_secret);
                    setPaymentIntentId(piData.payment_intent_id || '');
                }
            } catch (err: any) {
                if (!cancelled) {
                    setError(err?.response?.data?.message || err?.message || 'Failed to load checkout.');
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        init();
        return () => {
            cancelled = true;
        };
    }, [rawToken, navigate]);

    if (loading) {
        return (
            <div className="p-4 sm:p-6 max-w-7xl mx-auto font-sans antialiased animate-pulse space-y-4">
                <div className="h-5 w-52 bg-slate-200 dark:bg-slate-800 rounded-[2px]" />
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-8 space-y-4">
                        <div className="h-28 bg-white dark:bg-[#181c24] border border-slate-200 dark:border-slate-800 rounded-[2px]" />
                        <div className="h-64 bg-white dark:bg-[#181c24] border border-slate-200 dark:border-slate-800 rounded-[2px]" />
                    </div>
                    <div className="lg:col-span-4 h-64 bg-white dark:bg-[#181c24] border border-slate-200 dark:border-slate-800 rounded-[2px]" />
                </div>
            </div>
        );
    }

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 font-sans antialiased pb-16">
            {/* Customer-style Checkout Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                            Complete Access Fee Payment
                        </h1>
                        {info?.shipment?.id && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-[2px] text-[11px] font-semibold font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70">
                                REQ-{String(info.shipment.id).padStart(4, '0')}
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Unlock chat, quotation, and shipment management
                    </p>
                </div>

                <div className="flex items-center gap-2.5 self-start sm:self-auto">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-900/40">
                        <ShieldCheck size={14} className="text-emerald-500" />
                        <span>Secured by Stripe</span>
                    </span>
                    <button
                        type="button"
                        onClick={() =>
                            navigate(info?.shipment?.id ? `/supplier/guest-workspace/${info.shipment.id}` : '/supplier/guest-workspace')
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#ff4a1f] transition-colors cursor-pointer"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back to Shipment
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-[2px] border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/40 px-4 py-3 text-xs text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-3">
                    <span>{error}</span>
                    {info?.token && (
                        <button
                            type="button"
                            onClick={async () => {
                                const res: any = await apiClient.post(
                                    `/auth/supplier-invite/${encodeURIComponent(info.token)}/checkout`,
                                    {}
                                );
                                const url = res?.data?.checkout_url || res?.checkout_url;
                                if (url) window.location.href = url;
                            }}
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[2px] bg-[#ff4a1f] hover:bg-[#e03e15] text-white font-bold cursor-pointer"
                        >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Pay via Stripe Checkout
                        </button>
                    )}
                </div>
            )}

            {info && clientSecret && stripeInstance && (
                <Elements stripe={stripeInstance} options={{ clientSecret, appearance: { theme: 'stripe' } }}>
                    <GuestStripeCardForm
                        info={info}
                        clientSecret={clientSecret}
                        paymentIntentId={paymentIntentId}
                        onSuccess={(qrId) => {
                            window.location.href = `/supplier/guest-workspace/${qrId}`;
                        }}
                    />
                </Elements>
            )}
        </div>
    );
}


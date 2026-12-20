import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CreditCard, Loader2, MapPin, ShieldCheck, Truck } from 'lucide-react';
import apiClient from '@/lib/axios';
import { TOKEN_CONFIG } from '@/config/auth';
import Button from '@/components/ui/button';
import Input from '@/components/ui/input';

interface InviteData {
    token: string;
    status: string;
    is_active: boolean;
    is_paid: boolean;
    access_fee_amount: number;
    currency: string;
    has_existing_account: boolean;
    supplier_name: string;
    supplier_email: string;
    supplier_company?: string;
    supplier_phone?: string;
    customer_name: string;
    shipment?: {
        id: number;
        title?: string;
        pickup_address?: string;
        delivery_address?: string;
        pickup_date?: string;
    };
}

export default function SupplierInvitePage() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const token = searchParams.get('t') || '';
    const sessionId = searchParams.get('session_id') || '';

    const [invite, setInvite] = useState<InviteData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [infoMsg, setInfoMsg] = useState('');

    const [name, setName] = useState('');
    const [companyName, setCompanyName] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [step, setStep] = useState<'form' | 'payment' | 'done'>('form');

    useEffect(() => {
        if (!token) {
            setErrorMsg('Invalid shipment invitation link.');
            setIsLoading(false);
            return;
        }

        const init = async () => {
            try {
                if (sessionId) {
                    await apiClient.post(`/auth/supplier-invite/${encodeURIComponent(token)}/confirm-payment`, {
                        session_id: sessionId,
                    });
                    setInfoMsg('One-off platform access fee confirmed! Redirecting to Supplier Dashboard...');
                    setStep('done');
                    setTimeout(() => navigate('/supplier/dashboard', { replace: true }), 1200);
                    return;
                }

                const res = await apiClient.get(`/auth/supplier-invite/${encodeURIComponent(token)}`);
                const data = res?.data || res;
                setInvite(data);
                setName(data.supplier_name || '');
                setCompanyName(data.supplier_company || '');
                setPhone(data.supplier_phone || '');

                if (data.status === 'accepted' && !data.is_paid && localStorage.getItem(TOKEN_CONFIG.accessTokenKey)) {
                    setStep('payment');
                } else if (data.status === 'accepted' && data.is_paid && localStorage.getItem(TOKEN_CONFIG.accessTokenKey)) {
                    setStep('done');
                }
            } catch (err: any) {
                setErrorMsg(err?.data?.message || err?.message || 'Unable to load shipment invitation.');
            } finally {
                setIsLoading(false);
            }
        };

        init();
    }, [token, sessionId, navigate]);

    const handleAccept = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!invite) return;

        setIsSubmitting(true);
        setErrorMsg('');

        try {
            const payload = invite.has_existing_account
                ? { password }
                : { name, company_name: companyName, phone, password };

            const res = await apiClient.post(`/auth/supplier-invite/${encodeURIComponent(token)}/accept`, payload);
            const authToken = res?.access_token || res?.token || res?.data?.access_token;
            const user = res?.data?.user;

            if (authToken) {
                localStorage.setItem(TOKEN_CONFIG.accessTokenKey, authToken);
            }
            if (user) {
                localStorage.setItem(TOKEN_CONFIG.userKey, JSON.stringify(user));
            }

            if (res?.data?.requires_access_fee) {
                setStep('payment');
            } else {
                navigate('/supplier/dashboard', { replace: true });
            }
        } catch (err: any) {
            setErrorMsg(err?.data?.message || err?.message || 'Failed to accept invitation.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handlePayFee = async () => {
        setIsSubmitting(true);
        setErrorMsg('');
        try {
            const res = await apiClient.post(`/auth/supplier-invite/${encodeURIComponent(token)}/checkout`, {});
            const checkoutUrl = res?.data?.checkout_url || res?.checkout_url;
            if (checkoutUrl) {
                window.location.href = checkoutUrl;
                return;
            }
            if (res?.data?.already_paid) {
                navigate('/supplier/dashboard', { replace: true });
            }
        } catch (err: any) {
            setErrorMsg(err?.data?.message || err?.message || 'Unable to start payment checkout.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-[#0e1117] p-4 font-sans relative">
            <div className="absolute top-6 left-6">
                <Link to="/web/login" className="flex items-center text-sm font-medium text-[#FF4A1F] hover:text-[#D13915]">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Login
                </Link>
            </div>

            <div className="w-full max-w-lg bg-white dark:bg-[#181a20] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl p-6 sm:p-8 space-y-5">
                {isLoading ? (
                    <div className="py-12 flex flex-col items-center gap-3 text-slate-500 text-sm">
                        <Loader2 className="w-6 h-6 animate-spin text-[#FF4A1F]" />
                        <span>Loading shipment invitation...</span>
                    </div>
                ) : !invite || !invite.is_active ? (
                    <div className="text-center py-6 space-y-3">
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Invitation Unavailable</h2>
                        <p className="text-xs text-rose-600">{errorMsg || 'This temporary shipment invitation has expired or is no longer active.'}</p>
                        <Link to="/web/login" className="inline-block text-xs font-semibold text-[#FF4A1F] hover:underline">
                            Go to Login
                        </Link>
                    </div>
                ) : (
                    <>
                        <div>
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 dark:bg-orange-950/40 text-[#FF4A1F] text-xs font-bold mb-2">
                                <Truck size={13} />
                                <span>Preferred Supplier Invitation</span>
                            </div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                                {step === 'payment' ? 'One-Off Shipment Access Fee' : 'Accept Shipment Invitation'}
                            </h1>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                Invited by <strong>{invite.customer_name}</strong> for a single shipment. Access expires automatically once completed.
                            </p>
                        </div>

                        {invite.shipment && (
                            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#1e2329] border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
                                <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
                                    <MapPin size={13} className="text-[#FF4A1F]" />
                                    <span>{invite.shipment.pickup_address} → {invite.shipment.delivery_address}</span>
                                </div>
                                {invite.shipment.title && <div className="text-slate-500">{invite.shipment.title}</div>}
                                <div className="text-slate-600 dark:text-slate-300 font-semibold">
                                    One-Off Access Fee: {invite.currency} {invite.access_fee_amount.toFixed(2)}
                                </div>
                            </div>
                        )}

                        {errorMsg && (
                            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs text-rose-600">
                                {errorMsg}
                            </div>
                        )}

                        {infoMsg && (
                            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-2">
                                <CheckCircle2 size={15} />
                                <span>{infoMsg}</span>
                            </div>
                        )}

                        {step === 'form' && (
                            <form onSubmit={handleAccept} className="space-y-3.5">
                                <div className="text-xs text-slate-500">
                                    Account Email: <strong className="text-slate-800 dark:text-slate-200">{invite.supplier_email}</strong>
                                </div>

                                {!invite.has_existing_account && (
                                    <>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name *</label>
                                            <Input value={name} onChange={(e) => setName(e.target.value)} required />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Company Name *</label>
                                            <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} required />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Phone</label>
                                            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                                        </div>
                                    </>
                                )}

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                        {invite.has_existing_account ? 'Your Password *' : 'Create Password (min 6 chars) *'}
                                    </label>
                                    <Input
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                    />
                                </div>

                                <Button type="submit" disabled={isSubmitting} className="w-full h-10 text-xs font-bold">
                                    {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : 'Continue to Shipment Access'}
                                </Button>
                            </form>
                        )}

                        {step === 'payment' && (
                            <div className="space-y-4">
                                <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                                    <ShieldCheck size={16} className="shrink-0 mt-0.5" />
                                    <span>
                                        Pay the one-off fee of <strong>{invite.currency} {invite.access_fee_amount.toFixed(2)}</strong> to submit your quote, manage the shipment, assign a driver, and upload POD.
                                    </span>
                                </div>
                                <Button type="button" onClick={handlePayFee} disabled={isSubmitting} className="w-full h-10 text-xs font-bold flex items-center justify-center gap-2">
                                    {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <CreditCard size={15} />}
                                    <span>Pay {invite.currency} {invite.access_fee_amount.toFixed(2)} &amp; Unlock Dashboard</span>
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}


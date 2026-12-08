import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2, MailCheck, RefreshCw, ShieldAlert } from 'lucide-react';
import LogoBlack from '../../../../assets/Images/LogoBlack.png';
import LogoWhite from '../../../../assets/Images/Logo.png';
import authService from '../../../../services/authService';
import { TOKEN_CONFIG } from '../../../../config/auth';
import { getRoleDashboardUrl } from '../../../../utils/roleDashboard';
import { LoginLeftBanner } from '../components/LoginLeftBanner';
import ProcessingOverlay from '../components/ProcessingOverlay';

interface LocationState {
    maskedEmail?: string;
    resendCooldown?: number;
}

export default function DriverVerifyLoginPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const challengeToken = searchParams.get('c') || '';
    const state = (location.state as LocationState) || {};

    const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
    const [maskedEmail, setMaskedEmail] = useState<string>(state.maskedEmail || 'your registered email');
    const [cooldown, setCooldown] = useState<number>(state.resendCooldown ?? 60);
    const [isVerifying, setIsVerifying] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [infoMsg, setInfoMsg] = useState('');

    const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

    useEffect(() => {
        if (!challengeToken) {
            navigate('/web/login', { replace: true });
            return;
        }

        if (!state.maskedEmail) {
            authService
                .getDriverLoginChallengeMeta(challengeToken)
                .then((res: any) => {
                    const data = res?.data || res;
                    if (data?.masked_email) setMaskedEmail(data.masked_email);
                    if (typeof data?.resend_cooldown === 'number') setCooldown(data.resend_cooldown);
                })
                .catch(() => {
                    setErrorMsg('Verification session expired. Please sign in again.');
                });
        }
    }, [challengeToken, state.maskedEmail, navigate]);

    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = setInterval(() => {
            setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [cooldown]);

    const handleDigitChange = (index: number, value: string) => {
        const cleaned = value.replace(/\D/g, '');
        if (!cleaned) {
            const next = [...digits];
            next[index] = '';
            setDigits(next);
            return;
        }

        if (cleaned.length > 1) {
            const pasted = cleaned.slice(0, 6).split('');
            const next = ['', '', '', '', '', ''];
            pasted.forEach((char, i) => {
                next[i] = char;
            });
            setDigits(next);
            const focusIdx = Math.min(pasted.length, 5);
            inputRefs.current[focusIdx]?.focus();
            return;
        }

        const next = [...digits];
        next[index] = cleaned;
        setDigits(next);
        if (index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace' && !digits[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }
        if (e.key === 'ArrowLeft' && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }
        if (e.key === 'ArrowRight' && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        if (!pasted) return;
        e.preventDefault();
        const next = ['', '', '', '', '', ''];
        pasted.split('').forEach((char, i) => {
            next[i] = char;
        });
        setDigits(next);
        inputRefs.current[Math.min(pasted.length, 5)]?.focus();
    };

    const code = digits.join('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (code.length !== 6) {
            setErrorMsg('Please enter all 6 digits sent to your email.');
            return;
        }

        setIsVerifying(true);
        setErrorMsg('');
        setInfoMsg('');

        try {
            const res = await authService.verifyDriverLoginOtp({
                challengeToken,
                code,
            });

            if (res.token) {
                localStorage.setItem(TOKEN_CONFIG.accessTokenKey, res.token);
            }
            if (res.user) {
                localStorage.setItem(TOKEN_CONFIG.userKey, JSON.stringify(res.user));
            }

            setProcessing(true);
            const target = getRoleDashboardUrl(res.user);
            setTimeout(() => {
                navigate(target, { replace: true });
            }, 900);
        } catch (err: any) {
            setErrorMsg(err?.data?.message || err?.message || 'Invalid verification code. Please try again.');
            setIsVerifying(false);
        }
    };

    const handleResend = async () => {
        if (cooldown > 0 || isResending) return;

        setIsResending(true);
        setErrorMsg('');
        setInfoMsg('');

        try {
            const res = await authService.resendDriverLoginOtp({ challengeToken });
            const nextCooldown = Number(res?.data?.resend_cooldown || 60);
            const nextToken = res?.data?.challenge_token;
            if (nextToken && nextToken !== challengeToken) {
                navigate(`/web/login/verify-otp?c=${encodeURIComponent(nextToken)}`, {
                    replace: true,
                    state: { maskedEmail, resendCooldown: nextCooldown },
                });
            }
            setCooldown(nextCooldown);
            setDigits(['', '', '', '', '', '']);
            inputRefs.current[0]?.focus();
            setInfoMsg('A fresh 6-digit verification code has been sent to your email.');
        } catch (err: any) {
            const retryAfter = Number(err?.data?.retry_after || 0);
            if (retryAfter > 0) setCooldown(retryAfter);
            setErrorMsg(err?.data?.message || err?.message || 'Unable to resend code right now.');
        } finally {
            setIsResending(false);
        }
    };

    if (processing) {
        return <ProcessingOverlay userType="driver" />;
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-[#0e1117] relative p-4 font-sans">
            <div className="absolute top-6 left-6 z-20">
                <Link to="/web/login" className="flex items-center text-sm font-medium text-[#FF4A1F] hover:text-[#D13915] transition-colors">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Login
                </Link>
            </div>

            <div className="main-auth-card flex flex-col md:flex-row w-full max-w-4xl bg-white dark:bg-[#181a20] rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-none border-2 border-gray-200 dark:border-[#384150] overflow-hidden min-h-[520px]">
                <LoginLeftBanner />

                <div className="w-full md:w-1/2 p-8 md:p-12 flex flex-col justify-center bg-white dark:bg-[#181a20]">
                    <div className="md:hidden flex justify-center mb-6">
                        <Link to="/">
                            <img src={LogoBlack} alt="CarrierDirect Logo" className="h-8 dark:hidden object-contain" />
                            <img src={LogoWhite} alt="CarrierDirect Logo" className="h-8 hidden dark:block object-contain" />
                        </Link>
                    </div>

                    <div className="mb-6">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-50 dark:bg-orange-950/40 text-[#FF4A1F] text-xs font-bold mb-3 border border-orange-200/70 dark:border-orange-900/50">
                            <MailCheck size={14} />
                            <span>Driver Device Verification</span>
                        </div>
                        <h2 className="text-xl md:text-2xl font-bold text-slate-800 dark:text-white">Enter Verification Code</h2>
                        <p className="mt-2 text-sm text-gray-500 dark:text-slate-400">
                            We sent a 6-digit security code to <span className="font-semibold text-slate-700 dark:text-slate-200">{maskedEmail}</span>
                        </p>
                    </div>

                    <div className="mb-5 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                        <ShieldAlert size={16} className="shrink-0 mt-0.5" />
                        <span>
                            Verifying this code will sign in on this device and automatically log out any previously active driver session.
                        </span>
                    </div>

                    {errorMsg && (
                        <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-red-600 dark:text-red-400 rounded-lg">
                            {errorMsg}
                        </div>
                    )}

                    {infoMsg && (
                        <div className="mb-4 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-700 dark:text-emerald-400 rounded-lg">
                            {infoMsg}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
                                6-Digit Verification Code
                            </label>
                            <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                                {digits.map((digit, index) => (
                                    <input
                                        key={index}
                                        ref={(el) => {
                                            inputRefs.current[index] = el;
                                        }}
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={1}
                                        autoFocus={index === 0}
                                        value={digit}
                                        onChange={(e) => handleDigitChange(index, e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(index, e)}
                                        onPaste={handlePaste}
                                        className="w-full h-12 sm:h-13 text-center text-lg font-extrabold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1e2329] text-slate-900 dark:text-white focus:outline-none focus:border-[#FF4A1F] focus:ring-0 transition-colors"
                                        aria-label={`Verification digit ${index + 1}`}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500 dark:text-slate-400">Expires in 5 minutes</span>
                            <button
                                type="button"
                                onClick={handleResend}
                                disabled={cooldown > 0 || isResending}
                                className="inline-flex items-center gap-1.5 font-semibold text-[#FF4A1F] hover:text-[#D13915] disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
                            >
                                <RefreshCw size={12} className={isResending ? 'animate-spin' : ''} />
                                <span>{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}</span>
                            </button>
                        </div>

                        <button
                            type="submit"
                            disabled={isVerifying || code.length !== 6}
                            className="w-full h-11 rounded-lg bg-[#FF4A1F] hover:bg-[#E03D16] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                        >
                            {isVerifying ? (
                                <>
                                    <Loader2 size={16} className="animate-spin" />
                                    <span>Verifying...</span>
                                </>
                            ) : (
                                <span>Verify & Sign In</span>
                            )}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}


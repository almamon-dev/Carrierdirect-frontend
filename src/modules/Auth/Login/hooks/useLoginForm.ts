import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import apiClient from '../../../../lib/axios';
import { encryptId } from '@/lib/encryption';
import authService from '../../../../services/authService';
import { TOKEN_CONFIG } from '../../../../config/auth';
import { getRoleDashboardUrl, isDriverUser } from '../../../../utils/roleDashboard';
import { useAuthRedirectGuard } from './useAuthRedirectGuard';

export const useLoginForm = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const emailParam = searchParams.get('email') || '';
    const passwordParam = searchParams.get('password') || searchParams.get('temp_pass') || searchParams.get('pass') || '';
    const invitationToken = searchParams.get('invitation_token') || searchParams.get('token') || '';
    const oauthErrorParam = searchParams.get('error') || '';

    const [formData, setFormData] = useState({ email: '', password: '' });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isLoading, setIsLoading] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [redirectUserType, setRedirectUserType] = useState<string | null>(null);

    const [is2FAModalOpen, setIs2FAModalOpen] = useState(false);
    const [pendingLoginRes, setPendingLoginRes] = useState<any>(null);
    const [invitationAccepted, setInvitationAccepted] = useState(false);

    useAuthRedirectGuard();

    useEffect(() => {
        if (oauthErrorParam) {
            setErrors((prev) => ({ ...prev, general: decodeURIComponent(oauthErrorParam) }));
        }
    }, [oauthErrorParam]);

    useEffect(() => {
        if (invitationToken) {
            apiClient
                .post('/auth/accept-invitation', { token: invitationToken })
                .then(() => setInvitationAccepted(true))
                .catch((err) => {
                    console.log('Invitation token status:', err?.response?.data?.message || err.message);
                });
        }
    }, [invitationToken]);

    useEffect(() => {
        setFormData((prev) => ({
            ...prev,
            email: emailParam || prev.email,
            password: passwordParam || prev.password,
        }));
    }, [emailParam, passwordParam]);

    const validateField = (field: string, value: string): string | undefined => {
        if (field === 'email') {
            if (!value.trim()) {
                return 'Email Address is required';
            }
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                return 'Please enter a valid email address';
            }
        }
        if (field === 'password') {
            if (!value) {
                return 'Password is required';
            }
            if (value.length < 6) {
                return 'Password must be at least 6 characters';
            }
        }
        return undefined;
    };

    const handleInputChange = (field: string, value: string) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
        const liveError = validateField(field, value);
        setErrors((prev) => {
            const next = { ...prev };
            delete next.general;
            if (liveError) {
                next[field] = liveError;
            } else {
                delete next[field];
            }
            return next;
        });
    };

    const completeLoginRedirect = async (res: any) => {
        const user = res.user;
        const userType = user?.user_type || 'customer';
        const isDriver = isDriverUser(user);
        setRedirectUserType(isDriver ? 'driver' : userType);
        setProcessing(true);

        if (userType === 'admin') {
            setTimeout(() => {
                window.location.href = '/admin/dashboard';
            }, 1200);
            return;
        }

        if (isDriver) {
            setTimeout(() => {
                navigate('/driver/dashboard');
            }, 1200);
            return;
        }

        if (userType === 'supplier_employee') {
            setTimeout(() => {
                navigate(getRoleDashboardUrl(user));
            }, 1200);
            return;
        }

        if (userType === 'supplier') {
            let userObj = res.user;
            let isProfileCompleted = Boolean(
                userObj?.is_profile_completed ||
                userObj?.is_profile_complete ||
                (userObj?.country && userObj?.city && userObj?.zip_code)
            );

            if (!isProfileCompleted) {
                try {
                    const profRes = await apiClient.get('/supplier/profile');
                    const profData = profRes.data?.data || profRes.data;
                    if (profData && (profData.country && profData.city && profData.zip_code)) {
                        isProfileCompleted = true;
                        userObj = { ...userObj, ...profData, is_profile_completed: true };
                        localStorage.setItem(TOKEN_CONFIG.userKey, JSON.stringify(userObj));
                    }
                } catch {
                    // Profile is incomplete
                }
            }

            setTimeout(() => {
                if (userObj?.supplier_access_mode === 'shipment_scoped') {
                    const redirectParam = new URLSearchParams(window.location.search).get('redirect') || '';
                    const isSafeGuestRedirect =
                        redirectParam.startsWith('/supplier/guest-workspace') ||
                        redirectParam.startsWith('/supplier/guest-invoice');
                    navigate(isSafeGuestRedirect ? redirectParam : '/supplier/guest-workspace');
                } else {
                    navigate(isProfileCompleted ? '/supplier/dashboard' : '/supplier/complete-profile');
                }
            }, 1200);
            return;
        }

        setTimeout(() => {
            navigate('/customer/dashboard');
        }, 1200);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const newErrors: Record<string, string> = {};

        if (!formData.email.trim()) {
            newErrors.email = 'Email Address is required';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            newErrors.email = 'Please enter a valid email address';
        }
        if (!formData.password) {
            newErrors.password = 'Password is required';
        }

        setErrors(newErrors);
        if (Object.keys(newErrors).length > 0) return;

        setIsLoading(true);
        try {
            const res = await authService.login({
                email: formData.email,
                password: formData.password,
                invitation_token: invitationToken || undefined,
            } as any);

            if (res.requiresPayment && res.checkoutUrl) {
                window.location.href = res.checkoutUrl;
                return;
            }

            if ((res as any)?.requiresEmailOtp && (res as any)?.challengeToken) {
                setIsLoading(false);
                navigate(`/web/login/verify-otp?c=${encodeURIComponent((res as any).challengeToken)}`, {
                    state: {
                        maskedEmail: (res as any)?.maskedEmail || undefined,
                        resendCooldown: (res as any)?.resendCooldown ?? 60,
                    },
                });
                return;
            }

            if ((res as any)?.requires_2fa || (res as any)?.user?.two_factor_enabled) {
                setPendingLoginRes(res);
                setIs2FAModalOpen(true);
                setIsLoading(false);
                return;
            }

            completeLoginRedirect(res);
        } catch (error: any) {
            console.error('Login error:', error);
            let apiMsg =
                error.data?.message ||
                error.data?.error ||
                (error.data?.errors ? Object.values(error.data.errors).flat().join(' ') : '') ||
                error.message;

            if (apiMsg && (apiMsg.includes('Invalid credentials') || apiMsg.includes('unauthenticated'))) {
                setErrors({ email: 'Invalid email or password. Please try again.' });
            } else {
                setErrors({ email: apiMsg || 'Login failed. Please check your network and credentials.' });
            }
            setIsLoading(false);
        }
    };

    return {
        formData,
        setFormData,
        errors,
        setErrors,
        isLoading,
        processing,
        redirectUserType,
        is2FAModalOpen,
        setIs2FAModalOpen,
        pendingLoginRes,
        invitationToken,
        invitationAccepted,
        handleInputChange,
        handleSubmit,
        completeLoginRedirect,
    };
};

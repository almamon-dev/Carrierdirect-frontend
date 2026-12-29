import React, { useState, useRef, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import { SupplierHeader } from './SupplierHeader';
import { SupplierComplianceBanner } from './SupplierComplianceBanner';
import GlobalSearch from '@/components/GlobalSearch';
import NegotiationChatWidget from '@/components/NegotiationChatWidget';
import { useUserHeartbeat } from '@/hooks/useUserHeartbeat';
import { TOKEN_CONFIG } from '@/config/auth';
import apiClient from '@/lib/axios';
import { ChatSkeletonLoader } from '@/modules/Supplier/QuoteManagement/Negotiation/Chat/components/ChatSkeletonLoader';
import { RouteLoadingFallback } from '@/layouts/common/RouteLoadingFallback';
import GuestInvoicePage from '@/modules/Supplier/GuestInvoice/GuestInvoicePage';
import LogoBlack from '@/assets/Images/LogoBlack.png';
import LogoWhite from '@/assets/Images/Logo.png';
import { LogOut } from 'lucide-react';

function getAuthUser() {
    try {
        const raw = localStorage.getItem(TOKEN_CONFIG.userKey) || localStorage.getItem('carrierdirect_user_data') || localStorage.getItem('user');
        if (!raw) return null;
        return JSON.parse(raw) as {
            name?: string;
            company_name?: string;
            email?: string;
            user_type?: string;
            supplier_access_mode?: string;
            scoped_quote_request_id?: number | null;
            guest_access_fee_required?: boolean;
            guest_invite_token?: string | null;
            guest_supplier_permissions?: Record<string, boolean>;
            profile_picture?: string;
            is_compliance_verified?: boolean;
            is_verified?: boolean;
            insurance_status?: string;
            license_status?: string;
        };
    } catch {
        return null;
    }
}

function initials(name?: string): string {
    if (!name) return 'U';
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map(w => w[0].toUpperCase())
        .join('');
}

export default function SupplierLayout() {
    useUserHeartbeat(true);
    const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
        if (typeof window !== 'undefined') {
            return window.innerWidth >= 1024;
        }
        return true;
    });
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [authUser, setAuthUser] = useState(getAuthUser);

    const location = useLocation();
    const navigate = useNavigate();

    const profileRef = useRef<HTMLDivElement>(null);
    const mainRef = useRef<HTMLElement>(null);

    useEffect(() => {
        if (window.innerWidth < 1024) {
            setIsSidebarOpen(false);
        }
    }, [location.pathname]);

    useEffect(() => {
        if (!authUser || authUser.user_type !== 'supplier') return;

        let cancelled = false;
        apiClient.get('/user').then((res: any) => {
            if (cancelled) return;
            const freshUser = res?.data?.data || res?.data || res;
            if (freshUser && freshUser.id) {
                const updated = {
                    ...authUser,
                    supplier_access_mode: freshUser.supplier_access_mode ?? authUser.supplier_access_mode,
                    scoped_quote_request_id: freshUser.scoped_quote_request_id ?? authUser.scoped_quote_request_id,
                    guest_access_fee_required: freshUser.guest_access_fee_required ?? authUser.guest_access_fee_required,
                    guest_invite_token: freshUser.guest_invite_token ?? authUser.guest_invite_token,
                    guest_supplier_permissions: freshUser.guest_supplier_permissions ?? authUser.guest_supplier_permissions,
                };
                localStorage.setItem(TOKEN_CONFIG.userKey, JSON.stringify(updated));
                setAuthUser(updated);
                window.dispatchEvent(new Event('guest-permissions-updated'));
            }
        }).catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [location.pathname]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isSidebarOpen && window.innerWidth < 1024) {
                setIsSidebarOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isSidebarOpen]);

    useEffect(() => {
        if (isSidebarOpen && window.innerWidth < 1024) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isSidebarOpen]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
                setIsProfileOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const sync = (e?: Event) => {
            if ((e as CustomEvent)?.detail) {
                setAuthUser((prev: any) => ({ ...prev, ...(e as CustomEvent).detail }));
            } else {
                setAuthUser(getAuthUser());
            }
        };
        window.addEventListener('storage', sync);
        window.addEventListener('user-profile-updated', sync);
        return () => {
            window.removeEventListener('storage', sync);
            window.removeEventListener('user-profile-updated', sync);
        };
    }, []);

    useEffect(() => {
        let isMounted = true;
        const fetchLatestProfile = async () => {
            try {
                const res = await apiClient.get('/supplier/profile');
                const data = res?.data?.data || res?.data;
                if (data && isMounted) {
                    const raw = localStorage.getItem(TOKEN_CONFIG.userKey) || localStorage.getItem('user') || '{}';
                    const current = JSON.parse(raw);
                    const merged = { ...current, ...data };
                    localStorage.setItem(TOKEN_CONFIG.userKey, JSON.stringify(merged));
                    setAuthUser(getAuthUser());
                }
            } catch {
                // Keep local cached user if offline
            }
        };
        fetchLatestProfile();
        return () => {
            isMounted = false;
        };
    }, [location.pathname]);

    const handleLogout = () => {
        localStorage.removeItem(TOKEN_CONFIG.accessTokenKey);
        localStorage.removeItem(TOKEN_CONFIG.userKey);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/web/login');
    };

    const pathParts = location.pathname.split('/').filter(Boolean);
    const currentModuleLabel = pathParts[1] ? pathParts[1].replace(/-/g, ' ') : 'Dashboard';

    const isFullHeightChat =
        location.pathname.includes('/messages') ||
        location.pathname.includes('/negotiation/conversation') ||
        location.pathname.includes('/negotiation/view');
    const isNegotiationChat =
        location.pathname.includes('/negotiation/conversation') ||
        location.pathname.includes('/negotiation/view');

    if (authUser?.supplier_access_mode === 'shipment_scoped' && authUser?.guest_access_fee_required) {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-[#0e1117] flex flex-col font-sans antialiased">
                <header className="h-16 bg-white dark:bg-[#12161c] border-b border-slate-200 dark:border-slate-800">
                    <div className="h-full max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-6 h-full">
                            <div className="flex items-center gap-3">
                                <img src={LogoBlack} alt="CarrierDirect" className="h-9 object-contain dark:hidden" />
                                <img src={LogoWhite} alt="CarrierDirect" className="h-9 object-contain hidden dark:block" />
                                <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-orange-50 text-[#ff4a1f] border border-orange-200 dark:bg-orange-950/40 dark:border-orange-800">
                                    Guest Carrier
                                </span>
                            </div>

                            <nav className="hidden md:flex items-center gap-5 h-full">
                                <button
                                    type="button"
                                    onClick={() => navigate('/supplier/guest-workspace')}
                                    className={`h-full inline-flex items-center px-1 border-b-2 text-xs font-semibold transition-colors cursor-pointer ${
                                        location.pathname.startsWith('/supplier/guest-workspace')
                                            ? 'border-[#ff4a1f] text-[#ff4a1f]'
                                            : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    Shipments
                                </button>
                                <button
                                    type="button"
                                    onClick={() => navigate('/supplier/guest-invoice')}
                                    className={`h-full inline-flex items-center px-1 border-b-2 text-xs font-semibold transition-colors cursor-pointer ${
                                        location.pathname.startsWith('/supplier/guest-invoice')
                                            ? 'border-[#ff4a1f] text-[#ff4a1f]'
                                            : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    Payment Invoice
                                </button>
                            </nav>
                        </div>

                        <div className="flex items-center gap-3">
                            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Guest Session
                            </span>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                                <LogOut className="w-3.5 h-3.5" />
                                Log Out
                            </button>
                        </div>
                    </div>
                </header>
                <main className="flex-1 flex items-start justify-center pt-6 sm:pt-10">
                    <div className="w-full max-w-7xl">
                        <Outlet />
                    </div>
                </main>
            </div>
        );
    }

    return (
        <div className="flex h-screen bg-[#f8fafc] dark:bg-[#12161c] overflow-hidden relative font-sans antialiased">
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-20 lg:hidden"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                <SupplierHeader
                    isSidebarOpen={isSidebarOpen}
                    onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
                    currentModuleLabel={currentModuleLabel}
                    onOpenSearch={() => setIsSearchOpen(true)}
                    authUser={authUser}
                    isProfileOpen={isProfileOpen}
                    setIsProfileOpen={setIsProfileOpen}
                    profileRef={profileRef}
                    onLogout={handleLogout}
                    initials={initials}
                />

                <main
                    ref={mainRef}
                    className={`flex-1 min-h-0 ${
                        isFullHeightChat ? 'overflow-hidden flex flex-col h-full' : 'overflow-y-auto overflow-x-hidden'
                    } bg-[#f8fafc] dark:bg-[#12161c] [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]`}
                >
                    {authUser && authUser.supplier_access_mode !== 'shipment_scoped' && authUser.is_compliance_verified === false && !isFullHeightChat && (
                        <SupplierComplianceBanner />
                    )}

                    <div className={`w-full ${isFullHeightChat ? 'h-full flex-1 min-h-0 flex flex-col' : 'pb-16'}`}>
                        <React.Suspense fallback={isNegotiationChat ? <ChatSkeletonLoader /> : <RouteLoadingFallback />}>
                            <Outlet />
                        </React.Suspense>
                    </div>
                </main>
            </div>

            <GlobalSearch isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />

            {!isFullHeightChat && <NegotiationChatWidget />}
        </div>
    );
}

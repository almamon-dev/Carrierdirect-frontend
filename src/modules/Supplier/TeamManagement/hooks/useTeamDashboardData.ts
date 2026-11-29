import { useState, useEffect, useMemo, useCallback } from 'react';
import { apiClient } from '@/lib/axios';
import { useToastStore } from '@/stores/useToastStore';
import { Truck, ShieldCheck, Users } from 'lucide-react';

function extractList(payload: any, nestedKey?: string): any[] {
    if (!payload) return [];
    if (Array.isArray(payload)) return payload;
    if (nestedKey && Array.isArray(payload[nestedKey])) return payload[nestedKey];
    if (Array.isArray(payload.data)) return payload.data;
    if (nestedKey && Array.isArray(payload.data?.[nestedKey])) return payload.data[nestedKey];
    if (Array.isArray(payload.data?.data)) return payload.data.data;
    return [];
}

function getRoleLabel(member: any): string {
    if (typeof member?.role === 'string') return member.role;
    if (member?.role && typeof member.role === 'object') {
        return member.role.name || member.role.slug || '';
    }
    return member?.job_title || member?.designation || '';
}

export function useTeamDashboardData() {
    const showToast = useToastStore((state) => state.showToast);
    const [timeFilter, setTimeFilter] = useState('this_month');
    const [quickEmail, setQuickEmail] = useState('');
    const [quickInviteSent, setQuickInviteSent] = useState(false);
    const [defaultRoleId, setDefaultRoleId] = useState<number | null>(null);
    const [stats, setStats] = useState({
        totalMembers: 0,
        activeMembers: 0,
        pendingInvitations: 0,
        onlineCount: 0,
    });
    const [growthData, setGrowthData] = useState<any[]>([]);
    const [recentInvitations, setRecentInvitations] = useState<any[]>([]);
    const [recentLogs, setRecentLogs] = useState<any[]>([]);
    const [departmentDist, setDepartmentDist] = useState<any[]>([
        { name: 'Fleet & Drivers', count: 0, percentage: 0, icon: Truck, color: 'bg-indigo-600', textCol: 'text-indigo-600' },
        { name: 'Operations & Dispatch', count: 0, percentage: 0, icon: ShieldCheck, color: 'bg-purple-500', textCol: 'text-purple-600' },
        { name: 'Customer Support & Sales', count: 0, percentage: 0, icon: Users, color: 'bg-emerald-500', textCol: 'text-emerald-600' },
        { name: 'Finance & Accounts', count: 0, percentage: 0, icon: Users, color: 'bg-amber-500', textCol: 'text-amber-600' },
    ]);

    const displayedGrowthData = useMemo(() => {
        if (timeFilter === 'last_month') {
            return [
                { name: 'Week 1', members: Math.max(0, Math.round(stats.totalMembers * 0.7)), active: Math.max(0, Math.round(stats.activeMembers * 0.65)) },
                { name: 'Week 2', members: Math.max(0, Math.round(stats.totalMembers * 0.8)), active: Math.max(0, Math.round(stats.activeMembers * 0.75)) },
                { name: 'Week 3', members: Math.max(0, Math.round(stats.totalMembers * 0.85)), active: Math.max(0, Math.round(stats.activeMembers * 0.8)) },
                { name: 'Week 4', members: Math.max(0, Math.round(stats.totalMembers * 0.9)), active: Math.max(0, Math.round(stats.activeMembers * 0.85)) },
            ];
        }
        if (timeFilter === 'this_year') {
            return [
                { name: 'Q1', members: Math.max(0, Math.round(stats.totalMembers * 0.4)), active: Math.max(0, Math.round(stats.activeMembers * 0.4)) },
                { name: 'Q2', members: Math.max(0, Math.round(stats.totalMembers * 0.65)), active: Math.max(0, Math.round(stats.activeMembers * 0.6)) },
                { name: 'Q3', members: Math.max(0, Math.round(stats.totalMembers * 0.85)), active: Math.max(0, Math.round(stats.activeMembers * 0.8)) },
                { name: 'Q4', members: stats.totalMembers, active: stats.activeMembers },
            ];
        }
        if (growthData.length > 0 && growthData.some((p) => Number(p.members) > 0 || Number(p.active) > 0)) {
            return growthData;
        }
        return [
            { name: 'Week 1', members: Math.max(0, Math.round(stats.totalMembers * 0.5)), active: Math.max(0, Math.round(stats.activeMembers * 0.5)) },
            { name: 'Week 2', members: Math.max(0, Math.round(stats.totalMembers * 0.7)), active: Math.max(0, Math.round(stats.activeMembers * 0.7)) },
            { name: 'Week 3', members: Math.max(0, Math.round(stats.totalMembers * 0.9)), active: Math.max(0, Math.round(stats.activeMembers * 0.85)) },
            { name: 'Week 4', members: stats.totalMembers, active: stats.activeMembers },
        ];
    }, [timeFilter, growthData, stats]);

    const fetchDashboardStats = useCallback(async (isActiveCheck?: () => boolean) => {
        try {
            const [dashboardRes, invRes, logsRes, membersRes] = await Promise.allSettled([
                apiClient.get('/supplier/team/dashboard'),
                apiClient.get('/supplier/team/invitations'),
                apiClient.get('/supplier/team/activity-logs'),
                apiClient.get('/supplier/team/members', { per_page: 100 }),
            ]);

            if (isActiveCheck && !isActiveCheck()) return;

            let totalCount = 0;
            let activeCount = 0;

            if (membersRes.status === 'fulfilled') {
                const membersPayload = membersRes.value;
                const membersList = extractList(membersPayload, 'members');
                const paginatedTotal = Number(membersPayload?.pagination?.total ?? 0);
                totalCount = paginatedTotal > 0 ? paginatedTotal : membersList.length;
                activeCount = membersList.filter(
                    (m: any) => String(m?.status || '').toLowerCase() === 'active'
                ).length;

                const deptCounts = { fleet: 0, operations: 0, support: 0, finance: 0 };
                membersList.forEach((m: any) => {
                    const dept = String(m?.department || '').toLowerCase();
                    const roleStr = getRoleLabel(m).toLowerCase();
                    const titleStr = String(m?.job_title || m?.designation || '').toLowerCase();
                    const combined = `${dept} ${roleStr} ${titleStr}`;

                    if (dept.includes('fleet') || roleStr.includes('driver') || titleStr.includes('driver')) {
                        deptCounts.fleet += 1;
                    } else if (combined.includes('support') || combined.includes('sales')) {
                        deptCounts.support += 1;
                    } else if (combined.includes('finan') || combined.includes('account') || combined.includes('billing')) {
                        deptCounts.finance += 1;
                    } else {
                        deptCounts.operations += 1;
                    }
                });

                const denom = membersList.length;
                const pct = (c: number) => (denom > 0 ? Math.round((c / denom) * 100) : 0);
                setDepartmentDist([
                    { name: 'Fleet & Drivers', count: deptCounts.fleet, percentage: pct(deptCounts.fleet), icon: Truck, color: 'bg-indigo-600', textCol: 'text-indigo-600' },
                    { name: 'Operations & Dispatch', count: deptCounts.operations, percentage: pct(deptCounts.operations), icon: ShieldCheck, color: 'bg-purple-500', textCol: 'text-purple-600' },
                    { name: 'Customer Support & Sales', count: deptCounts.support, percentage: pct(deptCounts.support), icon: Users, color: 'bg-emerald-500', textCol: 'text-emerald-600' },
                    { name: 'Finance & Accounts', count: deptCounts.finance, percentage: pct(deptCounts.finance), icon: Users, color: 'bg-amber-500', textCol: 'text-amber-600' },
                ]);
            }

            const invitationsList = invRes.status === 'fulfilled' ? extractList(invRes.value, 'invitations') : [];
            setRecentInvitations(invitationsList.slice(0, 3));
            const pendingInvCount = invitationsList.filter(
                (inv: any) => String(inv?.status || '').toLowerCase() === 'pending'
            ).length;

            let dashboardActivities: any[] = [];
            if (dashboardRes.status === 'fulfilled') {
                const d = dashboardRes.value?.data || dashboardRes.value || {};
                const s = d.stats || d;
                const resolvedTotal = totalCount > 0
                    ? totalCount
                    : Number(s.staff_members ?? s.total_members ?? 0);
                const resolvedActive = membersRes.status === 'fulfilled'
                    ? activeCount
                    : Number(s.active_staff_members ?? s.active_members ?? 0);

                setStats({
                    totalMembers: resolvedTotal,
                    activeMembers: resolvedActive,
                    pendingInvitations: Number(s.pending_invitations ?? pendingInvCount),
                    onlineCount: Number(s.online_count ?? (resolvedActive > 0 ? 1 : 0)),
                });

                if (Array.isArray(d.growth_chart)) {
                    setGrowthData(d.growth_chart);
                }

                if (Array.isArray(d.roles_breakdown) && d.roles_breakdown.length > 0) {
                    const preferred =
                        d.roles_breakdown.find((r: any) => r.slug !== 'admin') ||
                        d.roles_breakdown[0];
                    if (preferred?.id) setDefaultRoleId(Number(preferred.id));
                }

                if (Array.isArray(d.recent_activities)) {
                    dashboardActivities = d.recent_activities;
                }
            } else {
                setStats({
                    totalMembers: totalCount,
                    activeMembers: activeCount,
                    pendingInvitations: pendingInvCount,
                    onlineCount: activeCount > 0 ? 1 : 0,
                });
            }

            const logsList = logsRes.status === 'fulfilled' ? extractList(logsRes.value, 'logs') : [];
            setRecentLogs((logsList.length > 0 ? logsList : dashboardActivities).slice(0, 3));
        } catch (err) {
            console.error('Failed to fetch team dashboard stats:', err);
        }
    }, []);

    useEffect(() => {
        let isMounted = true;
        fetchDashboardStats(() => isMounted);
        return () => {
            isMounted = false;
        };
    }, [fetchDashboardStats]);

    const handleQuickInvite = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!quickEmail) return;
        try {
            let roleId = defaultRoleId;
            if (!roleId) {
                const rolesRes = await apiClient.get('/supplier/team/roles');
                const rolesList = extractList(rolesRes, 'roles');
                const preferred = rolesList.find((r: any) => r.slug !== 'admin') || rolesList[0];
                roleId = preferred?.id ? Number(preferred.id) : null;
            }
            if (!roleId) {
                showToast('No team role found. Please create a role first.', 'error');
                return;
            }
            await apiClient.post('/supplier/team/invitations', {
                email: quickEmail.trim(),
                role_id: roleId,
            });
            setQuickInviteSent(true);
            showToast(`Invitation sent to ${quickEmail.trim()}`, 'success');
            fetchDashboardStats();
            setTimeout(() => {
                setQuickEmail('');
                setQuickInviteSent(false);
            }, 3000);
        } catch (err: any) {
            console.error('Failed to send quick invite:', err);
            showToast(err?.data?.message || err?.message || 'Failed to send invitation.', 'error');
        }
    };

    return {
        timeFilter,
        setTimeFilter,
        quickEmail,
        setQuickEmail,
        quickInviteSent,
        stats,
        displayedGrowthData,
        recentInvitations,
        recentLogs,
        departmentDist,
        handleQuickInvite,
    };
}

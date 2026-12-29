import RatingModal from '@/components/modals/rating-modal';
import DataTable from '@/components/tables/data-table';
import EmptyState from '@/components/tables/empty-state';
import Button from '@/components/ui/button';
import Input from '@/components/ui/input';
import Select from '@/components/ui/select';
import { TOKEN_CONFIG } from '@/config/auth';
import { toast } from '@/hooks/use-toast';
import apiClient from '@/lib/axios';
import { RefreshCw, RotateCcw, Truck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { OrderStatusModal } from '../Details/components/OrderStatusModal';
import { PODUploadModal } from '../POD/components/PODUploadModal';
import { PODOrderItem } from '../POD/types';
import { SupplierOrder } from '../data/ordersData';
import { getActiveJobColumns } from './components/ActiveJobColumns';
import { ActiveJobRowActions } from './components/ActiveJobRowActions';
import { useActiveJobsState } from './hooks/useActiveJobsState';

function checkIsGuestSupplier(): boolean {
    try {
        const raw =
            localStorage.getItem(TOKEN_CONFIG.userKey) ||
            localStorage.getItem('carrierdirect_user_data') ||
            localStorage.getItem('user');
        if (!raw) return false;
        const user = JSON.parse(raw);
        return user?.user_type === 'supplier' && user?.supplier_access_mode === 'shipment_scoped';
    } catch {
        return false;
    }
}

export default function ActiveJobs() {
    const navigate = useNavigate();
    const isGuestSupplier = checkIsGuestSupplier();
    const [statusTarget, setStatusTarget] = useState<SupplierOrder | null>(null);
    const [podTarget, setPodTarget] = useState<PODOrderItem | null>(null);
    const [pendingDeliveryOrderId, setPendingDeliveryOrderId] = useState<string | null>(null);
    const [isPodSubmitting, setIsPodSubmitting] = useState(false);

    const {
        isLoading,
        isRefreshing,
        activeFilterTab,
        setActiveFilterTab,
        statusFilter,
        setStatusFilter,
        vehicleFilter,
        setVehicleFilter,
        startDate,
        setStartDate,
        endDate,
        setEndDate,
        ratingTarget,
        setRatingTarget,
        fetchOrders,
        handleResetFilters,
        filteredJobs,
        tabCounts,
    } = useActiveJobsState();

    const tabs = useMemo(() => {
        const allTabs = [
            { id: 'all', label: 'All Active', count: tabCounts.all },
            { id: 'new', label: 'New Jobs', count: tabCounts.new_jobs },
            { id: 'driver_assigned', label: 'Assigned', count: tabCounts.driver_assigned },
            { id: 'unassigned', label: 'Unassigned', count: tabCounts.unassigned },
            { id: 'in_transit', label: 'In Transit', count: tabCounts.in_transit },
        ];
        if (isGuestSupplier) {
            return allTabs.filter((t) => t.id === 'all' || t.id === 'new' || t.id === 'in_transit');
        }
        return allTabs;
    }, [tabCounts, isGuestSupplier]);

    const handleUpdateOrderStatus = async (newStatus: string) => {
        if (!statusTarget) return;
        const prevTarget = statusTarget;
        const cleanId = String(prevTarget.raw?.id || prevTarget.slug || prevTarget.id).replace('ORD-', '');
        if (newStatus === 'delivered') {
            setPendingDeliveryOrderId(cleanId);
            setStatusTarget(null);
            openPodModalForRow(prevTarget);
            return;
        }
        try {
            await apiClient.patch(`/supplier/orders/${cleanId}/status`, { status: newStatus });
            toast({ title: 'Status Updated', description: `Order status updated to ${newStatus.replace(/_/g, ' ')}.`, variant: 'success' });
            setStatusTarget(null);
            await fetchOrders(true);
        } catch (err: any) {
            toast({ title: 'Update Failed', description: err?.response?.data?.message || 'Could not update order status.', variant: 'destructive' });
        }
    };

    const handleUploadPod = async (orderId: string | number, file: File): Promise<boolean> => {
        setIsPodSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('proof_of_delivery', file);
            formData.append('proof', file);
            const cleanId = String(orderId).replace('ORD-', '');
            await apiClient.post(`/supplier/orders/${cleanId}/pod-reupload`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            if (pendingDeliveryOrderId === cleanId) {
                await apiClient.patch(`/supplier/orders/${cleanId}/status`, { status: 'delivered' });
                setPendingDeliveryOrderId(null);
                toast({ title: 'POD Uploaded & Delivered', description: 'Signed Proof of Delivery submitted and shipment marked as Delivered.', variant: 'success' });
            } else {
                toast({ title: 'POD Uploaded', description: 'Signed Proof of Delivery submitted successfully.', variant: 'success' });
            }
            await fetchOrders(true);
            return true;
        } catch (err: any) {
            toast({ title: 'Upload Failed', description: err?.response?.data?.message || 'Could not upload POD.', variant: 'destructive' });
            return false;
        } finally {
            setIsPodSubmitting(false);
        }
    };

    const openPodModalForRow = (row: SupplierOrder) => {
        setPodTarget({
            id: row.raw?.id || row.id,
            rawId: row.raw?.id,
            slug: row.slug,
            order_id: row.id,
            order_no: row.id,
            customer_name: row.customer,
            pickup_city: row.pickup,
            delivery_city: row.delivery,
            route: `${row.pickup} → ${row.delivery}`,
            vehicle: row.vehicle,
            pod_status: row.podStatus || 'Not Uploaded',
            has_pod: Boolean(row.podStatus && !row.podStatus.toLowerCase().includes('not')),
        });
    };

    const columns = useMemo(() => getActiveJobColumns(navigate, isGuestSupplier), [navigate, isGuestSupplier]);

    return (
        <div className="p-3 sm:p-4 md:p-6 w-full mx-auto space-y-4 sm:space-y-5 min-h-screen font-sans antialiased bg-[#f8fafc] dark:bg-[#12161c]">
            {/* Page Header */}
            <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mb-1">
                        Active Jobs & Deliveries
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        {isGuestSupplier
                            ? 'Monitor active deliveries, update shipment status, and upload signed PODs.'
                            : 'Monitor active deliveries, submit PODs, and assign fleet drivers.'}
                    </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => fetchOrders(true)}
                        disabled={isRefreshing}
                        className="h-8 px-2.5 sm:px-3 text-xs font-semibold flex items-center gap-1.5 cursor-pointer bg-white dark:bg-[#1e2329] border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                        <RefreshCw size={13} className={isRefreshing ? "animate-spin text-[#ff4a1f]" : "text-slate-500"} />
                        <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
                    </Button>
                </div>
            </div>

            <DataTable
                columns={columns}
                data={filteredJobs}
                compact={true}
                searchPlaceholder="Search by Job ID, customer, route..."
                hideViewToggle={false}
                banner={
                    !isGuestSupplier && activeFilterTab === 'unassigned' && tabCounts.unassigned > 0 ? (
                        <div className="flex items-center gap-2.5 px-3 py-2 bg-[#fffbea] dark:bg-amber-950/25 border border-[#feedae] dark:border-amber-800/60 rounded-[4px] text-[12px] text-amber-900 dark:text-amber-200">
                            <svg className="w-4 h-4 text-amber-500 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                            <div className="flex items-center gap-1 flex-wrap leading-tight">
                                <span className="font-bold text-amber-900 dark:text-amber-100">
                                    {tabCounts.unassigned} shipment{tabCounts.unassigned > 1 ? 's' : ''} needs a driver.
                                </span>
                                <span className="text-amber-800 dark:text-amber-200">
                                    Assign a driver to move this job into Assigned.
                                </span>
                            </div>
                        </div>
                    ) : undefined
                }
                actions={(row) => (
                    <ActiveJobRowActions
                        row={row}
                        onOpenRating={(target) => setRatingTarget(target)}
                        navigate={navigate}
                        isGuestSupplier={isGuestSupplier}
                        onOpenStatus={(r) => setStatusTarget(r)}
                        onOpenPodUpload={openPodModalForRow}
                    />
                )}
                actionsColumnClassName={isGuestSupplier ? "w-[185px] min-w-[175px] text-right pr-3" : "w-[140px] min-w-[135px] text-right pr-3"}
                headerTabs={
                    <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto hide-scrollbar mb-[-1px]">
                        {tabs.map((tab) => {
                            const isActive = activeFilterTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveFilterTab(tab.id)}
                                    className={`flex items-center gap-2 pb-3 border-b-2 transition-colors whitespace-nowrap cursor-pointer px-1 ${isActive
                                            ? 'border-[#ff4a1f] text-[#ff4a1f] dark:border-[#ff4a1f] dark:text-[#ff4a1f]'
                                            : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                        }`}
                                >
                                    <span className={`text-[14px] ${isActive ? 'font-bold text-[#ff4a1f]' : 'font-medium'}`}>{tab.label}</span>
                                    <span className={`text-[12px] font-semibold px-2 py-0.5 rounded-full transition-colors ${isActive ? 'bg-orange-50 dark:bg-[#ff4a1f]/20 text-[#ff4a1f] dark:text-orange-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                        }`}>
                                        {tab.count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                }
                filterContent={
                    <div className="w-full mb-3.5 font-sans">
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 items-end">
                            <div className="min-w-0">
                                <label className="text-[11.5px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">Status Filter</label>
                                <Select value={statusFilter} onChange={(val) => setStatusFilter(val)} showSearch={false}>
                                    <option value="all">All Active Jobs</option>
                                    <option value="new">New Jobs</option>
                                    <option value="assigned">Driver Assigned</option>
                                    <option value="unassigned">Unassigned</option>
                                    <option value="in transit">In Transit</option>
                                </Select>
                            </div>
                            <div className="min-w-0">
                                <label className="text-[11.5px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">Vehicle Type</label>
                                <Select value={vehicleFilter} onChange={(val) => setVehicleFilter(val)} showSearch={false}>
                                    <option value="all">All Vehicles</option>
                                    <option value="van">Covered Van</option>
                                    <option value="truck">Truck / Trailer</option>
                                    <option value="refrigerated">Refrigerated</option>
                                </Select>
                            </div>
                            <div className="min-w-0">
                                <label className="text-[11.5px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">Start Date</label>
                                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-9 text-xs" />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center justify-between mb-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700 dark:text-slate-300">End Date</label>
                                    {(statusFilter !== 'all' || vehicleFilter !== 'all' || startDate || endDate) && (
                                        <button type="button" onClick={handleResetFilters} className="text-[10.5px] font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-0.5 cursor-pointer" title="Reset filters">
                                            <RotateCcw size={10} /> Reset
                                        </button>
                                    )}
                                </div>
                                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-9 text-xs" />
                            </div>
                        </div>
                    </div>
                }
                isLoading={isLoading || isRefreshing}
                onRowClick={(row) => navigate(`/supplier/orders/details/${row.slug}`)}
                tableClassName="w-full min-w-[1250px]"
                emptyState={
                    <EmptyState
                        icon={Truck}
                        title={
                            activeFilterTab === 'new'
                                ? "No New Jobs Available"
                                : activeFilterTab === 'driver_assigned'
                                ? "No Assigned Jobs Found"
                                : activeFilterTab === 'unassigned'
                                ? "No Unassigned Jobs Found"
                                : activeFilterTab === 'in_transit'
                                ? "No Jobs In Transit"
                                : "No Active Jobs Found"
                        }
                        description={
                            activeFilterTab === 'new'
                                ? "You don't have any unassigned jobs right now. Check the Assigned section to view your active shipments."
                                : activeFilterTab === 'driver_assigned'
                                ? "There are currently no driver-assigned jobs in this view."
                                : activeFilterTab === 'all'
                                ? "You do not have any active shipments or assigned jobs at the moment."
                                : `No active jobs match the '${activeFilterTab}' status filter.`
                        }
                    />
                }
            />

            {ratingTarget && (
                <RatingModal
                    isOpen={Boolean(ratingTarget)}
                    onClose={() => setRatingTarget(null)}
                    orderId={ratingTarget.id}
                    targetName={ratingTarget.customer}
                    targetRole="Customer"
                    orderTitle={ratingTarget.route}
                    onSubmit={async (data) => {
                        try {
                            await apiClient.post('/supplier/reviews', data);
                        } catch (err) {
                            console.error('Failed to submit review:', err);
                        }
                    }}
                />
            )}

            {statusTarget && (
                <OrderStatusModal
                    isOpen={Boolean(statusTarget)}
                    orderId={String(statusTarget.id)}
                    newStatus={String(statusTarget.status_raw || statusTarget.raw?.status || statusTarget.status || 'confirmed')}
                    onStatusChange={handleUpdateOrderStatus}
                    onClose={() => setStatusTarget(null)}
                />
            )}

            {podTarget && (
                <PODUploadModal
                    isOpen={Boolean(podTarget)}
                    orders={[podTarget]}
                    initialOrder={podTarget}
                    isSubmitting={isPodSubmitting}
                    onClose={() => {
                        setPodTarget(null);
                        setPendingDeliveryOrderId(null);
                    }}
                    onUpload={handleUploadPod}
                />
            )}
        </div>
    );
}

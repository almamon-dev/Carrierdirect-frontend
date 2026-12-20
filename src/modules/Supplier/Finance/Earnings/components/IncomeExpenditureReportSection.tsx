import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Download, Loader2, TrendingDown, TrendingUp } from 'lucide-react';
import Button from '@/components/ui/button';
import apiClient from '@/lib/axios';
import { TOKEN_CONFIG } from '@/config/auth';

interface ReportSummary {
    orders_count: number;
    gross_income: number;
    platform_fees: number;
    subcontractor_expenditure: number;
    total_expenditure: number;
    net_profit: number;
    profit_margin_pct: number;
}

interface MonthlyRow {
    month: string;
    orders_count: number;
    gross_income: number;
    platform_fees: number;
    subcontractor_cost: number;
    total_expenditure: number;
    net_profit: number;
}

const fmtEur = (val: number) => `€${Number(val || 0).toFixed(2)}`;

export const IncomeExpenditureReportSection: React.FC = () => {
    const [fromDate, setFromDate] = useState<string>('');
    const [toDate, setToDate] = useState<string>('');
    const [summary, setSummary] = useState<ReportSummary | null>(null);
    const [monthly, setMonthly] = useState<MonthlyRow[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [isExporting, setIsExporting] = useState<boolean>(false);

    const fetchReport = useCallback(async () => {
        setIsLoading(true);
        try {
            const params: Record<string, string> = {};
            if (fromDate) params.from = fromDate;
            if (toDate) params.to = toDate;
            const res = await apiClient.get('/supplier/finance/income-expenditure-report', { params });
            const payload = res?.data || res;
            setSummary(payload?.summary || null);
            setMonthly(Array.isArray(payload?.monthly_breakdown) ? payload.monthly_breakdown : []);
        } catch (err) {
            console.error('Failed to load income/expenditure report:', err);
        } finally {
            setIsLoading(false);
        }
    }, [fromDate, toDate]);

    useEffect(() => {
        fetchReport();
    }, [fetchReport]);

    const handleExportCsv = async () => {
        setIsExporting(true);
        try {
            const params = new URLSearchParams();
            if (fromDate) params.set('from', fromDate);
            if (toDate) params.set('to', toDate);
            const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
            const query = params.toString() ? `?${params.toString()}` : '';
            const token = localStorage.getItem(TOKEN_CONFIG.accessTokenKey) || '';

            const response = await fetch(`${base}/supplier/finance/income-expenditure-report/export${query}`, {
                headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
            if (!response.ok) throw new Error('Export failed');

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `income-expenditure-report-${new Date().toISOString().slice(0, 10)}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            console.error('Failed to export CSV:', err);
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="bg-white dark:bg-[#181a20] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                        Income &amp; Expenditure Report
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Track gross freight revenue, subcontractor &amp; platform fee expenditure, and net profit.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 text-xs">
                        <Calendar size={13} className="text-slate-400" />
                        <input
                            type="date"
                            value={fromDate}
                            onChange={(e) => setFromDate(e.target.value)}
                            className="h-8 px-2.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1e2329] text-slate-700 dark:text-slate-200 text-xs"
                            aria-label="From date"
                        />
                        <span className="text-slate-400">to</span>
                        <input
                            type="date"
                            value={toDate}
                            onChange={(e) => setToDate(e.target.value)}
                            className="h-8 px-2.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1e2329] text-slate-700 dark:text-slate-200 text-xs"
                            aria-label="To date"
                        />
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleExportCsv}
                        disabled={isExporting || isLoading}
                        className="h-8 px-3 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                        {isExporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                        <span>Export CSV</span>
                    </Button>
                </div>
            </div>

            {summary && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/40">
                        <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center justify-between">
                            <span>Gross Income ({summary.orders_count} jobs)</span>
                            <TrendingUp size={14} />
                        </div>
                        <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                            {fmtEur(summary.gross_income)}
                        </div>
                    </div>

                    <div className="p-3.5 rounded-lg bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-900/40">
                        <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-400 flex items-center justify-between">
                            <span>Total Expenditure</span>
                            <TrendingDown size={14} />
                        </div>
                        <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                            {fmtEur(summary.total_expenditure)}
                        </div>
                        <div className="text-[10.5px] text-slate-500 mt-0.5">
                            Subcontractors: {fmtEur(summary.subcontractor_expenditure)} • Fees: {fmtEur(summary.platform_fees)}
                        </div>
                    </div>

                    <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#1e2329] border border-slate-200 dark:border-slate-700">
                        <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                            Net Profit
                        </div>
                        <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                            {fmtEur(summary.net_profit)}
                        </div>
                    </div>

                    <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#1e2329] border border-slate-200 dark:border-slate-700">
                        <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                            Profit Margin
                        </div>
                        <div className="text-lg font-extrabold text-[#FF4A1F] mt-1">
                            {summary.profit_margin_pct}%
                        </div>
                    </div>
                </div>
            )}

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-[#1e2329] text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                        <tr>
                            <th className="px-3.5 py-2.5">Month</th>
                            <th className="px-3.5 py-2.5">Orders</th>
                            <th className="px-3.5 py-2.5">Gross Income</th>
                            <th className="px-3.5 py-2.5">Subcontractor Cost</th>
                            <th className="px-3.5 py-2.5">Platform Fees</th>
                            <th className="px-3.5 py-2.5">Net Profit</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {isLoading ? (
                            <tr>
                                <td colSpan={6} className="px-3.5 py-6 text-center text-slate-400">
                                    Loading financial report...
                                </td>
                            </tr>
                        ) : monthly.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-3.5 py-6 text-center text-slate-400">
                                    No income or expenditure records in this period.
                                </td>
                            </tr>
                        ) : (
                            monthly.map((row) => (
                                <tr key={row.month} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                                    <td className="px-3.5 py-2.5 font-semibold text-slate-800 dark:text-slate-200">{row.month}</td>
                                    <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">{row.orders_count}</td>
                                    <td className="px-3.5 py-2.5 font-semibold text-emerald-600">{fmtEur(row.gross_income)}</td>
                                    <td className="px-3.5 py-2.5 text-rose-600">{fmtEur(row.subcontractor_cost)}</td>
                                    <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">{fmtEur(row.platform_fees)}</td>
                                    <td className="px-3.5 py-2.5 font-bold text-slate-900 dark:text-white">{fmtEur(row.net_profit)}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};


import { Box, FileText, Settings, Truck } from 'lucide-react';
import React, { useState } from 'react';
import { QuoteRequest } from '../../data/quoteRequestsData';
import { CargoDimensionsTable } from './CargoDimensionsTable';
import { HandlingServicesTab } from './HandlingServicesTab';
import { InstructionsTab } from './InstructionsTab';

interface SpecsTabsProps {
    requestDetails: QuoteRequest;
}

export const SpecsTabs: React.FC<SpecsTabsProps> = ({ requestDetails }) => {
    const [activeTab, setActiveTab] = useState<'specs' | 'services' | 'notes'>('specs');
    const dimensionsList = requestDetails.dimensions || [];
    const notesCount = [
        requestDetails.specialInstructions,
        requestDetails.customerNotes || requestDetails.notes,
        requestDetails.pickupInstructions,
        requestDetails.deliveryInstructions,
    ].filter((val) => Boolean(val && String(val).trim())).length;
    const filesCount = (requestDetails.documents?.length || 0) + notesCount;

    return (
        <div
            className="bg-white dark:bg-[#1e2329] border border-slate-200 dark:border-slate-800 rounded-[4px] shadow-2xs overflow-hidden font-sans">
            <div className="border-b border-slate-200 dark:border-slate-800 flex items-center px-1 sm:px-4">
                <button
                    type="button"
                    onClick={() => setActiveTab('specs')}
                    className={`flex-1 sm:flex-initial py-2 sm:py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap -mb-px flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 cursor-pointer px-2 sm:px-3 ${activeTab === 'specs' ? 'border-[#ff4a1f] text-[#ff4a1f] font-semibold' : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                >
                    <Truck size={13} className="shrink-0" />
                    <span>
                        <span className="sm:hidden">Specs</span>
                        <span className="hidden sm:inline">Vehicle & Specs</span>
                    </span>
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('services')}
                    className={`flex-1 sm:flex-initial py-2 sm:py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap -mb-px flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 cursor-pointer px-2 sm:px-3 ${activeTab === 'services' ? 'border-[#ff4a1f] text-[#ff4a1f] font-semibold' : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                >
                    <Settings size={13} className="shrink-0" />
                    <span>
                        <span className="sm:hidden">Services</span>
                        <span className="hidden sm:inline">Handling & Services</span>
                    </span>
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('notes')}
                    className={`flex-1 sm:flex-initial py-2 sm:py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap -mb-px flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 cursor-pointer px-2 sm:px-3 ${activeTab === 'notes' ? 'border-[#ff4a1f] text-[#ff4a1f] font-semibold' : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                >
                    <FileText size={13} className="shrink-0" />
                    <span>
                        <span className="sm:hidden">Notes ({filesCount})</span>
                        <span className="hidden sm:inline">Notes & Files ({filesCount})</span>
                    </span>
                </button>
            </div>

            {activeTab === 'specs' && (
                <div className="p-3 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3 sm:gap-y-4">
                    <CargoDimensionsTable dimensionsList={dimensionsList} />

                    <div className="space-y-1.5 sm:space-y-2">
                        <div className="pb-1 border-b border-slate-100 dark:border-slate-800">
                            <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                                <Box size={12.5} className="text-slate-400" /> Vehicle & Shipment Specifications
                            </h4>
                        </div>
                        <div className="space-y-1 sm:space-y-1.5 text-xs divide-y divide-slate-100 dark:divide-slate-800/60">
                            <div className="grid grid-cols-[100px_10px_1fr] sm:grid-cols-[115px_12px_1fr] items-baseline pt-1.5 first:pt-0">
                                <span className="text-slate-500 dark:text-slate-400 font-normal text-[11px] sm:text-[11.5px]">Vehicle Type</span>
                                <span className="text-slate-400 dark:text-slate-500 text-center select-none">:</span>
                                <span className="font-medium text-slate-800 dark:text-slate-200 text-[11.5px] sm:text-xs">{requestDetails.vehicleType && requestDetails.vehicleType !== '—' ? requestDetails.vehicleType : '—'}</span>
                            </div>
                            <div className="grid grid-cols-[100px_10px_1fr] sm:grid-cols-[115px_12px_1fr] items-baseline pt-1.5">
                                <span className="text-slate-500 dark:text-slate-400 font-normal text-[11px] sm:text-[11.5px]">Total Weight</span>
                                <span className="text-slate-400 dark:text-slate-500 text-center select-none">:</span>
                                <span className="font-medium text-slate-800 dark:text-slate-200 text-[11.5px] sm:text-xs">{requestDetails.weight && requestDetails.weight !== '—' ? requestDetails.weight : '—'}</span>
                            </div>
                            <div className="grid grid-cols-[100px_10px_1fr] sm:grid-cols-[115px_12px_1fr] items-baseline pt-1.5">
                                <span className="text-slate-500 dark:text-slate-400 font-normal text-[11px] sm:text-[11.5px]">Load Type</span>
                                <span className="text-slate-400 dark:text-slate-500 text-center select-none">:</span>
                                <span className="font-medium text-slate-800 dark:text-slate-200 text-[11.5px] sm:text-xs">{requestDetails.loadType && requestDetails.loadType !== '—' ? requestDetails.loadType : '—'}</span>
                            </div>
                            <div className="grid grid-cols-[100px_10px_1fr] sm:grid-cols-[115px_12px_1fr] items-baseline pt-1.5">
                                <span className="text-slate-500 dark:text-slate-400 font-normal text-[11px] sm:text-[11.5px]">Pallets Count</span>
                                <span className="text-slate-400 dark:text-slate-500 text-center select-none">:</span>
                                <span className="font-medium text-slate-800 dark:text-slate-200 text-[11.5px] sm:text-xs">{requestDetails.palletsCount && requestDetails.palletsCount !== '—' ? requestDetails.palletsCount : '—'}</span>
                            </div>
                            <div className="grid grid-cols-[100px_10px_1fr] sm:grid-cols-[115px_12px_1fr] items-baseline pt-1.5">
                                <span className="text-slate-500 dark:text-slate-400 font-normal text-[11px] sm:text-[11.5px]">Total Volume</span>
                                <span className="text-slate-400 dark:text-slate-500 text-center select-none">:</span>
                                <span className="font-medium text-slate-800 dark:text-slate-200 text-[11.5px] sm:text-xs">{requestDetails.volume && requestDetails.volume !== '—' ? requestDetails.volume : '—'}</span>
                            </div>
                            <div className="grid grid-cols-[100px_10px_1fr] sm:grid-cols-[115px_12px_1fr] items-baseline pt-1.5">
                                <span className="text-slate-500 dark:text-slate-400 font-normal text-[11px] sm:text-[11.5px]">Transit Distance</span>
                                <span className="text-slate-400 dark:text-slate-500 text-center select-none">:</span>
                                <span className="font-medium text-slate-800 dark:text-slate-200 text-[11.5px] sm:text-xs">{requestDetails.distance && requestDetails.distance !== '—' ? requestDetails.distance : '—'}</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'services' && <HandlingServicesTab requestDetails={requestDetails} />}
            {activeTab === 'notes' && <InstructionsTab requestDetails={requestDetails} />}
        </div>
    );
};

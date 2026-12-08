import React from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ExternalLink, FileText, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import Button from '@/components/ui/button';
import { TeamMember } from '../types/team.types';

interface VerifyDriverModalProps {
    member: TeamMember;
    onClose: () => void;
    onUpdated?: (memberId: string | number, isVerified: boolean, verificationStatus: string) => void;
}

export default function VerifyDriverModal({ member, onClose }: VerifyDriverModalProps) {
    const compliance = member.driverCompliance;
    const isVerified = Boolean(member.isVerified);
    const hasDocs = Boolean(
        compliance?.has_uploaded_docs ||
            compliance?.license_front_url ||
            compliance?.license_back_url ||
            compliance?.medical_card_url ||
            compliance?.insurance_url
    );

    const docs = [
        { label: 'Driving License (Front)', url: compliance?.license_front_url },
        { label: 'Driving License (Back)', url: compliance?.license_back_url },
        { label: 'DOT Medical Card', url: compliance?.medical_card_url },
        { label: 'Commercial Insurance', url: compliance?.insurance_url },
    ];

    if (typeof document === 'undefined') return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 font-sans"
            onClick={onClose}
        >
            <div
                className="bg-white dark:bg-[#181a20] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-[#FF4A1F] flex items-center justify-center">
                            <ShieldCheck size={18} />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                Driver Compliance Documents
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                {member.name} ({member.email})
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="p-5 space-y-4">
                    <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-[#1e2329] border border-slate-200/80 dark:border-slate-700/70 text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">Admin Verification Status</span>
                        {isVerified ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                                <CheckCircle2 size={12} />
                                Verified by Admin
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold capitalize">
                                {(member.verificationStatus || 'pending_setup').replace('_', ' ')}
                            </span>
                        )}
                    </div>

                    <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/50 flex items-start gap-2 text-xs text-blue-800 dark:text-blue-300">
                        <ShieldAlert size={15} className="shrink-0 mt-0.5" />
                        <span>
                            {hasDocs
                                ? 'Final driver compliance verification is reviewed and approved by Platform Admin to ensure independent verification.'
                                : 'This driver has not uploaded any compliance documents yet. Once uploaded, Platform Admin will review and verify them.'}
                        </span>
                    </div>

                    <div className="space-y-2">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Submitted Compliance Documents (Read-Only)
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {docs.map((doc) => (
                                <div
                                    key={doc.label}
                                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs"
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <FileText size={14} className="text-slate-400 shrink-0" />
                                        <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                                            {doc.label}
                                        </span>
                                    </div>
                                    {doc.url ? (
                                        <a
                                            href={doc.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1 text-[#FF4A1F] hover:underline font-semibold shrink-0"
                                        >
                                            <span>View</span>
                                            <ExternalLink size={11} />
                                        </a>
                                    ) : (
                                        <span className="text-slate-400 text-[11px] shrink-0">Missing</span>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
                    <Button type="button" variant="outline" size="sm" onClick={onClose}>
                        Close
                    </Button>
                </div>
            </div>
        </div>,
        document.body
    );
}

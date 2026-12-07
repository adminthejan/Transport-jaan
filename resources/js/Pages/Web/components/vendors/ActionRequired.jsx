import React from "react";
import { Link } from "@inertiajs/react";
import { AlertCircle, ArrowRight, Bell, CheckCircle2, Clock } from "lucide-react";

const SEVERITY = {
    high: { ring: "border-amber-200 bg-amber-50/60", icon: "bg-amber-100 text-amber-600", Icon: AlertCircle },
    medium: { ring: "border-slate-200 bg-slate-50/60", icon: "bg-blue-100 text-blue-600", Icon: Clock },
};

// Same look as the client portal's "Action Required" card.
const ActionRequired = ({ actions = [] }) => (
    <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]">
        <h2 className="poppins mb-3 flex items-center gap-2 text-[16px] font-[700] text-slate-900">
            <Bell className="h-4 w-4 text-amber-500" /> Action Required
            {actions.length > 0 && (
                <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-[700] text-white">
                    {actions.reduce((total, a) => total + a.count, 0)}
                </span>
            )}
        </h2>
        {actions.length === 0 ? (
            <p className="flex items-center gap-2 text-[13px] text-slate-500">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" /> You're all caught up. Nothing is waiting on you.
            </p>
        ) : (
            <ul className="grid grid-cols-1 gap-2.5 xl:grid-cols-2">
                {actions.map((a) => {
                    const tone = SEVERITY[a.severity] || SEVERITY.medium;
                    return (
                        <li key={a.key} className={`flex items-center gap-3 rounded-xl border p-3 ${tone.ring}`}>
                            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tone.icon}`}>
                                <tone.Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="text-[13px] font-[700] text-slate-800">{a.title} ({a.count})</p>
                                <p className="truncate text-[11.5px] text-slate-500">{a.detail}</p>
                            </div>
                            <Link href={a.href} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-[12px] font-[700] text-white hover:bg-blue-700">
                                {a.label} <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                        </li>
                    );
                })}
            </ul>
        )}
    </section>
);

export default ActionRequired;

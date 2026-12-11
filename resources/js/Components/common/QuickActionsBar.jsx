import React from "react";
import { Link } from "@inertiajs/react";

/**
 * Compact quick-action strip shown in the hero area of each dashboard,
 * so the most common actions are visible without scrolling.
 *
 * actions: [{ icon, label, tint, onClick } | { icon, label, tint, href }]
 */
const QuickActionsBar = ({ actions = [], title = "Quick Actions", className = "" }) => {
    if (!actions.length) return null;
    const tile =
        "flex min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left transition-all hover:border-blue-200 hover:shadow-md";
    return (
        <section aria-label={title} className={`rounded-2xl border border-slate-200 bg-white p-3 shadow-sm ${className}`}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {actions.map((a) => {
                    const body = (
                        <>
                            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${a.tint || "bg-blue-50 text-blue-700"}`}>
                                {a.icon && <a.icon className="h-4 w-4" />}
                            </span>
                            <span className="truncate text-[12.5px] font-[600] text-slate-800">{a.label}</span>
                        </>
                    );
                    return a.href ? (
                        <Link key={a.label} href={a.href} className={tile} title={a.label}>{body}</Link>
                    ) : (
                        <button key={a.label} type="button" onClick={a.onClick} className={tile} title={a.label}>{body}</button>
                    );
                })}
            </div>
        </section>
    );
};

export default QuickActionsBar;

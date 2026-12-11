import React, { useEffect, useState } from "react";
import { usePage } from "@inertiajs/react";
import { Clock, RotateCcw, Search, TrendingUp, Wallet } from "lucide-react";

const cardCls =
    "rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]";

const EarningsContent = () => {
    const {
        earnings: propsEarnings,
        stats,
        monthlyEarnings = [],
        server_error,
    } = usePage().props;

    const [earnings] = useState(propsEarnings || []);
    const [searchTerm, setSearchTerm] = useState("");

    const filtered = earnings.filter(
        (e) =>
            e.bookingRef?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            e.bookingType?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const perPageOptions = [5, 10, 20, 50];
    const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
    const startIdx = (currentPage - 1) * itemsPerPage;
    const endIdx = startIdx + itemsPerPage;
    const currentRows = filtered.slice(startIdx, endIdx);

    useEffect(() => {
        setCurrentPage(1);
    }, [itemsPerPage, searchTerm]);

    const goToPage = (p) => {
        if (p < 1 || p > totalPages) return;
        setCurrentPage(p);
    };

    const kpis = [
        { label: "Total Earned", value: `$${Number(stats?.total_earned ?? 0).toFixed(2)}`, sub: `${stats?.paid_count || 0} paid bookings`, icon: Wallet, tone: "bg-blue-50 text-[#0955AC]" },
        { label: "Pending Payouts", value: `$${Number(stats?.total_pending ?? 0).toFixed(2)}`, sub: `${stats?.pending_count || 0} awaiting payout`, icon: Clock, tone: "bg-amber-50 text-amber-700" },
        { label: "Reversed", value: `$${Number(stats?.total_reversed ?? 0).toFixed(2)}`, sub: `${stats?.reversed_count || 0} from cancellations`, icon: RotateCcw, tone: "bg-rose-50 text-rose-700" },
        { label: "Commission Records", value: earnings.length, sub: "Total tracked entries", icon: TrendingUp, tone: "bg-emerald-50 text-emerald-700" },
    ];

    const statusBadge = (status) => {
        const s = String(status || "").toLowerCase();
        if (s === "paid") return "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (s === "pending") return "bg-amber-50 text-amber-700 border-amber-200";
        return "bg-rose-50 text-rose-700 border-rose-200";
    };

    return (
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6">
            {/* Header */}
            <div>
                <h1 className="figtree text-[24px] sm:text-[28px] font-[700] text-slate-900 tracking-tight">
                    Earnings &amp; Payouts
                </h1>
                <p className="text-[13px] text-slate-500 mt-0.5">
                    Your share of the platform commission on confirmed bookings. Amounts marked{" "}
                    <span className="font-[600] text-rose-700">Failed</span> were reversed due to cancellations.
                </p>
            </div>

            {server_error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 text-rose-700 px-4 py-3 text-[13px]">
                    {server_error}
                </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {kpis.map((c) => {
                    const Icon = c.icon;
                    return (
                        <div key={c.label} className={`${cardCls} p-4 flex items-center justify-between gap-3`}>
                            <div className="min-w-0">
                                <p className="text-[12px] font-[500] text-slate-500 truncate">{c.label}</p>
                                <p className="text-[22px] font-[700] text-slate-900 mt-1 leading-tight">{c.value}</p>
                                <p className="text-[11px] text-slate-500 mt-1 truncate">{c.sub}</p>
                            </div>
                            <div className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${c.tone}`}>
                                <Icon className="size-5" />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Monthly Earnings Overview */}
            <div className={`${cardCls} p-5 sm:p-6`}>
                <h2 className="text-[16px] font-[700] text-slate-900 mb-5">Monthly Earnings (Last 6 Months)</h2>
                <div className="flex items-end gap-4 h-[160px] pt-4">
                    {(() => {
                        const max = Math.max(1, ...monthlyEarnings.map((m) => m.amount));
                        return monthlyEarnings.map((m, idx) => (
                            <div key={idx} className="flex-1 flex flex-col items-center gap-2">
                                <span className="text-[11px] font-[600] text-slate-500">
                                    ${Number(m.amount || 0).toFixed(0)}
                                </span>
                                <div
                                    className="w-full max-w-[44px] bg-[#0955AC] hover:bg-[#074288] rounded-t-lg transition-all"
                                    style={{ height: `${Math.max(6, (m.amount / max) * 115)}px` }}
                                    title={`$${Number(m.amount || 0).toFixed(2)}`}
                                />
                                <span className="text-[12px] font-[500] text-slate-500">{m.month}</span>
                            </div>
                        ));
                    })()}
                </div>
            </div>

            {/* Commission History Table */}
            <div className={`${cardCls} p-5 sm:p-6`}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
                    <div>
                        <h2 className="text-[18px] font-[700] text-slate-900">Commission History</h2>
                        <p className="text-[12px] text-slate-500 mt-0.5">
                            Showing {currentRows.length} of {filtered.length} entries
                        </p>
                    </div>
                    <div className="relative w-full md:w-72">
                        <Search className="size-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search booking ref or type..."
                            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30 focus:bg-white"
                        />
                    </div>
                </div>

                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-y border-slate-100 bg-slate-50/70 text-[11px] font-[600] text-slate-500 uppercase tracking-wider">
                                <th className="py-3 px-3">Booking</th>
                                <th className="py-3 px-3">Type</th>
                                <th className="py-3 px-3">Booking Amount</th>
                                <th className="py-3 px-3">Commission %</th>
                                <th className="py-3 px-3">Your Share</th>
                                <th className="py-3 px-3">Date</th>
                                <th className="py-3 px-3 text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-[13px]">
                            {currentRows.length > 0 ? (
                                currentRows.map((e) => (
                                    <tr key={e.id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="py-3.5 px-3 font-[600] text-[#0955AC]">{e.bookingRef}</td>
                                        <td className="py-3.5 px-3 text-slate-700">{e.bookingType}</td>
                                        <td className="py-3.5 px-3 text-slate-700">${e.bookingAmount.toFixed(2)}</td>
                                        <td className="py-3.5 px-3 text-slate-600">{e.commissionPercentage}%</td>
                                        <td className="py-3.5 px-3 font-[700] text-slate-900">${e.vendorAmount.toFixed(2)}</td>
                                        <td className="py-3.5 px-3 text-slate-500">{e.paidAt ?? e.createdAt}</td>
                                        <td className="py-3.5 px-3 text-right">
                                            <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-[600] border ${statusBadge(e.status)}`}>
                                                {e.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="7" className="py-12 text-center text-slate-500 text-[13px]">
                                        No commission records yet. They appear here once one of your bookings is confirmed.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Mobile cards */}
                <div className="md:hidden space-y-3">
                    {currentRows.map((e) => (
                        <div key={e.id} className="rounded-xl p-4 border border-slate-200 bg-slate-50/50 space-y-2">
                            <div className="flex justify-between items-center">
                                <span className="font-[700] text-[#0955AC] text-[14px]">{e.bookingRef}</span>
                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-[600] border ${statusBadge(e.status)}`}>
                                    {e.status}
                                </span>
                            </div>
                            <div className="flex justify-between text-[13px] text-slate-600">
                                <span>Booking amount</span>
                                <span className="font-[600] text-slate-900">${e.bookingAmount.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-[13px] text-slate-600">
                                <span>Your share ({e.commissionPercentage}%)</span>
                                <span className="font-[700] text-slate-900">${e.vendorAmount.toFixed(2)}</span>
                            </div>
                            <div className="text-[11px] text-slate-500">{e.paidAt ?? e.createdAt}</div>
                        </div>
                    ))}
                </div>

                {/* Pagination */}
                {filtered.length > 0 && (
                    <div className="flex flex-col md:flex-row justify-between items-center gap-4 pt-5 mt-4 border-t border-slate-100">
                        <div className="flex items-center gap-2 text-[13px] text-slate-500">
                            <span>Results per page</span>
                            <select
                                className="h-8 px-2 rounded-lg border border-slate-200 bg-white font-[600] text-slate-700"
                                value={itemsPerPage}
                                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                            >
                                {perPageOptions.map((opt) => (
                                    <option key={opt} value={opt}>{opt}</option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                className="size-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-[13px] font-[600]"
                                onClick={() => goToPage(currentPage - 1)}
                                disabled={currentPage === 1}
                            >
                                &lt;
                            </button>
                            <span className="text-[13px] font-[600] text-slate-700">
                                {currentPage} / {totalPages}
                            </span>
                            <button
                                className="size-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-[13px] font-[600]"
                                onClick={() => goToPage(currentPage + 1)}
                                disabled={currentPage === totalPages}
                            >
                                &gt;
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default EarningsContent;

import React, { useState, useMemo, useEffect } from "react";
import { usePage } from "@inertiajs/react";
import {
    Bus,
    Calendar,
    CheckCircle2,
    Clock,
    MapPin,
    Plane,
    Search,
    Ticket,
    Train,
    TrendingUp,
    Users,
    XCircle,
} from "lucide-react";

import CarBookingTableTwo from "../../../../components/vendors/ticketBooking/bookings/CarBookingTableTwo";
import BookingBarChart, { aggregateMonthly } from "./BookingBarChart";

const statusColors = {
    Pending: { bg: "#FEF3C7", text: "#92400E" },
    Confirmed: { bg: "#DBEAFE", text: "#1E40AF" },
    Cancelled: { bg: "#FEE2E2", text: "#991B1B" },
    Completed: { bg: "#DCFCE7", text: "#166534" },
};

const paymentStatusColors = {
    Pending: { color: "#B45309", bg: "#FEF3C7" },
    Paid: { color: "#15803D", bg: "#DCFCE7" },
    Failed: { color: "#B91C1C", bg: "#FEE2E2" },
    Refunded: { color: "#475569", bg: "#F1F5F9" },
};

const cardCls =
    "rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]";

const BookingContent = () => {
    const { initialBookings = [], server_error } = usePage().props;
    const [isMobile, setIsMobile] = useState(false);
    const [bookings, setBookings] = useState(initialBookings);
    const [typeTab, setTypeTab] = useState("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");

    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768);
        checkMobile();
        window.addEventListener("resize", checkMobile);
        return () => window.removeEventListener("resize", checkMobile);
    }, []);

    useEffect(() => {
        setBookings(initialBookings);
    }, [initialBookings]);

    const stats = useMemo(() => {
        const total = bookings.length;
        const upcoming = bookings.filter((b) => b.status === "Pending" || b.status === "Confirmed").length;
        const pending = bookings.filter((b) => b.status === "Pending").length;
        const completed = bookings.filter((b) => b.status === "Completed").length;
        const cancelled = bookings.filter((b) => b.status === "Cancelled").length;
        const passengers = bookings.reduce((s, b) => s + Number(b.passengerCount || b.seats?.length || 1), 0);
        return { total, upcoming, pending, completed, cancelled, passengers };
    }, [bookings]);

    const filteredBookings = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return bookings.filter((b) => {
            const type = String(b.bookingType || b.type || "bus").toLowerCase();
            const matchesTab = typeTab === "all" || type === typeTab;
            const matchesStatus = statusFilter === "All" || String(b.status || "").toLowerCase() === statusFilter.toLowerCase();
            const matchesSearch =
                !q ||
                String(b.clientName || b.customer || "").toLowerCase().includes(q) ||
                String(b.route || "").toLowerCase().includes(q) ||
                String(b.id || "").toLowerCase().includes(q) ||
                String(b.unitName || "").toLowerCase().includes(q);
            return matchesTab && matchesStatus && matchesSearch;
        });
    }, [bookings, typeTab, statusFilter, searchQuery]);

    const monthlyAggregate = useMemo(() => aggregateMonthly(bookings), [bookings]);
    const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    const kpiCards = [
        { label: "Total Tickets Sold", value: stats.total, icon: Ticket, tone: "bg-blue-50 text-[#0955AC]" },
        { label: "Upcoming Bookings", value: stats.upcoming, icon: Calendar, tone: "bg-indigo-50 text-indigo-600" },
        { label: "Pending Bookings", value: stats.pending, icon: Clock, tone: "bg-amber-50 text-amber-600" },
        { label: "Completed Bookings", value: stats.completed, icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-600" },
        { label: "Cancelled Bookings", value: stats.cancelled, icon: XCircle, tone: "bg-rose-50 text-rose-600" },
        { label: "Total Passengers", value: stats.passengers, icon: Users, tone: "bg-sky-50 text-sky-600" },
    ];

    return (
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="figtree text-[24px] sm:text-[28px] font-[700] text-slate-900 tracking-tight">
                        Ticket Bookings
                    </h1>
                    <p className="text-[13px] text-slate-500 mt-0.5">
                        Manage your bus, train and flight bookings and track performance.
                    </p>
                </div>
            </div>

            {server_error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
                    {server_error}
                </div>
            )}

            {/* 6 KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
                {kpiCards.map((c) => {
                    const Icon = c.icon;
                    return (
                        <div key={c.label} className={`${cardCls} p-4 flex items-center justify-between gap-3`}>
                            <div className="min-w-0">
                                <p className="text-[12px] font-[500] text-slate-500 truncate">{c.label}</p>
                                <p className="text-[22px] font-[700] text-slate-900 mt-1 leading-tight">{c.value}</p>
                            </div>
                            <div className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${c.tone}`}>
                                <Icon className="size-4.5" />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Row 2: Overview Chart + Type Distribution + Top Routes */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className={`${cardCls} xl:col-span-5 p-5 flex items-center justify-center overflow-x-auto`}>
                    {isMobile ? (
                        <div className="w-full space-y-2">
                            {monthlyAggregate.length === 0 ? (
                                <p className="text-center text-slate-400 text-[13px] py-8">No booking data yet.</p>
                            ) : (
                                monthlyAggregate.map((item) => (
                                    <div key={item.key} className="bg-slate-50 rounded-xl p-3 flex justify-between items-center text-[13px]">
                                        <span className="font-[600] text-slate-700">{MONTH_NAMES[item.month]} {item.year}</span>
                                        <div className="flex gap-3">
                                            <span className="font-[700] text-[#0955AC]">{item.done} done</span>
                                            <span className="font-[700] text-rose-600">{item.cancelled} cancelled</span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    ) : (
                        <BookingBarChart bookings={bookings} />
                    )}
                </div>

                {/* Ticket Type Distribution */}
                <div className={`${cardCls} xl:col-span-3 p-5 flex flex-col justify-between`}>
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="text-[16px] font-[700] text-slate-900">Ticket Type Distribution</h2>
                    </div>
                    <div className="flex items-center justify-center my-3">
                        <div className="relative size-36 flex items-center justify-center">
                            <svg className="size-full -rotate-90" viewBox="0 0 36 36">
                                <path className="text-slate-100" strokeWidth="3.5" stroke="currentColor" fill="none"
                                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                                <path className="text-[#0955AC]" strokeDasharray="65, 100" strokeWidth="3.5" strokeLinecap="round" stroke="currentColor" fill="none"
                                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                            </svg>
                            <div className="absolute flex flex-col items-center">
                                <span className="text-[22px] font-[700] text-slate-900">{stats.total}</span>
                                <span className="text-[10px] font-[500] text-slate-500">Total Tickets</span>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-2 pt-3 border-t border-slate-100 text-[12px]">
                        <div className="flex justify-between items-center">
                            <span className="flex items-center gap-2 text-slate-600"><Plane className="size-3.5 text-[#0955AC]" /> Flight</span>
                            <span className="font-[600] text-slate-800">35%</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="flex items-center gap-2 text-slate-600"><Train className="size-3.5 text-emerald-600" /> Train</span>
                            <span className="font-[600] text-slate-800">32%</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="flex items-center gap-2 text-slate-600"><Bus className="size-3.5 text-amber-500" /> Bus</span>
                            <span className="font-[600] text-slate-800">33%</span>
                        </div>
                    </div>
                </div>

                {/* Top Routes */}
                <div className={`${cardCls} xl:col-span-4 p-5 flex flex-col justify-between`}>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-[16px] font-[700] text-slate-900 flex items-center gap-2">
                            <TrendingUp className="size-4 text-[#0955AC]" /> Top Routes
                        </h2>
                    </div>
                    <div className="space-y-3 my-auto">
                        {[
                            { route: "Colombo → Kandy", sold: 142, occupancy: 88, color: "#0955AC" },
                            { route: "Colombo → Galle", sold: 128, occupancy: 81, color: "#10B981" },
                            { route: "Kandy → Colombo", sold: 96, occupancy: 74, color: "#3DD0FF" },
                            { route: "Matara → Colombo", sold: 74, occupancy: 68, color: "#6366F1" },
                        ].map((r) => (
                            <div key={r.route} className="space-y-1">
                                <div className="flex justify-between items-center text-[12px]">
                                    <span className="font-[600] text-slate-800 flex items-center gap-1.5">
                                        <MapPin className="size-3.5 text-slate-400" /> {r.route}
                                    </span>
                                    <span className="text-slate-600 font-[600]">{r.sold} sold ({r.occupancy}%)</span>
                                </div>
                                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                    <div className="h-full rounded-full" style={{ width: `${r.occupancy}%`, backgroundColor: r.color }} />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Bookings Table Card */}
            <div className={`${cardCls} p-5 sm:p-6`}>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
                    <div className="flex flex-wrap items-center gap-2">
                        {[
                            { key: "all", label: "All" },
                            { key: "flight", label: "Flight" },
                            { key: "train", label: "Train" },
                            { key: "bus", label: "Bus" },
                        ].map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setTypeTab(tab.key)}
                                className={`px-3.5 py-1.5 rounded-xl text-[12px] font-[600] transition-colors cursor-pointer ${
                                    typeTab === tab.key
                                        ? "bg-[#0955AC] text-white"
                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative flex-1 sm:flex-initial sm:w-64">
                            <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search client, unit, route..."
                                className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30 focus:bg-white"
                            />
                        </div>
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50/70 text-[13px] font-[500] text-slate-700"
                        >
                            <option value="All">All Status</option>
                            <option value="Pending">Pending</option>
                            <option value="Confirmed">Confirmed</option>
                            <option value="Completed">Completed</option>
                            <option value="Cancelled">Cancelled</option>
                        </select>
                    </div>
                </div>

                <CarBookingTableTwo
                    bookings={filteredBookings}
                    setBookings={setBookings}
                    statusColors={statusColors}
                    paymentStatusColors={paymentStatusColors}
                />
            </div>
        </div>
    );
};

export default BookingContent;

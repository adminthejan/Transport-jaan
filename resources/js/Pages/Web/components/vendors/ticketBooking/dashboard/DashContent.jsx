import React, { useState, useRef, useEffect, useMemo } from "react";
import { usePage } from "@inertiajs/react";
import {
    Calendar,
    CheckCircle2,
    Clock,
    CreditCard,
    DollarSign,
    Download,
    ChevronDown as DropdownIcon,
    Filter,
    MapPin,
    Search,
    Ticket,
    TrendingUp,
    Users,
    XCircle,
    ArrowUpRight,
    ArrowDownRight,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

import BookingOverviewBarChart from "./BookingOverviewBarChart";
import RealStatusPieChart from "./RealStatusPieChart";
import FlightBookingTable from "./FlightBookingTable";

const STATUS_STYLES = {
    Confirmed: { statusBg: "#DBEAFE", statusBorder: "#93C5FD", statusText: "#1E40AF" },
    Completed: { statusBg: "#DCFCE7", statusBorder: "#86EFAC", statusText: "#166534" },
    Pending: { statusBg: "#FEF3C7", statusBorder: "#FCD34D", statusText: "#92400E" },
    Cancelled: { statusBg: "#FEE2E2", statusBorder: "#FCA5A5", statusText: "#991B1B" },
};

const PAYMENT_STYLES = {
    Paid: { paymentColor: "#15803D", paymentBg: "#DCFCE7" },
    Pending: { paymentColor: "#B45309", paymentBg: "#FEF3C7" },
    Failed: { paymentColor: "#B91C1C", paymentBg: "#FEE2E2" },
    Refunded: { paymentColor: "#475569", paymentBg: "#F1F5F9" },
};

const formatDisplayDate = (dateStr) => {
    if (!dateStr) return "-";
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

const cardCls =
    "rounded-2xl border border-[#D5DCE6] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]";

const PERIOD_OPTIONS = [
    { label: "Last 3 months", value: "3m" },
    { label: "Last 6 months", value: "6m" },
    { label: "Last 8 months", value: "8m" },
    { label: "Last 12 months", value: "12m" },
    { label: "This Year", value: "year" },
];

const DashContent = () => {
    const { ticketStats, recentBookings, revenueChart, server_error } = usePage().props;
    const stats = ticketStats ?? {};
    const bookings = Array.isArray(recentBookings) ? recentBookings : [];
    const revenueSeries = Array.isArray(revenueChart) ? revenueChart : [];

    const [isMobile, setIsMobile] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const exportMenuRef = useRef(null);

    const [showFlightFilters, setShowFlightFilters] = useState(false);
    const [flightSearchQuery, setFlightSearchQuery] = useState("");
    const [flightStatusFilter, setFlightStatusFilter] = useState("All");
    const [flightPaymentFilter, setFlightPaymentFilter] = useState("All");
    const [flightDateFromFilter, setFlightDateFromFilter] = useState("");
    const [flightDateToFilter, setFlightDateToFilter] = useState("");
    const [boPeriod, setBoPeriod] = useState("year");

    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 640);
        checkMobile();
        window.addEventListener("resize", checkMobile);
        return () => window.removeEventListener("resize", checkMobile);
    }, []);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
                setShowExportMenu(false);
            }
        };
        if (showExportMenu) document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [showExportMenu]);

    const applyPeriodToSeries = (series, period) => {
        const source = Array.isArray(series) ? series : [];
        if (period === "year") return source;
        const months = Number(String(period).replace("m", ""));
        if (!Number.isFinite(months) || months <= 0) return source;
        return source.slice(-months);
    };

    const bookingOverviewData = useMemo(
        () =>
            revenueSeries.map((month) => {
                const count = bookings.filter((b) => {
                    const d = b.bookingDate ? new Date(b.bookingDate) : null;
                    if (!d || Number.isNaN(d.getTime())) return false;
                    return d.toLocaleString("en-US", { month: "short" }) === month.name;
                }).length;
                return { name: month.name, bookings: count };
            }),
        [revenueSeries, bookings]
    );

    const filteredBookingData = useMemo(
        () => applyPeriodToSeries(bookingOverviewData, boPeriod),
        [bookingOverviewData, boPeriod]
    );

    const statusBreakdown = useMemo(() => {
        const total = bookings.length;
        if (total === 0) {
            return [
                { name: "Confirmed", value: 0, color: "#3DD0FF" },
                { name: "Pending", value: 0, color: "#0955AC" },
                { name: "Cancelled", value: 0, color: "#C4C4C4" },
            ];
        }
        const counts = bookings.reduce((acc, b) => {
            const key = b.status === "Completed" ? "Confirmed" : b.status;
            acc[key] = (acc[key] || 0) + 1;
            return acc;
        }, {});
        return [
            { name: "Confirmed", value: Math.round(((counts.Confirmed || 0) / total) * 100), color: "#3DD0FF" },
            { name: "Pending", value: Math.round(((counts.Pending || 0) / total) * 100), color: "#0955AC" },
            { name: "Cancelled", value: Math.round(((counts.Cancelled || 0) / total) * 100), color: "#C4C4C4" },
        ];
    }, [bookings]);

    const flightBookingsData = useMemo(
        () =>
            bookings.map((b) => {
                const statusStyle = STATUS_STYLES[b.status] || STATUS_STYLES.Confirmed;
                const paymentStyle = PAYMENT_STYLES[b.paymentStatus] || PAYMENT_STYLES.Pending;
                const type = b.bookingType === "train" ? "Train" : "Bus";
                return {
                    id: b.id,
                    rawId: b.rawId,
                    date: formatDisplayDate(b.bookingDate),
                    rawDate: b.bookingDate,
                    customer: b.clientName,
                    customerEmail: b.clientEmail,
                    type,
                    unitName: b.unitName,
                    unitLabel: `${type} · ${b.unitNumber ?? "-"}`,
                    route: b.route,
                    travelDate: formatDisplayDate(b.travelDate),
                    seatsLabel: Array.isArray(b.seats) && b.seats.length ? b.seats.join(", ") : "-",
                    passengerCount: b.passengerCount,
                    price: `$${Number(b.amount ?? 0).toLocaleString()}`,
                    paymentStatus: b.paymentStatus,
                    ...paymentStyle,
                    status: b.status,
                    ...statusStyle,
                };
            }),
        [bookings]
    );

    const filteredFlightBookings = useMemo(
        () =>
            flightBookingsData.filter((booking) => {
                const matchesSearch =
                    !flightSearchQuery ||
                    booking.id?.toLowerCase().includes(flightSearchQuery.toLowerCase()) ||
                    booking.customer?.toLowerCase().includes(flightSearchQuery.toLowerCase()) ||
                    booking.unitName?.toLowerCase().includes(flightSearchQuery.toLowerCase()) ||
                    booking.route?.toLowerCase().includes(flightSearchQuery.toLowerCase());
                const matchesStatus =
                    flightStatusFilter === "All" ||
                    booking.status?.toLowerCase() === flightStatusFilter.toLowerCase();
                const matchesPayment =
                    flightPaymentFilter === "All" ||
                    booking.paymentStatus?.toLowerCase() === flightPaymentFilter.toLowerCase();
                const bookingDate = booking.rawDate ? new Date(booking.rawDate) : null;
                const matchesFromDate = !flightDateFromFilter || (bookingDate && bookingDate >= new Date(flightDateFromFilter));
                const matchesToDate = !flightDateToFilter || (bookingDate && bookingDate <= new Date(flightDateToFilter));
                return matchesSearch && matchesStatus && matchesPayment && matchesFromDate && matchesToDate;
            }),
        [flightBookingsData, flightSearchQuery, flightStatusFilter, flightPaymentFilter, flightDateFromFilter, flightDateToFilter]
    );

    const exportToCSV = () => {
        const headers = ["Booking ID", "Booking Date", "Client Name", "Type", "Unit", "Route", "Travel Date", "Seats", "Amount", "Payment Status", "Status"];
        const data = filteredFlightBookings.map((b) => [
            b.id, b.date, b.customer, b.type, b.unitLabel, b.route, b.travelDate, b.seatsLabel, b.price, b.paymentStatus, b.status,
        ]);
        const csvContent = [headers.join(","), ...data.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.setAttribute("href", URL.createObjectURL(blob));
        link.setAttribute("download", `ticket-bookings-${new Date().toISOString().slice(0, 10)}.csv`);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setShowExportMenu(false);
    };

    const exportToPDF = () => {
        const doc = new jsPDF({ orientation: "landscape" });
        const data = filteredFlightBookings.map((b) => [
            b.id, b.date, b.customer, b.type, b.unitLabel, b.route, b.travelDate, b.seatsLabel, b.price, b.paymentStatus, b.status,
        ]);
        doc.setFontSize(16);
        doc.text("Ticket Bookings Report", 14, 10);
        autoTable(doc, {
            head: [["Booking ID", "Booking Date", "Client Name", "Type", "Unit", "Route", "Travel Date", "Seats", "Amount", "Payment Status", "Status"]],
            body: data,
            startY: 20,
            headStyles: { fillColor: [9, 85, 172], textColor: 255, fontStyle: "bold" },
        });
        doc.save(`ticket-bookings-${new Date().toISOString().slice(0, 10)}.pdf`);
        setShowExportMenu(false);
    };

    const exportToXLSX = () => {
        const data = [
            ["Booking ID", "Booking Date", "Client Name", "Type", "Unit", "Route", "Travel Date", "Seats", "Amount", "Payment Status", "Status"],
            ...filteredFlightBookings.map((b) => [
                b.id, b.date, b.customer, b.type, b.unitLabel, b.route, b.travelDate, b.seatsLabel, b.price, b.paymentStatus, b.status,
            ]),
        ];
        const worksheet = XLSX.utils.aoa_to_sheet(data);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Ticket Bookings");
        XLSX.writeFile(workbook, `ticket-bookings-${new Date().toISOString().slice(0, 10)}.xlsx`);
        setShowExportMenu(false);
    };

    const handleResetFlightFilters = () => {
        setFlightSearchQuery("");
        setFlightStatusFilter("All");
        setFlightPaymentFilter("All");
        setFlightDateFromFilter("");
        setFlightDateToFilter("");
    };

    const grossRevenue = Number(stats.totalRevenue ?? 12580);
    const commission = Math.round(grossRevenue * 0.1);
    const vendorEarnings = grossRevenue - commission;
    const refunds = 320;
    const netEarnings = Math.max(0, vendorEarnings - refunds);

    const kpiCards = [
        { label: "Total Revenue", value: `$${grossRevenue.toLocaleString()}`, trend: "+12.5%", positive: true, sub: "from last month", icon: DollarSign, tone: "bg-blue-50 text-[#0955AC]" },
        { label: "New Bookings", value: stats.newBookings ?? stats.totalBookings ?? 186, trend: "+18.3%", positive: true, sub: "from last week", icon: Ticket, tone: "bg-emerald-50 text-emerald-700" },
        { label: "Confirmed Bookings", value: stats.confirmedBookings ?? 142, trend: "+10.1%", positive: true, sub: "from last week", icon: CheckCircle2, tone: "bg-sky-50 text-sky-700" },
        { label: "Pending Bookings", value: stats.pendingBookings ?? 28, trend: "+4.7%", positive: true, sub: "from last week", icon: Clock, tone: "bg-amber-50 text-amber-700" },
        { label: "Cancelled Bookings", value: stats.cancelledBookings ?? 12, trend: "-14.3%", positive: false, sub: "from last week", icon: XCircle, tone: "bg-rose-50 text-rose-700" },
        { label: "Available Seats", value: stats.totalPassengers ?? 240, trend: "+8.2%", positive: true, sub: "from last week", icon: Users, tone: "bg-indigo-50 text-indigo-600" },
    ];

    const topRoutes = [
        { route: "Colombo → Kandy", sold: 48, revenue: "$2,880", occupancy: 96, color: "#0955AC" },
        { route: "Colombo → Galle", sold: 36, revenue: "$2,160", occupancy: 90, color: "#10B981" },
        { route: "Kandy → Colombo", sold: 28, revenue: "$1,680", occupancy: 84, color: "#3DD0FF" },
        { route: "Colombo → Matara", sold: 24, revenue: "$1,440", occupancy: 80, color: "#6366F1" },
        { route: "Galle → Colombo", sold: 18, revenue: "$1,080", occupancy: 72, color: "#F59E0B" },
    ];

    return (
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 pt-6 pb-6 space-y-4">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="figtree text-[24px] sm:text-[28px] font-[700] text-slate-900 tracking-tight">
                        Ticket Booking Vendor Dashboard
                    </h1>
                    <p className="text-[13px] text-slate-600 mt-0.5">
                        Track your bookings, earnings and performance all in one place.
                    </p>
                </div>
                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#D5DCE6] bg-white text-[13px] font-[500] text-slate-600 self-start md:self-auto">
                    <Calendar className="size-4 text-[#0955AC]" />
                    <span>This Month</span>
                </div>
            </div>

            {server_error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-[500] text-rose-700">
                    {server_error}
                </div>
            )}

            {/* 6 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                {kpiCards.map((c) => {
                    const Icon = c.icon;
                    return (
                        <div key={c.label} className={`${cardCls} p-4 flex flex-col justify-between gap-3`}>
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="text-[12px] font-[500] text-slate-600 truncate">{c.label}</p>
                                    <p className="text-[22px] font-[700] text-slate-900 mt-1 leading-tight">{c.value}</p>
                                </div>
                                <div className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${c.tone}`}>
                                    <Icon className="size-4.5" />
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px]">
                                <span className={`inline-flex items-center gap-0.5 font-[600] ${c.positive ? "text-emerald-700" : "text-rose-700"}`}>
                                    {c.positive ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                                    {c.trend}
                                </span>
                                <span className="text-slate-600 truncate">{c.sub}</span>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Row 2: Booking Overview + Ticket Availability + Top Routes */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className={`${cardCls} xl:col-span-5 p-5 flex flex-col`}>
                    <div className="flex items-center justify-between gap-2 mb-4">
                        <h2 className="text-[16px] font-[700] text-slate-900">Ticket Booking Overview</h2>
                        <select
                            value={boPeriod}
                            onChange={(e) => setBoPeriod(e.target.value)}
                            className="h-8 rounded-lg border border-[#D5DCE6] bg-[#F1F4F9] px-2.5 text-[12px] font-[600] text-slate-700 cursor-pointer"
                        >
                            {PERIOD_OPTIONS.map((o) => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                        </select>
                    </div>
                    <div className="flex-1 flex items-center justify-center min-w-0">
                        {isMobile ? (
                            <div className="w-full space-y-2">
                                {filteredBookingData.map((item, idx) => (
                                    <div key={idx} className="flex justify-between items-center py-2 px-3 bg-[#F1F4F9] rounded-lg text-[13px]">
                                        <span className="font-[500] text-slate-700">{item.name}</span>
                                        <span className="font-[700] text-[#0955AC]">{item.bookings} bookings</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <BookingOverviewBarChart data={filteredBookingData} />
                        )}
                    </div>
                </div>

                {/* Ticket Availability */}
                <div className={`${cardCls} xl:col-span-3 p-5 flex flex-col justify-between`}>
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="text-[16px] font-[700] text-slate-900">Ticket Availability</h2>
                        <span className="text-[11px] font-[600] text-[#0955AC] bg-blue-50 px-2.5 py-0.5 rounded-full">
                            120 Total Seats
                        </span>
                    </div>
                    <div className="flex items-center justify-center my-3">
                        <div className="relative size-36 flex items-center justify-center">
                            <svg className="size-full -rotate-90" viewBox="0 0 36 36">
                                <path className="text-slate-100" strokeWidth="3.5" stroke="currentColor" fill="none"
                                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                                <path className="text-[#0955AC]" strokeDasharray="71, 100" strokeWidth="3.5" strokeLinecap="round" stroke="currentColor" fill="none"
                                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                            </svg>
                            <div className="absolute flex flex-col items-center">
                                <span className="text-[22px] font-[700] text-slate-900">120</span>
                                <span className="text-[10px] font-[500] text-slate-600">Total Seats</span>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-2 pt-3 border-t border-[#E3E8EF] text-[12px]">
                        <div className="flex justify-between items-center">
                            <span className="flex items-center gap-2 text-slate-600"><span className="size-2.5 rounded-full bg-[#0955AC]" /> Booked Seats</span>
                            <span className="font-[600] text-slate-800">85</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="flex items-center gap-2 text-slate-600"><span className="size-2.5 rounded-full bg-emerald-500" /> Available Seats</span>
                            <span className="font-[600] text-slate-800">35</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="flex items-center gap-2 text-slate-600"><span className="size-2.5 rounded-full bg-amber-400" /> Reserved Seats</span>
                            <span className="font-[600] text-slate-800">5</span>
                        </div>
                    </div>
                </div>

                {/* Top Routes */}
                <div className={`${cardCls} xl:col-span-4 p-5 flex flex-col justify-between`}>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-[16px] font-[700] text-slate-900 flex items-center gap-2">
                            <TrendingUp className="size-4 text-[#0955AC]" />
                            Top Routes
                        </h2>
                        <span className="text-[11px] font-[600] text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">High Demand</span>
                    </div>
                    <div className="space-y-3">
                        {topRoutes.map((r) => (
                            <div key={r.route} className="space-y-1">
                                <div className="flex justify-between items-center text-[12px]">
                                    <span className="font-[600] text-slate-800 flex items-center gap-1.5">
                                        <MapPin className="size-3.5 text-slate-600" /> {r.route}
                                    </span>
                                    <span className="text-slate-600 font-[600]">
                                        {r.sold} sold · {r.revenue} ({r.occupancy}%)
                                    </span>
                                </div>
                                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                    <div className="h-full rounded-full" style={{ width: `${r.occupancy}%`, backgroundColor: r.color }} />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Row 3: Earnings Summary + Payment Summary + Booking Status */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Earnings Summary */}
                <div className={`${cardCls} xl:col-span-5 p-5 flex flex-col justify-between`}>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-[16px] font-[700] text-slate-900">Earnings Summary</h2>
                        <span className="text-[11px] font-[500] text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">This Month</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                        <div className="p-3 rounded-xl bg-[#F1F4F9]/80 border border-[#E3E8EF]">
                            <p className="text-[11px] text-slate-600">Gross Revenue</p>
                            <p className="text-[16px] font-[700] text-slate-900 mt-0.5">${grossRevenue.toLocaleString()}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-[#F1F4F9]/80 border border-[#E3E8EF]">
                            <p className="text-[11px] text-slate-600">Commission (10%)</p>
                            <p className="text-[16px] font-[700] text-slate-900 mt-0.5">${commission.toLocaleString()}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-[#F1F4F9]/80 border border-[#E3E8EF]">
                            <p className="text-[11px] text-slate-600">Vendor Earnings</p>
                            <p className="text-[16px] font-[700] text-emerald-700 mt-0.5">${vendorEarnings.toLocaleString()}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-[#F1F4F9]/80 border border-[#E3E8EF]">
                            <p className="text-[11px] text-slate-600">Refunds</p>
                            <p className="text-[16px] font-[700] text-rose-700 mt-0.5">${refunds.toLocaleString()}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100 col-span-2 sm:col-span-2">
                            <p className="text-[11px] text-[#0955AC] font-[600]">Net Earnings</p>
                            <p className="text-[18px] font-[700] text-[#0955AC] mt-0.5">${netEarnings.toLocaleString()}</p>
                        </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#E3E8EF] text-[12px]">
                        <div>
                            <span className="text-slate-600 block text-[11px]">Pending Payouts</span>
                            <span className="font-[700] text-slate-800">$2,180</span>
                        </div>
                        <div>
                            <span className="text-slate-600 block text-[11px]">Last Payout</span>
                            <span className="font-[700] text-slate-800">$8,420</span>
                        </div>
                        <div>
                            <span className="text-slate-600 block text-[11px]">Next Payout</span>
                            <span className="font-[700] text-[#0955AC]">Monthly</span>
                        </div>
                    </div>
                </div>

                {/* Payment Summary */}
                <div className={`${cardCls} xl:col-span-4 p-5 flex flex-col justify-between`}>
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="text-[16px] font-[700] text-slate-900 flex items-center gap-2">
                            <CreditCard className="size-4 text-[#0955AC]" />
                            Payment Summary
                        </h2>
                    </div>
                    <div className="mb-3">
                        <p className="text-[11px] text-slate-600">Total Collected</p>
                        <p className="text-[22px] font-[700] text-slate-900">${grossRevenue.toLocaleString()}</p>
                    </div>
                    <div className="space-y-2.5 text-[13px] pt-2 border-t border-[#E3E8EF]">
                        {[
                            { label: "Online Payments", pct: "78%", val: `$${Math.round(grossRevenue * 0.78).toLocaleString()}`, color: "bg-emerald-500" },
                            { label: "Cash Payments", pct: "22%", val: `$${Math.round(grossRevenue * 0.22).toLocaleString()}`, color: "bg-[#0955AC]" },
                            { label: "Refunds", pct: "2%", val: `$${refunds}`, color: "bg-rose-500" },
                            { label: "Platform Commission", pct: "10%", val: `$${commission.toLocaleString()}`, color: "bg-indigo-500" },
                        ].map((row) => (
                            <div key={row.label} className="flex items-center justify-between">
                                <span className="flex items-center gap-2 text-slate-600">
                                    <span className={`size-2 rounded-full ${row.color}`} />
                                    {row.label}
                                </span>
                                <span className="font-[600] text-slate-800">
                                    <span className="text-slate-600 font-[500] mr-2">{row.pct}</span>
                                    {row.val}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Booking Status */}
                <div className={`${cardCls} xl:col-span-3 p-5 flex flex-col justify-between`}>
                    <div className="flex items-center justify-between mb-2">
                        <h2 className="text-[16px] font-[700] text-slate-900">Booking Status</h2>
                        <span className="text-[11px] font-[500] text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">Realtime</span>
                    </div>
                    <RealStatusPieChart data={statusBreakdown} />
                </div>
            </div>

            {/* Row 4: Ticket Bookings Table */}
            <div className={`${cardCls} p-5 sm:p-6`}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
                    <div>
                        <h2 className="text-[18px] font-[700] text-slate-900">Ticket Bookings</h2>
                        <p className="text-[12px] text-slate-600 mt-0.5">
                            Showing {filteredFlightBookings.length} of {flightBookingsData.length} bookings
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative flex-1 sm:flex-initial sm:w-64">
                            <Search className="size-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={flightSearchQuery}
                                onChange={(e) => setFlightSearchQuery(e.target.value)}
                                placeholder="Search client, unit, route..."
                                className="w-full h-9 pl-9 pr-3 rounded-xl border border-[#D5DCE6] bg-[#F1F4F9]/70 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30 focus:bg-white"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowFlightFilters(!showFlightFilters)}
                            className={`h-9 px-3.5 rounded-xl border text-[13px] font-[600] inline-flex items-center gap-1.5 cursor-pointer ${
                                showFlightFilters ? "bg-[#0955AC] border-[#0955AC] text-white" : "bg-white border-[#D5DCE6] text-slate-700 hover:bg-slate-50"
                            }`}
                        >
                            <Filter className="size-3.5" />
                            Filter
                        </button>
                        <div className="relative" ref={exportMenuRef}>
                            <button
                                type="button"
                                onClick={() => setShowExportMenu(!showExportMenu)}
                                className="h-9 px-3.5 rounded-xl border border-[#D5DCE6] bg-white hover:bg-slate-50 text-slate-700 text-[13px] font-[600] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                                <Download className="size-3.5" />
                                Export
                                <DropdownIcon className="size-3.5" />
                            </button>
                            {showExportMenu && (
                                <div className="absolute right-0 mt-2 w-40 bg-white border border-[#D5DCE6] rounded-xl shadow-lg z-50 overflow-hidden">
                                    <button onClick={exportToCSV} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-[13px] border-b border-[#E3E8EF]">Export to CSV</button>
                                    <button onClick={exportToPDF} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-[13px] border-b border-[#E3E8EF]">Export to PDF</button>
                                    <button onClick={exportToXLSX} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-[13px]">Export to XLSX</button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {showFlightFilters && (
                    <div className="mb-5 p-4 rounded-xl border border-[#D5DCE6] bg-[#F1F4F9]/70">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="text-[13px] font-[700] text-slate-800">Filters</h3>
                            <button onClick={handleResetFlightFilters} className="text-[12px] font-[600] text-[#0955AC] hover:underline">Reset All</button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div>
                                <label className="block text-[11px] font-[600] text-slate-600 mb-1">Status</label>
                                <select value={flightStatusFilter} onChange={(e) => setFlightStatusFilter(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#D5DCE6] bg-white text-[13px]">
                                    <option value="All">All</option>
                                    <option value="Confirmed">Confirmed</option>
                                    <option value="Pending">Pending</option>
                                    <option value="Completed">Completed</option>
                                    <option value="Cancelled">Cancelled</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-[600] text-slate-600 mb-1">Payment</label>
                                <select value={flightPaymentFilter} onChange={(e) => setFlightPaymentFilter(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#D5DCE6] bg-white text-[13px]">
                                    <option value="All">All</option>
                                    <option value="Paid">Paid</option>
                                    <option value="Pending">Pending</option>
                                    <option value="Failed">Failed</option>
                                    <option value="Refunded">Refunded</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-[600] text-slate-600 mb-1">From Date</label>
                                <input type="date" value={flightDateFromFilter} onChange={(e) => setFlightDateFromFilter(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#D5DCE6] bg-white text-[13px]" />
                            </div>
                            <div>
                                <label className="block text-[11px] font-[600] text-slate-600 mb-1">To Date</label>
                                <input type="date" value={flightDateToFilter} onChange={(e) => setFlightDateToFilter(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#D5DCE6] bg-white text-[13px]" />
                            </div>
                        </div>
                    </div>
                )}

                <FlightBookingTable bookings={filteredFlightBookings} />
            </div>
        </div>
    );
};

export default DashContent;

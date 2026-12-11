import React, { useEffect, useMemo, useState } from "react";
import {
    Calendar,
    Car,
    CheckCircle2,
    Clock,
    Download,
    Filter,
    FileText,
    KeyRound,
    Plus,
    RotateCcw,
    Search,
    X,
    XCircle,
    ChevronDown as DropdownIcon,
} from "lucide-react";
import { Link } from "@inertiajs/react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

import BookingBarChart from "./BookingBarChart";
import CarBookingTableTwo from "./CarBookingTableTwo";

const paymentStatusColors = {
    Paid: { color: "#15803D", bg: "#DCFCE7" },
    Pending: { color: "#B45309", bg: "#FEF3C7" },
};

const statusColors = {
    Pending: { bg: "#FEF3C7", text: "#92400E" },
    Confirmed: { bg: "#DBEAFE", text: "#1E40AF" },
    Ongoing: { bg: "#E0E7FF", text: "#3730A3" },
    Completed: { bg: "#DCFCE7", text: "#166534" },
    Returned: { bg: "#DCFCE7", text: "#166534" },
    Cancelled: { bg: "#FEE2E2", text: "#991B1B" },
};

const decorateBooking = (b) => ({
    ...b,
    paymentStatusColor: paymentStatusColors[b.paymentStatus]?.color ?? "#475569",
    paymentStatusBg: paymentStatusColors[b.paymentStatus]?.bg ?? "#F1F5F9",
    statusBg: statusColors[b.status]?.bg ?? "#FEF3C7",
    statusText: statusColors[b.status]?.text ?? "#92400E",
});

const cardCls =
    "rounded-2xl border border-[#D5DCE6] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]";

const BookingContent = ({
    initialBookings = [],
    bookingData = [],
    vendorUser = { name: "Service Provider", role: "Service Provider" },
    unreadNotifications = 0,
    drivers = [],
}) => {
    const [bookings, setBookings] = useState(() => (initialBookings || []).map(decorateBooking));
    const [isMobile, setIsMobile] = useState(false);

    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [paymentStatusFilter, setPaymentStatusFilter] = useState("All");
    const [dateFromFilter, setDateFromFilter] = useState("");
    const [dateToFilter, setDateToFilter] = useState("");
    const [showFilters, setShowFilters] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);

    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768);
        checkMobile();
        window.addEventListener("resize", checkMobile);
        return () => window.removeEventListener("resize", checkMobile);
    }, []);

    useEffect(() => {
        setBookings((initialBookings || []).map(decorateBooking));
    }, [initialBookings]);

    const kpis = useMemo(() => {
        const today = new Date();
        const parse = (s) => (s ? new Date(s) : null);

        const total = bookings.length;
        const upcoming = bookings.filter((b) => {
            const sd = parse(b.startDate);
            return (sd && sd > today && b.status !== "Cancelled") || b.status === "Confirmed";
        }).length;
        const pending = bookings.filter((b) => b.status === "Pending" || b.paymentStatus === "Pending").length;
        const ongoing = bookings.filter((b) => b.status === "Ongoing").length;
        const completed = bookings.filter((b) => b.status === "Returned" || b.status === "Completed").length;
        const cancelled = bookings.filter((b) => b.status === "Cancelled").length;

        return { total, upcoming, pending, ongoing, completed, cancelled };
    }, [bookings]);

    const filteredBookings = useMemo(() => {
        let filtered = bookings;
        if (statusFilter !== "All") {
            filtered = filtered.filter((b) => b.status === statusFilter);
        }
        if (paymentStatusFilter !== "All") {
            filtered = filtered.filter((b) => b.paymentStatus === paymentStatusFilter);
        }
        if (dateFromFilter) {
            const fromDate = new Date(dateFromFilter);
            filtered = filtered.filter((b) => new Date(b.startDate) >= fromDate);
        }
        if (dateToFilter) {
            const toDate = new Date(dateToFilter);
            toDate.setHours(23, 59, 59, 999);
            filtered = filtered.filter((b) => new Date(b.startDate) <= toDate);
        }
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(
                (b) =>
                    b.customerName?.toLowerCase().includes(query) ||
                    b.vehicleName?.toLowerCase().includes(query) ||
                    b.bookingRef?.toLowerCase().includes(query) ||
                    b.email?.toLowerCase().includes(query) ||
                    b.phone?.includes(query)
            );
        }
        return filtered;
    }, [bookings, statusFilter, paymentStatusFilter, dateFromFilter, dateToFilter, searchQuery]);

    const exportToCSV = () => {
        if (filteredBookings.length === 0) return alert("No bookings to export");
        const headers = ["Booking Ref", "Customer", "Vehicle", "Start Date", "End Date", "Status", "Payment Status", "Total Price"];
        const data = filteredBookings.map((b) => [
            b.bookingRef || "", b.customerName || "", b.vehicleName || "",
            b.startDate || "", b.endDate || "", b.status || "", b.paymentStatus || "", b.totalPrice || "",
        ]);
        const csvContent = [headers.join(","), ...data.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.setAttribute("href", URL.createObjectURL(blob));
        link.setAttribute("download", `car-bookings-${new Date().toISOString().slice(0, 10)}.csv`);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setShowExportMenu(false);
    };

    const exportToPDF = () => {
        if (filteredBookings.length === 0) return alert("No bookings to export");
        const doc = new jsPDF();
        const data = filteredBookings.map((b) => [
            b.bookingRef || "", b.customerName || "", b.vehicleName || "",
            b.startDate || "", b.endDate || "", b.status || "", b.paymentStatus || "", b.totalPrice || "",
        ]);
        doc.setFontSize(16);
        doc.text("Car Bookings Report", 14, 10);
        doc.setFontSize(10);
        doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 18);
        autoTable(doc, {
            head: [["Booking Ref", "Customer", "Vehicle", "Start Date", "End Date", "Status", "Payment Status", "Total Price"]],
            body: data,
            startY: 25,
            margin: { top: 20, right: 10, bottom: 10, left: 10 },
            headStyles: { fillColor: [9, 85, 172], textColor: 255, fontStyle: "bold" },
            alternateRowStyles: { fillColor: [230, 240, 250] },
        });
        doc.save(`car-bookings-${new Date().toISOString().slice(0, 10)}.pdf`);
        setShowExportMenu(false);
    };

    const exportToXLSX = () => {
        try {
            if (filteredBookings.length === 0) return alert("No bookings to export");
            const data = [
                ["Booking Ref", "Customer", "Vehicle", "Start Date", "End Date", "Status", "Payment Status", "Total Price"],
                ...filteredBookings.map((b) => [
                    b.bookingRef || "", b.customerName || "", b.vehicleName || "",
                    b.startDate || "", b.endDate || "", b.status || "", b.paymentStatus || "", b.totalPrice || "",
                ]),
            ];
            const worksheet = XLSX.utils.aoa_to_sheet(data);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "Car Bookings");
            XLSX.writeFile(workbook, `car-bookings-${new Date().toISOString().slice(0, 10)}.xlsx`);
        } catch (error) {
            console.error("Error exporting to XLSX:", error);
            alert("Error exporting to XLSX. Please try again.");
        }
        setShowExportMenu(false);
    };

    const handleResetFilters = () => {
        setSearchQuery("");
        setStatusFilter("All");
        setPaymentStatusFilter("All");
        setDateFromFilter("");
        setDateToFilter("");
    };

    const statCards = [
        { label: "Total Bookings", value: kpis.total, sub: "from last 30 days", icon: FileText, tone: "bg-blue-50 text-[#0955AC]" },
        { label: "Upcoming", value: kpis.upcoming, sub: "from last 30 days", icon: Calendar, tone: "bg-indigo-50 text-indigo-600" },
        { label: "Pending Confirmation", value: kpis.pending, sub: "from last 30 days", icon: Clock, tone: "bg-amber-50 text-amber-700" },
        { label: "Ongoing Rentals", value: kpis.ongoing, sub: "from last 30 days", icon: Car, tone: "bg-sky-50 text-sky-700" },
        { label: "Completed", value: kpis.completed, sub: "from last 30 days", icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
        { label: "Cancelled", value: kpis.cancelled, sub: "from last 30 days", icon: XCircle, tone: "bg-rose-50 text-rose-700" },
    ];

    const lifecycleSteps = [
        { label: "New Booking", icon: FileText, tone: "bg-blue-50 text-[#0955AC] border-blue-200" },
        { label: "Pending", icon: Clock, tone: "bg-amber-50 text-amber-700 border-amber-200" },
        { label: "Confirmed", icon: CheckCircle2, tone: "bg-sky-50 text-sky-700 border-sky-200" },
        { label: "Handed Over", icon: KeyRound, tone: "bg-indigo-50 text-indigo-600 border-indigo-200" },
        { label: "Ongoing Rental", icon: Car, tone: "bg-violet-50 text-violet-600 border-violet-200" },
        { label: "Returned", icon: RotateCcw, tone: "bg-teal-50 text-teal-700 border-teal-200" },
        { label: "Completed", icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    ];

    return (
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="figtree text-[24px] sm:text-[28px] font-[700] text-slate-900 tracking-tight">
                        Vehicle Rental Bookings
                    </h1>
                    <p className="text-[13px] text-slate-600 mt-0.5">
                        Manage your vehicle bookings and track status in real-time.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setShowExportMenu(!showExportMenu)}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#D5DCE6] bg-white hover:bg-slate-50 text-slate-700 text-[13px] font-[600] cursor-pointer"
                        >
                            <Download className="size-4" />
                            Export
                            <DropdownIcon className="size-3.5" />
                        </button>
                        {showExportMenu && (
                            <div className="absolute right-0 mt-2 w-40 bg-white border border-[#D5DCE6] rounded-xl shadow-lg z-50 overflow-hidden">
                                <button onClick={exportToCSV} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-[13px] font-[500] border-b border-[#E3E8EF]">
                                    Export to CSV
                                </button>
                                <button onClick={exportToPDF} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-[13px] font-[500] border-b border-[#E3E8EF]">
                                    Export to PDF
                                </button>
                                <button onClick={exportToXLSX} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-[13px] font-[500]">
                                    Export to XLSX
                                </button>
                            </div>
                        )}
                    </div>
                    <Link
                        href={route("vendors.units")}
                        className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#0955AC] hover:bg-[#074288] text-white text-[13px] font-[600] shadow-sm transition-colors"
                    >
                        <Plus className="size-4" />
                        Manage Fleet
                    </Link>
                </div>
            </div>

            {/* 6 KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
                {statCards.map((c) => {
                    const Icon = c.icon;
                    return (
                        <div key={c.label} className={`${cardCls} p-4 flex items-center justify-between gap-3`}>
                            <div className="min-w-0">
                                <p className="text-[12px] font-[500] text-slate-600 truncate">{c.label}</p>
                                <p className="text-[22px] font-[700] text-slate-900 mt-1 leading-tight">{c.value}</p>
                                <p className="text-[10px] text-slate-600 mt-1 truncate">{c.sub}</p>
                            </div>
                            <div className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${c.tone}`}>
                                <Icon className="size-4.5" />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Monthly Booking Overview + Booking Status Stepper */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className={`${cardCls} xl:col-span-6 p-5 flex flex-col justify-center overflow-x-auto`}>
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="text-[16px] font-[700] text-slate-900">Monthly Booking Overview</h2>
                    </div>
                    {isMobile ? (
                        <div className="flex flex-col gap-2">
                            {(Array.isArray(bookingData) ? bookingData : []).map((item, idx) => (
                                <div key={idx} className="bg-[#F1F4F9] rounded-xl p-3 flex justify-between items-center text-[13px]">
                                    <span className="font-[600] text-slate-700">{item.name}</span>
                                    <div className="flex gap-3">
                                        <span className="font-[700] text-[#0955AC]">{item.done} done</span>
                                        <span className="font-[700] text-rose-700">{item.cancelled} cancelled</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <BookingBarChart bookingData={bookingData} />
                    )}
                </div>

                <div className={`${cardCls} xl:col-span-6 p-5 flex flex-col justify-between`}>
                    <div>
                        <h2 className="text-[16px] font-[700] text-slate-900 mb-1">Booking Status Lifecycle</h2>
                        <p className="text-[12px] text-slate-600 mb-5">Standard workflow stages from reservation to vehicle return</p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                            {lifecycleSteps.map((step, i) => {
                                const Icon = step.icon;
                                return (
                                    <div key={i} className="flex flex-col items-center text-center gap-2 p-2.5 rounded-xl bg-[#F1F4F9]/70 border border-[#E3E8EF]">
                                        <div className={`size-9 rounded-full border flex items-center justify-center ${step.tone}`}>
                                            <Icon className="size-4" />
                                        </div>
                                        <span className="text-[11px] font-[600] text-slate-700 leading-tight">{step.label}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    <div className="mt-5 p-3.5 rounded-xl bg-rose-50/70 border border-rose-100 flex items-center gap-3">
                        <XCircle className="size-5 text-rose-700 shrink-0" />
                        <div>
                            <p className="text-[12px] font-[600] text-rose-900">Cancelled / Disputed ({kpis.cancelled})</p>
                            <p className="text-[11px] text-rose-700">Booking cancelled by customer or vendor before or during rental period.</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Bookings Table Card */}
            <div className={`${cardCls} p-5 sm:p-6`}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
                    <div>
                        <h2 className="text-[18px] font-[700] text-slate-900">Car Bookings</h2>
                        <p className="text-[12px] text-slate-600 mt-0.5">
                            Showing {filteredBookings.length} of {bookings.length} bookings
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative flex-1 sm:flex-initial sm:w-64">
                            <Search className="size-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                placeholder="Search booking ID, customer, vehicle..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full h-9 pl-9 pr-3 rounded-xl border border-[#D5DCE6] bg-[#F1F4F9]/70 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30 focus:bg-white"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowFilters(!showFilters)}
                            className={`h-9 px-3.5 rounded-xl border text-[13px] font-[600] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                                showFilters
                                    ? "bg-[#0955AC] border-[#0955AC] text-white"
                                    : "bg-white border-[#D5DCE6] text-slate-700 hover:bg-slate-50"
                            }`}
                        >
                            <Filter className="size-3.5" />
                            Filters
                        </button>
                    </div>
                </div>

                {showFilters && (
                    <div className="mb-5 p-4 rounded-xl border border-[#D5DCE6] bg-[#F1F4F9]/70">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="text-[13px] font-[700] text-slate-800">Filter Bookings</h3>
                            <div className="flex items-center gap-3">
                                <button onClick={handleResetFilters} className="text-[12px] font-[600] text-[#0955AC] hover:underline">
                                    Clear All
                                </button>
                                <button onClick={() => setShowFilters(false)} className="text-slate-600 hover:text-slate-700">
                                    <X className="size-4" />
                                </button>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div>
                                <label className="block text-[11px] font-[600] text-slate-600 mb-1">Status</label>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="w-full h-9 px-3 rounded-lg border border-[#D5DCE6] bg-white text-[13px]"
                                >
                                    <option value="All">All Status</option>
                                    <option value="Pending">Pending</option>
                                    <option value="Confirmed">Confirmed</option>
                                    <option value="Ongoing">Ongoing</option>
                                    <option value="Completed">Completed</option>
                                    <option value="Returned">Returned</option>
                                    <option value="Cancelled">Cancelled</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-[600] text-slate-600 mb-1">Payment</label>
                                <select
                                    value={paymentStatusFilter}
                                    onChange={(e) => setPaymentStatusFilter(e.target.value)}
                                    className="w-full h-9 px-3 rounded-lg border border-[#D5DCE6] bg-white text-[13px]"
                                >
                                    <option value="All">All Payments</option>
                                    <option value="Paid">Paid</option>
                                    <option value="Pending">Pending</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-[600] text-slate-600 mb-1">From Date</label>
                                <input
                                    type="date"
                                    value={dateFromFilter}
                                    onChange={(e) => setDateFromFilter(e.target.value)}
                                    className="w-full h-9 px-3 rounded-lg border border-[#D5DCE6] bg-white text-[13px]"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-[600] text-slate-600 mb-1">To Date</label>
                                <input
                                    type="date"
                                    value={dateToFilter}
                                    onChange={(e) => setDateToFilter(e.target.value)}
                                    className="w-full h-9 px-3 rounded-lg border border-[#D5DCE6] bg-white text-[13px]"
                                />
                            </div>
                        </div>
                    </div>
                )}

                <CarBookingTableTwo
                    bookings={Array.isArray(filteredBookings) ? filteredBookings : []}
                    setBookings={setBookings}
                    statusColors={statusColors}
                    drivers={drivers}
                />
            </div>
        </div>
    );
};

export default BookingContent;

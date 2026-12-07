import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
    Calendar,
    Car,
    CheckCircle2,
    Clock,
    DollarSign,
    Download,
    ChevronDown as DropdownIcon,
    Filter,
    FileWarning,
    Plus,
    Search,
    ShieldAlert,
    TrendingUp,
    UserPlus,
    Wrench,
    ArrowUpRight,
    ArrowDownRight,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { Link } from "@inertiajs/react";

import BookingOverviewBarChart from "./BookingOverviewBarChart";
import EarningSummaryChart from "./EarningSummaryChart";
import CarBookingTable from "./CarBookingTable";
import RecentActivities from "./RecentActivities";

import car1 from "../../../assets/vendors/dashboard/icons/car1.svg";
import car3 from "../../../assets/vendors/dashboard/icons/car3.svg";

const PERIOD_OPTIONS = [
    { value: "3m", label: "Last 3 months" },
    { value: "6m", label: "Last 6 months" },
    { value: "8m", label: "Last 8 months" },
    { value: "12m", label: "Last 12 months" },
    { value: "year", label: "This Year" },
];

const normalizePeriod = (period) => {
    if (period === "month") return "12m";
    if (["3m", "6m", "8m", "12m", "year"].includes(period)) return period;
    return "year";
};

const applyPeriodToSeries = (series, period) => {
    const source = Array.isArray(series) ? series : [];
    if (period === "year") return source;

    const months = Number(String(period).replace("m", ""));
    if (!Number.isFinite(months) || months <= 0) return source;
    return source.slice(-months);
};

const cardCls =
    "rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]";

const DashContent = ({
    cards,
    bookingOverview,
    earningSummary,
    realStatus,
    carTypes,
    bookings,
    bookingsMeta,
    filters,
    vendorUser,
    recentActivities,
    unreadNotifications = 0,
    drivers = [],
}) => {
    const [isMobile, setIsMobile] = useState(() =>
        typeof window !== "undefined" ? window.innerWidth < 640 : false
    );

    const isLicenseExpired = (expiry) => {
        if (!expiry) return false;
        return new Date(expiry) < new Date();
    };

    const expiredDrivers = (drivers ?? []).filter(
        (r) => isLicenseExpired(r.license_expiry) && r.license_review_status !== "pending_review"
    );

    const [showFilters, setShowFilters] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const exportMenuRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
                setShowExportMenu(false);
            }
        };
        if (showExportMenu) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [showExportMenu]);

    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [paymentStatusFilter, setPaymentStatusFilter] = useState("All");
    const [dateFromFilter, setDateFromFilter] = useState("");
    const [dateToFilter, setDateToFilter] = useState("");
    const [boPeriod, setBoPeriod] = useState(normalizePeriod(filters?.bo_period));
    const [esPeriod, setEsPeriod] = useState(normalizePeriod(filters?.es_period));

    useEffect(() => {
        setBoPeriod(normalizePeriod(filters?.bo_period));
        setEsPeriod(normalizePeriod(filters?.es_period));
    }, [filters?.bo_period, filters?.es_period]);

    const normalizedBookings = useMemo(() => {
        if (Array.isArray(bookings)) return bookings;
        if (Array.isArray(bookings?.data)) return bookings.data;
        return [];
    }, [bookings]);

    const parseDateSafe = (value) => {
        if (!value) return null;
        const dateObj = new Date(value);
        if (!Number.isNaN(dateObj.getTime())) return dateObj;

        const normalized = String(value).replace(/,/g, "").trim();
        const retry = new Date(normalized);
        if (!Number.isNaN(retry.getTime())) return retry;

        return null;
    };

    const filteredBookings = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        const fromDate = dateFromFilter ? new Date(`${dateFromFilter}T00:00:00`) : null;
        const toDate = dateToFilter ? new Date(`${dateToFilter}T23:59:59`) : null;

        return normalizedBookings.filter((row) => {
            const rowStatus = String(row?.status ?? "");
            const rowPayment = String(row?.paymentStatus ?? "");
            const rowDate = parseDateSafe(row?.date) || parseDateSafe(row?.startDate);

            const haystack = [
                row?.id,
                row?.customer,
                row?.car,
                row?.plate,
                row?.status,
                row?.paymentStatus,
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            const matchesSearch = !query || haystack.includes(query);
            const matchesStatus = statusFilter === "All" || rowStatus.toLowerCase() === statusFilter.toLowerCase();
            const matchesPayment =
                paymentStatusFilter === "All" ||
                rowPayment.toLowerCase() === paymentStatusFilter.toLowerCase();
            const matchesFrom = !fromDate || (rowDate && rowDate >= fromDate);
            const matchesTo = !toDate || (rowDate && rowDate <= toDate);

            return matchesSearch && matchesStatus && matchesPayment && matchesFrom && matchesTo;
        });
    }, [normalizedBookings, searchQuery, statusFilter, paymentStatusFilter, dateFromFilter, dateToFilter]);

    const bookingOverviewDisplay = useMemo(
        () => applyPeriodToSeries(bookingOverview, boPeriod),
        [bookingOverview, boPeriod]
    );

    const earningSummaryDisplay = useMemo(
        () => applyPeriodToSeries(earningSummary, esPeriod),
        [earningSummary, esPeriod]
    );

    useLayoutEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 640);
        window.addEventListener("resize", checkMobile);
        return () => window.removeEventListener("resize", checkMobile);
    }, []);

    // Derived KPI counts
    const totalVehicles = Number(cards?.totalCars ?? 0);
    const activeRentals = Number(cards?.rentedCars ?? 0);
    const availableVehicles = Math.max(0, totalVehicles - activeRentals);
    const pendingPickups = useMemo(
        () =>
            normalizedBookings.filter((b) =>
                ["pending", "confirmed"].includes(String(b?.status || "").toLowerCase())
            ).length,
        [normalizedBookings]
    );
    const pendingReturns = useMemo(
        () =>
            normalizedBookings.filter((b) =>
                ["ongoing", "active", "in_progress"].includes(String(b?.status || "").toLowerCase())
            ).length,
        [normalizedBookings]
    );

    const upcomingPickups = useMemo(
        () =>
            normalizedBookings
                .filter((b) => !["cancelled", "completed", "returned"].includes(String(b?.status || "").toLowerCase()))
                .slice(0, 5),
        [normalizedBookings]
    );

    const availPct = totalVehicles > 0 ? Math.round((availableVehicles / totalVehicles) * 100) : 0;
    const rentedPct = totalVehicles > 0 ? Math.round((activeRentals / totalVehicles) * 100) : 0;

    const exportToCSV = () => {
        if (!filteredBookings || filteredBookings.length === 0) {
            alert("No bookings to export");
            return;
        }
        const headers = ["Booking Ref", "Booking Date", "Client Name", "Vehicle", "Plate", "Plan", "Start Date", "End Date", "Payment", "Payment Status", "Status"];
        const data = filteredBookings.map((b) => [
            b.id || "", b.date || "", b.customer || "", b.car || "", b.plate || "",
            b.duration || "", b.startDate || "", b.endDate || "", b.price || "",
            b.paymentStatus || "", b.status || "",
        ]);
        const csvContent = [headers.join(","), ...data.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.setAttribute("href", URL.createObjectURL(blob));
        link.setAttribute("download", `vehicle-bookings-${new Date().toISOString().slice(0, 10)}.csv`);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setShowExportMenu(false);
    };

    const exportToPDF = () => {
        if (!filteredBookings || filteredBookings.length === 0) {
            alert("No bookings to export");
            return;
        }
        const doc = new jsPDF({ orientation: "landscape" });
        const data = filteredBookings.map((b) => [
            b.id || "", b.date || "", b.customer || "", b.car || "", b.plate || "",
            b.duration || "", b.startDate || "", b.endDate || "", b.price || "",
            b.paymentStatus || "", b.status || "",
        ]);
        doc.setFontSize(16);
        doc.text("Vehicle Bookings Report", 14, 10);
        doc.setFontSize(10);
        doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 18);
        autoTable(doc, {
            head: [["Booking Ref", "Booking Date", "Client Name", "Vehicle", "Plate", "Plan", "Start Date", "End Date", "Payment", "Pay. Status", "Status"]],
            body: data,
            startY: 25,
            margin: { top: 20, right: 10, bottom: 10, left: 10 },
            headStyles: { fillColor: [9, 85, 172], textColor: 255, fontStyle: "bold" },
            alternateRowStyles: { fillColor: [230, 240, 250] },
        });
        doc.save(`vehicle-bookings-${new Date().toISOString().slice(0, 10)}.pdf`);
        setShowExportMenu(false);
    };

    const exportToXLSX = () => {
        try {
            if (!filteredBookings || filteredBookings.length === 0) {
                alert("No bookings to export");
                return;
            }
            const data = [
                ["Booking Ref", "Booking Date", "Client Name", "Vehicle", "Plate", "Plan", "Start Date", "End Date", "Payment", "Payment Status", "Status"],
                ...filteredBookings.map((b) => [
                    b.id || "", b.date || "", b.customer || "", b.car || "", b.plate || "",
                    b.duration || "", b.startDate || "", b.endDate || "", b.price || "",
                    b.paymentStatus || "", b.status || "",
                ]),
            ];
            const worksheet = XLSX.utils.aoa_to_sheet(data);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "Vehicle Bookings");
            XLSX.writeFile(workbook, `vehicle-bookings-${new Date().toISOString().slice(0, 10)}.xlsx`);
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

    const computedCarTypes = (carTypes ?? []).map((t) => ({
        name: t.name ?? "Unknown",
        percent: Number(t.percent ?? 0),
        img: (t.name || "").toLowerCase().includes("suv") ? car3 : car1,
    }));

    const fmtMoney = (n) =>
        typeof n === "number"
            ? n.toLocaleString(undefined, {
                  style: "currency",
                  currency: "USD",
                  maximumFractionDigits: 0,
              })
            : n;

    const kpiCards = [
        {
            label: "Total Revenue",
            value: fmtMoney(cards?.totalRevenue ?? 0),
            trend: "+12%",
            positive: true,
            sub: "vs. last month",
            icon: DollarSign,
            iconBg: "bg-blue-50 text-[#0955AC]",
        },
        {
            label: "New Bookings",
            value: cards?.newBookings ?? 0,
            trend: "+8%",
            positive: true,
            sub: "vs. last week",
            icon: Calendar,
            iconBg: "bg-indigo-50 text-indigo-600",
        },
        {
            label: "Active Rentals",
            value: activeRentals,
            trend: "+5%",
            positive: true,
            sub: "vs. last week",
            icon: Car,
            iconBg: "bg-emerald-50 text-emerald-600",
        },
        {
            label: "Available Vehicles",
            value: availableVehicles,
            trend: `${availPct}%`,
            positive: true,
            sub: `Total fleet: ${totalVehicles}`,
            icon: CheckCircle2,
            iconBg: "bg-sky-50 text-sky-600",
        },
        {
            label: "Pending Pickups",
            value: pendingPickups,
            trend: "Next 24h",
            positive: true,
            sub: "Scheduled handovers",
            icon: Clock,
            iconBg: "bg-amber-50 text-amber-600",
        },
        {
            label: "Pending Returns",
            value: pendingReturns,
            trend: "Active",
            positive: false,
            sub: "Awaiting return",
            icon: Clock,
            iconBg: "bg-rose-50 text-rose-600",
        },
    ];

    const statusBadge = (status) => {
        const s = String(status || "").toLowerCase();
        if (s === "confirmed" || s === "completed" || s === "returned")
            return "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (s === "ongoing" || s === "active")
            return "bg-blue-50 text-[#0955AC] border-blue-200";
        if (s === "cancelled")
            return "bg-rose-50 text-rose-700 border-rose-200";
        return "bg-amber-50 text-amber-700 border-amber-200";
    };

    return (
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="figtree text-[24px] sm:text-[28px] font-[700] text-slate-900 tracking-tight">
                        Vehicle Rental Dashboard
                    </h1>
                    <p className="text-[13px] text-slate-500 mt-0.5">
                        Manage your fleet, bookings and operations all in one place.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200/80 bg-white text-[13px] font-[500] text-slate-600 shadow-xs">
                        <Calendar className="size-4 text-[#0955AC]" />
                        <span>{new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                    </div>
                    <Link
                        href={route("vendors.bookings")}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0955AC] hover:bg-[#074288] text-white text-[13px] font-[600] shadow-sm transition-colors"
                    >
                        <Plus className="size-4" />
                        New Booking
                    </Link>
                </div>
            </div>

            {/* License Expired Alert */}
            {expiredDrivers.length > 0 && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/90 p-4 flex items-start gap-3">
                    <ShieldAlert className="size-5 text-rose-600 shrink-0 mt-0.5" />
                    <div className="flex-1">
                        <p className="font-[600] text-rose-900 text-[14px]">License Expired — Action Required</p>
                        <p className="text-rose-700 text-[13px] mt-0.5">
                            The following driver(s) have been deactivated due to an expired license. Submit a renewed license document for admin review to reactivate.
                        </p>
                        <ul className="mt-2 space-y-1">
                            {expiredDrivers.map((r) => (
                                <li key={r.id} className="text-rose-700 text-[12px] flex flex-wrap items-center gap-2">
                                    <span className="font-[600]">{r.full_name}</span>
                                    <span>— expired {r.license_expiry}</span>
                                    <Link
                                        href="/vendors/drivers"
                                        className="ml-1 text-[11px] px-2.5 py-0.5 bg-white border border-rose-300 rounded-lg text-rose-700 hover:bg-rose-100 font-[600]"
                                    >
                                        Renew License
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            )}

            {/* Top 6 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                {kpiCards.map((item) => {
                    const Icon = item.icon;
                    return (
                        <div key={item.label} className={`${cardCls} p-4 flex flex-col justify-between gap-3`}>
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="text-[12px] font-[500] text-slate-500 truncate">{item.label}</p>
                                    <p className="text-[22px] font-[700] text-slate-900 mt-1 leading-tight truncate">
                                        {item.value}
                                    </p>
                                </div>
                                <div className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${item.iconBg}`}>
                                    <Icon className="size-4.5" />
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px]">
                                <span
                                    className={`inline-flex items-center gap-0.5 font-[600] ${
                                        item.positive ? "text-emerald-600" : "text-rose-600"
                                    }`}
                                >
                                    {item.positive ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                                    {item.trend}
                                </span>
                                <span className="text-slate-400 truncate">{item.sub}</span>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Row 2: Quick Actions + Upcoming Pickups & Returns + Fleet Availability */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Quick Actions */}
                <div className={`${cardCls} xl:col-span-3 p-5 flex flex-col justify-between`}>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-[16px] font-[700] text-slate-900">Quick Actions</h2>
                        <Link href={route("vendors.units")} className="text-[12px] font-[600] text-[#0955AC] hover:underline">
                            View All
                        </Link>
                    </div>
                    <div className="space-y-2.5">
                        {[
                            { title: "Add Vehicle", desc: "Register a new vehicle to your fleet", href: route("vendors.addUnit"), icon: Car, tone: "bg-blue-50 text-[#0955AC]" },
                            { title: "Create Booking", desc: "Manage or review vehicle rentals", href: route("vendors.bookings"), icon: Calendar, tone: "bg-indigo-50 text-indigo-600" },
                            { title: "Add Driver", desc: "Register a driver for your vehicles", href: route("vendors.drivers"), icon: UserPlus, tone: "bg-emerald-50 text-emerald-600" },
                            { title: "View Calendar", desc: "Check bookings and availability", href: route("vendors.calendar"), icon: Clock, tone: "bg-amber-50 text-amber-600" },
                        ].map((act) => {
                            const Icon = act.icon;
                            return (
                                <Link
                                    key={act.title}
                                    href={act.href}
                                    className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/40 transition-all group"
                                >
                                    <div className={`size-9 rounded-lg flex items-center justify-center shrink-0 ${act.tone}`}>
                                        <Icon className="size-4" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[13px] font-[600] text-slate-800 group-hover:text-[#0955AC] truncate">
                                            {act.title}
                                        </p>
                                        <p className="text-[11px] text-slate-500 truncate">{act.desc}</p>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                </div>

                {/* Upcoming Pickups & Returns */}
                <div className={`${cardCls} xl:col-span-6 p-5 flex flex-col`}>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-[16px] font-[700] text-slate-900">Upcoming Pickups & Returns</h2>
                        <Link href={route("vendors.bookings")} className="text-[12px] font-[600] text-[#0955AC] hover:underline">
                            View All
                        </Link>
                    </div>
                    <div className="overflow-x-auto flex-1">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-slate-100 text-[11px] font-[600] text-slate-500 uppercase tracking-wider">
                                    <th className="py-2.5 pr-3">Booking ID</th>
                                    <th className="py-2.5 px-3">Customer</th>
                                    <th className="py-2.5 px-3">Vehicle</th>
                                    <th className="py-2.5 px-3">Pickup</th>
                                    <th className="py-2.5 px-3">Return</th>
                                    <th className="py-2.5 pl-3 text-right">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-[13px]">
                                {upcomingPickups.length > 0 ? (
                                    upcomingPickups.map((b, idx) => (
                                        <tr key={b.id || idx} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="py-2.5 pr-3 font-[600] text-slate-800 whitespace-nowrap">{b.id}</td>
                                            <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{b.customer || "-"}</td>
                                            <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{b.car || "-"}</td>
                                            <td className="py-2.5 px-3 text-slate-500 text-[12px] whitespace-nowrap">{b.startDate || b.date || "-"}</td>
                                            <td className="py-2.5 px-3 text-slate-500 text-[12px] whitespace-nowrap">{b.endDate || "-"}</td>
                                            <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                                                <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-[600] border ${statusBadge(b.status)}`}>
                                                    {b.status || "Pending"}
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="6" className="py-10 text-center text-slate-400 text-[13px]">
                                            No upcoming pickups or returns scheduled.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Fleet Availability */}
                <div className={`${cardCls} xl:col-span-3 p-5 flex flex-col justify-between`}>
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="text-[16px] font-[700] text-slate-900">Fleet Availability</h2>
                        <Link href={route("vendors.units")} className="text-[12px] font-[600] text-[#0955AC] hover:underline">
                            View All
                        </Link>
                    </div>
                    <div className="flex items-center justify-center my-3">
                        <div className="relative size-36 flex items-center justify-center">
                            <svg className="size-full -rotate-90" viewBox="0 0 36 36">
                                <path
                                    className="text-slate-100"
                                    strokeWidth="3.5"
                                    stroke="currentColor"
                                    fill="none"
                                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                />
                                <path
                                    className="text-[#0955AC]"
                                    strokeDasharray={`${rentedPct}, 100`}
                                    strokeWidth="3.5"
                                    strokeLinecap="round"
                                    stroke="currentColor"
                                    fill="none"
                                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                />
                            </svg>
                            <div className="absolute flex flex-col items-center text-center">
                                <span className="text-[22px] font-[700] text-slate-900">{totalVehicles}</span>
                                <span className="text-[10px] font-[500] text-slate-500">Total Vehicles</span>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-2 pt-3 border-t border-slate-100 text-[12px]">
                        <div className="flex justify-between items-center">
                            <span className="flex items-center gap-2 text-slate-600">
                                <span className="size-2.5 rounded-full bg-emerald-500" /> Available
                            </span>
                            <span className="font-[600] text-slate-800">{availableVehicles} ({availPct}%)</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="flex items-center gap-2 text-slate-600">
                                <span className="size-2.5 rounded-full bg-[#0955AC]" /> Rented
                            </span>
                            <span className="font-[600] text-slate-800">{activeRentals} ({rentedPct}%)</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="flex items-center gap-2 text-slate-600">
                                <span className="size-2.5 rounded-full bg-amber-400" /> Maintenance
                            </span>
                            <span className="font-[600] text-slate-800">0</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Row 3: Booking Overview + Revenue Summary + Maintenance & Document Alerts */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className={`${cardCls} xl:col-span-4 p-5 flex flex-col`}>
                    <div className="flex items-center justify-between gap-2 mb-4">
                        <h2 className="text-[16px] font-[700] text-slate-900">Booking Overview</h2>
                        <select
                            value={boPeriod}
                            onChange={(e) => setBoPeriod(e.target.value)}
                            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[12px] font-[600] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30 cursor-pointer"
                            aria-label="Booking overview period"
                        >
                            {PERIOD_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                        </select>
                    </div>
                    <div className="w-full min-w-0 flex-1 flex items-center justify-center">
                        {isMobile ? (
                            <div className="flex flex-col gap-2 w-full">
                                {bookingOverviewDisplay.map((item, index) => (
                                    <div key={index} className="flex justify-between items-center py-2 px-3 bg-slate-50 rounded-lg text-[13px]">
                                        <span className="font-[500] text-slate-700">{item.name}</span>
                                        <span className="font-[700] text-[#0955AC]">{item.bookings} bookings</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <BookingOverviewBarChart data={bookingOverviewDisplay} />
                        )}
                    </div>
                </div>

                <div className={`${cardCls} xl:col-span-5 p-5 flex flex-col`}>
                    <div className="flex items-center justify-between gap-2 mb-4">
                        <h2 className="text-[16px] font-[700] text-slate-900">Revenue Summary</h2>
                        <select
                            value={esPeriod}
                            onChange={(e) => setEsPeriod(e.target.value)}
                            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[12px] font-[600] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30 cursor-pointer"
                            aria-label="Earning summary period"
                        >
                            {PERIOD_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                        </select>
                    </div>
                    <div className="w-full min-w-0 flex-1 flex items-center justify-center">
                        {isMobile ? (
                            <div className="flex flex-col gap-2 w-full">
                                {earningSummaryDisplay.map((item, index) => (
                                    <div key={index} className="flex justify-between items-center py-2 px-3 bg-slate-50 rounded-lg text-[13px]">
                                        <span className="font-[500] text-slate-700">{item.name}</span>
                                        <span className="font-[700] text-emerald-600">${Number(item.value || 0).toLocaleString()}</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <EarningSummaryChart data={earningSummaryDisplay} />
                        )}
                    </div>
                </div>

                <div className={`${cardCls} xl:col-span-3 p-5 flex flex-col justify-between`}>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-[16px] font-[700] text-slate-900">Maintenance & Alerts</h2>
                        <Link href={route("vendors.units")} className="text-[12px] font-[600] text-[#0955AC] hover:underline">
                            View All
                        </Link>
                    </div>
                    <div className="space-y-3 my-auto">
                        {[
                            { label: "Vehicles Due for Service", desc: "Service due within 7 days (not tracked yet)", count: null, icon: Wrench, tone: "bg-amber-50 text-amber-600", badge: "bg-amber-100 text-amber-800" },
                            { label: "Insurance Expiry", desc: "Insurance expiring within 30 days (not tracked yet)", count: null, icon: ShieldAlert, tone: "bg-blue-50 text-[#0955AC]", badge: "bg-blue-100 text-[#0955AC]" },
                            { label: "Revenue License Expiry", desc: "Expiring within 30 days (not tracked yet)", count: null, icon: FileWarning, tone: "bg-indigo-50 text-indigo-600", badge: "bg-indigo-100 text-indigo-700" },
                            { label: "Driver License Expiry", desc: "Expired driver licenses", count: expiredDrivers.length, icon: ShieldAlert, tone: "bg-rose-50 text-rose-600", badge: "bg-rose-100 text-rose-700" },
                        ].map((alertItem) => {
                            const Icon = alertItem.icon;
                            return (
                                <div key={alertItem.label} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50/70 border border-slate-100">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className={`size-8 rounded-lg flex items-center justify-center shrink-0 ${alertItem.tone}`}>
                                            <Icon className="size-4" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[12px] font-[600] text-slate-800 truncate">{alertItem.label}</p>
                                            <p className="text-[11px] text-slate-500 truncate">{alertItem.desc}</p>
                                        </div>
                                    </div>
                                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-[700] shrink-0 ${alertItem.badge}`}>
                                        {alertItem.count ?? "–"}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Row 4: Top Performing Vehicles + Recent Activity */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className={`${cardCls} xl:col-span-6 p-5 flex flex-col`}>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-[16px] font-[700] text-slate-900 flex items-center gap-2">
                            <TrendingUp className="size-4 text-[#0955AC]" />
                            Top Performing Vehicles
                        </h2>
                        <Link href={route("vendors.units")} className="text-[12px] font-[600] text-[#0955AC] hover:underline">
                            View All
                        </Link>
                    </div>
                    {computedCarTypes.length > 0 ? (
                        <div className="space-y-3">
                            {computedCarTypes.slice(0, 5).map((type, idx) => (
                                <div key={idx} className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-100 bg-slate-50/50">
                                    <img src={type.img} alt={type.name} className="w-16 h-12 object-cover rounded-lg bg-white border border-slate-100" />
                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between text-[13px] font-[600] text-slate-800 mb-1.5">
                                            <span className="truncate">{type.name}</span>
                                            <span className="text-[#0955AC]">{type.percent}%</span>
                                        </div>
                                        <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full transition-all duration-500"
                                                style={{
                                                    width: `${type.percent}%`,
                                                    backgroundColor: type.percent <= 30 ? "#ef4444" : "#0955AC",
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-center text-slate-400 text-[13px] py-10">No vehicle performance data yet.</p>
                    )}
                </div>

                <div className={`${cardCls} xl:col-span-6 p-5 flex flex-col`}>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-[16px] font-[700] text-slate-900">Recent Activity</h2>
                        {unreadNotifications > 0 && (
                            <span className="bg-rose-500 text-white text-[11px] font-[700] px-2.5 py-0.5 rounded-full">
                                {unreadNotifications} new
                            </span>
                        )}
                    </div>
                    <div className="max-h-[300px] overflow-y-auto pr-1">
                        <RecentActivities activities={recentActivities} />
                    </div>
                </div>
            </div>

            {/* Row 5: Car Bookings Table */}
            <div className={`${cardCls} p-5 sm:p-6`}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
                    <div>
                        <h2 className="text-[18px] font-[700] text-slate-900">Car Bookings</h2>
                        <p className="text-[12px] text-slate-500 mt-0.5">
                            Showing {filteredBookings.length} of {normalizedBookings.length} bookings
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative flex-1 sm:flex-initial sm:w-64">
                            <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search client, vehicle, plate..."
                                className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30 focus:bg-white"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowFilters(!showFilters)}
                            className={`h-9 px-3.5 rounded-xl border text-[13px] font-[600] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                                showFilters
                                    ? "bg-[#0955AC] border-[#0955AC] text-white"
                                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                            }`}
                        >
                            <Filter className="size-3.5" />
                            Filter
                        </button>
                        <div className="relative" ref={exportMenuRef}>
                            <button
                                type="button"
                                onClick={() => setShowExportMenu(!showExportMenu)}
                                className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[13px] font-[600] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                                <Download className="size-3.5" />
                                Export
                                <DropdownIcon className="size-3.5" />
                            </button>
                            {showExportMenu && (
                                <div className="absolute right-0 mt-2 w-40 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
                                    <button onClick={exportToCSV} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-[13px] font-[500] border-b border-slate-100">
                                        Export to CSV
                                    </button>
                                    <button onClick={exportToPDF} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-[13px] font-[500] border-b border-slate-100">
                                        Export to PDF
                                    </button>
                                    <button onClick={exportToXLSX} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-[13px] font-[500]">
                                        Export to XLSX
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {showFilters && (
                    <div className="mb-5 p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="text-[13px] font-[700] text-slate-800">Filters</h3>
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="text-[12px] font-[600] text-[#0955AC] hover:underline"
                            >
                                Reset All
                            </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div>
                                <label className="block text-[11px] font-[600] text-slate-600 mb-1">Status</label>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30"
                                >
                                    <option value="All">All Statuses</option>
                                    <option value="Pending">Pending</option>
                                    <option value="Confirmed">Confirmed</option>
                                    <option value="Ongoing">Ongoing</option>
                                    <option value="Completed">Completed</option>
                                    <option value="Cancelled">Cancelled</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-[600] text-slate-600 mb-1">Payment</label>
                                <select
                                    value={paymentStatusFilter}
                                    onChange={(e) => setPaymentStatusFilter(e.target.value)}
                                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30"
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
                                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-[600] text-slate-600 mb-1">To Date</label>
                                <input
                                    type="date"
                                    value={dateToFilter}
                                    onChange={(e) => setDateToFilter(e.target.value)}
                                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30"
                                />
                            </div>
                        </div>
                    </div>
                )}

                <CarBookingTable rows={filteredBookings} />
            </div>
        </div>
    );
};

export default DashContent;

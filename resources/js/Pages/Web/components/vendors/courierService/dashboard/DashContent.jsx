import React, { useMemo, useState } from "react";
import { router, usePage } from "@inertiajs/react";
import {
    AlertTriangle,
    ArrowRight,
    CalendarDays,
    CheckCircle2,
    Clock,
    Download,
    Filter,
    PackageCheck,
    PackageX,
    Search,
    ShieldAlert,
    Tag,
    Timer,
    Truck,
    Users,
} from "lucide-react";


// Pastel KPI cards, same order as the design. Values come from dashboard.metrics.
const KPI_CARDS = [
    { key: "labelCreated", label: "Label Created", icon: Tag, surface: "bg-[#F1EEFF] border-[#E1DAFB]", iconWrap: "bg-[#E4DCFF] text-[#5B3FC4]" },
    { key: "outForDelivery", label: "Out for Delivery", icon: Truck, surface: "bg-[#EEF4FF] border-[#D5E3FB]", iconWrap: "bg-[#D9E6FF] text-[#1D4FD8]" },
    { key: "delivered", label: "Delivered", icon: CheckCircle2, surface: "bg-[#EDFAF2] border-[#CDEFDB]", iconWrap: "bg-[#D2F3E0] text-[#15803D]" },
    { key: "onTime", label: "On Time", icon: Timer, surface: "bg-[#EAF8FD] border-[#CDEBF6]", iconWrap: "bg-[#CFEEF9] text-[#0E7490]" },
    { key: "delayed", label: "Delayed", icon: AlertTriangle, surface: "bg-[#FFF1F1] border-[#FAD4D4]", iconWrap: "bg-[#FDDADA] text-[#B91C1C]" },
    { key: "exceptions", label: "Exceptions", icon: ShieldAlert, surface: "bg-[#FFF4EA] border-[#FBDDBF]", iconWrap: "bg-[#FDE2C4] text-[#C2410C]" },
    { key: "failedDelivery", label: "Failed Delivery", icon: PackageX, surface: "bg-[#FFF1F1] border-[#FAD4D4]", iconWrap: "bg-[#FDDADA] text-[#B91C1C]" },
];

const COMMAND_STYLES = {
    "urgent-total": { icon: AlertTriangle, surface: "bg-[#FFF1F1] border-[#FAD4D4]", iconWrap: "bg-[#FDDADA] text-[#B91C1C]", badge: "bg-[#DC2626]" },
    "exceptions-now": { icon: ShieldAlert, surface: "bg-[#F6F0FF] border-[#E5D9FB]", iconWrap: "bg-[#E7DBFF] text-[#6D28D9]", badge: "bg-[#7C3AED]" },
    "pending-pickups": { icon: PackageCheck, surface: "bg-[#EEF4FF] border-[#D5E3FB]", iconWrap: "bg-[#D9E6FF] text-[#1D4FD8]", badge: "bg-[#2563EB]" },
    "sla-delayed": { icon: Clock, surface: "bg-[#FFF8EC] border-[#FBE7C2]", iconWrap: "bg-[#FFEBC8] text-[#B45309]", badge: "bg-[#D97706]" },
};

const FUNNEL_TONES = [
    "bg-[#EEF4FF] text-[#1E3A8A]",
    "bg-[#EAF8FD] text-[#0E4F66]",
    "bg-[#EDFAF2] text-[#14532D]",
    "bg-[#FFF8EC] text-[#7C4A03]",
    "bg-[#F1EEFF] text-[#3B2A8C]",
    "bg-[#E6F7EC] text-[#14532D]",
    "bg-[#FFF1F1] text-[#7F1D1D]",
    "bg-[#F3F4F6] text-[#374151]",
];

const STAGE_TONES = {
    new_assignments: { header: "bg-[#EEF4FF] text-[#1E3A8A]", border: "border-[#D5E3FB]" },
    ready_for_pickup: { header: "bg-[#FFF8EC] text-[#7C4A03]", border: "border-[#FBE7C2]" },
    picked_up: { header: "bg-[#F1EEFF] text-[#3B2A8C]", border: "border-[#E1DAFB]" },
    in_transit: { header: "bg-[#F1EEFF] text-[#3B2A8C]", border: "border-[#E1DAFB]" },
    out_for_delivery: { header: "bg-[#EEF4FF] text-[#1D4FD8]", border: "border-[#D5E3FB]" },
    exception: { header: "bg-[#FFF1F1] text-[#B91C1C]", border: "border-[#FAD4D4]" },
    delivered: { header: "bg-[#EDFAF2] text-[#15803D]", border: "border-[#CDEFDB]" },
    cancelled: { header: "bg-[#F3F4F6] text-[#4B5563]", border: "border-[#E5E7EB]" },
    default: { header: "bg-[#F3F4F6] text-[#374151]", border: "border-[#E5E7EB]" },
};

const URGENT_STYLES = {
    delayed: { icon: AlertTriangle, iconWrap: "bg-[#FDDADA] text-[#B91C1C]" },
    exception: { icon: ShieldAlert, iconWrap: "bg-[#FDE2C4] text-[#C2410C]" },
    pickup: { icon: Users, iconWrap: "bg-[#E4DCFF] text-[#5B3FC4]" },
};

const onTimePill = (rate) => {
    const value = Number(rate);
    if (value >= 90) return "bg-[#DCFCE7] text-[#166534]";
    if (value >= 80) return "bg-[#FEF3C7] text-[#92400E]";
    return "bg-[#FEE2E2] text-[#991B1B]";
};

const delayPill = (rate) => {
    const value = Number(rate);
    if (value <= 5) return "bg-[#DCFCE7] text-[#166534]";
    if (value <= 15) return "bg-[#FEF3C7] text-[#92400E]";
    return "bg-[#FEE2E2] text-[#991B1B]";
};

const EMPTY_DASHBOARD = {
    metrics: {
        delayed: 0,
        exceptions: 0,
        labelCreated: 0,
        pendingPickups: 0,
        delivered: 0,
        onTime: 0,
        outForDelivery: 0,
        failedDelivery: 0,
    },
    rows: [],
    filters: {
        q: "",
        status: "",
        service: "",
        category: "",
        fromDate: "",
        toDate: "",
        page: 1,
    },
    pagination: {
        page: 1,
        pageSize: 12,
        total: 0,
        totalPages: 1,
    },
    filterOptions: {
        statuses: [],
        services: [],
        categories: [],
    },
    ops: {
        bookingFunnel: [],
        stageBoard: [],
        providerPerformance: [],
        urgentQueue: [],
    },
};

const statusBadgeCls = (status) => {
    switch (status) {
        case "delivered":
            return "bg-[#E8FAEF] text-[#1B6C3A]";
        case "in_transit":
            return "bg-[#EAF1FF] text-[#0F3D8A]";
        case "confirmed":
            return "bg-[#F2EEFF] text-[#3F2472]";
        case "cancelled":
            return "bg-[#FFE9E9] text-[#8A1C1C]";
        default:
            return "bg-[#F3F3F3] text-[#4F4F4F]";
    }
};


const DashContent = ({ mode = "dashboard" }) => {
    const pageProps = usePage().props;
    const dashboard = pageProps.courierDashboard || EMPTY_DASHBOARD;

    const [localFilters, setLocalFilters] = useState({
        q: dashboard.filters.q || "",
        status: dashboard.filters.status || "",
        service: dashboard.filters.service || "",
        category: dashboard.filters.category || "",
        urgentType: dashboard.filters.urgentType || "",
        bookingRange: dashboard.filters.bookingRange || "this_year",
        earningRange: dashboard.filters.earningRange || "last_12_months",
        statusRange: dashboard.filters.statusRange || "this_week",
        fromDate: dashboard.filters.fromDate || "",
        toDate: dashboard.filters.toDate || "",
    });

    const heading = mode === "bookings" ? "Courier Bookings" : "Courier Service Dashboard";

    const bookingFunnel = Array.isArray(dashboard?.ops?.bookingFunnel) ? dashboard.ops.bookingFunnel : [];
    const stageBoard = Array.isArray(dashboard?.ops?.stageBoard) ? dashboard.ops.stageBoard : [];
    const providerPerformance = Array.isArray(dashboard?.ops?.providerPerformance) ? dashboard.ops.providerPerformance : [];
    const urgentQueue = Array.isArray(dashboard?.ops?.urgentQueue) ? dashboard.ops.urgentQueue : [];
    const topRoutes = Array.isArray(dashboard?.ops?.topRoutes) ? dashboard.ops.topRoutes : [];
    const urgentTypes = Array.isArray(dashboard?.filterOptions?.urgentTypes) ? dashboard.filterOptions.urgentTypes : [];

    const commandCenter = useMemo(
        () => [
            {
                key: "urgent-total",
                label: "Urgent Queue",
                value: urgentQueue.length,
                tone: "bg-[#FFE9E9] text-[#8A1C1C]",
                href: route("courierService.dashboard", { ...localFilters, urgentType: "delayed" }),
                cta: "Focus Delayed",
            },
            {
                key: "exceptions-now",
                label: "Exceptions Now",
                value: dashboard.metrics?.exceptions ?? 0,
                tone: "bg-[#FFF2E5] text-[#8A4A00]",
                href: route("courierService.tracking", { exceptionOnly: "1" }),
                cta: "Open Exceptions",
            },
            {
                key: "pending-pickups",
                label: "Pending Pickups",
                value: dashboard.metrics?.pendingPickups ?? 0,
                tone: "bg-[#F2EEFF] text-[#3F2472]",
                href: route("courierService.dashboard", { ...localFilters, urgentType: "pending_pickup" }),
                cta: "Resolve Pickups",
            },
            {
                key: "sla-delayed",
                label: "SLA Delayed",
                value: dashboard.metrics?.delayed ?? 0,
                tone: "bg-[#EAF1FF] text-[#0F3D8A]",
                href: route("courierService.tracking", { sla: "delayed" }),
                cta: "View SLA Risks",
            },
        ],
        [dashboard.metrics, localFilters, urgentQueue.length],
    );

    const baseRoute = mode === "bookings" ? "courierService.bookings" : "courierService.dashboard";

    const submitFilters = (nextPage = 1) => {
        router.get(
            route(baseRoute),
            {
                ...localFilters,
                page: nextPage,
            },
            {
                preserveScroll: true,
                preserveState: true,
                replace: true,
            },
        );
    };

    const applySingleFilter = (key, value) => {
        const next = { ...localFilters, [key]: value };
        setLocalFilters(next);
        router.get(
            route(baseRoute),
            {
                ...next,
                page: 1,
            },
            {
                preserveScroll: true,
                preserveState: true,
                replace: true,
            },
        );
    };

    const reportUrl = useMemo(
        () =>
            route("courierService.dashboard.report", {
                ...dashboard.filters,
                ...localFilters,
                page: 1,
                export: "csv",
            }),
        [dashboard.filters, localFilters],
    );

    return (
        <div className="w-full h-auto px-4 lg:px-6 pt-6 pb-10">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 mb-5">
                <div>
                    <h1 className="figtree text-[30px] lg:text-[34px] font-[700] text-[#0F2A52] leading-tight">{heading}</h1>
                    <p className="text-[14px] text-[#6B7280] mt-1">
                        Real-time overview of your courier operations, shipments and performance.
                    </p>
                    <p className="text-[12px] text-[#9CA3AF] mt-1">
                        Last refreshed: {dashboard.generatedAt || "-"}
                    </p>
                </div>
                <a
                    href={reportUrl}
                    className="inline-flex items-center justify-center gap-2 h-[42px] px-5 rounded-[10px] bg-[#0955AC] hover:bg-[#074688] transition-colors text-white text-[14px] font-[600] shadow-sm"
                >
                    <Download size={16} />
                    Generate Report
                </a>
            </div>

            {/* KPI strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3 mb-5">
                {KPI_CARDS.map((card) => {
                    const Icon = card.icon;
                    return (
                        <div key={card.key} className={`rounded-[14px] border px-3.5 py-3 ${card.surface}`}>
                            <div className="flex items-center gap-2.5">
                                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${card.iconWrap}`}>
                                    <Icon size={18} />
                                </span>
                                <p className="text-[12px] font-[600] leading-tight text-[#374151]">{card.label}</p>
                            </div>
                            <p className="text-[26px] font-[700] leading-none mt-3 text-[#111827]">
                                {dashboard.metrics[card.key] ?? 0}
                            </p>
                        </div>
                    );
                })}
            </div>

            {/* Dispatch Command Center + Booking Funnel */}
            <div className="grid grid-cols-1 xl:grid-cols-[1.05fr_1fr] gap-4 mb-5">
                <div className="bg-white rounded-[14px] border border-[#E5E7EB] shadow-sm p-5">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-[18px] font-[700] text-[#0F2A52]">Dispatch Command Center</h2>
                        <p className="text-[12px] text-[#6B7280] hidden sm:block">Live operations shortcuts for fast triage</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {commandCenter.map((item) => {
                            const style = COMMAND_STYLES[item.key] || COMMAND_STYLES["urgent-total"];
                            const Icon = style.icon;
                            return (
                                <a
                                    key={item.key}
                                    href={item.href}
                                    className={`group flex items-center gap-3 rounded-[12px] border px-3.5 py-3 transition-shadow hover:shadow-md ${style.surface}`}
                                >
                                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${style.iconWrap}`}>
                                        <Icon size={18} />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center gap-2">
                                            <span className="text-[13px] font-[700] text-[#111827] truncate">{item.label}</span>
                                            <span className={`inline-flex min-w-[22px] justify-center rounded-full px-1.5 text-[11px] font-[700] text-white ${style.badge}`}>
                                                {item.value}
                                            </span>
                                        </span>
                                        <span className="mt-0.5 flex items-center gap-1 text-[12px] text-[#4B5563]">
                                            {item.cta}
                                            <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
                                        </span>
                                    </span>
                                </a>
                            );
                        })}
                    </div>
                </div>

                <div className="bg-white rounded-[14px] border border-[#E5E7EB] shadow-sm p-5">
                    <h2 className="text-[18px] font-[700] text-[#0F2A52] mb-4">Booking Funnel</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {bookingFunnel.length > 0 ? bookingFunnel.map((item, index) => (
                            <div
                                key={item.status}
                                className={`rounded-[10px] px-3 py-2.5 ${FUNNEL_TONES[index % FUNNEL_TONES.length]}`}
                            >
                                <p className="text-[11px] font-[600] leading-tight">{item.label}</p>
                                <p className="text-[22px] font-[700] leading-none mt-1.5">{item.count}</p>
                            </div>
                        )) : (
                            <p className="col-span-full text-[13px] text-[#6B7280]">No booking funnel data yet.</p>
                        )}
                    </div>
                </div>
            </div>

            {/* Shipment Stage Board + Urgent Action Queue */}
            <div className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-4 mb-5">
                <div className="bg-white rounded-[14px] border border-[#E5E7EB] shadow-sm p-5">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-[18px] font-[700] text-[#0F2A52]">Shipment Stage Board</h2>
                        <a href={route("courierService.units")} className="inline-flex items-center gap-1 text-[12px] font-[600] text-[#0955AC]">
                            View All Shipments <ArrowRight size={12} />
                        </a>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {stageBoard.length > 0 ? stageBoard.map((item) => {
                            const tone = STAGE_TONES[item.stage] || STAGE_TONES.default;
                            return (
                                <div key={item.stage} className={`rounded-[12px] border overflow-hidden ${tone.border}`}>
                                    <div className={`flex items-center justify-between px-3 py-2 ${tone.header}`}>
                                        <p className="text-[12px] font-[700] truncate">{item.label}</p>
                                        <span className="text-[13px] font-[700]">{item.count}</span>
                                    </div>
                                    <a
                                        href={route("courierService.units", { stage: item.stage })}
                                        className="block px-3 py-3 text-[12px] font-[600] text-[#0955AC] bg-white hover:bg-[#F8FAFF]"
                                    >
                                        View all ({item.count})
                                    </a>
                                </div>
                            );
                        }) : (
                            <p className="col-span-full text-[13px] text-[#6B7280]">No shipments in any stage yet.</p>
                        )}
                    </div>
                </div>

                <div className="bg-white rounded-[14px] border border-[#E5E7EB] shadow-sm p-5">
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="text-[18px] font-[700] text-[#0F2A52]">Urgent Action Queue</h2>
                        <a href={route("courierService.tracking")} className="inline-flex items-center gap-1 text-[12px] font-[600] text-[#0955AC]">
                            View All <ArrowRight size={12} />
                        </a>
                    </div>
                    <div className="divide-y divide-[#F1F5F9] max-h-[310px] overflow-y-auto pr-1">
                        {urgentQueue.length > 0 ? urgentQueue.map((item) => {
                            const kind = item.hasException ? "exception" : item.pendingPickup ? "pickup" : "delayed";
                            const style = URGENT_STYLES[kind];
                            const Icon = style.icon;
                            return (
                                <div key={item.id} className="flex items-center gap-3 py-2.5">
                                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${style.iconWrap}`}>
                                        <Icon size={15} />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[13px] font-[600] text-[#111827] truncate">{item.statusLabel}</p>
                                        <p className="text-[11px] text-[#6B7280] truncate">{item.bookingNumber} • {item.trackingNumber}</p>
                                    </div>
                                    <div className="flex shrink-0 flex-col items-end gap-0.5 text-[11px] font-[600]">
                                        <a href={route("courierService.tracking", { q: item.trackingNumber })} className="text-[#0955AC] hover:underline">
                                            Tracking
                                        </a>
                                        <a href={route("courierService.units", { q: item.trackingNumber })} className="text-[#374151] hover:underline">
                                            Shipments
                                        </a>
                                    </div>
                                </div>
                            );
                        }) : (
                            <p className="py-4 text-[13px] text-[#6B7280]">No urgent actions right now.</p>
                        )}
                    </div>
                </div>
            </div>

            {/* Provider Performance + Route Performance */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mb-5">
                <div className="bg-white rounded-[14px] border border-[#E5E7EB] shadow-sm p-5">
                    <h2 className="text-[18px] font-[700] text-[#0F2A52] mb-3">Provider Performance</h2>
                    <div className="overflow-x-auto">
                        <table className="min-w-full text-left text-[13px]">
                            <thead>
                                <tr className="text-[11px] uppercase tracking-wide text-[#6B7280] border-b border-[#E5E7EB]">
                                    <th className="px-3 py-2 font-[600]">Provider</th>
                                    <th className="px-3 py-2 font-[600]">Total</th>
                                    <th className="px-3 py-2 font-[600]">Delayed</th>
                                    <th className="px-3 py-2 font-[600]">Exceptions</th>
                                    <th className="px-3 py-2 font-[600]">On-Time %</th>
                                </tr>
                            </thead>
                            <tbody>
                                {providerPerformance.length > 0 ? providerPerformance.map((item) => (
                                    <tr key={item.provider} className="border-b border-[#F1F5F9] last:border-0">
                                        <td className="px-3 py-2.5">
                                            <span className="flex items-center gap-2.5">
                                                <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#EAF1FF] text-[11px] font-[700] text-[#0955AC]">
                                                    {String(item.provider || "?").charAt(0).toUpperCase()}
                                                </span>
                                                <span className="font-[600] text-[#111827]">{item.provider}</span>
                                            </span>
                                        </td>
                                        <td className="px-3 py-2.5">{item.total}</td>
                                        <td className="px-3 py-2.5">{item.delayed}</td>
                                        <td className="px-3 py-2.5">{item.exceptions}</td>
                                        <td className="px-3 py-2.5">
                                            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-[700] ${onTimePill(item.onTimeRate)}`}>
                                                {item.onTimeRate}%
                                            </span>
                                        </td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan={5} className="px-3 py-6 text-center text-[#6B7280]">No provider performance records.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="bg-white rounded-[14px] border border-[#E5E7EB] shadow-sm p-5">
                    <h2 className="text-[18px] font-[700] text-[#0F2A52] mb-3">Route Performance</h2>
                    <div className="overflow-x-auto">
                        <table className="min-w-full text-left text-[13px]">
                            <thead>
                                <tr className="text-[11px] uppercase tracking-wide text-[#6B7280] border-b border-[#E5E7EB]">
                                    <th className="px-3 py-2 font-[600]">Route</th>
                                    <th className="px-3 py-2 font-[600]">Shipments</th>
                                    <th className="px-3 py-2 font-[600]">Delayed</th>
                                    <th className="px-3 py-2 font-[600]">Delay Rate</th>
                                </tr>
                            </thead>
                            <tbody>
                                {topRoutes.length > 0 ? topRoutes.map((item) => (
                                    <tr key={item.route} className="border-b border-[#F1F5F9] last:border-0">
                                        <td className="px-3 py-2.5 font-[600] text-[#111827]">{item.route}</td>
                                        <td className="px-3 py-2.5">{item.total}</td>
                                        <td className="px-3 py-2.5">{item.delayed}</td>
                                        <td className="px-3 py-2.5">
                                            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-[700] ${delayPill(item.delayRate)}`}>
                                                {item.delayRate}%
                                            </span>
                                        </td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan={4} className="px-3 py-6 text-center text-[#6B7280]">No route insights available.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-[14px] border border-[#E5E7EB] shadow-sm p-4 lg:p-6">
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 mb-4">
                    <h2 className="text-[22px] font-[700] text-[#111827]">All Bookings</h2>
                    <div className="flex flex-col sm:flex-row gap-2">
                        <div className="h-[38px] min-w-[280px] bg-[#F3F4F6] rounded-[8px] px-3 flex items-center gap-2">
                            <Search size={16} className="text-[#6B7280]" />
                            <input
                                type="text"
                                value={localFilters.q}
                                onChange={(e) => setLocalFilters((prev) => ({ ...prev, q: e.target.value }))}
                                placeholder="Search Booking No. or Tracking No."
                                className="w-full bg-transparent border-none focus:ring-0 outline-none text-[14px]"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={() => submitFilters(1)}
                            className="h-[38px] px-4 rounded-[8px] bg-[#0955AC] text-white text-[14px] font-[600]"
                        >
                            Search
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-2 mb-4">
                    <select
                        value={localFilters.status}
                        onChange={(e) => setLocalFilters((prev) => ({ ...prev, status: e.target.value }))}
                        className="h-[38px] rounded-[8px] border border-[#E5E7EB] px-3 text-[14px]"
                    >
                        <option value="">All Statuses</option>
                        {dashboard.filterOptions.statuses.map((item) => (
                            <option key={item.value} value={item.value}>
                                {item.label}
                            </option>
                        ))}
                    </select>

                    <select
                        value={localFilters.service}
                        onChange={(e) => setLocalFilters((prev) => ({ ...prev, service: e.target.value }))}
                        className="h-[38px] rounded-[8px] border border-[#E5E7EB] px-3 text-[14px]"
                    >
                        <option value="">All Services</option>
                        {dashboard.filterOptions.services.map((service) => (
                            <option key={service} value={service}>
                                {service}
                            </option>
                        ))}
                    </select>

                    <select
                        value={localFilters.category}
                        onChange={(e) => setLocalFilters((prev) => ({ ...prev, category: e.target.value }))}
                        className="h-[38px] rounded-[8px] border border-[#E5E7EB] px-3 text-[14px]"
                    >
                        <option value="">All Categories</option>
                        {dashboard.filterOptions.categories.map((category) => (
                            <option key={category.value} value={category.value}>
                                {category.label}
                            </option>
                        ))}
                    </select>

                    <select
                        value={localFilters.urgentType}
                        onChange={(e) => setLocalFilters((prev) => ({ ...prev, urgentType: e.target.value }))}
                        className="h-[38px] rounded-[8px] border border-[#E5E7EB] px-3 text-[14px]"
                    >
                        {urgentTypes.map((item) => (
                            <option key={item.value || "all-priority"} value={item.value}>
                                {item.label}
                            </option>
                        ))}
                    </select>

                    <div className="h-[38px] rounded-[8px] border border-[#E5E7EB] px-3 text-[14px] flex items-center gap-2">
                        <CalendarDays size={14} className="text-[#6B7280]" />
                        <input
                            type="date"
                            value={localFilters.fromDate}
                            onChange={(e) => setLocalFilters((prev) => ({ ...prev, fromDate: e.target.value }))}
                            className="w-full border-none focus:ring-0 outline-none"
                        />
                    </div>

                    <div className="h-[38px] rounded-[8px] border border-[#E5E7EB] px-3 text-[14px] flex items-center gap-2">
                        <CalendarDays size={14} className="text-[#6B7280]" />
                        <input
                            type="date"
                            value={localFilters.toDate}
                            onChange={(e) => setLocalFilters((prev) => ({ ...prev, toDate: e.target.value }))}
                            className="w-full border-none focus:ring-0 outline-none"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={() => submitFilters(1)}
                        className="h-[38px] rounded-[8px] bg-[#F3F4F6] text-[#111827] text-[14px] font-[600] flex items-center justify-center gap-2"
                    >
                        <Filter size={14} />
                        Apply Filters
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-4">
                    {urgentTypes.filter((item) => item.value !== "").map((item) => (
                        <button
                            key={item.value}
                            type="button"
                            onClick={() => {
                                const next = { ...localFilters, urgentType: item.value };
                                setLocalFilters(next);
                                router.get(route(baseRoute), { ...next, page: 1 }, { preserveScroll: true, preserveState: true, replace: true });
                            }}
                            className={`px-3 py-1.5 rounded-full text-[12px] font-[700] ${localFilters.urgentType === item.value ? "bg-[#0955AC] text-white" : "bg-[#F3F4F6] text-[#374151]"}`}
                        >
                            {item.label}
                        </button>
                    ))}
                    {localFilters.urgentType !== "" && (
                        <button
                            type="button"
                            onClick={() => {
                                const next = { ...localFilters, urgentType: "" };
                                setLocalFilters(next);
                                router.get(route(baseRoute), { ...next, page: 1 }, { preserveScroll: true, preserveState: true, replace: true });
                            }}
                            className="px-3 py-1.5 rounded-full text-[12px] font-[700] border border-[#D1D5DB]"
                        >
                            Clear Priority
                        </button>
                    )}
                </div>

                <div className="overflow-x-auto">
                    <table className="min-w-full text-left text-[13px]">
                        <thead className="bg-[#EEF3FA] text-[#374151]">
                            <tr>
                                <th className="px-4 py-3 font-[700]">Booking</th>
                                <th className="px-4 py-3 font-[700]">Pickup</th>
                                <th className="px-4 py-3 font-[700]">Delivery</th>
                                <th className="px-4 py-3 font-[700]">Shipment</th>
                                <th className="px-4 py-3 font-[700]">Customer</th>
                                <th className="px-4 py-3 font-[700]">Payment</th>
                                <th className="px-4 py-3 font-[700]">Provider</th>
                                <th className="px-4 py-3 font-[700]">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {dashboard.rows.length > 0 ? (
                                dashboard.rows.map((row) => (
                                    <tr key={row.id} className="border-b border-[#E5E7EB] align-top">
                                        <td className="px-4 py-3">
                                            <div className="font-[600]">{row.bookingNumber}</div>
                                            <div className="text-[12px] text-[#6B7280]">{row.trackingNumber}</div>
                                            <div className="text-[12px] text-[#6B7280]">{row.bookingDate || "-"}</div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <div>{row.pickupDate || "-"}</div>
                                            <div className="text-[12px] text-[#6B7280]">{row.pickupTime || "-"}</div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <div>{row.estimatedDelivery || "-"}</div>
                                            <div className="text-[12px] text-[#6B7280]">{row.deliverySlot || "-"}</div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2">
                                                <span>{row.service}</span>
                                                <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-[700] bg-[#F3F4F6] text-[#4B5563]">
                                                    {row.category}
                                                </span>
                                            </div>
                                            <div className="text-[12px] text-[#6B7280]">
                                                {row.packageType} × {row.packageCount} · {row.weightKg} kg
                                            </div>
                                            <div className="text-[12px] text-[#6B7280]">{row.dimensions}</div>
                                            <span className="mt-1 inline-flex px-2 py-0.5 rounded-full text-[10px] font-[700] bg-[#EAF1FF] text-[#0F3D8A]">
                                                {row.priority}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 min-w-[200px]">
                                            <div className="font-[600]">{row.customerContact || "-"}</div>
                                            <div className="text-[12px] text-[#6B7280]">From: {row.pickupLocation || "-"}</div>
                                            <div className="text-[12px] text-[#6B7280]">To: {row.deliveryLocation || "-"}</div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <div className="font-[600]">{row.paymentStatus}</div>
                                            <div className="text-[12px] text-[#6B7280]">{row.paymentMethod || "-"}</div>
                                            {row.codAmount != null && (
                                                <div className="text-[12px] text-[#6B7280]">COD: {row.currency} {row.codAmount.toLocaleString()}</div>
                                            )}
                                            <div className="text-[12px] text-[#6B7280]">
                                                Shipping: {row.shippingCharge != null ? `${row.currency} ${row.shippingCharge.toLocaleString()}` : "-"}
                                            </div>
                                            <div className="text-[12px] font-[600]">
                                                Total: {row.totalAmount != null ? `${row.currency} ${row.totalAmount.toLocaleString()}` : "-"}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div>{row.assignedProvider}</div>
                                            <div className="text-[12px] text-[#6B7280]">{row.providerStatus}</div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-[700] ${statusBadgeCls(row.status)}`}
                                            >
                                                {row.statusLabel}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={8} className="px-4 py-10 text-center text-[#6B7280]">
                                        No courier bookings found for the selected filters.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-4">
                    <p className="text-[13px] text-[#6B7280]">
                        Showing page {dashboard.pagination.page} of {dashboard.pagination.totalPages} ({dashboard.pagination.total} records)
                    </p>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={dashboard.pagination.page <= 1}
                            onClick={() => submitFilters(dashboard.pagination.page - 1)}
                            className="h-[34px] px-3 rounded-[8px] border border-[#D1D5DB] text-[13px] disabled:opacity-50"
                        >
                            Previous
                        </button>
                        <button
                            type="button"
                            disabled={dashboard.pagination.page >= dashboard.pagination.totalPages}
                            onClick={() => submitFilters(dashboard.pagination.page + 1)}
                            className="h-[34px] px-3 rounded-[8px] border border-[#D1D5DB] text-[13px] disabled:opacity-50"
                        >
                            Next
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DashContent;

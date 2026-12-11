import React, { useEffect, useMemo, useRef, useState } from "react";
import QuickActionsBar from "@/Components/common/QuickActionsBar";
import { useSeeAll, SeeAllButton } from "@/Components/common/SeeAll";
import { motion, AnimatePresence } from "framer-motion";
import { Link, router } from '@inertiajs/react';
import { route } from "ziggy-js";
import jsPDF from "jspdf";
import { redirectToCheckout } from "../../../../../utils/paymentsLkCheckout";
import {
    Package,
    FileText,
    Truck,
    Calendar,
    MapPin,
    Search,
    Filter,
    Plus,
    Download,
    ChevronRight,
    ChevronRight as ChevronRightIcon,
    CreditCard,
    Clock,
    Weight,
    Eye,
    RefreshCw,
    Info,
    X,
    File,
    Wallet,
    AlertCircle,
    PhoneCall,
} from "lucide-react";
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip as RTooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
} from "recharts";

// ---------- Helpers ----------
const ModeIcon = ({ mode, className }) => {
    if (mode === "document") return <FileText className={className} />;
    if (mode === "freight") return <Truck className={className} />;
    return <Package className={className} />; // parcel default
};

const statusMap = {
    pending: { label: "Pending", tone: "bg-amber-50 text-amber-700 border-amber-200" },
    confirmed: { label: "Confirmed", tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    in_transit: { label: "In Transit", tone: "bg-blue-50 text-blue-700 border-blue-200" },
    out_for_delivery: { label: "Out for Delivery", tone: "bg-violet-50 text-violet-700 border-violet-200" },
    delivered: { label: "Delivered", tone: "bg-green-50 text-green-700 border-green-200" },
    cancelled: { label: "Cancelled", tone: "bg-rose-50 text-rose-700 border-rose-200" },
};

const formatCodMethod = (method) => {
    if (!method) return "";
    return String(method).replaceAll("_", " ");
};

const formatCodAmount = (amount, currencyCode = "USD") => {
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount)) return "";
    return `${numericAmount.toFixed(2)} ${currencyCode}`;
};

const formatAmountWithCurrency = (amount, currencyCode = "USD") => {
    const numericAmount = Number(amount);
    const currency = String(currencyCode || "USD").toUpperCase();

    if (!Number.isFinite(numericAmount)) return `0.00 ${currency}`;

    try {
        return new Intl.NumberFormat("en-LK", { style: "currency", currency, minimumFractionDigits: 2 }).format(numericAmount);
    } catch (error) {
        return `${numericAmount.toFixed(2)} ${currency}`;
    }
};

const buildMonthlyTrend = (rows, predicate) => {
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({ y: d.getFullYear(), m: d.getMonth(), label: d.toLocaleString("en-US", { month: "short" }) });
    }
    return months.map(({ y, m, label }) => {
        const value = rows.reduce((sum, r) => {
            const d = new Date(r.createdAt);
            if (Number.isNaN(d.getTime()) || d.getFullYear() !== y || d.getMonth() !== m) return sum;
            return predicate(r) ? sum + 1 : sum;
        }, 0);
        return { label, value };
    });
};

const Sparkline = ({ data, color, id }) => (
    <div className="hidden sm:block h-10 w-16 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                <defs>
                    <linearGradient id={`cspark-${id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={color} stopOpacity={0.4} />
                        <stop offset="95%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                </defs>
                <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2} fill={`url(#cspark-${id})`} dot={false} isAnimationActive={false} />
            </AreaChart>
        </ResponsiveContainer>
    </div>
);

const Hero = ({ shipments = [], statistics = {}, monthlyData = [], leftColumnSlot = null }) => {
    const [q, setQ] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [typeFilter, setTypeFilter] = useState("all");
    const [paymentFilter, setPaymentFilter] = useState("all");
    const [sort, setSort] = useState("recent");
    const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [showExportModal, setShowExportModal] = useState(false);
    const [paymentCheckoutSessionByShipment, setPaymentCheckoutSessionByShipment] = useState({});
    const [paymentLaunchStateByShipment, setPaymentLaunchStateByShipment] = useState({});
    const [paymentErrorByShipment, setPaymentErrorByShipment] = useState({});
    const listRef = useRef(null);
    const [flow, setFlow] = useState("all"); // all | domestic | international

    const flowShipments = useMemo(
        () => (flow === "all" ? shipments : shipments.filter((s) => Boolean(s.isInternational) === (flow === "international"))),
        [shipments, flow]
    );

    const scrollToList = () => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    const setShipmentPaymentError = (shipmentId, message) => {
        setPaymentErrorByShipment((previous) => ({ ...previous, [shipmentId]: message || "" }));
    };

    const setShipmentPaymentLaunching = (shipmentId, isLaunching) => {
        setPaymentLaunchStateByShipment((previous) => ({ ...previous, [shipmentId]: Boolean(isLaunching) }));
    };

    const handleContinuePayment = async (shipment) => {
        const shipmentId = shipment?.id;
        const checkoutUrl = shipment?.paymentCheckoutUrl;
        if (!shipmentId || !checkoutUrl) return;

        setShipmentPaymentError(shipmentId, "");
        setShipmentPaymentLaunching(shipmentId, true);

        try {
            let checkoutSession = paymentCheckoutSessionByShipment[shipmentId];
            if (!checkoutSession?.checkout?.isReady) {
                const response = await fetch(checkoutUrl, {
                    method: "GET",
                    credentials: "same-origin",
                    headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" },
                });

                if (!response.ok) throw new Error("Unable to load checkout session.");

                const result = await response.json();
                if (!result?.checkout?.isReady) {
                    setShipmentPaymentError(shipmentId, result?.checkout?.reason || "Checkout is not ready right now. Please try again.");
                    return;
                }

                checkoutSession = result;
                setPaymentCheckoutSessionByShipment((previous) => ({ ...previous, [shipmentId]: result }));
            }

            redirectToCheckout(checkoutSession.checkout);
        } catch (error) {
            console.warn("Courier checkout could not be started.", error);
            setShipmentPaymentError(shipmentId, "Unable to start checkout right now. Please try again.");
        } finally {
            setShipmentPaymentLaunching(shipmentId, false);
        }
    };

    // Package mix comes from the server; status counts follow the domestic/international switch.
    const countStatus = (status) => flowShipments.filter((x) => x.status === status).length;
    const stats = {
        document: statistics.document || 0,
        parcel: statistics.parcel || 0,
        freight: statistics.freight || 0,
        total: flowShipments.length,
        inTransit: countStatus("in_transit"),
        outForDelivery: countStatus("out_for_delivery"),
        delivered: countStatus("delivered"),
        pending: countStatus("pending"),
        cancelled: countStatus("cancelled"),
    };
    const flowSplit = (rows) => {
        const international = rows.filter((x) => x.isInternational).length;
        return `Domestic ${rows.length - international} • Intl ${international}`;
    };

    const totalPackages = stats.document + stats.parcel + stats.freight;

    // Last 6 months of the 12-month series for a consistent "recent trend" chart
    const chartMonthlyData = useMemo(() => {
        const source =
            monthlyData && monthlyData.length > 0
                ? monthlyData
                : Array.from({ length: 12 }, (_, i) => ({
                      month: new Date(0, i).toLocaleString("default", { month: "short" }),
                      document: 0,
                      parcel: 0,
                      freight: 0,
                  }));
        return source.slice(-6);
    }, [monthlyData]);

    const pieData = useMemo(
        () =>
            [
                { name: "Document", value: stats.document },
                { name: "Parcel", value: stats.parcel },
                { name: "Freight", value: stats.freight },
            ].filter((item) => item.value > 0),
        [stats]
    );
    const pieColors = { Document: "#3b82f6", Parcel: "#0955AC", Freight: "#8b5cf6" };

    const totalTrend = useMemo(() => buildMonthlyTrend(flowShipments, () => true), [flowShipments]);
    const inTransitTrend = useMemo(() => buildMonthlyTrend(flowShipments, (s) => s.status === "in_transit"), [flowShipments]);
    const outForDeliveryTrend = useMemo(() => buildMonthlyTrend(flowShipments, (s) => s.status === "out_for_delivery"), [flowShipments]);
    const pendingTrend = useMemo(() => buildMonthlyTrend(flowShipments, (s) => s.status === "pending"), [flowShipments]);
    const deliveredTrend = useMemo(() => buildMonthlyTrend(flowShipments, (s) => s.status === "delivered"), [flowShipments]);
    const cancelledTrend = useMemo(() => buildMonthlyTrend(flowShipments, (s) => s.status === "cancelled"), [flowShipments]);

    const kpiCards = [
        { id: "total", label: "Total Shipments", sub: flowSplit(flowShipments), value: stats.total, icon: Package, tint: "bg-blue-50 text-blue-600", color: "#3b82f6", trend: totalTrend },
        { id: "transit", label: "In Transit", sub: flowSplit(flowShipments.filter((x) => x.status === "in_transit")), value: stats.inTransit, icon: Truck, tint: "bg-indigo-50 text-indigo-600", color: "#6366f1", trend: inTransitTrend },
        { id: "pending", label: "Pending", sub: "Awaiting pickup/payment", value: stats.pending, icon: Clock, tint: "bg-amber-50 text-amber-700", color: "#f59e0b", trend: pendingTrend },
        { id: "out", label: "Out for Delivery", sub: "On delivery", value: stats.outForDelivery, icon: Truck, tint: "bg-violet-50 text-violet-600", color: "#8b5cf6", trend: outForDeliveryTrend },
        { id: "delivered", label: "Delivered", sub: "Successfully delivered", value: stats.delivered, icon: FileText, tint: "bg-emerald-50 text-emerald-700", color: "#10b981", trend: deliveredTrend },
        { id: "cancelled", label: "Cancelled", sub: "Cancelled shipments", value: stats.cancelled, icon: X, tint: "bg-rose-50 text-rose-700", color: "#f43f5e", trend: cancelledTrend },
    ];

    const typeOptions = useMemo(() => {
        const set = new Set();
        shipments.forEach((s) => {
            (s.packageTypes || "").split(",").map((t) => t.trim()).filter(Boolean).forEach((t) => set.add(t));
        });
        return Array.from(set);
    }, [shipments]);

    const paymentStatusOptions = useMemo(() => {
        const set = new Set();
        shipments.forEach((s) => {
            if (s.paymentStatus) set.add(s.paymentStatus);
        });
        return Array.from(set);
    }, [shipments]);

    const attentionItems = useMemo(() => {
        const paymentNeeded = flowShipments.filter((s) => s.awaitingCardPayment).length;
        const awaitingPickup = flowShipments.filter((s) => s.status === "pending").length;
        return [
            { key: "payment", label: "Payment required", count: paymentNeeded, icon: CreditCard, tone: "text-rose-700 bg-rose-50" },
            { key: "pickup", label: "Awaiting pickup", count: awaitingPickup, icon: Clock, tone: "text-amber-700 bg-amber-50" },
        ].filter((i) => i.count > 0);
    }, [flowShipments]);

    // Filter and sort shipments
    const filteredShipments = useMemo(() => {
        let filtered = [...flowShipments];

        if (q) {
            const query = q.toLowerCase();
            filtered = filtered.filter(
                (s) =>
                    s.code?.toLowerCase().includes(query) ||
                    s.from?.city?.toLowerCase().includes(query) ||
                    s.to?.city?.toLowerCase().includes(query) ||
                    s.from?.full?.toLowerCase().includes(query) ||
                    s.to?.full?.toLowerCase().includes(query) ||
                    s.packageTypes?.toLowerCase().includes(query)
            );
        }

        if (statusFilter !== "all") filtered = filtered.filter((s) => s.status === statusFilter);
        if (typeFilter !== "all") filtered = filtered.filter((s) => (s.packageTypes || "").includes(typeFilter));
        if (paymentFilter !== "all") filtered = filtered.filter((s) => s.paymentStatus === paymentFilter);

        if (startDate || endDate) {
            filtered = filtered.filter((s) => {
                const d = new Date(s.createdAt);
                if (Number.isNaN(d.getTime())) return true;
                if (startDate && d < new Date(startDate)) return false;
                if (endDate && d > new Date(endDate)) return false;
                return true;
            });
        }

        filtered.sort((a, b) => {
            if (sort === "recent") return new Date(b.createdAt) - new Date(a.createdAt);
            if (sort === "oldest") return new Date(a.createdAt) - new Date(b.createdAt);
            if (sort === "cost") return (b.totalCost || 0) - (a.totalCost || 0);
            return 0;
        });

        return filtered;
    }, [flowShipments, q, statusFilter, typeFilter, paymentFilter, sort, startDate, endDate]);

    // Unpaid card bookings plus cash-on-delivery amounts not yet collected.
    const pendingPayments = useMemo(() => flowShipments.filter((s) => s.awaitingCardPayment || s.codPaymentPending), [flowShipments]);

    const handleNewBooking = () => router.visit('/couriers/create');

    const handleClearFilters = () => {
        setQ("");
        setStatusFilter("all");
        setTypeFilter("all");
        setPaymentFilter("all");
        setSort("recent");
        setStartDate("");
        setEndDate("");
    };

    const handleExport = () => setShowExportModal(true);

    const formatExportDate = (value) => {
        if (!value) return "";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return String(value);
        return date.toISOString().split("T")[0];
    };

    const escapeCsvValue = (value) => {
        const text = String(value ?? "");
        if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
        return text;
    };

    const downloadTextFile = (content, fileName, mimeType) => {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    };

    const downloadCsv = (rows, fileName) => {
        if (rows.length === 0) {
            alert("No shipments to export for the selected filters.");
            return;
        }
        const headers = Object.keys(rows[0]);
        const csvLines = [headers.join(","), ...rows.map((row) => headers.map((key) => escapeCsvValue(row[key])).join(","))];
        downloadTextFile(`${csvLines.join("\n")}\n`, fileName, "text/csv;charset=utf-8;");
    };

    const downloadPdf = (rows, fileName) => {
        if (rows.length === 0) {
            alert("No shipments to export for the selected filters.");
            return;
        }

        const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
        const margin = 36;
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const lineHeight = 16;

        const columns = [
            { key: "Code", label: "Code", width: 120 },
            { key: "From", label: "From", width: 170 },
            { key: "To", label: "To", width: 170 },
            { key: "Status", label: "Status", width: 80 },
            { key: "Pickup", label: "Pickup", width: 90 },
            { key: "Packages", label: "Packages", width: 80 },
            { key: "Weight", label: "Weight", width: 80 },
            { key: "Cost", label: "Cost", width: 70 },
            { key: "Currency", label: "Currency", width: 60 },
        ];

        const maxWidth = pageWidth - margin * 2;
        const totalWidth = columns.reduce((sum, col) => sum + col.width, 0);
        const scale = totalWidth > maxWidth ? maxWidth / totalWidth : 1;
        columns.forEach((col) => {
            col.width = col.width * scale;
        });

        let y = margin;

        const drawHeader = () => {
            pdf.setFontSize(11);
            let x = margin;
            columns.forEach((col) => {
                pdf.text(col.label, x, y);
                x += col.width;
            });
            y += lineHeight;
            pdf.setDrawColor(220);
            pdf.line(margin, y - 10, margin + maxWidth, y - 10);
        };

        const drawRow = (row) => {
            pdf.setFontSize(9);
            let x = margin;
            columns.forEach((col) => {
                const value = String(row[col.key] ?? "");
                const clipped = value.length > 32 ? `${value.slice(0, 29)}...` : value;
                pdf.text(clipped, x, y);
                x += col.width;
            });
            y += lineHeight;
            if (y > pageHeight - margin) {
                pdf.addPage();
                y = margin;
                drawHeader();
            }
        };

        drawHeader();
        rows.forEach(drawRow);
        pdf.save(fileName);
    };

    const handleExportFormat = (format) => {
        const rows = filteredShipments.map((shipment) => ({
            Code: shipment.code || shipment.id || "",
            From: shipment.from?.full || shipment.from?.city || "",
            To: shipment.to?.full || shipment.to?.city || "",
            Status: shipment.status || "",
            Pickup: formatExportDate(shipment.pickupDate),
            Packages: shipment.packages?.length ?? 0,
            Weight: Number(shipment.totalWeight || 0).toFixed(2),
            Cost: Number(shipment.displayAmount ?? shipment.totalCost ?? 0).toFixed(2),
            Currency: String(shipment.displayCurrency || shipment.currencyCode || "USD").toUpperCase(),
            CodEnabled: shipment.codEnabled ? "Yes" : "No",
            CodAmount: shipment.codEnabled ? formatCodAmount(shipment.codAmount, shipment.currencyCode || "LKR") : "",
            CodMethod: shipment.codEnabled ? formatCodMethod(shipment.codPaymentMethod) : "",
        }));

        const dateStamp = new Date().toISOString().split("T")[0];
        const baseName = `courier-shipments-${dateStamp}`;

        if (format === "PDF") downloadPdf(rows, `${baseName}.pdf`);
        else if (format === "Excel") downloadCsv(rows, `${baseName}.xlsx`);
        else downloadCsv(rows, `${baseName}.csv`);

        setShowExportModal(false);
    };

    const handleRefresh = () => window.location.reload();

    const handleViewShipment = (id) => router.visit(`/courier-shipment/${id}`);

    const quickActionTiles = [
        { icon: Plus, label: "New Shipment", tint: "bg-blue-50 text-blue-600", onClick: handleNewBooking },
        { icon: Truck, label: "Track Shipments", tint: "bg-indigo-50 text-indigo-600", onClick: () => { setStatusFilter("in_transit"); scrollToList(); } },
        { icon: Wallet, label: "Payments", tint: "bg-teal-50 text-teal-700", onClick: () => router.visit(route("client.wallet.dashboard")) },
        { icon: FileText, label: "Invoices", tint: "bg-emerald-50 text-emerald-700", onClick: handleExport },
        { icon: Clock, label: "View History", tint: "bg-amber-50 text-amber-700", onClick: () => { setStatusFilter("delivered"); scrollToList(); } },
        { icon: PhoneCall, label: "Contact Support", tint: "bg-rose-50 text-rose-700", onClick: () => (window.location.href = "mailto:support@transport-jaan.com") },
    ];
    // Long lists show a few rows, with "See all" to expand.
    const shipmentList = useSeeAll(filteredShipments, 8);
    const paymentList = useSeeAll(pendingPayments, 3);

    return (
        <div className="min-h-screen w-full bg-gradient-to-b from-[#E3EAF5] via-[#E9EEF5] to-[#E9EEF5] poppins">
            <div className="mx-auto w-full max-w-[1500px] px-4 sm:px-6 lg:px-8 py-5">
                {/* Header */}
                <div className="mb-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl md:text-[26px] font-[700] text-slate-900">
                            <span className="text-[#0955AC]">Courier Booking</span> Dashboard
                        </h1>
                        <p className="text-slate-600 text-[13px] mt-1">Manage and track your courier shipments — Documents • Parcels • Freight</p>
                    </div>
                    <button
                        onClick={handleNewBooking}
                        className="inline-flex items-center h-11 px-5 rounded-xl bg-[#0955AC] text-white text-[14px] font-[600] hover:bg-[#0744a0] transition-colors shrink-0 self-start md:self-auto"
                    >
                        <Plus className="mr-2 h-4 w-4" /> New Booking
                    </button>
                </div>

                <QuickActionsBar actions={quickActionTiles} className="mb-3" />

                <div className="mb-3 flex w-fit rounded-xl border border-[#D5DCE6] bg-white p-1 shadow-sm">
                    {[["all", "All"], ["domestic", "Domestic"], ["international", "International"]].map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            aria-pressed={flow === key}
                            onClick={() => setFlow(key)}
                            className={`rounded-lg px-5 py-1.5 text-[13px] font-[600] transition-colors ${flow === key ? "bg-[#0955AC] text-white" : "text-slate-600 hover:bg-slate-50"}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {/* KPI cards */}
                <div className="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-3 mb-4">
                    {kpiCards.map((card) => (
                        <div key={card.label} className="bg-white rounded-2xl border border-[#D5DCE6] shadow-sm p-4 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <span className={`w-9 h-9 rounded-xl flex items-center justify-center mb-2.5 ${card.tint}`}>
                                    <card.icon className="w-[18px] h-[18px]" />
                                </span>
                                <p className="text-[19px] font-[700] text-slate-900 leading-tight truncate">{card.value}</p>
                                <p className="text-[11.5px] font-[600] text-slate-600 mt-0.5">{card.label}</p>
                                <p className="text-[10.5px] text-slate-600 truncate">{card.sub}</p>
                            </div>
                            <Sparkline data={card.trend} color={card.color} id={card.id} />
                        </div>
                    ))}
                </div>

                {/* Search & Filters */}
                <div ref={listRef} className="mb-3 bg-white rounded-2xl border border-[#D5DCE6] shadow-sm p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative flex-1 min-w-[220px]">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" />
                            <input
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                placeholder="Search shipments, locations, tracking ID..."
                                className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-9 text-[13px] placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                            />
                            {q && (
                                <button onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-600">
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                        <button
                            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                            className={`inline-flex items-center h-10 px-3.5 rounded-lg border text-[13px] font-medium transition-colors whitespace-nowrap ${
                                showAdvancedFilters ? "bg-[#0955AC] text-white border-[#0955AC]" : "border-slate-300 hover:bg-slate-50"
                            }`}
                        >
                            <Filter className="mr-1.5 h-4 w-4" /> Filters
                        </button>
                        <button onClick={handleExport} className="inline-flex items-center h-10 px-3.5 rounded-lg border border-slate-300 text-[13px] font-medium hover:bg-slate-50 whitespace-nowrap">
                            <Download className="mr-1.5 h-4 w-4" /> Export
                        </button>
                        <button onClick={handleRefresh} className="inline-flex items-center h-10 px-3 rounded-lg border border-slate-300 hover:bg-slate-50">
                            <RefreshCw className="h-4 w-4" />
                        </button>
                    </div>

                    <AnimatePresence>
                        {showAdvancedFilters && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-2.5 pt-3.5 mt-3.5 border-t border-[#E3E8EF]">
                                    <div>
                                        <label className="block text-[11.5px] font-medium text-slate-700 mb-1">Status</label>
                                        <select
                                            value={statusFilter}
                                            onChange={(e) => setStatusFilter(e.target.value)}
                                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-[12.5px] focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                        >
                                            <option value="all">All Status</option>
                                            <option value="pending">Pending</option>
                                            <option value="confirmed">Confirmed</option>
                                            <option value="in_transit">In Transit</option>
                                            <option value="out_for_delivery">Out for Delivery</option>
                                            <option value="delivered">Delivered</option>
                                            <option value="cancelled">Cancelled</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[11.5px] font-medium text-slate-700 mb-1">Shipment Type</label>
                                        <select
                                            value={typeFilter}
                                            onChange={(e) => setTypeFilter(e.target.value)}
                                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-[12.5px] focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                        >
                                            <option value="all">All Types</option>
                                            {typeOptions.map((t) => (
                                                <option key={t} value={t}>
                                                    {t}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[11.5px] font-medium text-slate-700 mb-1">Payment Status</label>
                                        <select
                                            value={paymentFilter}
                                            onChange={(e) => setPaymentFilter(e.target.value)}
                                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-[12.5px] focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                        >
                                            <option value="all">All Payments</option>
                                            {paymentStatusOptions.map((p) => (
                                                <option key={p} value={p}>
                                                    {p.replaceAll("_", " ")}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[11.5px] font-medium text-slate-700 mb-1">Sort By</label>
                                        <select
                                            value={sort}
                                            onChange={(e) => setSort(e.target.value)}
                                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-[12.5px] focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                        >
                                            <option value="recent">Most Recent</option>
                                            <option value="oldest">Oldest First</option>
                                            <option value="cost">Highest Cost</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[11.5px] font-medium text-slate-700 mb-1">Start Date</label>
                                        <input
                                            type="date"
                                            value={startDate}
                                            onChange={(e) => setStartDate(e.target.value)}
                                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-[12.5px] focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                        />
                                    </div>
                                    <div className="flex items-end">
                                        <button onClick={handleClearFilters} className="h-9 w-full inline-flex items-center justify-center gap-2 px-3 rounded-lg border border-slate-300 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50">
                                            <X className="h-3.5 w-3.5" /> Clear
                                        </button>
                                    </div>
                                </div>
                                <div className="mt-3 flex items-center gap-2 text-[11.5px] text-slate-600">
                                    <Info className="h-3.5 w-3.5" />
                                    <span>Showing {filteredShipments.length} of {flowShipments.length} shipments</span>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Shipments table (filters above) */}
                <div className="mb-4 overflow-hidden rounded-2xl border border-[#D5DCE6] bg-white shadow-sm">
                    <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E3E8EF]">
                        <h2 className="text-[15px] font-[700] text-slate-800">Your Shipments ({filteredShipments.length})</h2>
                    </div>
                    {filteredShipments.length > 0 ? (
                        <>
                        <div className={`overflow-x-auto ${shipmentList.scrollClass}`}>
                            <table className="w-full min-w-[900px] text-left text-[12.5px] text-slate-600">
                                <thead className="bg-[#F1F4F9] text-[11px] uppercase tracking-wide text-slate-600">
                                    <tr>
                                        {["Shipment", "Route", "Packages", "Pickup", "Amount", "Payment", "Status", "Actions"].map((h) => (
                                            <th key={h} scope="col" className={`px-4 py-3 font-[700] ${h === "Actions" ? "text-right" : ""}`}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {shipmentList.visible.map((shipment) => (
                                        <tr key={shipment.id} className="align-top hover:bg-slate-50/60">
                                            <td className="px-4 py-3">
                                                <p className="font-[700] text-slate-900 whitespace-nowrap">{shipment.code}</p>
                                                <p className="text-[11px] text-slate-600">{shipment.isInternational ? "International" : "Domestic"} • {new Date(shipment.createdAt).toLocaleDateString()}</p>
                                            </td>
                                            <td className="px-4 py-3" title={`${shipment.from?.full || "N/A"} → ${shipment.to?.full || "N/A"}`}>
                                                {shipment.from?.city || "N/A"} → {shipment.to?.city || "N/A"}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap">{shipment.packages?.length || 0} • {Number(shipment.totalWeight || 0).toFixed(2)} kg</td>
                                            <td className="px-4 py-3 whitespace-nowrap">{shipment.pickupDate || "Not scheduled"}</td>
                                            <td className="px-4 py-3 whitespace-nowrap font-[700] text-slate-800">
                                                {formatAmountWithCurrency(shipment.displayAmount ?? shipment.totalCost, shipment.displayCurrency || shipment.currencyCode || "USD")}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-[600] ${shipment.paymentStatus === "paid" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                                                    {shipment.paymentStatusLabel || shipment.paymentStatus}
                                                </span>
                                                {shipment.codEnabled && (
                                                    <p className="mt-1 text-[11px] text-slate-600 whitespace-nowrap">COD • {formatCodAmount(shipment.codAmount, shipment.currencyCode || "LKR")}</p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusMap[shipment.status]?.tone || "bg-[#F1F4F9] text-slate-700"}`}>
                                                    {statusMap[shipment.status]?.label || shipment.status}
                                                </span>
                                                {shipment.vendorApprovalStatus === "pending" && <p className="mt-1 text-[11px] text-amber-700">Awaiting vendor approval</p>}
                                                {shipment.vendorApprovalStatus === "rejected" && <p className="mt-1 text-[11px] text-rose-700">Not approved by vendor</p>}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex justify-end gap-1.5 whitespace-nowrap">
                                                    {shipment.awaitingCardPayment ? (
                                                        shipment.paymentCheckoutUrl && (
                                                            <button type="button" onClick={() => handleContinuePayment(shipment)} disabled={Boolean(paymentLaunchStateByShipment[shipment.id])} className="h-8 px-3 rounded-lg border border-[#0955AC] text-[#0955AC] font-[600] hover:bg-[#EAF2FD] disabled:opacity-60">
                                                                {paymentLaunchStateByShipment[shipment.id] ? "Opening..." : "Pay to track"}
                                                            </button>
                                                        )
                                                    ) : (
                                                        shipment.status !== "cancelled" && (
                                                            <Link href={`/track-shipment?reference=${encodeURIComponent(shipment.code)}`} className="inline-flex items-center h-8 px-3 rounded-lg border border-[#D5DCE6] text-slate-700 font-[600] hover:bg-slate-100">
                                                                Track
                                                            </Link>
                                                        )
                                                    )}
                                                    <button onClick={() => handleViewShipment(shipment.id)} className="h-8 px-3 rounded-lg bg-[#0955AC] text-white font-[600] hover:bg-[#0744a0]">
                                                        View
                                                    </button>
                                                </div>
                                                {paymentErrorByShipment[shipment.id] && <p className="mt-1 text-right text-[11px] text-rose-700">{paymentErrorByShipment[shipment.id]}</p>}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="pb-3"><SeeAllButton {...shipmentList} label="See all shipments" /></div>
                        </>
                    ) : (
                        <div className="px-4 py-12 text-center text-slate-600">
                            <Package className="h-12 w-12 mx-auto mb-4 opacity-20" />
                            <p className="text-[15px] font-[600] mb-1">No shipments found</p>
                            <p className="text-[13px] mb-4">{shipments.length ? "Try adjusting your filters" : "Create your first courier booking to get started"}</p>
                            {!shipments.length && (
                                <button onClick={handleNewBooking} className="mt-2 px-6 py-2 rounded-xl bg-[#0955AC] text-white hover:bg-[#0744a0]">
                                    Create Booking
                                </button>
                            )}
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
                    <div className="xl:col-span-2">{leftColumnSlot}</div>

                    <div className="space-y-4">
                        <div className="bg-white rounded-2xl border border-[#D5DCE6] shadow-sm p-5">
                            <h3 className="text-[14px] font-[700] text-slate-800 mb-1">Pending Payments ({pendingPayments.length})</h3>
                            <p className="text-[11.5px] text-slate-600 mb-3.5">Card payments due and cash on delivery</p>
                            {pendingPayments.length > 0 ? (
                                <>
                                <div className={`space-y-2.5 ${paymentList.scrollClass}`}>
                                    {paymentList.visible.map((shipment) => (
                                        <div key={shipment.id} className="rounded-xl border border-[#D5DCE6] p-3.5">
                                            <div className="flex items-center justify-between gap-2 text-[12.5px] font-[600] text-slate-700">
                                                <span className="truncate">{shipment.from?.city || "N/A"} → {shipment.to?.city || "N/A"}</span>
                                                <span className="whitespace-nowrap text-slate-900 font-[700]">
                                                    {shipment.codPaymentPending && !shipment.awaitingCardPayment && shipment.codAmount != null
                                                        ? formatAmountWithCurrency(shipment.codAmount, shipment.currencyCode || "LKR")
                                                        : formatAmountWithCurrency(shipment.displayAmount ?? shipment.totalCost, shipment.displayCurrency || shipment.currencyCode || "USD")}
                                                </span>
                                            </div>
                                            <div className="mt-2 flex items-center justify-between text-[11.5px]">
                                                <span className="text-slate-600">Ref: {shipment.code}</span>
                                                <div className="flex items-center gap-1.5">
                                                    {!shipment.awaitingCardPayment ? (
                                                        <span className="rounded-full bg-amber-50 px-2 py-0.5 font-[600] text-amber-700">Pay on delivery</span>
                                                    ) : shipment.paymentCheckoutUrl ? (
                                                        <button type="button" onClick={() => handleContinuePayment(shipment)} disabled={Boolean(paymentLaunchStateByShipment[shipment.id])} className="h-7 px-2.5 rounded-lg border border-[#0955AC] text-[#0955AC] font-[600] hover:bg-[#EAF2FD] disabled:opacity-60">
                                                            Pay
                                                        </button>
                                                    ) : (
                                                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-[600] text-slate-600">Awaiting vendor</span>
                                                    )}
                                                    <button onClick={() => handleViewShipment(shipment.id)} className="h-7 px-2.5 rounded-lg border border-[#D5DCE6] text-slate-700 font-[600] hover:bg-slate-100">
                                                        View
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <SeeAllButton {...paymentList} />
                                </>
                            ) : (
                                <p className="text-[12.5px] text-slate-600 text-center py-4">No pending payments</p>
                            )}
                        </div>


                        {attentionItems.length > 0 && (
                            <div className="bg-white rounded-2xl border border-[#D5DCE6] shadow-sm p-5">
                                <h3 className="text-[14px] font-[700] text-slate-800 mb-3.5">Attention Required</h3>
                                <div className="space-y-1">
                                    {attentionItems.map((item) => (
                                        <button key={item.key} onClick={scrollToList} className="w-full flex items-center gap-3 py-2 px-1 rounded-xl hover:bg-slate-50 text-left transition-colors">
                                            <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.tone}`}>
                                                <item.icon className="w-4 h-4" />
                                            </span>
                                            <span className="flex-1 text-[12.5px] font-[600] text-slate-700">{item.label}</span>
                                            <span className="text-[11px] font-[700] text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">{item.count}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Charts */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4 mb-4">
                    <div className="lg:col-span-2 bg-white rounded-2xl border border-[#D5DCE6] shadow-sm p-5">
                        <h3 className="text-[15px] font-[700] text-slate-800">Booking Trends</h3>
                        <p className="text-[12px] text-slate-600 mb-2">Documents • Parcels • Freight (last 6 months)</p>
                        <div className="h-[240px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartMonthlyData} margin={{ left: -20, right: 10, top: 10 }}>
                                    <defs>
                                        <linearGradient id="gDoc" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                                        </linearGradient>
                                        <linearGradient id="gParcel" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#0955AC" stopOpacity={0.35} />
                                            <stop offset="95%" stopColor="#0955AC" stopOpacity={0.02} />
                                        </linearGradient>
                                        <linearGradient id="gFreight" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.35} />
                                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.02} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={11} />
                                    <YAxis tickLine={false} axisLine={false} fontSize={11} allowDecimals={false} />
                                    <RTooltip />
                                    <Area type="monotone" dataKey="document" name="Document" stroke="#3b82f6" fill="url(#gDoc)" strokeWidth={2} />
                                    <Area type="monotone" dataKey="parcel" name="Parcel" stroke="#0955AC" fill="url(#gParcel)" strokeWidth={2} />
                                    <Area type="monotone" dataKey="freight" name="Freight" stroke="#8b5cf6" fill="url(#gFreight)" strokeWidth={2} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#D5DCE6] shadow-sm p-5">
                        <h3 className="text-[15px] font-[700] text-slate-800">Category Mix</h3>
                        <p className="text-[12px] text-slate-600 mb-2">Share of total packages</p>
                        <div className="relative h-[180px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={pieData} innerRadius={55} outerRadius={80} paddingAngle={4} dataKey="value" nameKey="name" cornerRadius={6}>
                                        {pieData.map((d) => (
                                            <Cell key={d.name} fill={pieColors[d.name]} />
                                        ))}
                                    </Pie>
                                    <RTooltip />
                                </PieChart>
                            </ResponsiveContainer>
                            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                <p className="text-[20px] font-[700] text-slate-900">{totalPackages}</p>
                                <p className="text-[10px] text-slate-600">Total Packages</p>
                            </div>
                        </div>
                        <div className="mt-3 space-y-1.5">
                            {pieData.length === 0 ? (
                                <p className="text-[12px] text-slate-600 text-center">No packages yet.</p>
                            ) : (
                                pieData.map((d) => (
                                    <div key={d.name} className="flex items-center justify-between text-[12px]">
                                        <span className="flex items-center gap-2 text-slate-600">
                                            <span className="w-2.5 h-2.5 rounded-full" style={{ background: pieColors[d.name] }} />
                                            {d.name}
                                        </span>
                                        <span className="font-[600] text-slate-700">
                                            {totalPackages > 0 ? Math.round((d.value / totalPackages) * 100) : 0}% ({d.value})
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                {/* Export Modal */}
                <AnimatePresence>
                    {showExportModal && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                            onClick={() => setShowExportModal(false)}
                        >
                            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-xl max-w-md w-full">
                                <div className="px-6 py-5 border-b border-[#D5DCE6] flex items-center justify-between">
                                    <h2 className="text-[18px] font-semibold text-slate-900">Export Shipments</h2>
                                    <button onClick={() => setShowExportModal(false)} className="text-slate-600 hover:text-slate-600 transition">
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>

                                <div className="px-6 py-4">
                                    <p className="text-[14px] text-slate-600 mb-4">Export all {filteredShipments.length} filtered shipments</p>

                                    <div className="space-y-2">
                                        <button onClick={() => handleExportFormat("PDF")} className="w-full flex items-center justify-between p-4 rounded-xl border border-[#D5DCE6] hover:bg-slate-50 hover:border-[#0955AC] transition group">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center">
                                                    <FileText className="h-5 w-5 text-red-600" />
                                                </div>
                                                <div className="text-left">
                                                    <p className="text-[14px] font-medium text-slate-900">Export as PDF</p>
                                                    <p className="text-[12px] text-slate-600">Printable document format</p>
                                                </div>
                                            </div>
                                            <ChevronRightIcon className="h-5 w-5 text-slate-600 group-hover:text-[#0955AC]" />
                                        </button>

                                        <button onClick={() => handleExportFormat("Excel")} className="w-full flex items-center justify-between p-4 rounded-xl border border-[#D5DCE6] hover:bg-slate-50 hover:border-[#0955AC] transition group">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center">
                                                    <File className="h-5 w-5 text-green-700" />
                                                </div>
                                                <div className="text-left">
                                                    <p className="text-[14px] font-medium text-slate-900">Export as Excel</p>
                                                    <p className="text-[12px] text-slate-600">Spreadsheet format (.xlsx)</p>
                                                </div>
                                            </div>
                                            <ChevronRightIcon className="h-5 w-5 text-slate-600 group-hover:text-[#0955AC]" />
                                        </button>

                                        <button onClick={() => handleExportFormat("CSV")} className="w-full flex items-center justify-between p-4 rounded-xl border border-[#D5DCE6] hover:bg-slate-50 hover:border-[#0955AC] transition group">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                                                    <FileText className="h-5 w-5 text-blue-600" />
                                                </div>
                                                <div className="text-left">
                                                    <p className="text-[14px] font-medium text-slate-900">Export as CSV</p>
                                                    <p className="text-[12px] text-slate-600">Comma-separated values</p>
                                                </div>
                                            </div>
                                            <ChevronRightIcon className="h-5 w-5 text-slate-600 group-hover:text-[#0955AC]" />
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Footer */}
                <div className="text-center text-xs text-slate-600 pb-2">© {new Date().getFullYear()} Courier Portal · Manage your shipments with ease</div>
            </div>
        </div>
    );
};

export default Hero;

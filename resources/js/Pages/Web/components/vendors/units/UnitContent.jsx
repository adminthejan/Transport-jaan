// resources/js/Pages/Web/components/vendors/units/UnitContent.jsx
import React, { useEffect, useState, useMemo, useRef } from "react";
import { router, usePage, Link } from "@inertiajs/react";

/* ────────────────────────────────── ICONS & ASSETS ────────────────────────────────── */
import bell from "../../../assets/vendors/dashboard/bell.svg";
import proPic from "../../../assets/vendors/dashboard/proPic.svg";
import logOutLogo from "../../../assets/vendors/dashboard/logOutLogo.svg"; // ← Logout icon

import filterIcon from "../../../assets/vendors/dashboard/icons/filterIcon.svg";
import miniSearchIcon from "../../../assets/vendors/dashboard/icons/miniSearchIcon.svg";

import car1 from "../../../assets/vendors/dashboard/icons/car1.svg";
import availableIcon from "../../../assets/vendors/units/availableIcon.svg";

import icon1 from "../../../assets/vendors/units/icons/icon1.svg"; // mileage
import icon2 from "../../../assets/vendors/units/icons/icon2.svg"; // transmission
import icon3 from "../../../assets/vendors/units/icons/icon3.svg"; // capacity
import icon4 from "../../../assets/vendors/units/icons/icon4.svg"; // fuel

import editIcon from "../../../assets/vendors/units/edit.svg";
import deleteIcon from "../../../assets/vendors/units/delete.svg";

import { ChevronDown, Car, CheckCircle2, Clock, Pencil, Plus, Search, Trash2, Wrench } from "lucide-react";

import UserDropdown from "../../../components/vendors/UserDropdown.jsx";

/* ────────────────────────────── HELPERS & CONSTANTS ────────────────────────────── */
const nbsp = (s) => (typeof s === "string" ? s.replace(/ /g, "\u00A0") : s);

const ROUTES = {
    overlaps: (id, start, end) =>
        `/vendor/vehicles/${id}/bookings/overlaps?${new URLSearchParams({
            start,
            end,
        }).toString()}`,
    maintenanceCreate: (id) => `/vendor/vehicles/${id}/maintenance`,
    maintenanceNotify: () => `/vendor/vehicles/maintenance/notify`,
};

const getCsrf = () =>
    document
        .querySelector('meta[name="csrf-token"]')
        ?.getAttribute("content") ||
    window.Laravel?.csrfToken ||
    "";

/* ────────────────────────────────── UI COMPONENTS ────────────────────────────────── */
const ViewButton = ({ onClick }) => (
    <button
        type="button"
        onClick={onClick}
        className="figtree w-[140px] h-[40px] bg-[#0A55AC] hover:bg-[#0a4b97] rounded-[6px] text-[16px] text-white font-[700] flex items-center justify-center shrink-0"
    >
        View
    </button>
);

const ActionButton = ({ onClick }) => (
    <button
        type="button"
        onClick={onClick}
        className="figtree h-[40px] px-3 bg-white border border-[#0A55AC] text-[#0A55AC] hover:bg-[#0a4b970D] rounded-[6px] text-[16px] font-[700] flex items-center gap-2 shrink-0"
        title="Actions"
    >
        <svg
            xmlns="http://www.w3.org/2000/svg"
            className="w-[18px] h-[18px]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
        >
            <path
                d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Z"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="3" strokeWidth="2" />
        </svg>
        Action
    </button>
);

const Spec = ({ icon, label, alt }) => (
    <div className="flex flex-col items-center justify-center w-[100px] sm:w-[120px] min-w-[80px] text-center gap-1.5">
        <img src={icon} className="w-[22px] h-[22px]" alt={alt || "spec"} />
        <span className="text-[13px] font-[600] leading-tight whitespace-nowrap">
            {label ?? "-"}
        </span>
    </div>
);

/* ────────────────────────────── MAINTENANCE MODAL ────────────────────────────── */
const MaintenanceActionModal = ({
    open,
    unit,
    onClose,
    onMaintenanceSaved,
}) => {
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [reason, setReason] = useState("Scheduled maintenance");
    const [checking, setChecking] = useState(false);
    const [creating, setCreating] = useState(false);
    const [notifying, setNotifying] = useState(false);
    const [overlaps, setOverlaps] = useState([]);
    const [error, setError] = useState("");
    const [okMsg, setOkMsg] = useState("");

    useEffect(() => {
        if (!open) return;
        setStartDate("");
        setEndDate("");
        setReason("Scheduled maintenance");
        setOverlaps([]);
        setError("");
        setOkMsg("");
        // Ensure scrolling is disabled on body when modal is open
        document.documentElement.classList.add("overflow-hidden");
        document.body.classList.add("overflow-hidden");
        return () => {
            document.documentElement.classList.remove("overflow-hidden");
            document.body.classList.remove("overflow-hidden");
        };
    }, [open]);

    const today = useMemo(() => {
        const d = new Date();
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        return `${yyyy}-${mm}-${dd}`;
    }, []);

    if (!open || !unit) return null;

    const validate = () => {
        if (!startDate || !endDate)
            return "Please select both start and end dates.";
        if (endDate < startDate) return "End date cannot be before start date.";
        return "";
    };

    const doCheckOverlaps = async () => {
        setError("");
        setOkMsg("");
        const v = validate();
        if (v) {
            setError(v);
            return;
        }
        setChecking(true);
        try {
            const res = await fetch(
                ROUTES.overlaps(unit.id, startDate, endDate),
                { credentials: "same-origin" }
            );
            if (!res.ok) throw new Error(`Overlap check failed: ${res.status}`);
            const json = await res.json();
            setOverlaps(Array.isArray(json) ? json : json.data || []);
            setOkMsg("Checked availability.");
        } catch (e) {
            setError(e.message || "Failed to check bookings.");
        } finally {
            setChecking(false);
        }
    };

    const doCreateMaintenance = async () => {
        setError("");
        setOkMsg("");
        const v = validate();
        if (v) {
            setError(v);
            return;
        }
        setCreating(true);
        try {
            const csrf = getCsrf();
            const res = await fetch(ROUTES.maintenanceCreate(unit.id), {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    ...(csrf ? { "X-CSRF-TOKEN": csrf } : {}),
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    start_date: startDate,
                    end_date: endDate,
                    reason,
                }),
            });
            if (!res.ok) throw new Error(`Save failed: ${res.status}`);
            setOkMsg("Maintenance window saved.");
            onMaintenanceSaved?.();
        } catch (e) {
            setError(e.message || "Failed to save maintenance window.");
        } finally {
            setCreating(false);
        }
    };

    const doNotifyClients = async () => {
        setError("");
        setOkMsg("");
        if (!overlaps.length) {
            setError("There are no overlapping bookings to notify.");
            return;
        }
        setNotifying(true);
        try {
            const csrf = getCsrf();
            const bookingIds = overlaps.map((b) => b.id).filter(Boolean);
            const res = await fetch(ROUTES.maintenanceNotify(), {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    ...(csrf ? { "X-CSRF-TOKEN": csrf } : {}),
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    vehicle_id: unit.id,
                    start_date: startDate,
                    end_date: endDate,
                    reason,
                    booking_ids: bookingIds,
                }),
            });
            if (!res.ok) throw new Error(`Email send failed: ${res.status}`);
            setOkMsg("Email sent to affected client(s).");
        } catch (e) {
            setError(e.message || "Failed to send email notifications.");
        } finally {
            setNotifying(false);
        }
    };

    return (
        // Added p-4 for padding on small viewports
        <div
            className="fixed inset-0 z-[200] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
        >
            <div className="absolute inset-0 bg-black/50" onClick={onClose} />
            {/* Removed mx-4 since p-4 is in parent, max-w-2xl handles width */}
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl">
                <div className="px-6 py-4 border-b border-[#D5DCE6] flex items-center justify-between">
                    <h2 className="text-xl font-semibold">
                        Action – Maintenance for{" "}
                        <span className="text-[#0955AC]">
                            {unit.brand} {unit.model}
                        </span>
                    </h2>
                    <button
                        onClick={onClose}
                        className="h-9 w-9 grid place-items-center rounded-full hover:bg-gray-100"
                        title="Close"
                        aria-label="Close"
                    >
                        X
                    </button>
                </div>

                <div className="p-6 space-y-5">
                    {/* Responsive Grid: 1 column on mobile, 3 columns on medium screens and up */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Start date
                            </label>
                            <input
                                type="date"
                                min={today}
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-blue-500 focus:ring-blue-500"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                End date
                            </label>
                            <input
                                type="date"
                                min={startDate || today}
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-blue-500 focus:ring-blue-500"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Reason
                            </label>
                            <input
                                type="text"
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                placeholder="Scheduled maintenance"
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-blue-500 focus:ring-blue-500"
                            />
                        </div>
                    </div>

                    {/* Action Buttons: Used flex-wrap for responsiveness */}
                    <div className="flex flex-wrap gap-3 pt-1">
                        <button
                            onClick={doCheckOverlaps}
                            disabled={checking}
                            className={`px-4 py-2 rounded-lg border border-gray-300 font-semibold ${
                                checking
                                    ? "opacity-70 cursor-not-allowed"
                                    : "hover:bg-gray-50"
                            }`}
                        >
                            {checking ? "Checking…" : "Check Bookings"}
                        </button>
                        <button
                            onClick={doCreateMaintenance}
                            disabled={creating}
                            className={`px-4 py-2 rounded-lg bg-[#0955AC] text-white font-semibold ${
                                creating
                                    ? "opacity-70 cursor-not-allowed"
                                    : "hover:bg-[#0a4b97]"
                            }`}
                        >
                            {creating ? "Saving…" : "Save Maintenance"}
                        </button>
                        <button
                            onClick={doNotifyClients}
                            disabled={notifying || !overlaps.length}
                            className={`px-4 py-2 rounded-lg font-semibold ${
                                overlaps.length
                                    ? "bg-green-700 text-white hover:bg-green-700"
                                    : "bg-gray-200 text-gray-600 cursor-not-allowed"
                            }`}
                            title={
                                overlaps.length
                                    ? "Send email to affected client(s)"
                                    : "No overlapping bookings"
                            }
                        >
                            {notifying
                                ? "Sending Emails…"
                                : `Notify Client${
                                      overlaps.length > 1 ? "s" : ""
                                  } (${overlaps.length})`}
                        </button>
                    </div>

                    {(error || okMsg) && (
                        <div
                            className={`${
                                error
                                    ? "text-red-700 bg-red-50 border-red-200"
                                    : "text-green-700 bg-green-50 border-green-200"
                            } border rounded-lg px-3 py-2 text-sm`}
                        >
                            {error || okMsg}
                        </div>
                    )}

                    <div className="mt-2">
                        <h3 className="text-sm font-semibold text-gray-800 mb-2">
                            Overlapping bookings
                        </h3>
                        {overlaps.length === 0 ? (
                            <p className="text-sm text-gray-600">
                                None detected for the selected dates.
                            </p>
                        ) : (
                            // Key Responsive Fix: Added overflow-x-auto to contain the table on small screens
                            <div className="overflow-x-auto border border-[#D5DCE6] rounded-lg">
                                <table className="min-w-full text-sm">
                                    <thead className="bg-[#F1F4F9]">
                                        <tr className="text-left text-gray-700">
                                            <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                Booking #
                                            </th>
                                            <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                Client
                                            </th>
                                            <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                Email
                                            </th>
                                            <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                Phone
                                            </th>
                                            <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                From
                                            </th>
                                            <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                To
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {overlaps.map((b) => (
                                            <tr
                                                key={b.id}
                                                className="border-t border-[#D5DCE6]"
                                            >
                                                <td className="px-3 py-2 whitespace-nowrap">
                                                    {b.reference || b.id}
                                                </td>
                                                <td className="px-3 py-2 whitespace-nowrap">
                                                    {b.client?.name || "-"}
                                                </td>
                                                <td className="px-3 py-2 whitespace-nowrap">
                                                    {b.client?.email || "-"}
                                                </td>
                                                <td className="px-3 py-2 whitespace-nowrap">
                                                    {b.client?.phone || "-"}
                                                </td>
                                                <td className="px-3 py-2 whitespace-nowrap">
                                                    {b.start_date}
                                                </td>
                                                <td className="px-3 py-2 whitespace-nowrap">
                                                    {b.end_date}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

/* ────────────────────────────────── MAIN COMPONENT ────────────────────────────────── */
const UnitContent = () => {
    const { auth } = usePage().props;
    const user = auth?.user;

    // Filters
    const [searchTerm, setSearchTerm] = useState("");
    const [status, setStatus] = useState("");
    const [category, setCategory] = useState("");

    // Pagination
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const perPageOptions = [5, 10, 20, 50];

    const [loading, setLoading] = useState(false);
    const [unitsPage, setUnitsPage] = useState({
        data: [],
        current_page: 1,
        last_page: 1,
        links: [],
        total: 0,
    });

    // Delete Confirm
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [pendingDeleteId, setPendingDeleteId] = useState(null);

    // Action Modal
    const [actionUnit, setActionUnit] = useState(null);

    // USER DROPDOWN (Bookings-style) - Logic is kept but not used here, assuming UserDropdown handles it
    const [showUserDropdown, setShowUserDropdown] = useState(false);
    const dropdownRef = useRef(null);

    // Close dropdown on outside click or Escape
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(e.target)
            ) {
                setShowUserDropdown(false);
            }
        };
        const handleEsc = (e) => {
            if (e.key === "Escape") setShowUserDropdown(false);
        };
        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleEsc);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleEsc);
        };
    }, []);

    /* ────────────── FETCH UNITS ────────────── */
    const fetchUnits = async (url = null) => {
        setLoading(true);
        try {
            const endpoint =
                url ??
                `/vendor/vehicles/list?${new URLSearchParams({
                    search: searchTerm || "",
                    status: status || "",
                    category: category || "",
                    per_page: String(itemsPerPage || 10),
                    page: String(unitsPage.current_page || 1),
                }).toString()}`;

            const res = await fetch(endpoint, { credentials: "same-origin" });
            if (!res.ok) throw new Error(`Failed to load: ${res.status}`);
            const json = await res.json();

            setUnitsPage({
                data: json.data ?? [],
                current_page: json.current_page ?? json.meta?.current_page ?? 1,
                last_page: json.last_page ?? json.meta?.last_page ?? 1,
                links: json.links ?? [],
                total: json.total ?? json.meta?.total ?? json.data?.length ?? 0,
                stats: json.stats ?? null,
            });
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        // Debounce search term update might be beneficial here for performance
        const timeoutId = setTimeout(() => {
            fetchUnits();
        }, 300); // Wait 300ms after search term stops changing
        return () => clearTimeout(timeoutId);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchTerm, status, category, itemsPerPage, unitsPage.current_page]);

    const handleAddUnitClick = () => router.visit('/vendors/addUnit');

    const goToLink = (link) => {
        if (link?.url && !link.active) {
            fetchUnits(link.url);
            try {
                const u = new URL(link.url, window.location.origin);
                const p = Number(u.searchParams.get("page") || "1");
                setUnitsPage((prev) => ({ ...prev, current_page: p }));
            } catch {}
        }
    };

    const goPrev = () => {
        if (unitsPage.current_page > 1)
            setUnitsPage((p) => ({ ...p, current_page: p.current_page - 1 }));
    };
    const goNext = () => {
        if (unitsPage.current_page < unitsPage.last_page)
            setUnitsPage((p) => ({ ...p, current_page: p.current_page + 1 }));
    };

    const onPerPageChange = (n) => {
        setItemsPerPage(n);
        setUnitsPage((p) => ({ ...p, current_page: 1 }));
    };
    const onStatusChange = (val) => {
        setStatus(val);
        setUnitsPage((p) => ({ ...p, current_page: 1 }));
    };
    const onCategoryChange = (val) => {
        setCategory(val);
        setUnitsPage((p) => ({ ...p, current_page: 1 }));
    };
    const onSearchEnter = (e) => {
        if (e.key === "Enter") {
            setUnitsPage((p) => ({ ...p, current_page: 1 }));
            fetchUnits();
        }
    };

    /* ────────────── DELETE FLOW ────────────── */
    const requestDelete = (id) => {
        setPendingDeleteId(id);
        setConfirmOpen(true);
    };
    const confirmDelete = () => {
        if (!pendingDeleteId) return;
        const id = pendingDeleteId;
        setConfirmOpen(false);
        setPendingDeleteId(null);

        setUnitsPage((prev) => ({
            ...prev,
            data: prev.data.filter((u) => u.id !== id),
            total: Math.max(0, (prev.total || 1) - 1),
        }));

        const csrf = getCsrf();
        router.delete(`/vendor/vehicles/${id}`, {
            preserveScroll: true,
            headers: csrf ? { "X-CSRF-TOKEN": csrf } : {},
            onError: (errors) => {
                console.error("Delete failed", errors);
                fetchUnits();
                alert("Failed to delete the unit.");
            },
        });
    };
    const cancelDelete = () => {
        setConfirmOpen(false);
        setPendingDeleteId(null);
    };

    const viewDetails = (unit) =>
        router.visit(`/vendors/unitDetails/${unit.id}`);
    const editUnit = (unit) => router.visit(`/vendors/addUnit/${unit.id}`);

    const unitStats = unitsPage.stats || {};
    const kpiCards = [
        { label: "Total Vehicles", value: unitStats.total ?? unitsPage.total ?? 0, icon: Car, tone: "blue" },
        { label: "Available", value: unitStats.available ?? 0, icon: CheckCircle2, tone: "green" },
        { label: "Pending Approval", value: unitStats.pending ?? 0, icon: Clock, tone: "amber" },
        { label: "Maintenance", value: unitStats.maintenance ?? 0, icon: Wrench, tone: "orange" },
    ];
    const KPI_TONES = {
        blue: "bg-[#EEF4FF] border-[#D5E3FB] [&_.ic]:bg-[#D9E6FF] [&_.ic]:text-[#1D4FD8]",
        green: "bg-[#EDFAF2] border-[#CDEFDB] [&_.ic]:bg-[#D2F3E0] [&_.ic]:text-[#15803D]",
        amber: "bg-[#FFF8EC] border-[#FBE7C2] [&_.ic]:bg-[#FFEBC8] [&_.ic]:text-[#B45309]",
        orange: "bg-[#FFF4EA] border-[#FBDDBF] [&_.ic]:bg-[#FDE2C4] [&_.ic]:text-[#C2410C]",
    };
    const statusPill = (label) =>
        label === "Available"
            ? "bg-[#DCFCE7] text-[#166534]"
            : label === "Pending"
            ? "bg-[#FEF3C7] text-[#92400E]"
            : label === "Maintenance"
            ? "bg-[#FFEDD5] text-[#9A3412]"
            : "bg-[#F3F4F6] text-[#374151]";
    const filterSelectCls =
        "h-[40px] rounded-[10px] border border-[#D5DCE6] bg-white px-3 text-[13px] font-[500] text-[#374151] outline-none focus:border-[#0955AC] focus:ring-0";

    return (
        <div className="flex flex-col gap-5 w-full h-auto px-4 sm:px-6 lg:px-8 xl:pr-8 xl:pl-6 pt-6 pb-12">
            {/* Header */}
            <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#EAF1FF] text-[#0955AC]">
                    <Car size={22} />
                </span>
                <div>
                    <h1 className="figtree text-[28px] leading-tight sm:text-[34px] font-[700] text-[#0F2A52]">
                        Vehicle Rental Units
                    </h1>
                    <p className="text-[14px] text-[#4B5563] mt-1">
                        Manage your vehicle inventory, update status and keep track of availability.
                    </p>
                </div>
            </div>

            {/* KPI row */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                {kpiCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <div key={card.label} className={`rounded-[14px] border px-4 py-3.5 ${KPI_TONES[card.tone]}`}>
                            <div className="flex items-center gap-3">
                                <span className="ic flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]">
                                    <Icon size={19} />
                                </span>
                                <div className="min-w-0">
                                    <p className="text-[12px] text-[#4B5563] font-[600] leading-tight">{card.label}</p>
                                    <p className="text-[26px] leading-none font-[700] mt-1.5 text-[#111827]">{card.value}</p>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Filters */}
            <div className="bg-white rounded-[14px] border border-[#D5DCE6] shadow-sm p-4">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex-1 min-w-[220px] h-[40px] bg-[#F3F4F6] rounded-[10px] flex items-center gap-2 px-3">
                        <Search size={16} className="text-[#4B5563]" />
                        <input
                            type="text"
                            className="w-full bg-transparent text-[13px] border-0 outline-none ring-0 focus:border-transparent focus:outline-none focus:ring-0"
                            placeholder="Search by vehicle no, brand, model…"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onKeyDown={onSearchEnter}
                        />
                    </div>
                    <select className={filterSelectCls} value={category} onChange={(e) => onCategoryChange(e.target.value)}>
                        <option value="">All Categories</option>
                        <option value="Land">Land</option>
                        <option value="Air">Air</option>
                        <option value="Sea">Sea</option>
                    </select>
                    <select className={filterSelectCls} value={status} onChange={(e) => onStatusChange(e.target.value)}>
                        <option value="">All Status</option>
                        <option value="Available">Available</option>
                        <option value="Pending">Pending</option>
                        <option value="Maintenance">Maintenance</option>
                    </select>
                    <button
                        className="h-[40px] px-5 bg-[#0955AC] hover:bg-[#074688] text-[13px] rounded-[10px] text-white font-[700] shrink-0 inline-flex items-center gap-1.5 shadow-sm"
                        onClick={handleAddUnitClick}
                    >
                        <Plus size={16} />
                        Add Unit
                    </button>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-[14px] border border-[#D5DCE6] shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full text-left text-[13px] whitespace-nowrap">
                        <thead className="bg-[#EEF3FA] text-[#374151]">
                            <tr>
                                <th className="px-4 py-3 font-[700]">Vehicle</th>
                                <th className="px-4 py-3 font-[700]">Vehicle No.</th>
                                <th className="px-4 py-3 font-[700]">Year</th>
                                <th className="px-4 py-3 font-[700]">Category</th>
                                <th className="px-4 py-3 font-[700]">Fuel</th>
                                <th className="px-4 py-3 font-[700]">Transmission</th>
                                <th className="px-4 py-3 font-[700]">Rate (Daily)</th>
                                <th className="px-4 py-3 font-[700]">Status</th>
                                <th className="px-4 py-3 font-[700] text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && (
                                <tr>
                                    <td colSpan={9} className="px-4 py-10 text-center text-[#4B5563]">Loading units…</td>
                                </tr>
                            )}
                            {!loading && unitsPage.data.length === 0 && (
                                <tr>
                                    <td colSpan={9} className="px-4 py-10 text-center text-[#4B5563]">
                                        No units found. Try adjusting your filters.
                                    </td>
                                </tr>
                            )}
                            {!loading && unitsPage.data.map((unit) => (
                                <tr key={unit.id} className="border-t border-[#EEF1F5] hover:bg-[#F8FAFF] transition-colors">
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            <img
                                                src={unit.image || car1}
                                                alt=""
                                                className="h-[44px] w-[68px] rounded-[8px] bg-[#F3F4F6] object-contain"
                                                loading="lazy"
                                                onError={(e) => {
                                                    if (e.currentTarget.src !== car1) e.currentTarget.src = car1;
                                                }}
                                            />
                                            <div className="min-w-0">
                                                <p className="font-[700] text-[#111827] truncate">{unit.brand} {unit.model}</p>
                                                <p className="text-[12px] text-[#4B5563] truncate">{unit.brand}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-[#374151]">{unit.registration || "-"}</td>
                                    <td className="px-4 py-3 text-[#374151]">{unit.year || "-"}</td>
                                    <td className="px-4 py-3 text-[#374151]">{unit.body_type || unit.category || "-"}</td>
                                    <td className="px-4 py-3 text-[#374151]">{unit.fuel_type ?? unit.fuelType ?? "-"}</td>
                                    <td className="px-4 py-3 text-[#374151]">{unit.transmission ?? "-"}</td>
                                    <td className="px-4 py-3 font-[600] text-[#111827]">
                                        {unit.currency || "LKR"} {Number(unit.price ?? 0).toLocaleString()}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-[700] ${statusPill(unit.status)}`}>
                                            {unit.status || "—"}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <ViewButton onClick={() => viewDetails(unit)} />
                                            <ActionButton onClick={() => setActionUnit(unit)} />
                                            <button
                                                type="button"
                                                className="size-[34px] rounded-[8px] border border-[#BFD3EE] text-[#0955AC] flex items-center justify-center hover:bg-[#F4F8FF]"
                                                onClick={() => editUnit(unit)}
                                                aria-label="Edit"
                                            >
                                                <Pencil size={15} />
                                            </button>
                                            <button
                                                type="button"
                                                className="size-[34px] rounded-[8px] border border-[#F5C2C2] text-[#DC2626] flex items-center justify-center hover:bg-[#FFF5F5]"
                                                onClick={() => requestDelete(unit.id)}
                                                aria-label="Delete"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            <>
                    {/* Pagination */}
                    <div className="flex flex-wrap justify-between items-center gap-4 mt-12">
                        <div className="flex items-center">
                            <span className="mr-3 text-[#595959] text-[14px] whitespace-nowrap">
                                Results per page
                            </span>
                            <select
                                className="rounded px-3 py-1 font-[600] text-[15px] bg-[#F4F3F3] outline-none border-0 ring-0 focus:outline-none focus:ring-0"
                                value={itemsPerPage}
                                onChange={(e) =>
                                    onPerPageChange(Number(e.target.value))
                                }
                            >
                                {perPageOptions.map((opt) => (
                                    <option key={opt} value={opt}>
                                        {opt}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                className="px-3 py-1 size-[40px] rounded-[4px] bg-[#F4F3F3] disabled:opacity-50"
                                onClick={goPrev}
                                disabled={unitsPage.current_page <= 1}
                            >
                                <span className="text-lg">&lt;</span>
                            </button>

                            {unitsPage.links
                                ?.filter(
                                    (l) =>
                                        ![
                                            "&laquo; Previous",
                                            "Next &raquo;",
                                        ].includes(l.label)
                                )
                                .map((l, idx) => (
                                    <button
                                        key={idx}
                                        className={`px-3 py-1 text-[15px] font-[600] rounded-[4px] size-[40px] bg-[#F4F3F3] ${
                                            l.active
                                                ? "text-[#0955AC] border-[2px] border-[#0955AC]"
                                                : ""
                                        }`}
                                        onClick={() => goToLink(l)}
                                        disabled={!l.url}
                                        dangerouslySetInnerHTML={{
                                            __html: l.label,
                                        }}
                                    />
                                ))}

                            <button
                                className="px-3 py-1 size-[40px] rounded-[4px] bg-[#F4F3F3] disabled:opacity-50"
                                onClick={goNext}
                                disabled={
                                    unitsPage.current_page >=
                                    unitsPage.last_page
                                }
                            >
                                <span className="text-lg">&gt;</span>
                            </button>
                        </div>
                    </div>
                </>

            {/* Action Modal */}
            <MaintenanceActionModal
                open={!!actionUnit}
                unit={actionUnit}
                onClose={() => setActionUnit(null)}
                onMaintenanceSaved={() => {
                    // Refresh data after successful maintenance save
                    fetchUnits();
                    setActionUnit(null);
                }}
            />
        </div>
    );
};

export default UnitContent;

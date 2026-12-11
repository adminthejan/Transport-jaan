import React, { useMemo, useState } from "react";
import {
    Calendar,
    Car,
    Clock,
    Compass,
    MapPin,
    Navigation,
    Search,
    User,
    Wrench,
} from "lucide-react";

import map from "../../../assets/vendors/tracking/map.svg";
import car1 from "../../../assets/vendors/dashboard/icons/car1.svg";
import car3 from "../../../assets/vendors/dashboard/icons/car3.svg";
import proPicTwo from "../../../assets/vendors/tracking/proPic.svg";

const cardCls =
    "rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]";

const INITIAL_FLEET = [
    {
        id: "TRK-VR-101",
        driver: "Fiona Brown",
        vehicle: "BMW LX3",
        plate: "WP CAB-1234",
        status: "On Trip",
        route: "Colombo → Kandy",
        eta: "1h 25m",
        distance: "114 km",
        speed: "68 km/h",
        pickup: "Colombo 03",
        dropoff: "Kandy City",
        startDate: "24 Sep 2026",
        endDate: "26 Sep 2026",
        img: car1,
    },
    {
        id: "TRK-VR-102",
        driver: "Kasun Perera",
        vehicle: "Toyota Corolla",
        plate: "WP CAE-5678",
        status: "On Trip",
        route: "Colombo → Galle",
        eta: "55m",
        distance: "92 km",
        speed: "82 km/h",
        pickup: "Katunayake (CMB)",
        dropoff: "Galle Fort",
        startDate: "24 Sep 2026",
        endDate: "27 Sep 2026",
        img: car3,
    },
    {
        id: "TRK-VR-103",
        driver: "Nimal Silva",
        vehicle: "Suzuki Alto",
        plate: "WP CAA-7788",
        status: "Idle",
        route: "Depot Standby",
        eta: "—",
        distance: "0 km",
        speed: "0 km/h",
        pickup: "Negombo Hub",
        dropoff: "—",
        startDate: "—",
        endDate: "—",
        img: car1,
    },
    {
        id: "TRK-VR-104",
        driver: "Ruwan Jayawardena",
        vehicle: "Toyota Hiace",
        plate: "WP VAN-3344",
        status: "Maintenance",
        route: "Service Bay 2",
        eta: "—",
        distance: "0 km",
        speed: "0 km/h",
        pickup: "Colombo Service Center",
        dropoff: "—",
        startDate: "—",
        endDate: "—",
        img: car3,
    },
];

const statusBadge = (status) => {
    if (status === "On Trip") return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (status === "Idle") return "bg-blue-50 text-[#0955AC] border-blue-200";
    return "bg-amber-50 text-amber-700 border-amber-200";
};

const TrackingContent = () => {
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [selectedId, setSelectedId] = useState(INITIAL_FLEET[0].id);

    const filteredFleet = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return INITIAL_FLEET.filter((item) => {
            const matchesSearch =
                !q ||
                item.driver.toLowerCase().includes(q) ||
                item.vehicle.toLowerCase().includes(q) ||
                item.plate.toLowerCase().includes(q) ||
                item.route.toLowerCase().includes(q);
            const matchesStatus = statusFilter === "All" || item.status === statusFilter;
            return matchesSearch && matchesStatus;
        });
    }, [searchQuery, statusFilter]);

    const selectedVehicle =
        INITIAL_FLEET.find((v) => v.id === selectedId) || filteredFleet[0] || INITIAL_FLEET[0];

    const kpis = [
        { label: "Total Tracked", value: INITIAL_FLEET.length, icon: Car, tone: "bg-blue-50 text-[#0955AC]" },
        { label: "Active On Trip", value: INITIAL_FLEET.filter((f) => f.status === "On Trip").length, icon: Navigation, tone: "bg-emerald-50 text-emerald-700" },
        { label: "Idle / Standby", value: INITIAL_FLEET.filter((f) => f.status === "Idle").length, icon: Compass, tone: "bg-sky-50 text-sky-700" },
        { label: "In Maintenance", value: INITIAL_FLEET.filter((f) => f.status === "Maintenance").length, icon: Wrench, tone: "bg-amber-50 text-amber-700" },
    ];

    return (
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="figtree text-[24px] sm:text-[28px] font-[700] text-slate-900 tracking-tight">
                        Fleet Live Tracking
                    </h1>
                    <p className="text-[13px] text-slate-500 mt-0.5">
                        Monitor active vehicle trips, driver assignments and live routes in real-time.
                    </p>
                </div>
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12px] font-[600] self-start md:self-auto">
                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                    GPS Telemetry Active
                </span>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {kpis.map((c) => {
                    const Icon = c.icon;
                    return (
                        <div key={c.label} className={`${cardCls} p-4 flex items-center justify-between gap-3`}>
                            <div>
                                <p className="text-[12px] font-[500] text-slate-500">{c.label}</p>
                                <p className="text-[24px] font-[700] text-slate-900 mt-1 leading-tight">{c.value}</p>
                            </div>
                            <div className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${c.tone}`}>
                                <Icon className="size-5" />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Main Split: Fleet List + Live Map & Telemetry */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Left: Vehicle List */}
                <div className={`${cardCls} xl:col-span-5 p-5 flex flex-col gap-4`}>
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[16px] font-[700] text-slate-900">Fleet Units</h2>
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-[12px] font-[600] text-slate-700"
                        >
                            <option value="All">All Status</option>
                            <option value="On Trip">On Trip</option>
                            <option value="Idle">Idle</option>
                            <option value="Maintenance">Maintenance</option>
                        </select>
                    </div>

                    <div className="relative">
                        <Search className="size-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search driver, vehicle, plate..."
                            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30 focus:bg-white"
                        />
                    </div>

                    <div className="space-y-3 overflow-y-auto max-h-[520px] pr-1">
                        {filteredFleet.map((item) => {
                            const active = selectedVehicle?.id === item.id;
                            return (
                                <div
                                    key={item.id}
                                    onClick={() => setSelectedId(item.id)}
                                    className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center gap-3.5 ${
                                        active
                                            ? "border-[#0955AC] bg-blue-50/40 ring-1 ring-[#0955AC]/20"
                                            : "border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                                    }`}
                                >
                                    <img
                                        src={item.img}
                                        alt={item.vehicle}
                                        className="w-16 h-12 object-cover rounded-lg bg-slate-50 border border-slate-100 shrink-0"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-[14px] font-[700] text-slate-900 truncate">{item.driver}</p>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-[600] border shrink-0 ${statusBadge(item.status)}`}>
                                                {item.status}
                                            </span>
                                        </div>
                                        <p className="text-[12px] text-slate-600 font-[500] truncate mt-0.5">
                                            {item.vehicle} · <span className="text-slate-500">{item.plate}</span>
                                        </p>
                                        <p className="text-[11px] text-[#0955AC] font-[500] truncate mt-1 flex items-center gap-1">
                                            <MapPin className="size-3 shrink-0" />
                                            {item.route}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                        {filteredFleet.length === 0 && (
                            <p className="text-center text-slate-500 text-[13px] py-10">No matching vehicles found.</p>
                        )}
                    </div>
                </div>

                {/* Right: Map & Selected Trip Telemetry */}
                <div className={`${cardCls} xl:col-span-7 p-5 flex flex-col gap-5`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                        <div className="flex items-center gap-3">
                            <img src={proPicTwo} alt={selectedVehicle.driver} className="size-11 rounded-full object-cover border border-slate-200" />
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-[16px] font-[700] text-slate-900">{selectedVehicle.vehicle}</h2>
                                    <span className="text-[11px] font-[600] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                                        {selectedVehicle.plate}
                                    </span>
                                </div>
                                <p className="text-[12px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                                    <User className="size-3.5" /> Driver: <span className="font-[600] text-slate-700">{selectedVehicle.driver}</span>
                                </p>
                            </div>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-[12px] font-[600] border self-start sm:self-auto ${statusBadge(selectedVehicle.status)}`}>
                            {selectedVehicle.status}
                        </span>
                    </div>

                    {/* Map Preview */}
                    <div className="relative rounded-xl overflow-hidden border border-slate-200/80 bg-slate-50 h-[280px] flex items-center justify-center">
                        <img src={map} alt="Live Tracking Map" className="w-full h-full object-cover" />
                        <div className="absolute bottom-3 left-3 right-3 bg-white/95 backdrop-blur rounded-xl border border-slate-200/80 p-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                            <div className="flex items-center gap-2 text-[12px]">
                                <MapPin className="size-4 text-[#0955AC]" />
                                <span className="font-[600] text-slate-800">{selectedVehicle.pickup}</span>
                                <span className="text-slate-500">→</span>
                                <span className="font-[600] text-slate-800">{selectedVehicle.dropoff}</span>
                            </div>
                            <span className="text-[12px] font-[700] text-[#0955AC]">Speed: {selectedVehicle.speed}</span>
                        </div>
                    </div>

                    {/* Telemetry Metrics */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100">
                            <p className="text-[11px] text-slate-500 flex items-center gap-1"><Clock className="size-3" /> ETA</p>
                            <p className="text-[15px] font-[700] text-slate-900 mt-1">{selectedVehicle.eta}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100">
                            <p className="text-[11px] text-slate-500 flex items-center gap-1"><Navigation className="size-3" /> Distance</p>
                            <p className="text-[15px] font-[700] text-slate-900 mt-1">{selectedVehicle.distance}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100">
                            <p className="text-[11px] text-slate-500 flex items-center gap-1"><Calendar className="size-3" /> Start</p>
                            <p className="text-[13px] font-[600] text-slate-800 mt-1">{selectedVehicle.startDate}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100">
                            <p className="text-[11px] text-slate-500 flex items-center gap-1"><Calendar className="size-3" /> Return</p>
                            <p className="text-[13px] font-[600] text-slate-800 mt-1">{selectedVehicle.endDate}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TrackingContent;

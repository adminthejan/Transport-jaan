// resources/js/Pages/Web/components/vendors/clients/ClientContent.jsx
import React, { useMemo } from "react";
import { usePage } from "@inertiajs/react";
import { Users, UserCheck, UserPlus, UserX } from "lucide-react";

import ClientTable from "./ClientTable";

const cardCls =
    "rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]";

const ClientContent = () => {
    const { clients: clientsData, stats } = usePage().props;

    const kpis = useMemo(() => {
        const allClients = [
            ...(clientsData?.land || []),
            ...(clientsData?.air || []),
            ...(clientsData?.sea || []),
        ];
        const total = stats?.total ?? allClients.length;
        const active = stats?.active ?? allClients.filter((c) => Number(c.totalBookings || 0) > 0).length;
        const newCount = stats?.new ?? allClients.filter((c) => Number(c.totalBookings || 0) <= 1).length;
        const inactive = stats?.inactive ?? Math.max(0, total - active);
        return { total, active, newCount, inactive };
    }, [clientsData, stats]);

    const statCards = [
        { label: "Total Clients", value: kpis.total, sub: "All registered customers", icon: Users, tone: "bg-blue-50 text-[#0955AC]" },
        { label: "Active Clients", value: kpis.active, sub: "With recent bookings", icon: UserCheck, tone: "bg-emerald-50 text-emerald-600" },
        { label: "New Clients", value: kpis.newCount, sub: "Recently onboarded", icon: UserPlus, tone: "bg-amber-50 text-amber-600" },
        { label: "Inactive Clients", value: kpis.inactive, sub: "No recent activity", icon: UserX, tone: "bg-rose-50 text-rose-600" },
    ];

    return (
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="figtree text-[24px] sm:text-[28px] font-[700] text-slate-900 tracking-tight">
                        Vehicle Rental Clients
                    </h1>
                    <p className="text-[13px] text-slate-500 mt-0.5">
                        Manage your customers and their booking history.
                    </p>
                </div>
            </div>

            {/* 4 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {statCards.map((c) => {
                    const Icon = c.icon;
                    return (
                        <div key={c.label} className={`${cardCls} p-4 flex items-center justify-between gap-3`}>
                            <div className="min-w-0">
                                <p className="text-[12px] font-[500] text-slate-500 truncate">{c.label}</p>
                                <p className="text-[24px] font-[700] text-slate-900 mt-1 leading-tight">{c.value}</p>
                                <p className="text-[11px] text-slate-400 mt-1 truncate">{c.sub}</p>
                            </div>
                            <div className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${c.tone}`}>
                                <Icon className="size-5" />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Client Table */}
            <div className={`${cardCls} p-5 sm:p-6`}>
                <ClientTable />
            </div>
        </div>
    );
};

export default ClientContent;

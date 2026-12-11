import React from "react";
import { Head } from "@inertiajs/react";
import ClientShell from "./ClientShell";
import Hero from "../../components/client/warehouseBooking/Hero";

const WarehouseBookingDashboard = () => {
    return (
        <div className="bg-gradient-to-b from-[#F5F8FF] via-[#F8FAFC] to-[#F8FAFC] min-h-screen">
            <Head title="Warehouse Management Dashboard" />
            <ClientShell>

            <Hero />
            </ClientShell>
        </div>
    );
};

export default WarehouseBookingDashboard;

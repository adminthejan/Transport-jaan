import React from "react";
import { Head } from "@inertiajs/react";
import ClientShell from "./ClientShell";
import Hero from "../../components/client/warehouseBooking/Hero";

const WarehouseBookingDashboard = () => {
    return (
        <div className="bg-gradient-to-b from-[#E3EAF5] via-[#E9EEF5] to-[#E9EEF5] min-h-screen">
            <Head title="Warehouse Management Dashboard" />
            <ClientShell>

            <Hero />
            </ClientShell>
        </div>
    );
};

export default WarehouseBookingDashboard;

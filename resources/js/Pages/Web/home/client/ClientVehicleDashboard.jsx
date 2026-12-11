import React from "react";
import { Head } from "@inertiajs/react";
import ClientShell from "./ClientShell";
import Hero from "../../components/client/Hero";

const ClientVehicleDashboard = ({ bookings = [], vehicles = [], monthlyData = [] }) => {
    return (
        <div className="bg-gradient-to-b from-[#F5F8FF] via-[#F8FAFC] to-[#F8FAFC] min-h-screen">
            <Head title="Vehicle Rentals Dashboard" />
            <ClientShell>

            <Hero bookings={bookings} vehicles={vehicles} monthlyData={monthlyData} />
            </ClientShell>
        </div>
    );
};

export default ClientVehicleDashboard;

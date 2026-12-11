import React from "react";
import { Head } from "@inertiajs/react";
import ClientShell from "./ClientShell";
import Hero from "../../components/client/ticketBooking/Hero";

const ClientTicketBookingDashboard = ({ bookings, monthlyData }) => {
    return (
        <div className="bg-gradient-to-b from-[#E3EAF5] via-[#E9EEF5] to-[#E9EEF5] min-h-screen">
            <Head title="Ticket Booking Dashboard" />
            <ClientShell>

            <Hero bookings={bookings} monthlyData={monthlyData} />
            </ClientShell>
        </div>
    );
};

export default ClientTicketBookingDashboard;

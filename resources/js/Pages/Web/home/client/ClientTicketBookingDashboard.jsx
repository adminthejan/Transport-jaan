import React from "react";
import { Head } from "@inertiajs/react";
import ClientShell from "./ClientShell";
import Hero from "../../components/client/ticketBooking/Hero";

const ClientTicketBookingDashboard = ({ bookings, monthlyData }) => {
    return (
        <div className="bg-gradient-to-b from-[#F5F8FF] via-[#F8FAFC] to-[#F8FAFC] min-h-screen">
            <Head title="Ticket Booking Dashboard" />
            <ClientShell>

            <Hero bookings={bookings} monthlyData={monthlyData} />
            </ClientShell>
        </div>
    );
};

export default ClientTicketBookingDashboard;

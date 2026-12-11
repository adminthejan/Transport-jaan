import React from 'react'
import { Head } from "@inertiajs/react";
import ClientShell from "./ClientShell";
import Hero from "../../components/client/freightBooking/Hero";

const FreightBookingDashboard = () => {
  return (
    <div className="bg-gradient-to-b from-[#F5F8FF] via-[#F8FAFC] to-[#F8FAFC] min-h-screen">
     <Head title="Freight Booking Dashboard" />
     <ClientShell>

     <Hero />
     </ClientShell>
    </div>
  )
}

export default FreightBookingDashboard;

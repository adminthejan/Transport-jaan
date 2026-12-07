import React from "react";
import { usePage } from "@inertiajs/react";
import VendorShellLayout from "../../../../Components/vendors/VendorShellLayout";
import VendorAllBookings from "./allBookings/VendorAllBookings";
import ActionRequired from "../../components/vendors/ActionRequired";

const AllBookingsDashboard = () => {
    const { allBookings, statistics, monthlyData, actions } = usePage().props;

    return (
        <VendorShellLayout activeService="All Bookings">
            <div className="px-4 pt-6 lg:px-6">
                <ActionRequired actions={actions} />
            </div>
            <VendorAllBookings
                allBookings={allBookings}
                statistics={statistics}
                monthlyData={monthlyData}
            />
        </VendorShellLayout>
    );
};

export default AllBookingsDashboard;

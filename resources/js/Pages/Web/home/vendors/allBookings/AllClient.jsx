import React from "react";
import UnverifiedBanner from "./UnverifiedBanner";
import VendorShellLayout from "../../../../../Components/vendors/VendorShellLayout";
import ClientTable from "../../../components/vendors/clients/ClientTable";

const AllClient = () => {
    return (
        <VendorShellLayout activeService="All Bookings">
            <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6">
                <div>
                    <h1 className="figtree text-[24px] sm:text-[28px] font-[700] text-slate-900 tracking-tight">
                        All Clients
                    </h1>
                    <p className="text-[13px] text-slate-500 mt-0.5">
                        View and manage customers across all your active transport services.
                    </p>
                </div>

                <UnverifiedBanner />

                <div className="rounded-2xl border border-slate-200/70 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]">
                    <ClientTable />
                </div>
            </div>
        </VendorShellLayout>
    );
};

export default AllClient;

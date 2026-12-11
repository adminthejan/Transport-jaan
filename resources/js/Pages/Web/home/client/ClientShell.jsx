import React from "react";
import ClientHeader from "./ClientHeader";
import ClientSidebar from "./ClientSidebar";
import BackToDashboard from "./BackToDashboard";

// Header + sidebar frame shared by every client dashboard page.
const ClientShell = ({ children }) => (
    <>
        <ClientHeader />
        <div className="mx-auto flex w-full max-w-[1760px] items-start lg:pl-6">
            <ClientSidebar />
            <div className="min-w-0 flex-1">
                {/* The sidebar is hidden on small screens. */}
                <BackToDashboard className="lg:hidden" />
                {children}
            </div>
        </div>
    </>
);

export default ClientShell;

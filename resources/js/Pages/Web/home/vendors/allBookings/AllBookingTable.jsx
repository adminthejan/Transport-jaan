import React from "react";
import { usePage } from "@inertiajs/react";

const DUMMY_BOOKINGS = [
    {
        id: "BK-001", date: "Feb 20, 2025", customer: "John Doe",
        transport: "Vehicle Rental", details: "CAB-1234", duration: "Economy",
        startDate: "Mar 1, 2025", endDate: "Mar 5, 2025",
        price: "Rs. 5,000", paymentStatus: "Paid", status: "Confirmed",
    },
    {
        id: "BK-002", date: "Feb 19, 2025", customer: "Jane Smith",
        transport: "Ticket Booking", details: "UL315", duration: "Business",
        startDate: "Feb 25, 2025", endDate: "Feb 28, 2025",
        price: "Rs. 15,000", paymentStatus: "Paid", status: "Completed",
    },
    {
        id: "BK-003", date: "Feb 18, 2025", customer: "Ahmed Khan",
        transport: "Warehouse Rental", details: "WH-001", duration: "Monthly",
        startDate: "Mar 1, 2025", endDate: "Mar 31, 2025",
        price: "Rs. 8,500", paymentStatus: "Pending", status: "Pending",
    },
];

const formatDate = (dateString) => {
    if (!dateString) return "—";
    if (String(dateString).includes("T")) return String(dateString).split("T")[0];
    return dateString;
};

const paymentBadge = (status) => {
    const s = String(status || "").toLowerCase();
    if (s === "paid") return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (s === "pending") return "bg-rose-50 text-rose-700 border-rose-200";
    return "bg-amber-50 text-amber-700 border-amber-200";
};

const statusBadge = (status) => {
    const s = String(status || "").toLowerCase();
    if (s === "confirmed" || s === "completed" || s === "returned" || s === "paid")
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (s === "active" || s === "ongoing")
        return "bg-blue-50 text-[#0955AC] border-blue-200";
    if (s === "cancelled")
        return "bg-rose-50 text-rose-700 border-rose-200";
    return "bg-amber-50 text-amber-700 border-amber-200";
};

const AllBookingTable = ({ bookings, rows }) => {
    const { auth } = usePage().props;
    const user = auth?.user;
    const isVerified = user?.status === "verified" || user?.status === "Verified";

    const raw = bookings ?? rows ?? [];
    const source = !isVerified && raw.length === 0 ? DUMMY_BOOKINGS : raw;
    const tableData = source.map((row) => ({
        ...row,
        startDate: formatDate(row.startDate),
        endDate: formatDate(row.endDate),
    }));

    if (tableData.length === 0) {
        return (
            <div className="py-12 w-full flex flex-col items-center justify-center text-slate-400">
                <p className="text-[15px] font-[600] text-slate-600">No bookings found</p>
                <p className="text-[12px] mt-0.5">Try adjusting your filters</p>
            </div>
        );
    }

    return (
        <div className="w-full">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="border-y border-slate-100 bg-slate-50/80 text-[11px] font-[600] text-slate-500 uppercase tracking-wider">
                            <th className="py-3 px-3">Booking ID</th>
                            <th className="py-3 px-3">Booking Date</th>
                            <th className="py-3 px-3">Client Name</th>
                            <th className="py-3 px-3">Service</th>
                            <th className="py-3 px-3">Travel Dates</th>
                            <th className="py-3 px-3">Payment Status</th>
                            <th className="py-3 px-3 text-right">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[13px]">
                        {tableData.map((row, index) => (
                            <tr key={index} className="hover:bg-slate-50/70 transition-colors">
                                <td className="py-3.5 px-3 font-[600] text-[#0955AC] whitespace-nowrap">{row.id}</td>
                                <td className="py-3.5 px-3 text-slate-500 whitespace-nowrap">{row.date}</td>
                                <td className="py-3.5 px-3 font-[500] text-slate-800 whitespace-nowrap">{row.customer}</td>
                                <td className="py-3.5 px-3 text-slate-700 font-[500] whitespace-nowrap">{row.transport}</td>
                                <td className="py-3.5 px-3 text-[12px] text-slate-500 whitespace-nowrap">
                                    <div>Start: <span className="font-[600] text-slate-700">{row.startDate}</span></div>
                                    <div>End: <span className="font-[600] text-slate-700">{row.endDate}</span></div>
                                </td>
                                <td className="py-3.5 px-3 whitespace-nowrap">
                                    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-[600] border capitalize ${paymentBadge(row.paymentStatus)}`}>
                                        {row.paymentStatus || "Pending"}
                                    </span>
                                </td>
                                <td className="py-3.5 px-3 text-right whitespace-nowrap">
                                    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-[600] border capitalize ${statusBadge(row.status)}`}>
                                        {row.status || "Pending"}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Mobile View */}
            <div className="md:hidden space-y-3">
                {tableData.map((row, index) => (
                    <div key={index} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-[13px] space-y-2">
                        <div className="flex justify-between items-center">
                            <span className="font-[700] text-[#0955AC]">{row.id}</span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-[600] border capitalize ${statusBadge(row.status)}`}>
                                {row.status}
                            </span>
                        </div>
                        <div className="flex justify-between"><span className="text-slate-500">Client</span><span className="font-[600]">{row.customer}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Service</span><span className="font-[500]">{row.transport}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Dates</span><span className="text-[12px]">{row.startDate} → {row.endDate}</span></div>
                        <div className="flex justify-between items-center pt-2 border-t border-slate-200/70">
                            <span className="font-[700] text-slate-900">{row.price}</span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-[600] border capitalize ${paymentBadge(row.paymentStatus)}`}>
                                {row.paymentStatus}
                            </span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default AllBookingTable;

import React, { useState, useEffect } from "react";

const CarBookingTable = ({ rows = [] }) => {
    const data = Array.isArray(rows) ? rows : rows?.data || [];
    const safe = Array.isArray(data) ? data : [];

    const [isMobile, setIsMobile] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const totalPages = Math.max(1, Math.ceil(safe.length / itemsPerPage));
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginatedRows = safe.slice(startIndex, endIndex);

    useEffect(() => {
        setCurrentPage(1);
    }, [rows, itemsPerPage]);

    useEffect(() => {
        if (currentPage > totalPages) setCurrentPage(totalPages);
    }, [currentPage, totalPages]);

    const goToPage = (page) => {
        if (page >= 1 && page <= totalPages) setCurrentPage(page);
    };

    const getPageNumbers = () => {
        if (totalPages <= 4) return Array.from({ length: totalPages }, (_, i) => i + 1);
        if (currentPage <= 2) return [1, 2, 3, 4];
        if (currentPage >= totalPages - 1) {
            return [totalPages - 3, totalPages - 2, totalPages - 1, totalPages].filter((p) => p > 0);
        }
        return [currentPage - 1, currentPage, currentPage + 1];
    };

    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 767px)");
        const handleChange = (e) => setIsMobile(e.matches);
        setIsMobile(mediaQuery.matches);
        mediaQuery.addEventListener("change", handleChange);
        return () => mediaQuery.removeEventListener("change", handleChange);
    }, []);

    const paymentBadge = (status) => {
        const s = String(status || "").toLowerCase();
        if (s === "paid") return "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (s === "pending") return "bg-rose-50 text-rose-700 border-rose-200";
        return "bg-amber-50 text-amber-700 border-amber-200";
    };

    const statusBadge = (status) => {
        const s = String(status || "").toLowerCase();
        if (s === "confirmed" || s === "completed" || s === "returned")
            return "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (s === "ongoing") return "bg-blue-50 text-[#0955AC] border-blue-200";
        if (s === "cancelled") return "bg-rose-50 text-rose-700 border-rose-200";
        return "bg-amber-50 text-amber-700 border-amber-200";
    };

    if (isMobile) {
        return (
            <div className="space-y-3 pt-2">
                {paginatedRows.map((row, index) => (
                    <div key={index} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-2 text-[13px]">
                        <div className="flex justify-between items-center">
                            <span className="font-[700] text-[#0955AC]">{row.id}</span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-[600] border ${statusBadge(row.status)}`}>
                                {row.status}
                            </span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                            <span>Client</span>
                            <span className="font-[600] text-slate-900">{row.customer}</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                            <span>Vehicle</span>
                            <span className="font-[500] text-slate-800">{row.car} {row.plate ? `(${row.plate})` : ""}</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                            <span>Dates</span>
                            <span className="text-[12px]">{row.startDate} → {row.endDate}</span>
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t border-slate-200/70">
                            <span className="font-[700] text-slate-900">{row.price}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-[600] border ${paymentBadge(row.paymentStatus)}`}>
                                {row.paymentStatus}
                            </span>
                        </div>
                    </div>
                ))}
                {safe.length === 0 && (
                    <p className="text-center text-slate-400 text-[13px] py-8">No bookings yet.</p>
                )}
            </div>
        );
    }

    return (
        <div className="w-full">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="border-y border-slate-100 bg-slate-50/80 text-[11px] font-[600] text-slate-500 uppercase tracking-wider">
                            <th className="py-3 px-3">Book ID</th>
                            <th className="py-3 px-3">Booking Date</th>
                            <th className="py-3 px-3">Client Name</th>
                            <th className="py-3 px-3">Vehicle</th>
                            <th className="py-3 px-3">Plan</th>
                            <th className="py-3 px-3">Rental Period</th>
                            <th className="py-3 px-3">Payment</th>
                            <th className="py-3 px-3 text-right">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[13px]">
                        {paginatedRows.length > 0 ? (
                            paginatedRows.map((row, index) => (
                                <tr key={index} className="hover:bg-slate-50/70 transition-colors">
                                    <td className="py-3.5 px-3 font-[600] text-[#0955AC] whitespace-nowrap">{row.id}</td>
                                    <td className="py-3.5 px-3 text-slate-500 whitespace-nowrap">{row.date}</td>
                                    <td className="py-3.5 px-3 font-[500] text-slate-800 whitespace-nowrap">{row.customer}</td>
                                    <td className="py-3.5 px-3 whitespace-nowrap">
                                        <div className="font-[600] text-slate-800">{row.car}</div>
                                        {row.plate && (
                                            <span className="inline-block mt-0.5 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-[500]">
                                                {row.plate}
                                            </span>
                                        )}
                                    </td>
                                    <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">{row.duration}</td>
                                    <td className="py-3.5 px-3 text-[12px] text-slate-500 whitespace-nowrap">
                                        <div>Start: <span className="font-[600] text-slate-700">{row.startDate}</span></div>
                                        <div>End: <span className="font-[600] text-slate-700">{row.endDate}</span></div>
                                    </td>
                                    <td className="py-3.5 px-3 whitespace-nowrap">
                                        <div className="font-[700] text-slate-900">{row.price}</div>
                                        <span className={`inline-flex mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-[600] border ${paymentBadge(row.paymentStatus)}`}>
                                            {row.paymentStatus}
                                        </span>
                                    </td>
                                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-[600] border ${statusBadge(row.status)}`}>
                                            {row.status}
                                        </span>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="8" className="py-12 text-center text-slate-400 text-[13px]">
                                    No bookings yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {safe.length > 0 && (
                <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-4 mt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2 text-[13px] text-slate-500">
                        <span>Results per page</span>
                        <select
                            value={itemsPerPage}
                            onChange={(e) => setItemsPerPage(Number(e.target.value))}
                            className="h-8 px-2 rounded-lg border border-slate-200 bg-white font-[600] text-slate-700"
                        >
                            <option value={5}>5</option>
                            <option value={10}>10</option>
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <button
                            onClick={() => goToPage(currentPage - 1)}
                            disabled={currentPage === 1}
                            className="size-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-[13px] font-[600]"
                        >
                            &lt;
                        </button>
                        {getPageNumbers().map((pageNumber) => (
                            <button
                                key={pageNumber}
                                className={`size-8 rounded-lg text-[13px] font-[600] border transition-colors ${
                                    currentPage === pageNumber
                                        ? "bg-[#0955AC] border-[#0955AC] text-white"
                                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                                }`}
                                onClick={() => goToPage(pageNumber)}
                            >
                                {pageNumber}
                            </button>
                        ))}
                        <button
                            onClick={() => goToPage(currentPage + 1)}
                            disabled={currentPage === totalPages}
                            className="size-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-[13px] font-[600]"
                        >
                            &gt;
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CarBookingTable;

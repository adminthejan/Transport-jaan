import React, { useEffect, useState } from "react";

const FlightBookingTable = ({ bookings }) => {
    const tableData = bookings || [];
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const totalPages = Math.max(1, Math.ceil(tableData.length / itemsPerPage));
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginatedRows = tableData.slice(startIndex, endIndex);

    useEffect(() => {
        setCurrentPage(1);
    }, [bookings, itemsPerPage]);

    useEffect(() => {
        if (currentPage > totalPages) setCurrentPage(totalPages);
    }, [currentPage, totalPages]);

    const goToPage = (page) => {
        if (page >= 1 && page <= totalPages) setCurrentPage(page);
    };

    const getPageNumbers = () => {
        if (totalPages <= 4) return Array.from({ length: totalPages }, (_, i) => i + 1);
        if (currentPage <= 2) return [1, 2, 3, 4];
        if (currentPage >= totalPages - 1) return [totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
        return [currentPage - 1, currentPage, currentPage + 1, currentPage + 2];
    };

    if (tableData.length === 0) {
        return (
            <div className="py-12 w-full flex flex-col items-center justify-center text-slate-400">
                <p className="text-[15px] font-[600] text-slate-600">No bookings found</p>
                <p className="text-[12px] mt-0.5">Try adjusting your search or filter criteria</p>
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
                            <th className="py-3 px-3">Unit (Type & No.)</th>
                            <th className="py-3 px-3">Route</th>
                            <th className="py-3 px-3">Travel Date & Seats</th>
                            <th className="py-3 px-3">Payment</th>
                            <th className="py-3 px-3 text-right">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[13px]">
                        {paginatedRows.map((row, index) => (
                            <tr key={index} className="hover:bg-slate-50/70 transition-colors">
                                <td className="py-3.5 px-3 font-[600] text-[#0955AC] whitespace-nowrap">{row.id}</td>
                                <td className="py-3.5 px-3 text-slate-500 whitespace-nowrap">{row.date}</td>
                                <td className="py-3.5 px-3 font-[500] text-slate-800 whitespace-nowrap">{row.customer}</td>
                                <td className="py-3.5 px-3 whitespace-nowrap">
                                    <div className="font-[600] text-slate-800">{row.unitName}</div>
                                    <span className="inline-block mt-0.5 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-[500]">
                                        {row.unitLabel}
                                    </span>
                                </td>
                                <td className="py-3.5 px-3 text-slate-700 font-[500] whitespace-nowrap">{row.route}</td>
                                <td className="py-3.5 px-3 text-[12px] text-slate-500 whitespace-nowrap">
                                    <div>Date: <span className="font-[600] text-slate-700">{row.travelDate}</span></div>
                                    <div>Seats: <span className="font-[600] text-slate-700">{row.seatsLabel}</span></div>
                                </td>
                                <td className="py-3.5 px-3 whitespace-nowrap">
                                    <div className="font-[700] text-slate-900">{row.price}</div>
                                    <span
                                        className="inline-flex mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-[600]"
                                        style={{ backgroundColor: row.paymentBg, color: row.paymentColor }}
                                    >
                                        {row.paymentStatus}
                                    </span>
                                </td>
                                <td className="py-3.5 px-3 text-right whitespace-nowrap">
                                    <span
                                        className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-[600] border"
                                        style={{
                                            backgroundColor: row.statusBg,
                                            borderColor: row.statusBorder,
                                            color: row.statusText,
                                        }}
                                    >
                                        {row.status}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
                {paginatedRows.map((row, index) => (
                    <div key={index} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-[13px] space-y-2">
                        <div className="flex justify-between items-center">
                            <span className="font-[700] text-[#0955AC]">{row.id}</span>
                            <span
                                className="px-2.5 py-0.5 rounded-full text-[11px] font-[600] border"
                                style={{ backgroundColor: row.statusBg, borderColor: row.statusBorder, color: row.statusText }}
                            >
                                {row.status}
                            </span>
                        </div>
                        <div className="flex justify-between"><span className="text-slate-500">Client</span><span className="font-[600]">{row.customer}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Unit</span><span className="font-[500]">{row.unitName} ({row.unitLabel})</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Route</span><span className="font-[500]">{row.route}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Travel</span><span className="text-[12px]">{row.travelDate} · {row.seatsLabel}</span></div>
                        <div className="flex justify-between items-center pt-2 border-t border-slate-200/70">
                            <span className="font-[700] text-slate-900">{row.price}</span>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-[600]" style={{ backgroundColor: row.paymentBg, color: row.paymentColor }}>
                                {row.paymentStatus}
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Pagination */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-4 mt-4 border-t border-slate-100">
                <div className="flex items-center gap-2 text-[13px] text-slate-500">
                    <span>Results per page</span>
                    <select
                        value={itemsPerPage}
                        onChange={(e) => setItemsPerPage(parseInt(e.target.value, 10))}
                        className="h-8 px-2 rounded-lg border border-slate-200 bg-white font-[600] text-slate-700"
                    >
                        <option value={5}>5</option>
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                    </select>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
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
        </div>
    );
};

export default FlightBookingTable;

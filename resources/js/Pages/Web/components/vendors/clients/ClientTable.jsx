import React, { useState, useEffect, useRef } from "react";
import { usePage } from "@inertiajs/react";
import { Download, Search, ChevronDown as DropdownIcon } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

import proPic from "../../../assets/vendors/clients/proPic.svg";

const ClientTable = () => {
    const { clients: clientsData, currentFilter } = usePage().props;

    const [activeFilter] = useState(currentFilter || "all");
    const [searchTerm, setSearchTerm] = useState("");
    const [typeFilter, setTypeFilter] = useState("All");
    const [isMobile, setIsMobile] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const exportMenuRef = useRef(null);

    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768);
        checkMobile();
        window.addEventListener("resize", checkMobile);
        return () => window.removeEventListener("resize", checkMobile);
    }, []);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (exportMenuRef.current && !exportMenuRef.current.contains(event.target)) {
                setShowExportMenu(false);
            }
        };
        if (showExportMenu) document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [showExportMenu]);

    const getFilteredClients = () => {
        if (activeFilter === "all") {
            return [
                ...(clientsData?.land || []),
                ...(clientsData?.air || []),
                ...(clientsData?.sea || []),
            ];
        }
        return clientsData?.[activeFilter] || [];
    };

    const [clients, setClients] = useState(getFilteredClients());

    useEffect(() => {
        setClients(getFilteredClients());
        setCurrentPage(1);
    }, [activeFilter, clientsData]);

    const filteredClients = clients.filter((client) => {
        const q = searchTerm.trim().toLowerCase();
        const matchesSearch =
            !q ||
            client.name?.toLowerCase().includes(q) ||
            client.email?.toLowerCase().includes(q) ||
            client.phone?.toLowerCase().includes(q);
        const matchesType =
            typeFilter === "All" ||
            String(client.vehicle_type || "").toLowerCase() === typeFilter.toLowerCase();
        return matchesSearch && matchesType;
    });

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const perPageOptions = [5, 10, 20, 50];
    const totalPages = Math.max(1, Math.ceil(filteredClients.length / itemsPerPage));
    const startIdx = (currentPage - 1) * itemsPerPage;
    const endIdx = startIdx + itemsPerPage;
    const currentClients = filteredClients.slice(startIdx, endIdx);

    const goToPage = (page) => {
        if (page < 1 || page > totalPages) return;
        setCurrentPage(page);
    };

    const getPageNumbers = () => {
        const pages = [];
        if (totalPages <= 5) {
            for (let i = 1; i <= totalPages; i++) pages.push(i);
        } else if (currentPage <= 3) {
            pages.push(1, 2, 3, "...", totalPages);
        } else if (currentPage >= totalPages - 2) {
            pages.push(1, "...", totalPages - 2, totalPages - 1, totalPages);
        } else {
            pages.push(1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages);
        }
        return pages;
    };

    useEffect(() => {
        setCurrentPage(1);
    }, [itemsPerPage, searchTerm, typeFilter]);

    const exportToCSV = () => {
        if (filteredClients.length === 0) return alert("No clients to export");
        const headers = ["Name", "Email", "Phone", "Type", "Total Bookings", "Total Spent"];
        const data = filteredClients.map((c) => [
            c.name || "", c.email || "", c.phone || "", c.vehicle_type || "Land", c.bookings_count || 0, c.total_spent || 0,
        ]);
        const csvContent = [headers.join(","), ...data.map((r) => r.map((x) => `"${x}"`).join(","))].join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.setAttribute("href", URL.createObjectURL(blob));
        link.setAttribute("download", `clients-${new Date().toISOString().slice(0, 10)}.csv`);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setShowExportMenu(false);
    };

    const exportToPDF = () => {
        if (filteredClients.length === 0) return alert("No clients to export");
        const doc = new jsPDF();
        doc.setFontSize(16);
        doc.text("Vehicle Rental Clients", 14, 15);
        autoTable(doc, {
            head: [["Name", "Email", "Phone", "Type", "Bookings", "Total Spent"]],
            body: filteredClients.map((c) => [
                c.name || "", c.email || "", c.phone || "", c.vehicle_type || "Land", c.bookings_count || 0, `$${Number(c.total_spent || 0).toFixed(2)}`,
            ]),
            startY: 22,
            headStyles: { fillColor: [9, 85, 172], textColor: 255, fontStyle: "bold" },
        });
        doc.save(`clients-${new Date().toISOString().slice(0, 10)}.pdf`);
        setShowExportMenu(false);
    };

    const exportToXLSX = () => {
        if (filteredClients.length === 0) return alert("No clients to export");
        const data = [
            ["Name", "Email", "Phone", "Type", "Bookings", "Total Spent"],
            ...filteredClients.map((c) => [
                c.name || "", c.email || "", c.phone || "", c.vehicle_type || "Land", c.bookings_count || 0, c.total_spent || 0,
            ]),
        ];
        const worksheet = XLSX.utils.aoa_to_sheet(data);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Clients");
        XLSX.writeFile(workbook, `clients-${new Date().toISOString().slice(0, 10)}.xlsx`);
        setShowExportMenu(false);
    };

    const typeBadge = (vt) => {
        if (vt === "Land") return "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (vt === "Air") return "bg-blue-50 text-[#0955AC] border-blue-200";
        return "bg-sky-50 text-sky-700 border-sky-200";
    };

    return (
        <div>
            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                <div>
                    <h2 className="text-[18px] font-[700] text-slate-900">All Clients</h2>
                    <p className="text-[12px] text-slate-600 mt-0.5">
                        Showing {currentClients.length} of {filteredClients.length} clients
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative flex-1 sm:flex-initial sm:w-64">
                        <Search className="size-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search name, email, phone..."
                            className="w-full h-9 pl-9 pr-3 rounded-xl border border-[#D5DCE6] bg-[#F1F4F9]/70 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30 focus:bg-white"
                        />
                    </div>
                    <select
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        className="h-9 px-3 rounded-xl border border-[#D5DCE6] bg-[#F1F4F9]/70 text-[13px] font-[500] text-slate-700"
                    >
                        <option value="All">All Types</option>
                        <option value="Land">Land</option>
                        <option value="Air">Air</option>
                        <option value="Sea">Sea</option>
                    </select>
                    <div className="relative" ref={exportMenuRef}>
                        <button
                            type="button"
                            onClick={() => setShowExportMenu(!showExportMenu)}
                            className="h-9 px-3.5 rounded-xl border border-[#D5DCE6] bg-white hover:bg-slate-50 text-slate-700 text-[13px] font-[600] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <Download className="size-3.5" />
                            Export
                            <DropdownIcon className="size-3.5" />
                        </button>
                        {showExportMenu && (
                            <div className="absolute right-0 mt-2 w-40 bg-white border border-[#D5DCE6] rounded-xl shadow-lg z-50 overflow-hidden">
                                <button onClick={exportToCSV} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-[13px] border-b border-[#E3E8EF]">Export to CSV</button>
                                <button onClick={exportToPDF} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-[13px] border-b border-[#E3E8EF]">Export to PDF</button>
                                <button onClick={exportToXLSX} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-[13px]">Export to XLSX</button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Desktop Table */}
            {!isMobile && (
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-y border-[#E3E8EF] bg-[#F1F4F9]/80 text-[11px] font-[600] text-slate-600 uppercase tracking-wider">
                                <th className="py-3 px-3">Client</th>
                                <th className="py-3 px-3">Contact No</th>
                                <th className="py-3 px-3">Address</th>
                                <th className="py-3 px-3">Category</th>
                                <th className="py-3 px-3 text-center">Bookings</th>
                                <th className="py-3 px-3 text-right">Total Spent</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-[13px]">
                            {currentClients.length > 0 ? (
                                currentClients.map((client) => (
                                    <tr key={client.id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="py-3.5 px-3 whitespace-nowrap">
                                            <div className="flex items-center gap-3">
                                                <img
                                                    src={client.image || proPic}
                                                    alt={client.name}
                                                    className="size-9 rounded-full object-cover border border-[#D5DCE6] bg-slate-100 shrink-0"
                                                />
                                                <div>
                                                    <div className="font-[600] text-slate-900">{client.name}</div>
                                                    <div className="text-[12px] text-slate-600">{client.email}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">{client.phone || "—"}</td>
                                        <td className="py-3.5 px-3 text-slate-600 max-w-[220px] truncate">{client.address || "—"}</td>
                                        <td className="py-3.5 px-3 whitespace-nowrap">
                                            <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-[600] border ${typeBadge(client.vehicle_type)}`}>
                                                {client.vehicle_type || "Land"}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-3 text-center font-[700] text-slate-800">{client.bookings_count || 0}</td>
                                        <td className="py-3.5 px-3 text-right font-[700] text-slate-900">
                                            ${Number(client.total_spent || 0).toFixed(2)}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="6" className="py-12 text-center text-slate-600 text-[13px]">
                                        No clients found for the selected filter.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Mobile Card View */}
            {isMobile && (
                <div className="space-y-3">
                    {currentClients.length > 0 ? (
                        currentClients.map((client) => (
                            <div key={client.id} className="rounded-xl border border-[#D5DCE6] bg-[#F1F4F9]/50 p-4 space-y-2.5 text-[13px]">
                                <div className="flex items-center gap-3">
                                    <img src={client.image || proPic} className="size-11 rounded-full object-cover border border-[#D5DCE6]" alt={client.name} />
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <h3 className="font-[700] text-slate-900 truncate">{client.name}</h3>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-[600] border ${typeBadge(client.vehicle_type)}`}>
                                                {client.vehicle_type || "Land"}
                                            </span>
                                        </div>
                                        <p className="text-[12px] text-slate-600 truncate">{client.email}</p>
                                    </div>
                                </div>
                                <div className="flex justify-between text-slate-600"><span>Phone</span><span className="font-[500]">{client.phone || "—"}</span></div>
                                <div className="flex justify-between text-slate-600"><span>Bookings</span><span className="font-[700] text-slate-900">{client.bookings_count || 0}</span></div>
                                <div className="flex justify-between text-slate-600 pt-2 border-t border-[#D5DCE6]">
                                    <span>Total Spent</span>
                                    <span className="font-[700] text-[#0955AC]">${Number(client.total_spent || 0).toFixed(2)}</span>
                                </div>
                            </div>
                        ))
                    ) : (
                        <p className="text-center text-slate-600 text-[13px] py-8">No clients found.</p>
                    )}
                </div>
            )}

            {/* Pagination */}
            {filteredClients.length > 0 && (
                <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-4 mt-4 border-t border-[#E3E8EF]">
                    <div className="flex items-center gap-2 text-[13px] text-slate-600">
                        <span>Results per page</span>
                        <select
                            className="h-8 px-2 rounded-lg border border-[#D5DCE6] bg-white font-[600] text-slate-700"
                            value={itemsPerPage}
                            onChange={(e) => setItemsPerPage(Number(e.target.value))}
                        >
                            {perPageOptions.map((opt) => (
                                <option key={opt} value={opt}>{opt}</option>
                            ))}
                        </select>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <button
                            className="size-8 rounded-lg border border-[#D5DCE6] bg-white hover:bg-slate-50 disabled:opacity-40 text-[13px] font-[600]"
                            onClick={() => goToPage(currentPage - 1)}
                            disabled={currentPage === 1}
                        >
                            &lt;
                        </button>
                        {getPageNumbers().map((num, idx) =>
                            num === "..." ? (
                                <span key={idx} className="px-2 text-slate-600">...</span>
                            ) : (
                                <button
                                    key={num}
                                    className={`size-8 rounded-lg text-[13px] font-[600] border transition-colors ${
                                        currentPage === num
                                            ? "bg-[#0955AC] border-[#0955AC] text-white"
                                            : "bg-white border-[#D5DCE6] text-slate-700 hover:bg-slate-50"
                                    }`}
                                    onClick={() => goToPage(num)}
                                >
                                    {num}
                                </button>
                            )
                        )}
                        <button
                            className="size-8 rounded-lg border border-[#D5DCE6] bg-white hover:bg-slate-50 disabled:opacity-40 text-[13px] font-[600]"
                            onClick={() => goToPage(currentPage + 1)}
                            disabled={currentPage === totalPages}
                        >
                            &gt;
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ClientTable;

// resources/js/Pages/Web/components/vendors/financial/payments/PaymentContent.jsx
import React, { useState, useEffect, useMemo } from "react";
import { usePage } from "@inertiajs/react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
    CheckCircle2,
    Clock,
    DollarSign,
    Download,
    Percent,
    RotateCcw,
    Search,
    Wallet,
} from "lucide-react";

import MobilePaymentCards from "./MobilePaymentCards";

const cardCls =
    "rounded-2xl border border-[#D5DCE6] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]";

const PaymentContent = () => {
    const {
        transactions: propsTransactions,
        stats,
    } = usePage().props;

    const [transactions] = useState(propsTransactions || []);
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");

    const filteredTransactions = useMemo(() => {
        const q = searchTerm.toLowerCase();
        return transactions.filter((txn) => {
            const matchesSearch =
                !q ||
                txn.client?.toLowerCase().includes(q) ||
                txn.car?.toLowerCase().includes(q) ||
                txn.id?.toLowerCase().includes(q);
            const matchesStatus =
                statusFilter === "All" ||
                String(txn.status || "").toLowerCase() === statusFilter.toLowerCase();
            return matchesSearch && matchesStatus;
        });
    }, [transactions, searchTerm, statusFilter]);

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [selectedRows, setSelectedRows] = useState(new Set());
    const perPageOptions = [5, 10, 20, 50];
    const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / itemsPerPage));
    const startIdx = (currentPage - 1) * itemsPerPage;
    const endIdx = startIdx + itemsPerPage;
    const currentTransactions = filteredTransactions.slice(startIdx, endIdx);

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

    const handleRowSelection = (rowIndex) => {
        const actualIndex = startIdx + rowIndex;
        const newSelectedRows = new Set(selectedRows);
        if (newSelectedRows.has(actualIndex)) newSelectedRows.delete(actualIndex);
        else newSelectedRows.add(actualIndex);
        setSelectedRows(newSelectedRows);
    };

    const handleSelectAll = () => {
        if (selectedRows.size === currentTransactions.length && currentTransactions.length > 0) {
            setSelectedRows(new Set());
        } else {
            setSelectedRows(new Set(currentTransactions.map((_, index) => startIdx + index)));
        }
    };

    const handleEdit = (txn) => console.log("Edit transaction:", txn);
    const handleDelete = (id) => console.log("Delete transaction:", id);

    const downloadTableAsPDF = () => {
        const doc = new jsPDF();
        doc.setFontSize(16);
        doc.text("Vehicle Rental Payments", 14, 18);

        const tableData = filteredTransactions.map((txn) => [
            txn.id, txn.client, txn.car, txn.rentPerDay, txn.days, txn.amount, txn.dueDate, txn.status,
        ]);

        autoTable(doc, {
            head: [["Invoice Id", "Client Name", "Vehicle", "Rate", "Days", "Amount", "Due Date", "Status"]],
            body: tableData,
            startY: 26,
            theme: "grid",
            headStyles: { fillColor: [9, 85, 172], textColor: [255, 255, 255], fontStyle: "bold" },
            styles: { cellPadding: 2.5, fontSize: 9 },
        });
        doc.save("vehicle-rental-payments.pdf");
    };

    useEffect(() => {
        setCurrentPage(1);
    }, [itemsPerPage, searchTerm, statusFilter]);

    const kpiCards = [
        { label: "Total Booking Value", value: stats?.total_booking_value ?? stats?.total_revenue ?? 0, icon: DollarSign, tone: "bg-blue-50 text-[#0955AC]" },
        { label: "Amount Collected", value: stats?.total_completed ?? 0, icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
        { label: "Pending Payments", value: stats?.total_pending ?? 0, icon: Clock, tone: "bg-amber-50 text-amber-700" },
        { label: "Refunds", value: stats?.total_refunds ?? 0, icon: RotateCcw, tone: "bg-rose-50 text-rose-700" },
        { label: "Platform Commission", value: stats?.platform_commission ?? 0, icon: Percent, tone: "bg-indigo-50 text-indigo-600" },
        { label: "Vendor Earnings", value: stats?.vendor_earnings ?? stats?.total_completed ?? 0, icon: Wallet, tone: "bg-sky-50 text-sky-700" },
    ];

    const statusBadge = (status) => {
        const s = String(status || "").toLowerCase();
        if (s === "paid" || s === "completed") return "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (s === "pending") return "bg-amber-50 text-amber-700 border-amber-200";
        if (s === "overdue" || s === "failed") return "bg-rose-50 text-rose-700 border-rose-200";
        return "bg-slate-100 text-slate-700 border-[#D5DCE6]";
    };

    return (
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="figtree text-[24px] sm:text-[28px] font-[700] text-slate-900 tracking-tight">
                        Vehicle Rental Payments
                    </h1>
                    <p className="text-[13px] text-slate-600 mt-0.5">
                        Track and manage all rental payments, commissions and payouts.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={downloadTableAsPDF}
                    className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#0955AC] hover:bg-[#074288] text-white text-[13px] font-[600] shadow-sm transition-colors cursor-pointer self-start md:self-auto"
                >
                    <Download className="size-4" />
                    Export PDF
                </button>
            </div>

            {/* 6 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                {kpiCards.map((c) => {
                    const Icon = c.icon;
                    return (
                        <div key={c.label} className={`${cardCls} p-4 flex items-center justify-between gap-3`}>
                            <div className="min-w-0">
                                <p className="text-[12px] font-[500] text-slate-600 truncate">{c.label}</p>
                                <p className="text-[20px] font-[700] text-slate-900 mt-1 leading-tight">
                                    ${Number(c.value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </p>
                            </div>
                            <div className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${c.tone}`}>
                                <Icon className="size-4.5" />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Mobile Cards */}
            <MobilePaymentCards
                transactions={currentTransactions}
                handleEdit={handleEdit}
                handleDelete={handleDelete}
            />

            {/* Recent Transactions Card */}
            <div className={`${cardCls} hidden md:block p-5 sm:p-6`}>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
                    <div>
                        <h2 className="text-[18px] font-[700] text-slate-900">Recent Transactions</h2>
                        <p className="text-[12px] text-slate-600 mt-0.5">
                            Showing {currentTransactions.length} of {filteredTransactions.length} transactions
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative w-64">
                            <Search className="size-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Search client, vehicle, invoice..."
                                className="w-full h-9 pl-9 pr-3 rounded-xl border border-[#D5DCE6] bg-[#F1F4F9]/70 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30 focus:bg-white"
                            />
                        </div>
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="h-9 px-3 rounded-xl border border-[#D5DCE6] bg-[#F1F4F9]/70 text-[13px] font-[500] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30"
                        >
                            <option value="All">All Statuses</option>
                            <option value="Paid">Paid</option>
                            <option value="Pending">Pending</option>
                            <option value="Overdue">Overdue</option>
                        </select>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-y border-[#E3E8EF] bg-[#F1F4F9]/70 text-[11px] font-[600] text-slate-600 uppercase tracking-wider">
                                <th className="py-3 px-3">
                                    <input
                                        type="checkbox"
                                        className="size-4 rounded border-slate-300"
                                        checked={selectedRows.size === currentTransactions.length && currentTransactions.length > 0}
                                        onChange={handleSelectAll}
                                    />
                                </th>
                                <th className="py-3 px-3">Invoice ID</th>
                                <th className="py-3 px-3">Client</th>
                                <th className="py-3 px-3">Vehicle</th>
                                <th className="py-3 px-3">Rate / Day</th>
                                <th className="py-3 px-3">Days</th>
                                <th className="py-3 px-3">Amount</th>
                                <th className="py-3 px-3">Due Date</th>
                                <th className="py-3 px-3">Status</th>
                                <th className="py-3 px-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-[13px]">
                            {currentTransactions.length > 0 ? (
                                currentTransactions.map((txn, idx) => (
                                    <tr
                                        key={startIdx + idx}
                                        className={`hover:bg-slate-50/70 transition-colors ${
                                            selectedRows.has(startIdx + idx) ? "bg-blue-50/40" : ""
                                        }`}
                                    >
                                        <td className="py-3.5 px-3">
                                            <input
                                                type="checkbox"
                                                className="size-4 rounded border-slate-300"
                                                checked={selectedRows.has(startIdx + idx)}
                                                onChange={() => handleRowSelection(idx)}
                                            />
                                        </td>
                                        <td className="py-3.5 px-3 font-[600] text-[#0955AC] whitespace-nowrap">{txn.id}</td>
                                        <td className="py-3.5 px-3 font-[500] text-slate-800 whitespace-nowrap">{txn.client}</td>
                                        <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">{txn.car}</td>
                                        <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">{txn.rentPerDay}</td>
                                        <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">{txn.days}</td>
                                        <td className="py-3.5 px-3 font-[700] text-slate-900 whitespace-nowrap">{txn.amount}</td>
                                        <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">{txn.dueDate}</td>
                                        <td className="py-3.5 px-3 whitespace-nowrap">
                                            <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-[600] border ${statusBadge(txn.status)}`}>
                                                {txn.status}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleEdit(txn)}
                                                    className="px-2.5 py-1 rounded-lg border border-[#D5DCE6] hover:border-[#0955AC] text-[11px] font-[600] text-slate-700 hover:text-[#0955AC] cursor-pointer"
                                                >
                                                    View
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="10" className="py-12 text-center text-slate-600 text-[13px]">
                                        No payment transactions found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                <div className="flex flex-col md:flex-row justify-between items-center gap-4 pt-5 mt-4 border-t border-[#E3E8EF]">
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
            </div>
        </div>
    );
};

export default PaymentContent;

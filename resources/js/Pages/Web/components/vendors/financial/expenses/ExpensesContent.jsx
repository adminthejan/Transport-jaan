// resources/js/Pages/Web/components/vendors/financial/expenses/ExpensesContent.jsx
import React, { useState, useEffect, useMemo } from "react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
    ArrowDownRight,
    ArrowUpRight,
    Download,
    Receipt,
    Search,
    TrendingUp,
    Wallet,
} from "lucide-react";

import CashflowChart from "./CashflowChart";
import ExpensesPieChart from "./ExpensesPieChart";

const cardCls =
    "rounded-2xl border border-[#D5DCE6] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]";

const INITIAL_EXPENSES = [
    { id: "EXP-VR-001", name: "Oil Change", category: "Vehicle Maintenance", color: "#2E4683", quantity: 12, amount: "$100", date: "2026.08.10", status: "Completed" },
    { id: "EXP-VR-002", name: "Fuel Purchase", category: "Fuel", color: "#3DD0FF", quantity: 12, amount: "$2,000", date: "2026.08.10", status: "Completed" },
    { id: "EXP-VR-003", name: "Insurance Payment", category: "Insurance", color: "#39CEF3", quantity: 12, amount: "$1,500", date: "2026.08.10", status: "Pending" },
    { id: "EXP-VR-004", name: "Vehicle Maintenance", category: "Vehicle Maintenance", color: "#2E4683", quantity: 6, amount: "$1,500", date: "2026.08.09", status: "Pending" },
    { id: "EXP-VR-005", name: "Tire Replacement", category: "Vehicle Maintenance", color: "#2E4683", quantity: 4, amount: "$1,200", date: "2026.08.08", status: "Completed" },
    { id: "EXP-VR-006", name: "Staff Salary", category: "Operations", color: "#0955AC", quantity: 5, amount: "$3,200", date: "2026.08.05", status: "Completed" },
    { id: "EXP-VR-007", name: "GPS Tracking Renewal", category: "Operations", color: "#0955AC", quantity: 10, amount: "$450", date: "2026.08.04", status: "Pending" },
];

const ExpensesContent = () => {
    const [isMobile, setIsMobile] = useState(
        typeof window !== "undefined" ? window.innerWidth < 768 : false
    );

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    const [expensesList, setExpensesList] = useState(INITIAL_EXPENSES);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [selectedRows, setSelectedRows] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const filteredExpenses = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return expensesList.filter((item) => {
            const matchesSearch =
                !q ||
                item.name.toLowerCase().includes(q) ||
                item.category.toLowerCase().includes(q);
            const matchesStatus =
                statusFilter === "All" || item.status.toLowerCase() === statusFilter.toLowerCase();
            return matchesSearch && matchesStatus;
        });
    }, [expensesList, searchQuery, statusFilter]);

    const totalPages = Math.max(1, Math.ceil(filteredExpenses.length / itemsPerPage));
    const startIdx = (currentPage - 1) * itemsPerPage;
    const currentExpenses = filteredExpenses.slice(startIdx, startIdx + itemsPerPage);

    useEffect(() => {
        setCurrentPage(1);
    }, [itemsPerPage, searchQuery, statusFilter]);

    const toggleSelectAll = (e) => {
        if (e.target.checked) setSelectedRows(currentExpenses.map((x) => x.id));
        else setSelectedRows([]);
    };

    const toggleSelectOne = (id) => {
        setSelectedRows((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const handleDelete = (id) => {
        if (window.confirm("Delete this expense record?")) {
            setExpensesList((prev) => prev.filter((item) => item.id !== id));
            setSelectedRows((prev) => prev.filter((item) => item !== id));
        }
    };

    const handleEdit = (expense) => {
        const nextAmt = window.prompt(`Update amount for ${expense.name}:`, expense.amount);
        if (nextAmt) {
            setExpensesList((prev) =>
                prev.map((item) => (item.id === expense.id ? { ...item, amount: nextAmt } : item))
            );
        }
    };

    const downloadTableAsPDF = () => {
        const doc = new jsPDF();
        doc.setFontSize(16);
        doc.text("Vehicle Rental - Recent Expenses", 14, 18);
        autoTable(doc, {
            head: [["Expense", "Category", "Quantity", "Amount", "Date", "Status"]],
            body: filteredExpenses.map((e) => [e.name, e.category, e.quantity, e.amount, e.date, e.status]),
            startY: 26,
            theme: "grid",
            headStyles: { fillColor: [9, 85, 172], textColor: [255, 255, 255], fontStyle: "bold" },
        });
        doc.save("vehicle-rental-expenses.pdf");
    };

    const cashflowData = [
        { month: "Jan", income: 4000, expenses: 15000 },
        { month: "Feb", income: 5000, expenses: 17000 },
        { month: "Mar", income: 4500, expenses: 16000 },
        { month: "Apr", income: 7000, expenses: 19000 },
        { month: "May", income: 6000, expenses: 17000 },
        { month: "Jun", income: 6500, expenses: 18000 },
        { month: "Jul", income: 9000, expenses: 18500 },
        { month: "Aug", income: 12000, expenses: 18200 },
    ];

    const expensesBreakdownData = [
        { name: "Vehicle Maintenance", value: 3000, percent: 45, color: "#344B8E" },
        { name: "Fuel", value: 2500, percent: 25, color: "#3DD0FF" },
        { name: "Pending", value: 2000, percent: 18, color: "#0955AC" },
        { name: "Cancelled", value: 500, percent: 12, color: "#8CA9E6" },
    ];

    const kpiCards = [
        { label: "Balance", value: "$8,450", trend: "+2.86%", positive: true, sub: "from last week", icon: Wallet, tone: "bg-blue-50 text-[#0955AC]" },
        { label: "Income", value: "$25,700", trend: "+1.73%", positive: true, sub: "from last week", icon: TrendingUp, tone: "bg-emerald-50 text-emerald-700" },
        { label: "Expenses", value: "$14,756", trend: "-2.86%", positive: false, sub: "from last week", icon: Receipt, tone: "bg-rose-50 text-rose-700" },
    ];

    const statusBadge = (status) =>
        status === "Completed"
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : "bg-amber-50 text-amber-700 border-amber-200";

    return (
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="figtree text-[24px] sm:text-[28px] font-[700] text-slate-900 tracking-tight">
                        Vehicle Rental Expenses
                    </h1>
                    <p className="text-[13px] text-slate-600 mt-0.5">
                        Track fleet maintenance, fuel, insurance and operational costs.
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

            {/* 3 KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {kpiCards.map((c) => {
                    const Icon = c.icon;
                    return (
                        <div key={c.label} className={`${cardCls} p-5 flex items-center justify-between gap-4`}>
                            <div className="flex items-center gap-4">
                                <div className={`size-11 rounded-xl flex items-center justify-center shrink-0 ${c.tone}`}>
                                    <Icon className="size-5" />
                                </div>
                                <div>
                                    <p className="text-[12px] font-[500] text-slate-600">{c.label}</p>
                                    <p className="text-[22px] font-[700] text-slate-900 mt-0.5">{c.value}</p>
                                </div>
                            </div>
                            <div className="flex flex-col items-end gap-1">
                                <span
                                    className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-[600] ${
                                        c.positive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                                    }`}
                                >
                                    {c.positive ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                                    {c.trend}
                                </span>
                                <span className="text-[11px] text-slate-600">{c.sub}</span>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className={`${cardCls} xl:col-span-7 p-5`}>
                    {isMobile ? (
                        <div className="space-y-3">
                            <h2 className="text-[16px] font-[700] text-slate-900">Cashflow</h2>
                            {cashflowData.map((m) => (
                                <div key={m.month} className="bg-[#F1F4F9] rounded-xl p-3 flex justify-between text-[13px]">
                                    <span className="font-[600] text-slate-700">{m.month}</span>
                                    <div className="flex gap-3">
                                        <span className="font-[600] text-[#0955AC]">+${m.income.toLocaleString()}</span>
                                        <span className="font-[600] text-rose-700">-${m.expenses.toLocaleString()}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <CashflowChart />
                    )}
                </div>

                <div className={`${cardCls} xl:col-span-5 p-5 flex flex-col justify-between`}>
                    <h2 className="text-[16px] font-[700] text-slate-900 mb-3">Expenses Breakdown</h2>
                    {isMobile ? (
                        <div className="space-y-2.5">
                            {expensesBreakdownData.map((item) => (
                                <div key={item.name} className="flex items-center justify-between p-3 rounded-xl bg-[#F1F4F9]">
                                    <div className="flex items-center gap-2.5">
                                        <span className="px-2 py-0.5 rounded text-[10px] font-[700] text-white" style={{ backgroundColor: item.color }}>
                                            {item.percent}%
                                        </span>
                                        <span className="text-[13px] font-[600] text-slate-700">{item.name}</span>
                                    </div>
                                    <span className="text-[13px] font-[700] text-slate-900">${item.value.toLocaleString()}</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <ExpensesPieChart />
                    )}
                </div>
            </div>

            {/* Recent Transactions Card */}
            <div className={`${cardCls} p-5 sm:p-6`}>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
                    <div>
                        <h2 className="text-[18px] font-[700] text-slate-900">Recent Transactions</h2>
                        <p className="text-[12px] text-slate-600 mt-0.5">
                            Showing {currentExpenses.length} of {filteredExpenses.length} expenses
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative flex-1 sm:flex-initial sm:w-64">
                            <Search className="size-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search expense or category..."
                                className="w-full h-9 pl-9 pr-3 rounded-xl border border-[#D5DCE6] bg-[#F1F4F9]/70 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30 focus:bg-white"
                            />
                        </div>
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="h-9 px-3 rounded-xl border border-[#D5DCE6] bg-[#F1F4F9]/70 text-[13px] font-[500] text-slate-700"
                        >
                            <option value="All">All Status</option>
                            <option value="Completed">Completed</option>
                            <option value="Pending">Pending</option>
                        </select>
                    </div>
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-y border-[#E3E8EF] bg-[#F1F4F9]/80 text-[11px] font-[600] text-slate-600 uppercase tracking-wider">
                                <th className="py-3 px-3">
                                    <input
                                        type="checkbox"
                                        checked={currentExpenses.length > 0 && currentExpenses.every((e) => selectedRows.includes(e.id))}
                                        onChange={toggleSelectAll}
                                        className="size-4 rounded border-slate-300"
                                    />
                                </th>
                                <th className="py-3 px-3">Expense</th>
                                <th className="py-3 px-3">Category</th>
                                <th className="py-3 px-3">Qty</th>
                                <th className="py-3 px-3">Amount</th>
                                <th className="py-3 px-3">Date</th>
                                <th className="py-3 px-3">Status</th>
                                <th className="py-3 px-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-[13px]">
                            {currentExpenses.map((expense) => (
                                <tr key={expense.id} className="hover:bg-slate-50/70 transition-colors">
                                    <td className="py-3.5 px-3">
                                        <input
                                            type="checkbox"
                                            checked={selectedRows.includes(expense.id)}
                                            onChange={() => toggleSelectOne(expense.id)}
                                            className="size-4 rounded border-slate-300"
                                        />
                                    </td>
                                    <td className="py-3.5 px-3 font-[600] text-slate-800 whitespace-nowrap">{expense.name}</td>
                                    <td className="py-3.5 px-3 whitespace-nowrap">
                                        <span className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-[600]">
                                            <span className="size-2 rounded-full" style={{ backgroundColor: expense.color }} />
                                            {expense.category}
                                        </span>
                                    </td>
                                    <td className="py-3.5 px-3 text-slate-600">{expense.quantity}</td>
                                    <td className="py-3.5 px-3 font-[700] text-slate-900">{expense.amount}</td>
                                    <td className="py-3.5 px-3 text-slate-600">{expense.date}</td>
                                    <td className="py-3.5 px-3">
                                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-[600] border ${statusBadge(expense.status)}`}>
                                            {expense.status}
                                        </span>
                                    </td>
                                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                                        <div className="inline-flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => handleEdit(expense)}
                                                className="px-2.5 py-1 rounded-lg border border-[#D5DCE6] hover:border-[#0955AC] text-[11px] font-[600] text-[#0955AC] cursor-pointer"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(expense.id)}
                                                className="px-2.5 py-1 rounded-lg border border-rose-200 hover:bg-rose-50 text-[11px] font-[600] text-rose-700 cursor-pointer"
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden space-y-3">
                    {currentExpenses.map((expense) => (
                        <div key={expense.id} className="rounded-xl border border-[#D5DCE6] bg-[#F1F4F9]/50 p-4 space-y-2 text-[13px]">
                            <div className="flex justify-between items-center">
                                <span className="font-[700] text-slate-900">{expense.name}</span>
                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-[600] border ${statusBadge(expense.status)}`}>
                                    {expense.status}
                                </span>
                            </div>
                            <div className="flex justify-between text-slate-600"><span>Category</span><span className="font-[500]">{expense.category}</span></div>
                            <div className="flex justify-between text-slate-600"><span>Amount</span><span className="font-[700] text-slate-900">{expense.amount}</span></div>
                            <div className="flex justify-between text-slate-600 text-[12px]"><span>Date</span><span>{expense.date}</span></div>
                        </div>
                    ))}
                </div>

                {/* Pagination */}
                <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-4 mt-4 border-t border-[#E3E8EF]">
                    <div className="flex items-center gap-2 text-[13px] text-slate-600">
                        <span>Results per page</span>
                        <select
                            className="h-8 px-2 rounded-lg border border-[#D5DCE6] bg-white font-[600] text-slate-700"
                            value={itemsPerPage}
                            onChange={(e) => setItemsPerPage(Number(e.target.value))}
                        >
                            {[5, 10, 20, 50].map((opt) => (
                                <option key={opt} value={opt}>{opt}</option>
                            ))}
                        </select>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <button
                            className="size-8 rounded-lg border border-[#D5DCE6] bg-white hover:bg-slate-50 disabled:opacity-40 text-[13px] font-[600]"
                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                        >
                            &lt;
                        </button>
                        <span className="text-[13px] font-[600] text-slate-700 px-2">
                            {currentPage} / {totalPages}
                        </span>
                        <button
                            className="size-8 rounded-lg border border-[#D5DCE6] bg-white hover:bg-slate-50 disabled:opacity-40 text-[13px] font-[600]"
                            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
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

export default ExpensesContent;

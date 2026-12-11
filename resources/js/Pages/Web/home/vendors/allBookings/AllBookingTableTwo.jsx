import React, { useState, useEffect } from "react";
import axios from "axios";
import { usePage } from "@inertiajs/react";
import VendorCancellationModal from "../../../components/vendors/bookings/VendorCancellationModal";

const DUMMY_BOOKINGS = [
    {
        id: "BK-0001",
        booking_date: "2025-01-10",
        customer_name: "Ahmed Hassan",
        service_name: "Vehicle Rental",
        start_date: "2025-01-12",
        end_date: "2025-01-15",
        payment: "12000",
        payment_status: "Paid",
        status: "Completed",
    },
    {
        id: "BK-0002",
        booking_date: "2025-01-18",
        customer_name: "Sara Khan",
        service_name: "Ticket Booking",
        start_date: "2025-01-20",
        end_date: "2025-01-27",
        payment: "28000",
        payment_status: "Pending",
        status: "Confirmed",
    },
];

const paymentBadge = (status) => {
    const s = String(status || "").toLowerCase();
    if (s === "paid") return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (s === "pending") return "bg-amber-50 text-amber-700 border-amber-200";
    return "bg-rose-50 text-rose-700 border-rose-200";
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

const AllBookingTableTwo = ({ bookings: bookingsProp = [], setBookings, statusColors }) => {
    const { auth } = usePage().props;
    const user = auth?.user;
    const isVerified = user?.status === "verified" || user?.status === "Verified";
    const bookings = !isVerified ? DUMMY_BOOKINGS : bookingsProp;

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const perPageOptions = [5, 10, 20, 50];

    const totalPages = Math.max(1, Math.ceil(bookings.length / itemsPerPage));
    const startIdx = (currentPage - 1) * itemsPerPage;
    const endIdx = startIdx + itemsPerPage;
    const currentBookings = bookings.slice(startIdx, endIdx);

    const [isPopupOpen, setIsPopupOpen] = useState(false);
    const [selectedBooking, setSelectedBooking] = useState(null);
    const [newPayment, setNewPayment] = useState("");
    const [newPaymentStatus, setNewPaymentStatus] = useState("");
    const [newStatus, setNewStatus] = useState("");

    const [showCancellationModal, setShowCancellationModal] = useState(false);
    const [bookingToCancel, setBookingToCancel] = useState(null);

    const goToPage = (p) => {
        if (p < 1 || p > totalPages) return;
        setCurrentPage(p);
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

    const handleRowClick = (booking, index) => {
        const sourceIndex = Number.isInteger(booking?.__sourceIndex) ? booking.__sourceIndex : startIdx + index;
        setSelectedBooking({ ...booking, index: sourceIndex });
        setNewPayment(booking.payment ?? booking.total_amount ?? "");
        setNewPaymentStatus(booking.paymentStatus ?? booking.payment_status ?? "Pending");
        setNewStatus(booking.status ?? "Pending");
        setIsPopupOpen(true);
    };

    const handlePopupSubmit = async () => {
        if (!selectedBooking) return;
        try {
            const response = await axios.patch(`/vendors/api/bookings/${selectedBooking.id}`, {
                status: newStatus.toLowerCase(),
                payment_status: newPaymentStatus.toLowerCase(),
                total_amount: parseFloat(newPayment),
            });
            if (response.data.success) {
                const updated = [...bookings];
                updated[selectedBooking.index] = {
                    ...selectedBooking,
                    payment: newPayment,
                    paymentStatus: newPaymentStatus,
                    payment_status: newPaymentStatus,
                    status: newStatus,
                };
                setBookings(updated);
                setIsPopupOpen(false);
                setSelectedBooking(null);
            }
        } catch (error) {
            console.error("Failed to update booking:", error);
            alert(error.response?.data?.message || "Failed to update booking. Please try again.");
        }
    };

    useEffect(() => {
        setCurrentPage(1);
    }, [itemsPerPage]);

    return (
        <div>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="border-y border-[#E3E8EF] bg-[#F1F4F9]/80 text-[11px] font-[600] text-slate-600 uppercase tracking-wider">
                            <th className="py-3 px-3">Book ID</th>
                            <th className="py-3 px-3">Booking Date</th>
                            <th className="py-3 px-3">Client Name</th>
                            <th className="py-3 px-3">Service</th>
                            <th className="py-3 px-3">Period</th>
                            <th className="py-3 px-3">Payment</th>
                            <th className="py-3 px-3 text-right">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[13px]">
                        {currentBookings.length === 0 ? (
                            <tr>
                                <td colSpan="7" className="py-12 text-center text-slate-600 text-[13px]">
                                    No bookings matching your current filters.
                                </td>
                            </tr>
                        ) : (
                            currentBookings.map((booking, idx) => (
                                <tr
                                    key={startIdx + idx}
                                    onClick={() => handleRowClick(booking, idx)}
                                    className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                                >
                                    <td className="py-3.5 px-3 font-[600] text-[#0955AC] whitespace-nowrap">{booking.id}</td>
                                    <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">{booking.booking_date}</td>
                                    <td className="py-3.5 px-3 font-[500] text-slate-800 whitespace-nowrap">{booking.customer_name}</td>
                                    <td className="py-3.5 px-3 text-slate-700 font-[500] whitespace-nowrap">{booking.service_name}</td>
                                    <td className="py-3.5 px-3 text-[12px] text-slate-600 whitespace-nowrap">
                                        <div>Start: <span className="font-[600] text-slate-700">{booking.start_date || "—"}</span></div>
                                        <div>End: <span className="font-[600] text-slate-700">{booking.end_date || "—"}</span></div>
                                    </td>
                                    <td className="py-3.5 px-3 whitespace-nowrap">
                                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-[600] border capitalize ${paymentBadge(booking.payment_status)}`}>
                                            {booking.payment_status || "Pending"}
                                        </span>
                                    </td>
                                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-[600] border capitalize ${statusBadge(booking.status)}`}>
                                            {booking.status || "Pending"}
                                        </span>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Mobile Card View */}
            <div className="lg:hidden space-y-3">
                {currentBookings.length === 0 ? (
                    <p className="text-center text-slate-600 text-[13px] py-10">No bookings matching your current filters.</p>
                ) : (
                    currentBookings.map((booking, idx) => (
                        <div
                            key={startIdx + idx}
                            onClick={() => handleRowClick(booking, idx)}
                            className="rounded-xl border border-[#D5DCE6] bg-[#F1F4F9]/50 p-4 space-y-2 text-[13px] cursor-pointer"
                        >
                            <div className="flex justify-between items-center">
                                <span className="font-[700] text-[#0955AC]">#{booking.id}</span>
                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-[600] border capitalize ${statusBadge(booking.status)}`}>
                                    {booking.status}
                                </span>
                            </div>
                            <div className="flex justify-between"><span className="text-slate-600">Client</span><span className="font-[600]">{booking.customer_name}</span></div>
                            <div className="flex justify-between"><span className="text-slate-600">Service</span><span className="font-[500]">{booking.service_name}</span></div>
                            <div className="flex justify-between"><span className="text-slate-600">Dates</span><span className="text-[12px]">{booking.start_date || "—"} → {booking.end_date || "—"}</span></div>
                            <div className="flex justify-between items-center pt-2 border-t border-[#D5DCE6]">
                                <span className="text-slate-600">Payment</span>
                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-[600] border capitalize ${paymentBadge(booking.payment_status)}`}>
                                    {booking.payment_status}
                                </span>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Edit Modal */}
            {isPopupOpen && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex justify-center items-center z-50 p-4">
                    <div className="bg-white p-6 rounded-2xl w-full max-w-[420px] shadow-xl border border-[#D5DCE6]">
                        <h2 className="text-[18px] font-[700] text-slate-900 mb-4">Edit Booking</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-[12px] font-[600] text-slate-700 mb-1">Payment Amount</label>
                                <input
                                    type="text"
                                    value={newPayment}
                                    onChange={(e) => setNewPayment(e.target.value)}
                                    disabled={selectedBooking?.status === "Cancelled"}
                                    className="w-full h-10 px-3 bg-[#F1F4F9] border border-[#D5DCE6] rounded-xl text-[13px] disabled:opacity-50"
                                />
                            </div>
                            <div>
                                <label className="block text-[12px] font-[600] text-slate-700 mb-1">Payment Status</label>
                                <select
                                    value={newPaymentStatus}
                                    onChange={(e) => setNewPaymentStatus(e.target.value)}
                                    disabled={selectedBooking?.status === "Cancelled"}
                                    className="w-full h-10 px-3 bg-[#F1F4F9] border border-[#D5DCE6] rounded-xl text-[13px] disabled:opacity-50"
                                >
                                    <option value="Paid">Paid</option>
                                    <option value="Pending">Pending</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[12px] font-[600] text-slate-700 mb-1">Status</label>
                                <select
                                    value={newStatus}
                                    onChange={(e) => setNewStatus(e.target.value)}
                                    disabled={selectedBooking?.status === "Cancelled"}
                                    className="w-full h-10 px-3 bg-[#F1F4F9] border border-[#D5DCE6] rounded-xl text-[13px] disabled:opacity-50"
                                >
                                    <option value="Pending">Pending</option>
                                    <option value="Confirmed">Confirmed</option>
                                    <option value="Completed">Completed</option>
                                    <option value="Cancelled">Cancelled</option>
                                </select>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 mt-6">
                            <button onClick={() => setIsPopupOpen(false)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-[13px] font-[600] text-slate-700">
                                Cancel
                            </button>
                            {selectedBooking?.status !== "Cancelled" && (
                                <button onClick={handlePopupSubmit} className="px-4 py-2 bg-[#0955AC] hover:bg-[#074288] text-white rounded-xl text-[13px] font-[600]">
                                    Save
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Pagination */}
            {bookings.length > 0 && (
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
                        {getPageNumbers().map((num, i) =>
                            num === "..." ? (
                                <span key={`dots-${i}`} className="px-2 text-slate-600">...</span>
                            ) : (
                                <button
                                    key={`p-${num}`}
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

            <VendorCancellationModal
                booking={bookingToCancel}
                isOpen={showCancellationModal}
                onClose={() => { setShowCancellationModal(false); setBookingToCancel(null); }}
                onSuccess={() => window.location.reload()}
            />
        </div>
    );
};

export default AllBookingTableTwo;

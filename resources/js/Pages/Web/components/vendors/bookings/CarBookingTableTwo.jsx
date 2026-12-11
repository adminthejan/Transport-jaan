import React, { useState, useEffect } from "react";
import axios from "axios";
import { Trash2, UserCog, Check, X } from "lucide-react";
import VendorCancellationModal from "./VendorCancellationModal";
import AssignDriverModal from "./AssignDriverModal";

const hasRealPlate = (p) => {
    if (p === null || p === undefined) return false;
    const t = String(p).trim();
    return t !== "" && t !== "-" && t !== "—";
};

const CarBookingTableTwo = ({ bookings = [], setBookings, statusColors, drivers = [] }) => {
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
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [bookingToAssign, setBookingToAssign] = useState(null);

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
        if (booking?.editable === false) return;
        setSelectedBooking({ ...booking, index: startIdx + index });
        setNewPayment(booking.payment);
        setNewPaymentStatus(booking.paymentStatus);
        setNewStatus(booking.status);
        setIsPopupOpen(true);
    };

    const handlePopupSubmit = async () => {
        if (!selectedBooking) return;
        try {
            const backendStatus = newStatus.toLowerCase();
            const bookingType = selectedBooking.bookingType || "land";
            const bookingId = selectedBooking.rawId ?? selectedBooking.id;
            const response = await axios.patch(`/vendors/api/bookings/${bookingType}/${bookingId}`, {
                status: backendStatus,
                payment_status: newPaymentStatus.toLowerCase(),
                total_amount: parseFloat(newPayment),
            });

            if (response.data.success) {
                const updated = [...bookings];
                const paymentPalette = {
                    Paid: { color: "#15803D", bg: "#DCFCE7" },
                    Pending: { color: "#B45309", bg: "#FEF3C7" },
                };
                updated[selectedBooking.index] = {
                    ...selectedBooking,
                    payment: newPayment,
                    paymentStatus: newPaymentStatus,
                    paymentStatusColor: paymentPalette[newPaymentStatus]?.color || "#475569",
                    paymentStatusBg: paymentPalette[newPaymentStatus]?.bg || "#F1F5F9",
                    status: newStatus,
                    statusBg: statusColors?.[newStatus]?.bg || "#FEF3C7",
                    statusText: statusColors?.[newStatus]?.text || "#92400E",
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

    const applyStatusUpdate = (booking, statusLabel) => {
        const idx = bookings.findIndex(
            (b) => b.bookingType === booking.bookingType && b.rawId === booking.rawId
        );
        if (idx === -1) return;
        const updated = [...bookings];
        updated[idx] = {
            ...updated[idx],
            status: statusLabel,
            statusBg: statusColors?.[statusLabel]?.bg || updated[idx].statusBg,
            statusText: statusColors?.[statusLabel]?.text || updated[idx].statusText,
        };
        setBookings(updated);
    };

    const handleAccept = async (booking) => {
        try {
            const res = await axios.post(`/multiModel/vendor/booking/approve/${booking.rawId}/${booking.bookingType}`);
            if (res.data?.success) applyStatusUpdate(booking, "Confirmed");
            else alert(res.data?.message || "Failed to accept booking.");
        } catch (error) {
            alert(error.response?.data?.message || "Failed to accept booking.");
        }
    };

    const handleReject = async (booking) => {
        const reason = window.prompt("Reason for rejecting this booking:");
        if (reason === null) return;
        if (!reason.trim()) return alert("A rejection reason is required.");
        try {
            const res = await axios.post(`/multiModel/vendor/booking/reject/${booking.rawId}/${booking.bookingType}`, {
                reason: reason.trim(),
            });
            if (res.data?.success) applyStatusUpdate(booking, "Cancelled");
            else alert(res.data?.message || "Failed to reject booking.");
        } catch (error) {
            alert(error.response?.data?.message || "Failed to reject booking.");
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
                            <th className="py-3 px-3">Vehicle / Unit</th>
                            <th className="py-3 px-3">Plan</th>
                            <th className="py-3 px-3">Period</th>
                            <th className="py-3 px-3">Payment</th>
                            <th className="py-3 px-3">Status</th>
                            <th className="py-3 px-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[13px]">
                        {currentBookings.length > 0 ? (
                            currentBookings.map((booking, idx) => (
                                <tr
                                    key={startIdx + idx}
                                    className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                                    onClick={() => handleRowClick(booking, idx)}
                                >
                                    <td className="py-3.5 px-3 font-[600] text-[#0955AC] whitespace-nowrap">{booking.id}</td>
                                    <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">{booking.bookingDate}</td>
                                    <td className="py-3.5 px-3 font-[500] text-slate-800 whitespace-nowrap">{booking.clientName}</td>
                                    <td className="py-3.5 px-3 whitespace-nowrap">
                                        {booking.carModel && <div className="font-[600] text-slate-800">{booking.carModel}</div>}
                                        {hasRealPlate(booking.carPlate) && (
                                            <span className="inline-block mt-0.5 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-[500]">
                                                {booking.carPlate}
                                            </span>
                                        )}
                                    </td>
                                    <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">{booking.plan}</td>
                                    <td className="py-3.5 px-3 text-[12px] text-slate-600 whitespace-nowrap">
                                        <div>Start: <span className="font-[600] text-slate-700">{booking.startDate}</span></div>
                                        <div>End: <span className="font-[600] text-slate-700">{booking.endDate}</span></div>
                                    </td>
                                    <td className="py-3.5 px-3 whitespace-nowrap">
                                        <div className="font-[700] text-slate-900">{booking.payment}</div>
                                        <span
                                            className="inline-flex mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-[600]"
                                            style={{ backgroundColor: booking.paymentStatusBg, color: booking.paymentStatusColor }}
                                        >
                                            {booking.paymentStatus}
                                        </span>
                                    </td>
                                    <td className="py-3.5 px-3 whitespace-nowrap">
                                        <span
                                            className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-[600]"
                                            style={{ backgroundColor: booking.statusBg, color: booking.statusText }}
                                        >
                                            {booking.status}
                                        </span>
                                    </td>
                                    <td className="py-3.5 px-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                        <div className="inline-flex flex-col items-end gap-1">
                                            {booking.assignedDriverName && (
                                                <span className="text-[10px] text-[#0955AC] font-[600] truncate max-w-[130px]" title={booking.assignedDriverName}>
                                                    {booking.assignedDriverName}
                                                </span>
                                            )}
                                            <div className="flex items-center gap-1">
                                                {booking.status === "Pending" && (
                                                    <>
                                                        <button onClick={() => handleAccept(booking)} className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg" title="Accept booking">
                                                            <Check className="h-4 w-4" />
                                                        </button>
                                                        <button onClick={() => handleReject(booking)} className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-lg" title="Reject booking">
                                                            <X className="h-4 w-4" />
                                                        </button>
                                                    </>
                                                )}
                                                {booking.status !== "Cancelled" && (
                                                    <button
                                                        onClick={() => { setBookingToAssign(booking); setShowAssignModal(true); }}
                                                        className="p-1.5 text-[#0955AC] hover:bg-blue-50 rounded-lg"
                                                        title={booking.assignedDriverName ? "Reassign driver" : "Assign driver"}
                                                    >
                                                        <UserCog className="h-4 w-4" />
                                                    </button>
                                                )}
                                                {booking.canCancel !== false && booking.status !== "Cancelled" && (
                                                    <button
                                                        onClick={() => { setBookingToCancel(booking); setShowCancellationModal(true); }}
                                                        className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-lg"
                                                        title="Cancel booking"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="9" className="py-12 text-center text-slate-600 text-[13px]">
                                    No bookings found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Mobile Card View */}
            <div className="lg:hidden space-y-3">
                {currentBookings.map((booking, idx) => (
                    <div
                        key={startIdx + idx}
                        className="rounded-xl p-4 border border-[#D5DCE6] bg-[#F1F4F9]/50 space-y-3 cursor-pointer"
                        onClick={() => handleRowClick(booking, idx)}
                    >
                        <div className="flex justify-between items-start">
                            <div>
                                <div className="text-[11px] text-slate-600 font-[500]">Book ID</div>
                                <div className="text-[15px] font-[700] text-[#0955AC]">{booking.id}</div>
                            </div>
                            <span
                                className="px-2.5 py-0.5 rounded-full text-[11px] font-[600]"
                                style={{ backgroundColor: booking.statusBg, color: booking.statusText }}
                            >
                                {booking.status}
                            </span>
                        </div>
                        <div className="space-y-1 text-[13px]">
                            <div className="flex justify-between"><span className="text-slate-600">Client:</span><span className="font-[600]">{booking.clientName}</span></div>
                            <div className="flex justify-between"><span className="text-slate-600">Vehicle:</span><span className="font-[500]">{booking.carModel}</span></div>
                            <div className="flex justify-between"><span className="text-slate-600">Dates:</span><span className="text-[12px]">{booking.startDate} → {booking.endDate}</span></div>
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t border-[#D5DCE6]">
                            <span className="text-[15px] font-[700] text-slate-900">{booking.payment}</span>
                            <span
                                className="px-2.5 py-0.5 rounded-full text-[11px] font-[600]"
                                style={{ backgroundColor: booking.paymentStatusBg, color: booking.paymentStatusColor }}
                            >
                                {booking.paymentStatus}
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Edit Modal */}
            {isPopupOpen && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex justify-center items-center z-50 p-4">
                    <div className="bg-white p-6 rounded-2xl w-full max-w-[420px] shadow-xl border border-[#D5DCE6]">
                        <h2 className="text-[18px] font-[700] text-slate-900 mb-4">Edit Booking</h2>
                        {selectedBooking?.status === "Cancelled" && selectedBooking?.cancellationReason && (
                            <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl">
                                <div className="text-[11px] font-[700] text-rose-700 mb-1">BOOKING CANCELLED</div>
                                <div className="text-[13px] text-rose-700">
                                    <span className="font-[600]">Reason:</span> {selectedBooking.cancellationReason}
                                </div>
                            </div>
                        )}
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
                                {selectedBooking?.status === "Cancelled" ? "Close" : "Cancel"}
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
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-4 mt-4 border-t border-[#E3E8EF]">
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

            <VendorCancellationModal
                booking={bookingToCancel}
                isOpen={showCancellationModal}
                onClose={() => { setShowCancellationModal(false); setBookingToCancel(null); }}
                onSuccess={() => window.location.reload()}
            />

            <AssignDriverModal
                booking={bookingToAssign}
                drivers={drivers}
                isOpen={showAssignModal}
                onClose={() => { setShowAssignModal(false); setBookingToAssign(null); }}
                onSuccess={() => window.location.reload()}
            />
        </div>
    );
};

export default CarBookingTableTwo;

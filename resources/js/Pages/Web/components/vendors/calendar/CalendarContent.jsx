import React, { useState, useEffect } from "react";
import { usePage, router, Link } from "@inertiajs/react";
import {
    AlertCircle,
    Calendar as CalendarIcon,
    Car,
    ChevronLeft,
    ChevronRight,
    Clock,
    Plus,
    User,
} from "lucide-react";

import proPicTwo from "../../../assets/vendors/tracking/proPic.svg";
import car1 from "../../../assets/vendors/dashboard/icons/car1.svg";

import CalendarMonthPicker from "./CalendarMonthPicker";
import CalendarGrid from "./CalendarGrid";

const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

const cardCls =
    "rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]";

const CalendarContent = ({
    events: initialEvents,
    clients,
    currentMonth: initialMonth,
    currentYear: initialYear,
    selectedUserId,
}) => {
    const { auth } = usePage().props;
    const user = auth?.user;

    const today = new Date();
    const [currentMonth, setCurrentMonth] = useState(initialMonth || today.getMonth());
    const [currentYear, setCurrentYear] = useState(initialYear || today.getFullYear());
    const [selectedUser, setSelectedUser] = useState(selectedUserId || null);
    const [selectedBooking, setSelectedBooking] = useState(null);
    const [eventFilter, setEventFilter] = useState("all");

    useEffect(() => {
        if (initialMonth !== undefined) setCurrentMonth(initialMonth);
        if (initialYear !== undefined) setCurrentYear(initialYear);
    }, [initialMonth, initialYear]);

    useEffect(() => {
        if (initialEvents && initialEvents.length > 0 && !selectedBooking) {
            setSelectedBooking(initialEvents[0]);
        }
    }, [initialEvents]);

    const handlePrevMonth = () => {
        const newMonth = currentMonth === 0 ? 11 : currentMonth - 1;
        const newYear = currentMonth === 0 ? currentYear - 1 : currentYear;
        setCurrentMonth(newMonth);
        setCurrentYear(newYear);
        router.get(
            "/vendors/calendar",
            { month: newMonth + 1, year: newYear, user_id: selectedUser },
            { preserveState: true }
        );
    };

    const handleNextMonth = () => {
        const newMonth = currentMonth === 11 ? 0 : currentMonth + 1;
        const newYear = currentMonth === 11 ? currentYear + 1 : currentYear;
        setCurrentMonth(newMonth);
        setCurrentYear(newYear);
        router.get(
            "/vendors/calendar",
            { month: newMonth + 1, year: newYear, user_id: selectedUser },
            { preserveState: true }
        );
    };

    const handleUserChange = (userId) => {
        setSelectedUser(userId);
        router.get(
            "/vendors/calendar",
            { month: currentMonth + 1, year: currentYear, user_id: userId },
            { preserveState: true }
        );
    };

    const handleTodayClick = () => {
        const now = new Date();
        const newMonth = now.getMonth();
        const newYear = now.getFullYear();
        setCurrentMonth(newMonth);
        setCurrentYear(newYear);
        router.get(
            "/vendors/calendar",
            { month: newMonth + 1, year: newYear, user_id: selectedUser },
            { preserveState: true }
        );
    };

    const processedEvents =
        initialEvents?.map((event) => {
            const pickupDate = new Date(event.pickup_at);
            const dayOfWeek = (pickupDate.getDay() + 6) % 7;
            return {
                day: dayOfWeek,
                time: event.pickup_time,
                title: event.title,
                person: event.person,
                personImage: event.personImage,
                vehicleImage: event.vehicleImage,
                status: event.status,
                bookingId: event.id,
                fullData: event,
            };
        }) || [];

    const times = [
        "8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM",
        "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM",
    ];

    return (
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="figtree text-[24px] sm:text-[28px] font-[700] text-slate-900 tracking-tight">
                        Vehicle Rental Calendar
                    </h1>
                    <p className="text-[13px] text-slate-500 mt-0.5">
                        View and manage vehicle availability, pickups, and returns.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                        href={route("vendors.bookings")}
                        className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#0955AC] hover:bg-[#074288] text-white text-[13px] font-[600] shadow-sm transition-colors"
                    >
                        <Plus className="size-4" />
                        Add Booking
                    </Link>
                </div>
            </div>

            {/* Top Row: Selected Booking + Reminders + Month Picker */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Selected Booking Details */}
                <div className={`${cardCls} lg:col-span-5 p-5 flex flex-col justify-between gap-4`}>
                    <div className="flex items-center justify-between">
                        <h2 className="text-[16px] font-[700] text-slate-900">Selected Booking</h2>
                        {selectedBooking && (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-[600] bg-blue-50 text-[#0955AC] border border-blue-200">
                                {selectedBooking.status || "Scheduled"}
                            </span>
                        )}
                    </div>

                    {selectedBooking ? (
                        <div className="space-y-4">
                            <div className="flex items-center gap-4 p-3.5 rounded-xl bg-slate-50/80 border border-slate-100">
                                <img
                                    src={selectedBooking.personImage || user?.image || proPicTwo}
                                    className="size-14 rounded-full object-cover border border-slate-200 bg-white shrink-0"
                                    alt="client"
                                />
                                <div className="min-w-0 flex-1 space-y-1">
                                    <p className="text-[15px] font-[700] text-slate-900 flex items-center gap-1.5 truncate">
                                        <User className="size-3.5 text-slate-500 shrink-0" />
                                        {selectedBooking.client?.name || selectedBooking.person}
                                    </p>
                                    <div className="grid grid-cols-2 gap-2 text-[12px]">
                                        <div>
                                            <span className="text-slate-500 block text-[11px]">Start Date</span>
                                            <span className="font-[600] text-slate-700">
                                                {new Date(selectedBooking.pickup_at).toLocaleDateString("en-GB", {
                                                    day: "numeric", month: "short", year: "numeric",
                                                })}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-slate-500 block text-[11px]">End Date</span>
                                            <span className="font-[600] text-slate-700">
                                                {new Date(selectedBooking.dropoff_at).toLocaleDateString("en-GB", {
                                                    day: "numeric", month: "short", year: "numeric",
                                                })}
                                            </span>
                                        </div>
                                    </div>
                                    {selectedBooking.notes && (
                                        <p className="text-[12px] font-[500] text-[#0955AC] pt-0.5">{selectedBooking.notes}</p>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-4 p-3.5 rounded-xl bg-slate-50/80 border border-slate-100">
                                <img
                                    src={selectedBooking.vehicleImage || car1}
                                    className="size-14 object-cover rounded-xl border border-slate-200 bg-white shrink-0"
                                    alt="vehicle"
                                />
                                <div className="min-w-0 flex-1 space-y-1">
                                    <p className="text-[15px] font-[700] text-slate-900 flex items-center gap-1.5 truncate">
                                        <Car className="size-3.5 text-[#0955AC] shrink-0" />
                                        {selectedBooking.vehicle?.name || selectedBooking.title}
                                    </p>
                                    <div className="grid grid-cols-3 gap-2 text-[12px]">
                                        <div>
                                            <span className="text-slate-500 block text-[11px]">Type</span>
                                            <span className="font-[600] text-slate-700">{selectedBooking.vehicle?.type || "N/A"}</span>
                                        </div>
                                        <div>
                                            <span className="text-slate-500 block text-[11px]">Plate</span>
                                            <span className="font-[600] text-slate-700">{selectedBooking.vehicle?.plate_number || "N/A"}</span>
                                        </div>
                                        <div>
                                            <span className="text-slate-500 block text-[11px]">Transmission</span>
                                            <span className="font-[600] text-slate-700">{selectedBooking.vehicle?.transmission || "N/A"}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-10 text-slate-500 text-[13px]">
                            <CalendarIcon className="size-8 mb-2 opacity-40" />
                            Select a booking from the calendar grid to inspect details.
                        </div>
                    )}
                </div>

                {/* Reminders */}
                <div className={`${cardCls} lg:col-span-4 p-5 flex flex-col`}>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-[16px] font-[700] text-slate-900">Upcoming Pickups</h2>
                        <span className="text-[11px] font-[600] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                            {initialEvents?.length || 0} scheduled
                        </span>
                    </div>
                    <div className="space-y-2.5 flex-1">
                        {initialEvents?.slice(0, 4).map((event, idx) => (
                            <div
                                key={idx}
                                onClick={() => setSelectedBooking(event)}
                                className="flex items-start gap-3 p-3 rounded-xl bg-slate-50/70 hover:bg-blue-50/50 border border-slate-100 hover:border-blue-200 cursor-pointer transition-all"
                            >
                                <div className="size-7 rounded-lg bg-blue-50 text-[#0955AC] flex items-center justify-center shrink-0 mt-0.5">
                                    <Clock className="size-3.5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-[13px] font-[600] text-slate-800 truncate">{event.title}</p>
                                    <p className="text-[11px] text-slate-500">
                                        Pickup at {event.pickup_time} on {event.pickup_date}
                                    </p>
                                </div>
                            </div>
                        ))}
                        {(!initialEvents || initialEvents.length === 0) && (
                            <div className="flex flex-col items-center justify-center py-10 text-slate-500 text-[13px]">
                                <AlertCircle className="size-6 mb-1.5 opacity-40" />
                                No upcoming pickups
                            </div>
                        )}
                    </div>
                </div>

                {/* Calendar Month Picker */}
                <div className={`${cardCls} lg:col-span-3 p-4 flex items-center justify-center`}>
                    <CalendarMonthPicker />
                </div>
            </div>

            {/* Main Calendar Grid */}
            <div className={`${cardCls} p-5 sm:p-6`}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={handleTodayClick}
                            className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[13px] font-[600] text-slate-700 cursor-pointer"
                        >
                            Today
                        </button>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={handlePrevMonth}
                                className="size-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
                                aria-label="Previous month"
                            >
                                <ChevronLeft className="size-4" />
                            </button>
                            <button
                                type="button"
                                onClick={handleNextMonth}
                                className="size-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
                                aria-label="Next month"
                            >
                                <ChevronRight className="size-4" />
                            </button>
                        </div>
                        <h2 className="text-[17px] font-[700] text-slate-900 ml-1">
                            {monthNames[currentMonth]} {currentYear}
                        </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        {clients && clients.length > 0 && (
                            <select
                                value={selectedUser || ""}
                                onChange={(e) => handleUserChange(e.target.value || null)}
                                className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50/70 text-[13px] font-[500] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0955AC]/30"
                            >
                                <option value="">All Clients</option>
                                {clients.map((client) => (
                                    <option key={client.id} value={client.id}>
                                        {client.name}
                                    </option>
                                ))}
                            </select>
                        )}

                        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/70 p-0.5">
                            {["all", "pickup", "return"].map((key) => (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => setEventFilter(key)}
                                    className={`px-3 py-1.5 rounded-lg text-[12px] font-[600] capitalize transition-colors cursor-pointer ${
                                        eventFilter === key
                                            ? "bg-white text-[#0955AC] shadow-xs"
                                            : "text-slate-600 hover:text-slate-900"
                                    }`}
                                >
                                    {key}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Status Legend */}
                <div className="flex flex-wrap items-center gap-6 py-4 text-[12px] font-[600] text-slate-600">
                    <span className="flex items-center gap-2">
                        <span className="size-3 rounded-full bg-emerald-500" /> Available
                    </span>
                    <span className="flex items-center gap-2">
                        <span className="size-3 rounded-full bg-[#0955AC]" /> Booked / Done
                    </span>
                    <span className="flex items-center gap-2">
                        <span className="size-3 rounded-full bg-amber-400" /> Reserved
                    </span>
                    <span className="flex items-center gap-2">
                        <span className="size-3 rounded-full bg-rose-500" /> Cancelled
                    </span>
                </div>

                <div className="sm:overflow-x-auto rounded-xl border border-slate-200/70">
                    <div className="sm:grid sm:grid-cols-8 sm:min-w-[1400px]">
                        <CalendarGrid
                            times={times}
                            events={processedEvents}
                            proPicTwo={proPicTwo}
                            currentMonth={currentMonth}
                            currentYear={currentYear}
                            onEventClick={(event) => setSelectedBooking(event.fullData)}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CalendarContent;

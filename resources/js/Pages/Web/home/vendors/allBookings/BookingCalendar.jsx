import React, { useState, useRef, useEffect } from "react";
import { usePage, Link } from "@inertiajs/react";
import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
import search from "../../../assets/vendors/dashboard/searchIcon.svg";
import settings from "../../../assets/vendors/dashboard/settings.svg";
import bell from "../../../assets/vendors/dashboard/bell.svg";
import proPic from "../../../assets/vendors/dashboard/proPic.svg";
import logOutLogo from "../../../assets/vendors/dashboard/logOutLogo.svg"; // Added

import proPicTwo from "../../../assets/vendors/tracking/proPic.svg";
import car1 from "../../../assets/vendors/dashboard/icons/car1.svg";

import leftArrow from "../../../assets/vendors/calendar/leftArrow.svg";
import miniDownArrow from "../../../assets/vendors/calendar/miniDown.svg";

import CalendarMonthPicker from "../../../components/vendors/calendar/CalendarMonthPicker";
import CalendarGrid from "../../../components/vendors/calendar/CalendarGrid";

import UserDropdown from "../../../components/vendors/UserDropdown";
import UnverifiedBanner from "./UnverifiedBanner";



// Define days, times, and events for the calendar
const days = [
    { label: "Mon", date: 14 },
    { label: "Tue", date: 15 },
    { label: "Wed", date: 16 },
    { label: "Thu", date: 17 },
    { label: "Fri", date: 18 },
    { label: "Sat", date: 19 },
    { label: "Sun", date: 20 },
];

const times = [
    "8:00 AM",
    "9:00 AM",
    "10:00 AM",
    "11:00 AM",
    "12:00 PM",
    "1:00 PM",
    "2:00 PM",
    "3:00 PM",
    "4:00 PM",
];

const events = [
    // Monday
    {
        day: 0,
        time: "8:00 AM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "done",
    },
    {
        day: 0,
        time: "12:00 PM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "done",
    },
    {
        day: 0,
        time: "3:00 PM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "done",
    },
    // Tuesday
    {
        day: 1,
        time: "9:00 AM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "cancelled",
    },
    {
        day: 1,
        time: "1:00 PM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "cancelled",
    },
    // Wednesday
    {
        day: 2,
        time: "8:00 AM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "done",
    },
    // Thursday
    {
        day: 3,
        time: "9:30 AM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "done",
    },
    {
        day: 3,
        time: "9:30 AM",
        title: "Toyota Vezel",
        person: "Steve Gibson",
        status: "done",
    },
    {
        day: 3,
        time: "12:30 PM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "done",
    },
    {
        day: 3,
        time: "1:00 PM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "cancelled",
    },
    // {
    //     day: 3,
    //     time: "1:00 PM",
    //     title: "Toyota Vezel",
    //     person: "Steve Gibson",
    //     status: "cancelled",
    // },
    // Friday
    {
        day: 4,
        time: "8:00 AM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "done",
    },
    {
        day: 4,
        time: "11:00 AM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "cancelled",
    },
    // Saturday
    {
        day: 5,
        time: "9:00 AM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "done",
    },
    // Sunday
    {
        day: 6,
        time: "8:00 AM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "cancelled",
    },
    {
        day: 6,
        time: "1:00 PM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "cancelled",
    },
    {
        day: 6,
        time: "4:00 PM",
        title: "BMW LX3",
        person: "Steve Gibson",
        status: "done",
    },
];

const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

const CalendarContent = () => {
    const { auth } = usePage().props;
    const currentComponent = usePage().component;
    const user = auth?.user;
    const isVerified = user?.status === 'verified' || user?.status === 'Verified';

    // Determine active service based on current component
    const getActiveService = () => {
        const componentMap = {
            'VendorAllBookings': 'All Bookings',
            'TicketBooking': 'Ticket Booking',
            'CourierService': 'Courier Service',
            'WarehouseRental': 'Warehousing',
            'FreightDashboard': 'Freight',
            'Multimodal': 'Multimodal'
        };
        return componentMap[currentComponent] || 'All Bookings';
    };

    const activeService = getActiveService();

    const today = new Date();
    const [currentMonth, setCurrentMonth] = useState(today.getMonth());
    const [currentYear, setCurrentYear] = useState(today.getFullYear());
    const [currentDay, setCurrentDay] = useState(today.getDate());
    const [currentView, setCurrentView] = useState("day"); // 'day', 'week', 'month', 'year'

    const handlePrev = () => {
        switch (currentView) {
            case "day":
                const prevDay = new Date(
                    currentYear,
                    currentMonth,
                    currentDay - 1
                );
                setCurrentDay(prevDay.getDate());
                setCurrentMonth(prevDay.getMonth());
                setCurrentYear(prevDay.getFullYear());
                break;
            case "week":
                const prevWeek = new Date(
                    currentYear,
                    currentMonth,
                    currentDay - 7
                );
                setCurrentDay(prevWeek.getDate());
                setCurrentMonth(prevWeek.getMonth());
                setCurrentYear(prevWeek.getFullYear());
                break;
            case "month":
                setCurrentMonth((prev) => {
                    if (prev === 0) {
                        setCurrentYear((y) => y - 1);
                        return 11;
                    }
                    return prev - 1;
                });
                break;
            case "year":
                setCurrentYear((y) => y - 1);
                break;
        }
    };

    const handleNext = () => {
        switch (currentView) {
            case "day":
                const nextDay = new Date(
                    currentYear,
                    currentMonth,
                    currentDay + 1
                );
                setCurrentDay(nextDay.getDate());
                setCurrentMonth(nextDay.getMonth());
                setCurrentYear(nextDay.getFullYear());
                break;
            case "week":
                const nextWeek = new Date(
                    currentYear,
                    currentMonth,
                    currentDay + 7
                );
                setCurrentDay(nextWeek.getDate());
                setCurrentMonth(nextWeek.getMonth());
                setCurrentYear(nextWeek.getFullYear());
                break;
            case "month":
                setCurrentMonth((prev) => {
                    if (prev === 11) {
                        setCurrentYear((y) => y + 1);
                        return 0;
                    }
                    return prev + 1;
                });
                break;
            case "year":
                setCurrentYear((y) => y + 1);
                break;
        }
    };

    const handleToday = () => {
        const today = new Date();
        setCurrentDay(today.getDate());
        setCurrentMonth(today.getMonth());
        setCurrentYear(today.getFullYear());
    };

    const getHeaderTitle = () => {
        switch (currentView) {
            case "day":
                const dayDate = new Date(currentYear, currentMonth, currentDay);
                return `${monthNames[currentMonth]} ${currentDay}`;
            case "week":
                const weekDate = new Date(
                    currentYear,
                    currentMonth,
                    currentDay
                );
                const dayOfWeek = weekDate.getDay();
                const monday = new Date(weekDate);
                monday.setDate(weekDate.getDate() - ((dayOfWeek + 6) % 7));
                const sunday = new Date(monday);
                sunday.setDate(monday.getDate() + 6);
                return `${monthNames[monday.getMonth()]
                    } ${monday.getDate()} - ${sunday.getDate()}`;
            case "month":
                return `${monthNames[currentMonth]} ${currentYear}`;
            case "year":
                return `${currentYear}`;
            default:
                return `${monthNames[currentMonth]} ${currentYear}`;
        }
    };

    return (
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6">
            {/* Header section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        All Booking Calendar
                    </h1>
                    <p className="text-sm text-slate-500 mt-0.5">
                        Manage cross-service booking schedules and availability
                    </p>
                </div>
            </div>

            {/* Unverified Warning */}
            <UnverifiedBanner />

            <div className="w-full bg-white rounded-2xl border border-slate-200/70 shadow-sm overflow-hidden">
                <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            onClick={handleToday}
                            className="px-3.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 transition-colors"
                        >
                            Today
                        </button>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                className="w-8 h-8 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg flex justify-center items-center text-slate-600 transition-colors"
                                onClick={handlePrev}
                                aria-label="Previous"
                            >
                                <ChevronLeft size={16} />
                            </button>
                            <button
                                type="button"
                                className="w-8 h-8 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg flex justify-center items-center text-slate-600 transition-colors"
                                onClick={handleNext}
                                aria-label="Next"
                            >
                                <ChevronRight size={16} />
                            </button>
                        </div>
                        <h2 className="text-base font-semibold text-slate-900 ml-1">
                            {monthNames[currentMonth]} {currentYear}
                        </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                            <span className="px-3 py-1.5 rounded-lg bg-white text-[#0955AC] shadow-sm">
                                All
                            </span>
                            <span className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 cursor-pointer">
                                Pickup
                            </span>
                            <span className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 cursor-pointer">
                                Delivery
                            </span>
                        </div>
                        <div className="inline-flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700">
                            <span>Week</span>
                            <ChevronDown size={14} className="text-slate-400" />
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 px-5 sm:px-6 py-3 bg-slate-50/50 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                        <span className="w-3 h-3 bg-[#C5E6F9] rounded-sm inline-block" />
                        <span className="text-xs font-medium text-slate-600">Delivered</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="w-3 h-3 bg-[#FFDBDF] rounded-sm inline-block" />
                        <span className="text-xs font-medium text-slate-600">Cancelled</span>
                    </div>
                </div>

                <div className="grid grid-cols-8 border-t border-l border-slate-200/70">
                    <CalendarGrid
                        days={days}
                        times={times}
                        events={events}
                        proPicTwo={proPicTwo}
                        currentMonth={currentMonth}
                        currentYear={currentYear}
                    />
                </div>
            </div>
        </div>
    );
};

export default CalendarContent;

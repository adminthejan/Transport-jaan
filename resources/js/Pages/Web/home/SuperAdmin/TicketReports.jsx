import React, { useMemo, useState, useEffect } from 'react';
import SideMenu from '../../components/SuperAdmin/Dashboard1/SideMenu';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const TicketReports = ({ bookings = [], stats = {} }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('All');
  const [showExportModal, setShowExportModal] = useState(false);
  const [statusOptions, setStatusOptions] = useState([]);
  const [typeOptions, setTypeOptions] = useState([]);
  const [dateOptions, setDateOptions] = useState(['All', 'Last 7 Days', 'Last 30 Days', 'This Year']);

  // Fetch filter options from database
  useEffect(() => {
    fetch('/superadmin/reports/filter-options')
      .then(res => res.json())
      .then(data => {
        setStatusOptions(data.ticketStatuses || []);
        setDateOptions(['All', 'Last 7 Days', 'Last 30 Days', 'This Year']);
      })
      .catch(err => console.error('Failed to fetch filter options:', err));
  }, []);

  // Extract ticket types from bookings data
  useEffect(() => {
    const ticketTypes = Array.from(new Set(bookings.map((booking) => booking.type).filter(Boolean)));
    setTypeOptions(ticketTypes);
  }, [bookings]);

  const matchesDateFilter = (createdAt) => {
    if (dateFilter === 'All') return true;
    const createdDate = new Date(createdAt);
    const now = new Date();
    const diffDays = (now - createdDate) / (1000 * 60 * 60 * 24);

    if (dateFilter === 'Last 7 Days') return diffDays <= 7;
    if (dateFilter === 'Last 30 Days') return diffDays <= 30;
    if (dateFilter === 'This Year') return createdDate.getFullYear() === now.getFullYear();

    return true;
  };

  const filteredBookings = useMemo(() => {
    const searchValue = searchTerm.trim().toLowerCase();

    return bookings.filter((booking) => {
      const searchTarget = [
        booking.type,
        booking.booking_reference,
        booking.customer_name,
        booking.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = !searchValue || searchTarget.includes(searchValue);
      const matchesStatus = statusFilter === 'All' || booking.status === statusFilter;
      const matchesType = typeFilter === 'All' || booking.type === typeFilter;
      const matchesDate = matchesDateFilter(booking.created_at);

      return matchesSearch && matchesStatus && matchesType && matchesDate;
    });
  }, [bookings, searchTerm, statusFilter, typeFilter, dateFilter]);

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('All');
    setTypeFilter('All');
    setDateFilter('All');
  };

  const handleExport = (format) => {
    const headers = ['Type', 'Booking Ref', 'Customer', 'Status', 'Date'];
    const rows = filteredBookings.map((booking) => [
      booking.type,
      booking.booking_reference,
      booking.customer_name,
      booking.status,
      new Date(booking.created_at).toLocaleDateString(),
    ]);

    if (format === 'csv') {
      const csv = [headers, ...rows]
        .map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ticket-reports.csv';
      link.click();
      URL.revokeObjectURL(url);
    } else if (format === 'excel') {
      const excel = [headers.join('\t'), ...rows.map(row => row.join('\t'))].join('\n');
      const blob = new Blob([excel], { type: 'application/vnd.ms-excel' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ticket-reports.xls';
      link.click();
      URL.revokeObjectURL(url);
    } else if (format === 'pdf') {
      const doc = new jsPDF();
      doc.setFontSize(18);
      doc.text('Ticket Bookings Report', 14, 20);
      
      autoTable(doc, {
        head: [headers],
        body: rows,
        startY: 30,
        theme: 'grid',
        headStyles: {
          fillColor: [14, 67, 251],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
        },
        styles: {
          cellPadding: 3,
          fontSize: 10,
          textColor: [0, 0, 0],
        },
      });
      
      doc.save('ticket-reports.pdf');
    }
    setShowExportModal(false);
  };
  return (
    <div className='flex flex-row bg-[#081028] min-h-screen sm:flex-col md:flex-row lg:flex-row poppins'>
      <div className='sm:w-full md:w-auto lg:w-auto'>
        <SideMenu />
      </div>
      <div className='flex-1 p-8'>
        <div className='max-w-7xl mx-auto'>
          <h1 className='text-white text-3xl font-bold mb-6'>Ticket Bookings Report</h1>
          <p className='text-gray-400 mb-8'>Comprehensive report of all ticket bookings.</p>
          
          <div className='grid grid-cols-1 md:grid-cols-4 gap-6 mb-8'>
            <div className='bg-[#181A2A] rounded-lg p-6 border border-gray-700'>
              <h3 className='text-gray-400 text-sm mb-2'>Total Bookings</h3>
              <p className='text-white text-2xl font-bold'>{stats.totalBookings || 0}</p>
            </div>
            <div className='bg-[#181A2A] rounded-lg p-6 border border-gray-700'>
              <h3 className='text-gray-400 text-sm mb-2'>Flight Tickets</h3>
              <p className='text-white text-2xl font-bold'>{stats.flightBookings || 0}</p>
            </div>
            <div className='bg-[#181A2A] rounded-lg p-6 border border-gray-700'>
              <h3 className='text-gray-400 text-sm mb-2'>Bus Tickets</h3>
              <p className='text-white text-2xl font-bold'>{stats.busBookings || 0}</p>
            </div>
            <div className='bg-[#181A2A] rounded-lg p-6 border border-gray-700'>
              <h3 className='text-gray-400 text-sm mb-2'>Train Tickets</h3>
              <p className='text-white text-2xl font-bold'>{stats.trainBookings || 0}</p>
            </div>
          </div>

          <div className='bg-[#0F1A3A] rounded-lg p-4 border border-gray-700 mb-6'>
            <div className='flex flex-wrap gap-4 items-center'>
              <div className='flex-1 min-w-[200px]'>
                <input
                  className='w-full bg-[#0B1739] border border-gray-700 text-white rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[#0E43FB]'
                  placeholder='Search bookings...'
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
              </div>
              <select
                className='bg-[#0B1739] border border-gray-700 text-white rounded-md px-3 py-2 text-sm'
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value='All'>All Statuses</option>
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
              <select
                className='bg-[#0B1739] border border-gray-700 text-white rounded-md px-3 py-2 text-sm'
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value)}
              >
                <option value='All'>All Ticket Types</option>
                {typeOptions.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <select
                className='bg-[#0B1739] border border-gray-700 text-white rounded-md px-3 py-2 text-sm'
                value={dateFilter}
                onChange={(event) => setDateFilter(event.target.value)}
              >
                <option value='All'>All Dates</option>
                <option value='Last 7 Days'>Last 7 Days</option>
                <option value='Last 30 Days'>Last 30 Days</option>
                <option value='This Year'>This Year</option>
              </select>
              <button
                type='button'
                className='bg-[#1C2A52] text-white px-4 py-2 rounded-md text-sm border border-gray-700 hover:bg-[#223464]'
                onClick={resetFilters}
              >
                Reset Filters
              </button>
              <button
                type='button'
                className='flex items-center gap-2 bg-[#0E43FB] text-white px-4 py-2 rounded-md text-sm hover:bg-[#0A36D6]'
                onClick={() => setShowExportModal(true)}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M8 10V2M8 10L10.5 7.5M8 10L5.5 7.5M2 14H14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                Export
              </button>
            </div>
          </div>
          
          <div className='bg-[#181A2A] rounded-lg p-6 border border-gray-700'>
            <h3 className='text-white text-lg font-semibold mb-4'>Recent Bookings</h3>
            {filteredBookings && filteredBookings.length > 0 ? (
              <div className='overflow-x-auto'>
                <table className='w-full text-left'>
                  <thead>
                    <tr className='border-b border-gray-700'>
                      <th className='text-gray-400 pb-3 px-2'>Type</th>
                      <th className='text-gray-400 pb-3 px-2'>Booking Ref</th>
                      <th className='text-gray-400 pb-3 px-2'>Customer</th>
                      <th className='text-gray-400 pb-3 px-2'>Status</th>
                      <th className='text-gray-400 pb-3 px-2'>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBookings.map((booking, index) => (
                      <tr key={index} className='border-b border-gray-800'>
                        <td className='text-white py-3 px-2'>
                          <span className={`px-2 py-1 rounded text-xs ${
                            booking.type === 'Flight' ? 'bg-blue-600 text-white' :
                            booking.type === 'Bus' ? 'bg-purple-600 text-white' :
                            'bg-orange-700 text-white'
                          }`}>
                            {booking.type}
                          </span>
                        </td>
                        <td className='text-white py-3 px-2'>{booking.booking_reference}</td>
                        <td className='text-gray-300 py-3 px-2'>{booking.customer_name}</td>
                        <td className='py-3 px-2'>
                          <span className={`px-2 py-1 rounded text-xs ${
                            booking.status === 'confirmed' ? 'bg-green-700 text-white' : 'bg-yellow-700 text-white'
                          }`}>
                            {booking.status}
                          </span>
                        </td>
                        <td className='text-gray-400 py-3 px-2'>{new Date(booking.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className='text-gray-400'>No booking data available.</p>
            )}
          </div>
        </div>
      </div>

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-[420px] p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold text-gray-900">Export Ticket Reports</h2>
              <button 
                onClick={() => setShowExportModal(false)}
                className="text-gray-500 hover:text-gray-700 transition-colors"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </div>
            <p className="text-sm text-gray-600 mb-6">
              Export all {filteredBookings.length} filtered bookings
            </p>
            <div className="space-y-3">
              <button
                onClick={() => handleExport('pdf')}
                className="w-full flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-red-50 rounded-lg flex items-center justify-center">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M6 2H14L18 6V16C18 17.1046 17.1046 18 16 18H4C2.89543 18 2 17.1046 2 16V4C2 2.89543 2.89543 2 4 2H6Z" stroke="#DC2626" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                  <div className="text-left">
                    <p className="font-medium text-gray-900">Export as PDF</p>
                    <p className="text-sm text-gray-500">Printable document format</p>
                  </div>
                </div>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M7.5 15L12.5 10L7.5 5" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
              <button
                onClick={() => handleExport('excel')}
                className="w-full flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-50 rounded-lg flex items-center justify-center">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M6 2H14L18 6V16C18 17.1046 17.1046 18 16 18H4C2.89543 18 2 17.1046 2 16V4C2 2.89543 2.89543 2 4 2H6Z" stroke="#059669" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                  <div className="text-left">
                    <p className="font-medium text-gray-900">Export as Excel</p>
                    <p className="text-sm text-gray-500">Spreadsheet format (.xlsx)</p>
                  </div>
                </div>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M7.5 15L12.5 10L7.5 5" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
              <button
                onClick={() => handleExport('csv')}
                className="w-full flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M6 2H14L18 6V16C18 17.1046 17.1046 18 16 18H4C2.89543 18 2 17.1046 2 16V4C2 2.89543 2.89543 2 4 2H6Z" stroke="#2563EB" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                  <div className="text-left">
                    <p className="font-medium text-gray-900">Export as CSV</p>
                    <p className="text-sm text-gray-500">Comma-separated values</p>
                  </div>
                </div>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M7.5 15L12.5 10L7.5 5" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TicketReports;

import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import AdminSidebar from '../components/AdminSidebar';
import AdminTopbar from '../components/AdminTopbar';
import { Ticket, DollarSign, TrendingUp, Users, CheckCircle2, Clock, Calendar, ArrowUpRight, Filter } from 'lucide-react';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function AdminDashboardPage() {
  const { events, orders, currentUser } = useStore();
  const [selectedEventId, setSelectedEventId] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('ALL');
  const [chartViewMode, setChartViewMode] = useState('DAILY'); // 'DAILY', 'WEEKLY', 'MONTHLY', 'ALL'

  // Filter events based on selectedEventId
  const targetedEvents = selectedEventId === 'ALL'
    ? events
    : events.filter(e => e.id === selectedEventId);

  // Filter orders by event and by date range (immutable date math)
  const filteredOrders = orders.filter(o => {
    // 1. Filter by Event
    if (selectedEventId !== 'ALL' && o.eventId !== selectedEventId) {
      return false;
    }

    // 2. Filter by Date range
    if (dateFilter === 'ALL') return true;
    const orderDate = new Date(o.createdAt);
    const now = new Date();
    
    if (dateFilter === 'TODAY') {
      return orderDate.toDateString() === now.toDateString();
    } else if (dateFilter === 'THIS_WEEK') {
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      return orderDate >= oneWeekAgo;
    } else if (dateFilter === 'THIS_MONTH') {
      return orderDate.getMonth() === now.getMonth() && orderDate.getFullYear() === now.getFullYear();
    }
    return true;
  });

  // Metrics calculation (Real-time data from paid orders & tickets)
  const paidOrders = filteredOrders.filter((o) => o.status === 'PAID');
  
  // Total tiket terjual: total jumlah tiket dari pesanan yang sudah lunas (PAID)
  const totalTicketsSold = paidOrders.reduce((sum, o) => sum + (o.tickets?.length || 0), 0);
  
  // Total kapasitas tempat duduk / tiket di event yang difilter (atau seluruh event)
  const totalSeats = targetedEvents.reduce((acc, ev) => {
    return acc + (ev.ticketCategories || ev.categories || []).reduce((sum, cat) => sum + (Number(cat.totalSeats) || 0), 0);
  }, 0);

  // Total pendapatan dari pesanan berstatus PAID
  const totalRevenue = paidOrders.reduce((acc, curr) => acc + Number(curr.totalAmount || 0), 0);
  
  // Persentase okupansi aktual
  const occupancyPercentage = totalSeats > 0 ? Number(((totalTicketsSold / totalSeats) * 100).toFixed(1)) : 0;
  
  // Live gate check-in aktual: tiket yang sudah discan di pintu masuk (checkedInAt !== null atau status === 'CHECKED_IN')
  const liveCheckinCount = paidOrders.reduce((sum, o) => {
    return sum + (o.tickets?.filter(t => t.checkedInAt != null || t.status === 'CHECKED_IN').length || 0);
  }, 0);

  // Status okupansi dinamis
  const occupancyStatus = occupancyPercentage >= 75 ? 'Tinggi' : occupancyPercentage >= 25 ? 'Sedang' : 'Tersedia';

  // Chart Data Generation (Superadmin Only)
  const isSuperadmin = currentUser?.role === 'SUPERADMIN';
  
  // 1. Payment Methods Distribution (Pie Chart)
  const paymentMethodsData = [];
  if (isSuperadmin) {
    const methodCounts = {};
    paidOrders.forEach(o => {
      const raw = (o.paymentChannel && o.paymentChannel !== 'DOKU_CHECKOUT')
        ? o.paymentChannel
        : (o.paymentMethod || o.paymentChannel || 'Lainnya');
      const label = String(raw).replace(/_/g, ' ');
      methodCounts[label] = (methodCounts[label] || 0) + 1;
    });
    for (const [key, value] of Object.entries(methodCounts)) {
      paymentMethodsData.push({ name: key, value });
    }
  }
  const COLORS = [
    '#D4AF37',
    '#8B0000',
    '#2563EB',
    '#10B981',
    '#F59E0B',
    '#8B5CF6',
    '#EC4899',
    '#06B6D4',
    '#84CC16',
    '#F97316',
  ];

  // 2. Revenue Chart Data - Multi-mode: Harian (7 Hari Real-time), Mingguan, Bulanan, Semua
  const chartRevenueData = [];
  if (isSuperadmin) {
    if (chartViewMode === 'DAILY') {
      // 7 Hari Terakhir berkelanjutan hingga hari ini (real-time)
      const days = [];
      const today = new Date();
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const dateKey = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
        days.push({ key: dateKey, label });
      }

      days.forEach(day => {
        const sum = paidOrders
          .filter(o => new Date(o.createdAt).toISOString().slice(0, 10) === day.key)
          .reduce((acc, curr) => acc + Number(curr.totalAmount || 0), 0);
        chartRevenueData.push({ date: day.label, revenue: sum });
      });
    } else if (chartViewMode === 'WEEKLY') {
      // Kelompokkan per minggu
      const revenueByWeek = {};
      paidOrders.forEach(o => {
        const d = new Date(o.createdAt);
        const dayOfWeek = d.getDay();
        const diff = d.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
        const monday = new Date(d);
        monday.setDate(diff);
        const weekKey = monday.toISOString().slice(0, 10);
        const label = `Mg ${monday.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}`;
        if (!revenueByWeek[weekKey]) {
          revenueByWeek[weekKey] = { date: label, timestamp: monday.getTime(), revenue: 0 };
        }
        revenueByWeek[weekKey].revenue += Number(o.totalAmount || 0);
      });
      chartRevenueData.push(
        ...Object.values(revenueByWeek)
          .sort((a, b) => a.timestamp - b.timestamp)
          .map(item => ({ date: item.date, revenue: item.revenue }))
      );
    } else if (chartViewMode === 'MONTHLY') {
      // Kelompokkan per bulan
      const revenueByMonth = {};
      paidOrders.forEach(o => {
        const d = new Date(o.createdAt);
        const monthKey = d.toISOString().slice(0, 7);
        const label = d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
        if (!revenueByMonth[monthKey]) {
          revenueByMonth[monthKey] = { date: label, timestamp: new Date(d.getFullYear(), d.getMonth(), 1).getTime(), revenue: 0 };
        }
        revenueByMonth[monthKey].revenue += Number(o.totalAmount || 0);
      });
      chartRevenueData.push(
        ...Object.values(revenueByMonth)
          .sort((a, b) => a.timestamp - b.timestamp)
          .map(item => ({ date: item.date, revenue: item.revenue }))
      );
    } else {
      // Mode 'ALL' (Semua Riwayat Harian)
      const revenueByDate = {};
      paidOrders.forEach(o => {
        const d = new Date(o.createdAt);
        const dateKey = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
        if (!revenueByDate[dateKey]) {
          revenueByDate[dateKey] = { date: label, timestamp: d.getTime(), revenue: 0 };
        }
        revenueByDate[dateKey].revenue += Number(o.totalAmount || 0);
      });
      chartRevenueData.push(
        ...Object.values(revenueByDate)
          .sort((a, b) => a.timestamp - b.timestamp)
          .map(item => ({ date: item.date, revenue: item.revenue }))
      );
    }
  }

  return (
    <div className="min-h-screen bg-brand-bgLight dark:bg-obsidian-dark flex transition-colors">
      <AdminSidebar />

      <div className="flex-1 flex flex-col min-w-0">
        <AdminTopbar title="Dashboard Monitoring Penjualan" />

        <main className="p-6 md:p-8 space-y-8 overflow-y-auto">
          
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white dark:bg-obsidian-card p-4 rounded-3xl border border-gray-200 dark:border-obsidian-border shadow-sm">
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              <Filter className="w-4 h-4 text-gold" />
              Filter Dashboard Real-time
            </h2>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {/* Event Filter */}
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs bg-gray-50 dark:bg-obsidian-surface border border-gray-200 dark:border-obsidian-border focus:outline-none focus:border-gold font-semibold transition-colors max-w-[220px] truncate"
              >
                <option value="ALL">Semua Event (Akumulasi)</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>

              {/* Date Filter */}
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs bg-gray-50 dark:bg-obsidian-surface border border-gray-200 dark:border-obsidian-border focus:outline-none focus:border-gold font-semibold transition-colors"
              >
                <option value="ALL">Semua Periode</option>
                <option value="TODAY">Hari Ini</option>
                <option value="THIS_WEEK">Minggu Ini</option>
                <option value="THIS_MONTH">Bulan Ini</option>
              </select>
            </div>
          </div>

          {/* Top Metrics Cards (shadcn/ui style + Obsidian Gold token) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            
            {/* Metric 1: Total Tiket Terjual (FR-07 Wajib Soal) */}
            <div className="bg-white dark:bg-obsidian-card p-6 rounded-3xl border border-gray-200 dark:border-obsidian-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-gray-500 dark:text-gray-400">Total Tiket Terjual</span>
                <div className="w-10 h-10 rounded-2xl bg-gold/10 text-gold flex items-center justify-center">
                  <Ticket className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-baseline justify-between">
                <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white">{totalTicketsSold}</h2>
                <span className="text-xs font-bold text-green-500 flex items-center gap-0.5">
                  <ArrowUpRight className="w-3.5 h-3.5" /> Real-time
                </span>
              </div>
              <p className="text-[10px] text-gray-400 mt-2">Dari {paidOrders.length} Pesanan Lunas</p>
            </div>

            {/* Metric 2: Total Revenue (Inovasi) */}
            <div className="bg-white dark:bg-obsidian-card p-6 rounded-3xl border border-gray-200 dark:border-obsidian-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-gray-500 dark:text-gray-400">Total Pendapatan</span>
                <div className="w-10 h-10 rounded-2xl bg-gold/10 text-gold flex items-center justify-center">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-baseline justify-between">
                <h2 className="text-2xl font-extrabold text-gold">Rp {(totalRevenue / 1000000).toFixed(1)} Jt</h2>
                <span className="text-xs font-bold text-green-500 flex items-center gap-0.5">
                  <ArrowUpRight className="w-3.5 h-3.5" /> Real-time
                </span>
              </div>
              <p className="text-[10px] text-gray-400 mt-2">Pembayaran Terkonfirmasi</p>
            </div>

            {/* Metric 3: Okupansi % (Inovasi) */}
            <div className="bg-white dark:bg-obsidian-card p-6 rounded-3xl border border-gray-200 dark:border-obsidian-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-gray-500 dark:text-gray-400">Tingkat Okupansi</span>
                <div className="w-10 h-10 rounded-2xl bg-gold/10 text-gold flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-baseline justify-between">
                <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white">{occupancyPercentage}%</h2>
                <span className="text-xs font-bold text-gold flex items-center gap-0.5">
                  <ArrowUpRight className="w-3.5 h-3.5" /> {occupancyStatus}
                </span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-obsidian-surface h-2 rounded-full mt-3 overflow-hidden">
                <div className="bg-gold h-full rounded-full" style={{ width: `${Math.min(100, Math.max(occupancyPercentage, 2))}%` }}></div>
              </div>
              <p className="text-[10px] text-gray-400 mt-2">Kapasitas: {totalSeats.toLocaleString('id-ID')} Kursi</p>
            </div>

            {/* Metric 4: Live Check-in Gate Count (Inovasi) */}
            <div className="bg-white dark:bg-obsidian-card p-6 rounded-3xl border border-gray-200 dark:border-obsidian-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-gray-500 dark:text-gray-400">Live Gate Check-In</span>
                <div className="w-10 h-10 rounded-2xl bg-oxblood/10 text-oxblood flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-baseline justify-between">
                <h2 className="text-3xl font-extrabold text-oxblood">{liveCheckinCount}</h2>
                <span className="text-[10px] font-extrabold bg-oxblood text-white px-2 py-0.5 rounded-full uppercase animate-pulse">
                  Live
                </span>
              </div>
              <p className="text-[10px] text-gray-400 mt-2">Dari {totalTicketsSold} Tiket Terjual</p>
            </div>

          </div>

          {/* Superadmin Charts */}
          {isSuperadmin && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Payment Methods Pie Chart */}
              <div className="bg-white dark:bg-obsidian-card rounded-3xl border border-gray-200 dark:border-obsidian-border p-6 shadow-sm">
                <h3 className="text-sm font-extrabold mb-4 pb-2 border-b border-gray-100 dark:border-obsidian-border flex items-center gap-2">
                  Metode Pembayaran (Tiket Terjual)
                </h3>
                <div className="h-64">
                  {paymentMethodsData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={paymentMethodsData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {paymentMethodsData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#1A1A1A', borderColor: '#333', borderRadius: '12px', fontSize: '12px' }}
                          itemStyle={{ color: '#fff' }}
                          formatter={(val, name) => [`${val} transaksi`, name]}
                        />
                        <Legend
                          wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }}
                          formatter={(value, entry) => {
                            const total = paymentMethodsData.reduce((acc, item) => acc + item.value, 0);
                            const count = entry?.payload?.value ?? 0;
                            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                            return `${value} (${count} • ${pct}%)`;
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-gray-400 text-xs font-bold">Belum ada data pembayaran</div>
                  )}
                </div>
              </div>

              {/* Revenue Bar Chart (Multi-mode: Harian, Mingguan, Bulanan, Semua) */}
              <div className="bg-white dark:bg-obsidian-card rounded-3xl border border-gray-200 dark:border-obsidian-border p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-gray-100 dark:border-obsidian-border mb-4 gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-gold" />
                      {chartViewMode === 'DAILY' && 'Pendapatan Harian (Rp)'}
                      {chartViewMode === 'WEEKLY' && 'Pendapatan Mingguan (Rp)'}
                      {chartViewMode === 'MONTHLY' && 'Pendapatan Bulanan (Rp)'}
                      {chartViewMode === 'ALL' && 'Semua Riwayat Pendapatan (Rp)'}
                    </h3>
                    <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">
                      {chartViewMode === 'DAILY' && 'Grafik penjualan per hari'}
                      {chartViewMode === 'WEEKLY' && 'Akumulasi total pendapatan per minggu'}
                      {chartViewMode === 'MONTHLY' && 'Tren omset pendapatan per bulan'}
                      {chartViewMode === 'ALL' && 'Seluruh riwayat transaksi lunas'}
                    </p>
                  </div>

                  {/* Filter Mode: Harian, Mingguan, Bulanan, Semua */}
                  <div className="flex items-center gap-1 bg-gray-100 dark:bg-obsidian-surface p-1 rounded-xl self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setChartViewMode('DAILY')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                        chartViewMode === 'DAILY'
                          ? 'bg-gold text-obsidian shadow-sm'
                          : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                      }`}
                    >
                      Harian
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartViewMode('WEEKLY')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                        chartViewMode === 'WEEKLY'
                          ? 'bg-gold text-obsidian shadow-sm'
                          : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                      }`}
                    >
                      Mingguan
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartViewMode('MONTHLY')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                        chartViewMode === 'MONTHLY'
                          ? 'bg-gold text-obsidian shadow-sm'
                          : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                      }`}
                    >
                      Bulanan
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartViewMode('ALL')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                        chartViewMode === 'ALL'
                          ? 'bg-gold text-obsidian shadow-sm'
                          : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                      }`}
                    >
                      Semua
                    </button>
                  </div>
                </div>

                <div className="h-64">
                  {chartRevenueData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartRevenueData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#333" opacity={0.2} />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                        <YAxis 
                          tickFormatter={(value) => `${(value / 1000000).toFixed(value >= 1000000 ? 1 : 2)}M`}
                          tick={{ fontSize: 10 }} 
                          tickLine={false} 
                          axisLine={false} 
                        />
                        <Tooltip
                          formatter={(value) => [`Rp ${Number(value).toLocaleString('id-ID')}`, 'Pendapatan']}
                          contentStyle={{ backgroundColor: '#1A1A1A', borderColor: '#333', borderRadius: '12px', fontSize: '12px' }}
                          itemStyle={{ color: '#D4AF37' }}
                          cursor={{ fill: 'transparent' }}
                        />
                        <Bar dataKey="revenue" fill="#D4AF37" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-gray-400 text-xs font-bold">Belum ada data pendapatan untuk periode ini</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Event Sales Table Summary */}
          <div className="bg-white dark:bg-obsidian-card rounded-3xl border border-gray-200 dark:border-obsidian-border p-6 shadow-sm">
            <h3 className="text-base font-extrabold mb-4 pb-2 border-b border-gray-100 dark:border-obsidian-border flex items-center justify-between">
              <span>Ringkasan Penjualan Per Konser</span>
              <span className="text-xs font-semibold text-gold">Realtime Updates</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-obsidian-border text-[11px] font-extrabold uppercase text-gray-400">
                    <th className="pb-3">Judul Event</th>
                    <th className="pb-3">Tanggal</th>
                    <th className="pb-3">Status Penjualan</th>
                    <th className="pb-3">Kategori & Kuota</th>
                    <th className="pb-3 text-right">Tiket Terjual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-obsidian-border text-xs">
                  {events.map((ev) => (
                    <tr key={ev.id} className="hover:bg-gray-50 dark:hover:bg-obsidian-surface transition-colors">
                      <td className="py-4 font-bold text-gray-900 dark:text-white">
                        {ev.title}
                        <span className="block text-[11px] font-normal text-gray-500">{ev.venueName}</span>
                      </td>
                      <td className="py-4 text-gray-600 dark:text-gray-300">
                        {new Date(ev.eventDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="py-4">
                        {ev.salesClosed ? (
                          <span className="bg-oxblood/20 text-oxblood border border-oxblood/30 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase">
                            Ditutup
                          </span>
                        ) : (
                          <span className="bg-gold/20 text-gold border border-gold/30 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase">
                            Buka Penjualan
                          </span>
                        )}
                      </td>
                      <td className="py-4 text-gray-600 dark:text-gray-300">
                        {(ev.ticketCategories || ev.categories || []).map((c) => c.name).join(', ')}
                      </td>
                      <td className="py-4 text-right font-extrabold text-gold">
                        {(() => {
                           const cats = ev.ticketCategories || ev.categories || [];
                           const sold = cats.reduce((sum, c) => sum + ((c.totalSeats || 0) - (c.availableSeats || 0)), 0);
                           const total = cats.reduce((sum, c) => sum + (c.totalSeats || 0), 0);
                           return `${sold} / ${total}`;
                        })()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </main>
      </div>
    </div>
  );
}

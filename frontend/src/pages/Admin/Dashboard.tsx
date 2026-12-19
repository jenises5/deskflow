import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { dashboardApi } from '../../api/client';
import type { AdminDashboard, EmployeeDashboard, ITSupportDashboard } from '../../types';
import { StatusBadge, PriorityBadge } from '../../components/UI/Badge';
import { Sidebar } from '../../components/Layout/Sidebar';

const StatCard: React.FC<{ title: string; value: number; color?: string }> = ({ title, value, color = 'blue' }) => {
  const colors = {
    blue: 'bg-blue-50 text-blue-600 border-blue-200',
    amber: 'bg-amber-50 text-amber-600 border-amber-200',
    green: 'bg-green-50 text-green-600 border-green-200',
    red: 'bg-red-50 text-red-600 border-red-200',
    gray: 'bg-gray-50 text-gray-600 border-gray-200',
  };

  return (
    <div className={`bg-white rounded-xl shadow-sm border p-6 ${colors[color as keyof typeof colors] || colors.blue}`}>
      <p className="text-sm text-gray-500 uppercase tracking-wider">{title}</p>
      <p className="text-3xl font-bold text-gray-900">{value}</p>
    </div>
  );
};

const TrendBar: React.FC<{ date: string; count: number; max: number }> = ({ date, count, max }) => {
  const width = max > 0 ? (count / max) * 100 : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-2 bg-gray-100 rounded-lg overflow-hidden">
        <div
          className={`h-full bg-primary-600 rounded-lg transition-width ${width > 0 ? `w-[${width}%]` : 'w-0'}`}
        />
      </div>
      <span className="text-xs text-gray-500">{date}</span>
      <span className="text-xs font-medium text-gray-900">{count}</span>
    </div>
  );
};

export const Dashboard: React.FC = () => {
  const { user } = useAuth();

  const query = useQuery<any>({
    queryKey: ['dashboard', user?.role],
    queryFn: () => dashboardApi.get(),
    enabled: !!user,
  });

  if (!query.data) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-8">
        <p className="text-gray-500">Loading dashboard...</p>
      </div>
    );
  }

  const data = query.data;

  // Admin Dashboard
  if (user?.role === 'admin') {
    const adminData = data as AdminDashboard;
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="flex">
          <Sidebar isOpen={false} onClose={() => {}} />
          <div className="flex-1 flex flex-col">
            <header className="bg-white border-b border-gray-200 px-4 py-3 sm:px-6">
              <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
              <div className="flex items-center gap-2">
                <StatusBadge status={user.role} />
              </div>
            </header>

            <main className="flex-1 overflow-x-auto p-6">
              {/* Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <StatCard title="Total Tickets" value={adminData.total_tickets} />
                <StatCard title="Total Users" value={adminData.total_users} />
                <StatCard title="Active IT Support" value={adminData.active_it_support} />
                <StatCard title="Unassigned Tickets" value={adminData.unassigned_tickets} />
              </div>

              {/* Tickets by Status */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
                <h2 className="text-lg font-medium text-gray-900 mb-4">Tickets by Status</h2>
                <div className="space-y-3">
                  {Object.entries(adminData.tickets_by_status).map(([status, count]) => (
                    <div key={status} className="flex items-center gap-3">
                      <StatusBadge status={status} />
                      <span className="text-gray-700 font-medium capitalize">{status.replace('_', ' ')}: {count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tickets by Priority */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
                <h2 className="text-lg font-medium text-gray-900 mb-4">Tickets by Priority</h2>
                <div className="space-y-3">
                  {Object.entries(adminData.tickets_by_priority).map(([priority, count]) => (
                    <div key={priority} className="flex items-center gap-3">
                      <PriorityBadge priority={priority} />
                      <span className="text-gray-700 font-medium capitalize">{priority}: {count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tickets by Category */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
                <h2 className="text-lg font-medium text-gray-900 mb-4">Tickets by Category</h2>
                <div className="space-y-3">
                  {Object.entries(adminData.tickets_by_category).map(([category, count]) => (
                    <div key={category} className="flex items-center gap-3">
                      <StatusBadge status={category.toLowerCase()} />
                      <span className="text-gray-700 font-medium">{category}: {count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Trends */}
              {adminData.trends && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
                  <h2 className="text-lg font-medium text-gray-900 mb-4">Ticket Creation Trends</h2>
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <h3 className="text-sm font-medium text-gray-500 mb-2">Last 7 Days</h3>
                        {adminData.trends.daily_7_days.map((trend) => (
                          <TrendBar key={trend.date} date={trend.date} count={trend.count} max={Math.max(...adminData.trends.daily_7_days.map(d => d.count))} />
                        ))}
                        <p className="text-sm text-gray-500 mt-2">Total: {adminData.trends.last_7_days}</p>
                      </div>
                      <div>
                        <h3 className="text-sm font-medium text-gray-500 mb-2">Last 30 Days</h3>
                        {adminData.trends.daily_30_days.map((trend) => (
                          <TrendBar key={trend.date} date={trend.date} count={trend.count} max={Math.max(...adminData.trends.daily_30_days.map(d => d.count))} />
                        ))}
                        <p className="text-sm text-gray-500 mt-2">Total: {adminData.trends.last_30_days}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Recent Tickets */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-lg font-medium text-gray-900 mb-4">Recent Tickets</h2>
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">#</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Title</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Priority</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Category</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Created</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {adminData.recent_tickets?.map((t) => (
                      <tr key={t.id} className="hover:bg-gray-50">
                        <td className="px-4 py-4 text-sm text-gray-500">{t.id}</td>
                        <td className="px-4 py-4">
                          <a href={`/tickets/${t.id}`} className="font-medium text-gray-900 hover:text-primary-600 transition-colors">
                            {t.title}
                          </a>
                        </td>
                        <td className="px-4 py-4">
                          <StatusBadge status={t.status} />
                        </td>
                        <td className="px-4 py-4">
                          <PriorityBadge priority={t.priority} />
                        </td>
                        <td className="px-4 py-4">{t.category?.name || '—'}</td>
                        <td className="px-4 py-4 text-sm text-gray-500">{new Date(t.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </main>
          </div>
        </div>
      </div>
    );
  }

  // Employee Dashboard
  if (user?.role === 'employee') {
    const empData = data as EmployeeDashboard;
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="flex">
          <Sidebar isOpen={false} onClose={() => {}} />
          <div className="flex-1 flex flex-col">
            <header className="bg-white border-b border-gray-200 px-4 py-3 sm:px-6">
              <h1 className="text-2xl font-bold text-gray-900">My Dashboard</h1>
            </header>

            <main className="flex-1 overflow-x-auto p-6">
              {/* Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                <StatCard title="Total Submitted" value={empData.total_submitted} />
                <StatCard title="Open" value={empData.open_tickets} color="blue" />
                <StatCard title="In Progress" value={empData.in_progress_tickets} color="amber" />
                <StatCard title="Resolved" value={empData.resolved_tickets} color="green" />
                <StatCard title="Closed" value={empData.closed_tickets} color="gray" />
              </div>

              {/* Recent Tickets */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-lg font-medium text-gray-900 mb-4">My Recent Tickets</h2>
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">#</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Title</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Priority</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Created</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {empData.recent_tickets?.map((t) => (
                      <tr key={t.id} className="hover:bg-gray-50">
                        <td className="px-4 py-4 text-sm text-gray-500">{t.id}</td>
                        <td className="px-4 py-4">
                          <a href={`/tickets/${t.id}`} className="font-medium text-gray-900 hover:text-primary-600 transition-colors">
                            {t.title}
                          </a>
                        </td>
                        <td className="px-4 py-4">
                          <StatusBadge status={t.status} />
                        </td>
                        <td className="px-4 py-4">
                          <PriorityBadge priority={t.priority} />
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-500">{new Date(t.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                    {empData.recent_tickets?.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-gray-500">No tickets yet. <a href="/tickets/create" className="text-primary-600 hover:underline">Create one</a></td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </main>
          </div>
        </div>
      </div>
    );
  }

  // IT Support Dashboard
  const itData = data as ITSupportDashboard;
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        <Sidebar isOpen={false} onClose={() => {}} />
        <div className="flex-1 flex flex-col">
          <header className="bg-white border-b border-gray-200 px-4 py-3 sm:px-6">
            <h1 className="text-2xl font-bold text-gray-900">IT Support Dashboard</h1>
          </header>

          <main className="flex-1 overflow-x-auto p-6">
            {/* Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <StatCard title="Assigned Tickets" value={itData.assigned_tickets} />
              <StatCard title="Pending" value={itData.pending_tickets} color="blue" />
              <StatCard title="In Progress" value={itData.in_progress_tickets} color="amber" />
              <StatCard title="High Priority" value={itData.high_priority_requests} color="red" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <StatCard title="Resolved" value={itData.resolved_tickets} color="green" />
              <StatCard title="Closed" value={itData.closed_tickets} color="gray" />
              <StatCard title="Urgent" value={itData.urgent_requests} color="red" />
            </div>

            {/* Recent Assigned Tickets */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Recent Assigned Tickets</h2>
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">#</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Title</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Priority</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Created</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {itData.recent_assigned_tickets?.map((t) => (
                    <tr key={t.id} className="hover:bg-gray-50">
                      <td className="px-4 py-4 text-sm text-gray-500">{t.id}</td>
                      <td className="px-4 py-4">
                        <a href={`/tickets/${t.id}`} className="font-medium text-gray-900 hover:text-primary-600 transition-colors">
                          {t.title}
                        </a>
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-4">
                        <PriorityBadge priority={t.priority} />
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-500">{new Date(t.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                  {itData.recent_assigned_tickets?.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-gray-500">No assigned tickets.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};
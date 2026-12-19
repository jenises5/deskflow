import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { ticketsApi } from '../../api/client';
import type { TicketStatus, TicketPriority, PaginationParams, TicketList } from '../../types';
import { StatusBadge, PriorityBadge } from '../../components/UI/Badge';
import { Select, Input } from '../../components/UI/Input';
import { Button } from '../../components/UI/Button';
import { Sidebar } from '../../components/Layout/Sidebar';

export const MyTickets: React.FC = () => {
  const { user } = useAuth();
  const [queryParams, setQueryParams] = useState({
    search: '',
    status: '',
    priority: '',
  });

  const query = useQuery<TicketList>({
    queryKey: ['my-tickets', queryParams],
    queryFn: async () => {
      if (!user) return { items: [], total: 0, page: 1, page_size: 20 };
      const params: PaginationParams = {
        page: 1,
        page_size: 20,
        search: queryParams.search || undefined,
        status: queryParams.status as TicketStatus || undefined,
        priority: queryParams.priority as TicketPriority || undefined,
      };
      return ticketsApi.list(params);
    },
    enabled: !!user,
  });

  const { data: ticketsData, isLoading } = query;
  const navigate = useNavigate();

  const handleFilterChange = (key: string, value: string) => {
    setQueryParams(prev => ({ ...prev, [key]: value }));
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        <Sidebar isOpen={false} onClose={() => {}} />

        <div className="flex-1 flex flex-col">
          {/* Header */}
          <header className="bg-white border-b border-gray-200 px-4 py-3 sm:px-6">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold text-gray-900">
                My Tickets
              </h1>

              {/* Filters */}
              <div className="flex gap-3 sm:flex-wrap">
                <Select
                  label="Status"
                  options={[
                    { value: '', label: 'All' },
                    { value: 'open', label: 'Open' },
                    { value: 'in_progress', label: 'In Progress' },
                    { value: 'resolved', label: 'Resolved' },
                    { value: 'closed', label: 'Closed' },
                  ]}
                  value={queryParams.status}
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                />

                <Select
                  label="Priority"
                  options={[
                    { value: '', label: 'All' },
                    { value: 'low', label: 'Low' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'high', label: 'High' },
                    { value: 'urgent', label: 'Urgent' },
                  ]}
                  value={queryParams.priority}
                  onChange={(e) => handleFilterChange('priority', e.target.value)}
                />

                <Input
                  type="search"
                  placeholder="Search tickets..."
                  value={queryParams.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                />
              </div>
            </div>
          </header>

          {/* Tickets Table */}
          <main className="flex-1 overflow-x-auto">
            {isLoading && (
              <div className="p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 mx-auto mb-4 border-4 border-primary-600 border-t-transparent" />
                <p className="mt-2 text-sm text-gray-600">Loading tickets...</p>
              </div>
            )}

            {!isLoading && ticketsData?.items?.length === 0 && (
              <div className="p-8 text-center">
                <p className="text-gray-500">No tickets found.</p>
                <p className="mt-2 text-sm text-gray-400">
                  You haven't submitted any tickets yet.{' '}
                  <a href="/tickets/create" className="font-medium text-primary-600 hover:text-primary-500">
                    Create your first ticket
                  </a>
                </p>
              </div>
            )}

            {ticketsData?.items?.length && (
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Title
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Priority
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Category
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Created
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {ticketsData.items.map((ticket) => (
                    <tr key={ticket.id} className="hover:bg-gray-50">
                      <td className="px-4 py-4">
                        <div>
                          <a
                            href={`/tickets/${ticket.id}`}
                            className="font-medium text-gray-900 hover:text-primary-600 transition-colors"
                          >
                            {ticket.title}
                          </a>
                          {ticket.description && (
                            <p className="text-xs text-gray-400 line-clamp-1 mt-1">
                              {ticket.description.substring(0, 80)}...
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <PriorityBadge priority={ticket.priority} />
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={ticket.status} />
                      </td>
                      <td className="px-4 py-4">
                        {ticket.category?.name || '—'}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-500">
                        {new Date(ticket.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => navigate(`/tickets/${ticket.id}`)}
                        >
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ticketsApi, usersApi, categoriesApi } from '../../api/client';
import { type Ticket, type TicketStatus, type TicketPriority, type Category, type User, type PaginationParams, type TicketList, type UserList, type CategoryList } from '../../types';
import { StatusBadge, PriorityBadge, RoleBadge } from '../../components/UI/Badge';
import { Select, Input } from '../../components/UI/Input';
import { Button } from '../../components/UI/Button';
import { Sidebar } from '../../components/Layout/Sidebar';
import { ConfirmDialog } from '../../components/UI/ConfirmDialog';

export const AllTickets: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [queryParams, setQueryParams] = useState({
    search: '',
    status: '',
    priority: '',
    category_id: '',
    page: 1,
    page_size: 20,
  });

  const categoriesQuery = useQuery<CategoryList, Error, Category[]>({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list(),
    enabled: !!user && user.role === 'admin',
    select: (data) => data.items,
  });

  const itSupportQuery = useQuery<UserList>({
    queryKey: ['it-support-users'],
    queryFn: () => usersApi.list({ role: 'it_support', is_active: true }),
    enabled: !!user && user.role === 'admin',
  });

  const ticketsQuery = useQuery<TicketList>({
    queryKey: ['all-tickets', queryParams],
    queryFn: async () => {
      if (!user || user.role !== 'admin') return { items: [], total: 0, page: 1, page_size: 20 };
      const params: PaginationParams = {
        page: queryParams.page,
        page_size: queryParams.page_size,
        search: queryParams.search || undefined,
        status: queryParams.status as TicketStatus || undefined,
        priority: queryParams.priority as TicketPriority || undefined,
        category_id: queryParams.category_id ? parseInt(queryParams.category_id, 10) : undefined,
      };
      return ticketsApi.list(params);
    },
    enabled: !!user && user.role === 'admin',
  });

  const assignMutation = useMutation({
    mutationFn: ({ ticketId, assignedTo }: { ticketId: number; assignedTo: number | null }) =>
      ticketsApi.update(ticketId, { assigned_to: assignedTo }),
    onSuccess: () => {
      showToast('Ticket assigned', 'success');
      queryClient.invalidateQueries({ queryKey: ['all-tickets', queryParams] });
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Assignment failed', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (ticketId: number) => ticketsApi.delete(ticketId),
    onSuccess: () => {
      showToast('Ticket deleted', 'success');
      queryClient.invalidateQueries({ queryKey: ['all-tickets', queryParams] });
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Delete failed', 'error'),
  });

  const [deleteConfirm, setDeleteConfirm] = useState<{ ticketId: number; title: string } | null>(null);

  const { data: ticketsData, isLoading } = ticketsQuery;

  const handlePageChange = (page: number) => setQueryParams(p => ({ ...p, page }));
  const handlePageSizeChange = (page_size: number) => setQueryParams(p => ({ ...p, page_size, page: 1 }));

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        <Sidebar isOpen={false} onClose={() => {}} />
        <div className="flex-1 flex flex-col">
          <header className="bg-white border-b border-gray-200 px-4 py-3 sm:px-6">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold text-gray-900">All Tickets</h1>
              <div className="flex items-center gap-2">
                <RoleBadge role="admin" />
              </div>
            </div>

            <div className="mt-4 flex flex-col sm:flex-row gap-3 sm:flex-wrap">
              <Input
                type="search"
                placeholder="Search tickets..."
                value={queryParams.search}
                onChange={(e) => setQueryParams(p => ({ ...p, search: e.target.value, page: 1 }))}
              />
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
                onChange={(e) => setQueryParams(p => ({ ...p, status: e.target.value, page: 1 }))}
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
                onChange={(e) => setQueryParams(p => ({ ...p, priority: e.target.value, page: 1 }))}
              />
              <Select
                label="Category"
                options={[
                  { value: '', label: 'All' },
                  ...(categoriesQuery.data || []).map((c: Category) => ({ value: c.id.toString(), label: c.name })),
                ]}
                value={queryParams.category_id}
                onChange={(e) => setQueryParams(p => ({ ...p, category_id: e.target.value, page: 1 }))}
              />
            </div>
          </header>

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
              </div>
            )}

            {ticketsData?.items?.length && (
              <div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">#</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Title</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Priority</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Category</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Created By</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Assigned To</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Created</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {ticketsData.items.map((ticket: Ticket) => (
                        <tr key={ticket.id} className="hover:bg-gray-50">
                          <td className="px-4 py-4 text-sm text-gray-500">{ticket.id}</td>
                          <td className="px-4 py-4">
                            <a href={`/tickets/${ticket.id}`} className="font-medium text-gray-900 hover:text-primary-600 transition-colors">
                              {ticket.title}
                            </a>
                          </td>
                          <td className="px-4 py-4"><StatusBadge status={ticket.status} /></td>
                          <td className="px-4 py-4"><PriorityBadge priority={ticket.priority} /></td>
                          <td className="px-4 py-4">{ticket.category?.name || '—'}</td>
                          <td className="px-4 py-4">{ticket.creator?.full_name || '—'}</td>
                          <td className="px-4 py-4">
                            {ticket.assignee ? (
                              <span className="flex items-center gap-2">
                                <RoleBadge role={ticket.assignee.role} />
                                {ticket.assignee.full_name}
                              </span>
                            ) : (
                              <span className="text-gray-400">Unassigned</span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-sm text-gray-500">{new Date(ticket.created_at).toLocaleDateString()}</td>
                          <td className="px-4 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => navigate(`/tickets/${ticket.id}`)}
                              >
                                View
                              </Button>
                              {ticket.status !== 'closed' && (
                                <select
                                  className="input input-sm py-1"
                                  value={ticket.assigned_to?.toString() || ''}
                                  onChange={(e) => {
                                    const val = e.target.value ? parseInt(e.target.value, 10) : null;
                                    assignMutation.mutate({ ticketId: ticket.id, assignedTo: val });
                                  }}
                                >
                                  <option value="">Unassign</option>
                                  {itSupportQuery.data?.items?.map((u: User) => (
                                    <option key={u.id} value={u.id.toString()}>{u.full_name}</option>
                                  ))}
                                </select>
                              )}
                              {ticket.status === 'open' && (
                                <Button
                                  size="sm"
                                  variant="danger"
                                  onClick={() => setDeleteConfirm({ ticketId: ticket.id, title: ticket.title })}
                                >
                                  Delete
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="px-4 py-4 flex items-center justify-between">
                  <div className="text-sm text-gray-500">
                    Showing {(queryParams.page - 1) * queryParams.page_size + 1} to{' '}
                    {Math.min(queryParams.page * queryParams.page_size, ticketsData.total)} of{' '}
                    {ticketsData.total} results
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      className="input input-sm py-1 w-auto"
                      value={queryParams.page_size}
                      onChange={(e) => handlePageSizeChange(parseInt(e.target.value, 10))}
                    >
                      <option value="5">5 per page</option>
                      <option value="10">10 per page</option>
                      <option value="20">20 per page</option>
                    </select>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={queryParams.page === 1}
                      onClick={() => handlePageChange(queryParams.page - 1)}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={queryParams.page * queryParams.page_size >= ticketsData.total}
                      onClick={() => handlePageChange(queryParams.page + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {deleteConfirm && (
        <ConfirmDialog
          title="Delete Ticket"
          message={`Are you sure you want to delete ticket #${deleteConfirm.ticketId} "${deleteConfirm.title}"? This action cannot be undone.`}
          onConfirm={() => {
            deleteMutation.mutate(deleteConfirm.ticketId);
            setDeleteConfirm(null);
          }}
          onCancel={() => setDeleteConfirm(null)}
          isLoading={deleteMutation.isPending}
        />
      )}
    </div>
  );
};
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { usersApi } from '../../api/client';
import { type User, type UserRole, type UserList } from '../../types';
import { RoleBadge } from '../../components/UI/Badge';
import { Select, Input } from '../../components/UI/Input';
import { Button } from '../../components/UI/Button';
import { Sidebar } from '../../components/Layout/Sidebar';
import { ConfirmDialog } from '../../components/UI/ConfirmDialog';

export const UserManagement: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [queryParams, setQueryParams] = useState({
    search: '',
    role: '',
    is_active: '',
    page: 1,
    page_size: 20,
  });

  const usersQuery = useQuery<UserList>({
    queryKey: ['users', queryParams],
    queryFn: async () => {
      if (!user || user.role !== 'admin') return { items: [], total: 0, page: 1, page_size: 20 };
      const params: any = {
        page: queryParams.page,
        page_size: queryParams.page_size,
        search: queryParams.search || undefined,
        role: queryParams.role as UserRole || undefined,
        is_active: queryParams.is_active === '' ? undefined : queryParams.is_active === 'true',
      };
      return usersApi.list(params);
    },
    enabled: !!user && user.role === 'admin',
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: UserRole }) =>
      usersApi.updateRole(userId, role),
    onSuccess: () => {
      showToast('Role updated', 'success');
      queryClient.invalidateQueries({ queryKey: ['users', queryParams] });
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Role update failed', 'error'),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ userId, is_active }: { userId: number; is_active: boolean }) =>
      usersApi.updateStatus(userId, is_active),
    onSuccess: (_, variables) => {
      showToast(variables.is_active ? 'Account activated' : 'Account deactivated', 'success');
      queryClient.invalidateQueries({ queryKey: ['users', queryParams] });
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Status update failed', 'error'),
  });

  const [statusConfirm, setStatusConfirm] = useState<{ userId: number; is_active: boolean; name: string } | null>(null);

  const { data: usersData, isLoading } = usersQuery;

  const handlePageChange = (page: number) => setQueryParams(p => ({ ...p, page }));
  const handlePageSizeChange = (page_size: number) => setQueryParams(p => ({ ...p, page_size, page: 1 }));

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        <Sidebar isOpen={false} onClose={() => {}} />
        <div className="flex-1 flex flex-col">
          <header className="bg-white border-b border-gray-200 px-4 py-3 sm:px-6">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
              <RoleBadge role="admin" />
            </div>

            <div className="mt-4 flex flex-col sm:flex-row gap-3 sm:flex-wrap">
              <Input
                type="search"
                placeholder="Search users..."
                value={queryParams.search}
                onChange={(e) => setQueryParams(p => ({ ...p, search: e.target.value, page: 1 }))}
              />
              <Select
                label="Role"
                options={[
                  { value: '', label: 'All' },
                  { value: 'employee', label: 'Employee' },
                  { value: 'it_support', label: 'IT Support' },
                  { value: 'admin', label: 'Admin' },
                ]}
                value={queryParams.role}
                onChange={(e) => setQueryParams(p => ({ ...p, role: e.target.value, page: 1 }))}
              />
              <Select
                label="Status"
                options={[
                  { value: '', label: 'All' },
                  { value: 'true', label: 'Active' },
                  { value: 'false', label: 'Inactive' },
                ]}
                value={queryParams.is_active}
                onChange={(e) => setQueryParams(p => ({ ...p, is_active: e.target.value, page: 1 }))}
              />
            </div>
          </header>

          <main className="flex-1 overflow-x-auto">
            {isLoading && (
              <div className="p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 mx-auto mb-4 border-4 border-primary-600 border-t-transparent" />
                <p className="mt-2 text-sm text-gray-600">Loading users...</p>
              </div>
            )}

            {!isLoading && usersData?.items?.length === 0 && (
              <div className="p-8 text-center">
                <p className="text-gray-500">No users found.</p>
              </div>
            )}

            {usersData?.items?.length && (
              <div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">#</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Name</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Email</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Role</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Created</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {usersData.items.map((u: User) => (
                        <tr key={u.id} className="hover:bg-gray-50">
                          <td className="px-4 py-4 text-sm text-gray-500">{u.id}</td>
                          <td className="px-4 py-4 font-medium text-gray-900">{u.full_name}</td>
                          <td className="px-4 py-4 text-gray-600">{u.email}</td>
                          <td className="px-4 py-4">
                            <select
                              className="input input-sm py-1 w-auto"
                              value={u.role}
                              onChange={(e) => updateRoleMutation.mutate({ userId: u.id, role: e.target.value as UserRole })}
                            >
                              <option value="employee">Employee</option>
                              <option value="it_support">IT Support</option>
                              <option value="admin">Admin</option>
                            </select>
                          </td>
                          <td className="px-4 py-4">
                            {u.is_active ? (
                              <span className="inline-flex items-center gap-1 text-green-600">
                                <span className="w-2 h-2 rounded-full bg-green-500" /> Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-gray-500">
                                <span className="w-2 h-2 rounded-full bg-gray-400" /> Inactive
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-sm text-gray-500">{new Date(u.created_at).toLocaleDateString()}</td>
                          <td className="px-4 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {u.id !== user?.id && (
                                <>
                                  <Button
                                    size="sm"
                                    variant={u.is_active ? 'secondary' : 'primary'}
                                    onClick={() => {
                                      setStatusConfirm({
                                        userId: u.id,
                                        is_active: !u.is_active,
                                        name: u.full_name,
                                      });
                                    }}
                                  >
                                    {u.is_active ? 'Deactivate' : 'Activate'}
                                  </Button>
                                </>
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
                    {Math.min(queryParams.page * queryParams.page_size, usersData.total)} of{' '}
                    {usersData.total} results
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
                      disabled={queryParams.page * queryParams.page_size >= usersData.total}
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

      {statusConfirm && (
        <ConfirmDialog
          title={statusConfirm.is_active ? 'Activate Account' : 'Deactivate Account'}
          message={statusConfirm.is_active
            ? `Activate account for "${statusConfirm.name}"?`
            : `Deactivate account for "${statusConfirm.name}"? This will prevent them from logging in.`}
          onConfirm={() => {
            updateStatusMutation.mutate({ userId: statusConfirm.userId, is_active: statusConfirm.is_active });
            setStatusConfirm(null);
          }}
          onCancel={() => setStatusConfirm(null)}
          isLoading={updateStatusMutation.isPending}
          confirmText={statusConfirm.is_active ? 'Activate' : 'Deactivate'}
          variant={statusConfirm.is_active ? 'primary' : 'danger'}
        />
      )}
    </div>
  );
};
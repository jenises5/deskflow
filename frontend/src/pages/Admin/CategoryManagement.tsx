import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { categoriesApi } from '../../api/client';
import { type Category, type CategoryCreate, type CategoryUpdate } from '../../types';
import { StatusBadge } from '../../components/UI/Badge';
import { Input, Button, Select, Textarea } from '../../components/UI/Input';
import { ConfirmDialog } from '../../components/UI/ConfirmDialog';

export const CategoryManagement: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [queryParams, setQueryParams] = useState({
    search: '',
    is_active: '',
    page: 1,
    page_size: 20,
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories', queryParams],
    queryFn: async () => {
      if (!user || user.role !== 'admin') return { items: [], total: 0, page: 1, page_size: 20 };
      const params: any = {
        page: queryParams.page,
        page_size: queryParams.page_size,
        search: queryParams.search || undefined,
        is_active: queryParams.is_active === '' ? undefined : queryParams.is_active === 'true',
      };
      return categoriesApi.list(params);
    },
    enabled: !!user && user.role === 'admin',
  });

  const createMutation = useMutation({
    mutationFn: (data: CategoryCreate) => categoriesApi.create(data),
    onSuccess: () => {
      showToast('Category created', 'success');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setShowCreateForm(false);
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Create failed', 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: CategoryUpdate }) => categoriesApi.update(id, data),
    onSuccess: () => {
      showToast('Category updated', 'success');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setEditingId(null);
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Update failed', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => categoriesApi.delete(id),
    onSuccess: () => {
      showToast('Category deleted', 'success');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err: any) => {
      const detail = err.response?.data?.detail || 'Delete failed';
      if (detail.includes('tickets')) {
        showToast('Cannot delete category with existing tickets', 'error');
      } else {
        showToast(detail, 'error');
      }
    },
  });

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [createForm, setCreateForm] = useState({ name: '', description: '' });
  const [editForm, setEditForm] = useState<{ name: string; description: string; is_active: boolean }>({ name: '', description: '', is_active: true });
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; name: string } | null>(null);

  const handlePageChange = (page: number) => setQueryParams(p => ({ ...p, page }));
  const handlePageSizeChange = (page_size: number) => setQueryParams(p => ({ ...p, page_size, page: 1 }));

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.name.trim()) return;
    createMutation.mutate({ name: createForm.name.trim(), description: createForm.description.trim() });
    setCreateForm({ name: '', description: '' });
  };

  const handleEditSubmit = (e: React.FormEvent, id: number) => {
    e.preventDefault();
    if (!editForm.name.trim()) return;
    updateMutation.mutate({ id, data: { name: editForm.name.trim(), description: editForm.description.trim(), is_active: editForm.is_active } });
  };

  const { data: categoriesData, isLoading, isError } = categoriesQuery;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">

        <div className="flex-1 flex flex-col">
          <header className="bg-white border-b border-gray-200 px-4 py-3 sm:px-6">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold text-gray-900">Category Management</h1>
              <Button onClick={() => setShowCreateForm(true)}>Add Category</Button>
            </div>

            <div className="mt-4 flex flex-col sm:flex-row gap-3 sm:flex-wrap">
              <Input
                type="search"
                placeholder="Search categories..."
                value={queryParams.search}
                onChange={(e) => setQueryParams(p => ({ ...p, search: e.target.value, page: 1 }))}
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
            {isError && (
              <div className="p-8 text-center text-red-600">
                Failed to load categories. Please try again.
              </div>
            )}

            {isLoading && (
              <div className="p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 mx-auto mb-4 border-4 border-primary-600 border-t-transparent" />
                <p className="mt-2 text-sm text-gray-600">Loading categories...</p>
              </div>
            )}

            {!isLoading && !isError && categoriesData?.items?.length === 0 && !showCreateForm && (
              <div className="p-8 text-center">
                <p className="text-gray-500">No categories found. Click "Add Category" to create one.</p>
              </div>
            )}

            {showCreateForm && (
              <div className="p-4 bg-white border-b border-gray-200">
                <form onSubmit={handleCreateSubmit} className="max-w-2xl mx-auto space-y-4">
                  <h2 className="text-lg font-semibold">Create Category</h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Name *"
                      type="text"
                      value={createForm.name}
                      onChange={(e) => setCreateForm(f => ({ ...f, name: e.target.value }))}
                      required
                    />
                    <Textarea
                      label="Description"
                      value={createForm.description}
                      onChange={(e) => setCreateForm(f => ({ ...f, description: e.target.value }))}
                      rows={3}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="secondary" onClick={() => { setShowCreateForm(false); setCreateForm({ name: '', description: '' }); }}>Cancel</Button>
                    <Button type="submit" disabled={createMutation.isPending}>
                      {createMutation.isPending ? 'Creating...' : 'Create Category'}
                    </Button>
                  </div>
                </form>
              </div>
            )}

            {editingId && categoriesData?.items && (
              <div className="p-4 bg-white border-b border-gray-200">
                {(() => {
                  const cat = categoriesData.items.find((c: Category) => c.id === editingId);
                  if (!cat) return null;
                  return (
                    <form onSubmit={(e) => handleEditSubmit(e, editingId)} className="max-w-2xl mx-auto space-y-4">
                      <h2 className="text-lg font-semibold">Edit Category</h2>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                          label="Name *"
                          type="text"
                          value={editForm.name}
                          onChange={(e) => setEditForm(f => ({ ...f, name: e.target.value }))}
                          required
                        />
                        <Textarea
                          label="Description"
                          value={editForm.description}
                          onChange={(e) => setEditForm(f => ({ ...f, description: e.target.value }))}
                          rows={3}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="edit-active"
                          checked={editForm.is_active}
                          onChange={(e) => setEditForm(f => ({ ...f, is_active: e.target.checked }))}
                          className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                        />
                        <label htmlFor="edit-active" className="text-sm text-gray-700">Active</label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => setEditingId(null)}>Cancel</Button>
                        <Button type="submit" disabled={updateMutation.isPending}>
                          {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
                        </Button>
                      </div>
                    </form>
                  );
                })()}
              </div>
            )}

            {!!categoriesData?.items?.length && (
              <div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">#</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Name</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Description</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {categoriesData.items.map((c: Category) => (
                        <tr key={c.id} className="hover:bg-gray-50">
                          <td className="px-4 py-4 text-sm text-gray-500">{c.id}</td>
                          <td className="px-4 py-4 font-medium text-gray-900">{c.name}</td>
                          <td className="px-4 py-4 text-gray-600 max-w-xs truncate">{c.description || '-'}</td>
                          <td className="px-4 py-4">
                            <StatusBadge status={c.is_active ? 'active' : 'inactive'} />
                          </td>
                          <td className="px-4 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setEditForm({ name: c.name, description: c.description || '', is_active: c.is_active });
                                  setEditingId(c.id);
                                }}
                              >
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => setDeleteConfirm({ id: c.id, name: c.name })}
                              >
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="px-4 py-4 flex items-center justify-between">
                  <div className="text-sm text-gray-500">
                    Showing {(queryParams.page - 1) * queryParams.page_size + 1} to{' '}
                    {Math.min(queryParams.page * queryParams.page_size, categoriesData.total)} of{' '}
                    {categoriesData.total} results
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
                      disabled={queryParams.page * queryParams.page_size >= categoriesData.total}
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
          title="Delete Category"
          message={`Delete category "${deleteConfirm.name}"? This cannot be undone. Categories with existing tickets cannot be deleted.`}
          onConfirm={() => {
            deleteMutation.mutate(deleteConfirm.id);
            setDeleteConfirm(null);
          }}
          onCancel={() => setDeleteConfirm(null)}
          isLoading={deleteMutation.isPending}
          confirmText="Delete"
          variant="danger"
        />
      )}
    </div>
  );
};
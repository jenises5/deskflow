import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { categoriesApi, ticketsApi } from '../../api/client';
import type { TicketPriority, CategoryList, Category } from '../../types';
import { Input, Textarea, Select } from '../../components/UI/Input';
import { Button } from '../../components/UI/Button';
import { Sidebar } from '../../components/Layout/Sidebar';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export const CreateTicket: React.FC = () => {
  const { user } = useAuth();
  const { data: categoriesData } = useQuery<CategoryList>({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list(),
    enabled: !!user,
  });

  const [form, setForm] = useState<{
    title: string;
    description: string;
    category_id: number | null;
    priority: TicketPriority;
  }>({
    title: '',
    description: '',
    category_id: null,
    priority: 'medium',
  });

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.title.trim()) {
      setError('Title is required');
      return;
    }
    if (!form.description.trim()) {
      setError('Description is required');
      return;
    }
    if (!form.category_id) {
      setError('Category is required');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await ticketsApi.create({
        title: form.title.trim(),
        description: form.description.trim(),
        category_id: form.category_id,
        priority: form.priority,
      });
      showToast('Ticket created successfully', 'success');
      navigate('/my-tickets');
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Failed to create ticket';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryOptions = [
    { value: '', label: 'Select a category' },
    ...(categoriesData?.items || []).map((cat: Category) => ({
      value: cat.id,
      label: cat.name,
    })),
  ];

  return (
    <div className="min-h-screen bg-gray-50 py-12 sm:px-6 lg:px-8">
      <div className="flex">
        <Sidebar isOpen={false} onClose={() => {}} />
        <div className="flex-1">
          {/* Header */}
          <header className="bg-white border-b border-gray-200 px-4 py-3 sm:px-6">
            <h1 className="text-2xl font-bold text-gray-900">
              Create Ticket
            </h1>
          </header>

          <main className="flex-1 p-6 sm:p-8">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8 max-w-2xl mx-auto">
              <form onSubmit={handleSubmit} className="space-y-6">
                {error && (
                  <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg" role="alert">
                    {error}
                  </div>
                )}
                <Input
                  label="Title"
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                  placeholder="e.g., Laptop won't turn on"
                />

                <Textarea
                  label="Description"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  required
                  placeholder="Describe the issue in detail..."
                  rows={4}
                />

                <Select
                  label="Category"
                  options={categoryOptions}
                  value={form.category_id ?? ''}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value ? Number(e.target.value) : null })}
                  required
                />

                <Select
                  label="Priority"
                  options={[
                    { value: 'low', label: 'Low' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'high', label: 'High' },
                    { value: 'urgent', label: 'Urgent' },
                  ]}
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value as TicketPriority })}
                />

                <Button type="submit" isLoading={isSubmitting} disabled={!form.title.trim() || !form.description.trim() || !form.category_id}>
                  {isSubmitting ? 'Creating...' : 'Create Ticket'}
                </Button>
              </form>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

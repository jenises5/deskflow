import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../context/ToastContext';
import { authApi } from '../api/client';
import type { UserCreate, User } from '../types';
import { Input, Button } from '../components/UI/Input';
import { Sidebar } from '../components/Layout/Sidebar';

export const EmployeeRegistration: React.FC = () => {
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const registerMutation = useMutation({
    mutationFn: (data: UserCreate) => authApi.register(data),
    onSuccess: (user: User) => {
      showToast(`User "${user.full_name}" registered successfully`, 'success');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Registration failed', 'error'),
  });

  const [form, setForm] = useState<{
    full_name: string;
    email: string;
    password: string;
  }>({
    full_name: '',
    email: '',
    password: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.email.trim() || !form.password.trim()) {
      showToast('All fields are required', 'error');
      return;
    }
    if (form.password.length < 8) {
      showToast('Password must be at least 8 characters', 'error');
      return;
    }
    registerMutation.mutate({
      full_name: form.full_name.trim(),
      email: form.email.trim(),
      password: form.password,
    });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        <Sidebar isOpen={false} onClose={() => {}} />
        <div className="flex-1 flex flex-col">
          <header className="bg-white border-b border-gray-200 px-4 py-3 sm:px-6">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold text-gray-900">Employee Registration</h1>
            </div>
          </header>

          <main className="flex-1 overflow-x-auto p-4 sm:p-6">
            <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm p-6 max-w-md mx-auto space-y-4">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Register New Employee</h2>

              <Input
                label="Full Name *"
                type="text"
                value={form.full_name}
                onChange={(e) => setForm(f => ({ ...f, full_name: e.target.value }))}
                required
              />

              <Input
                label="Email *"
                type="email"
                value={form.email}
                onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))}
                required
              />

              <Input
                label="Password *"
                type="password"
                value={form.password}
                onChange={(e) => setForm(f => ({ ...f, password: e.target.value }))}
                required
                minLength={8}
                placeholder="Minimum 8 characters"
              />

              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => { /* cancel */ }}>Cancel</Button>
                <Button type="submit" disabled={registerMutation.isPending} className="w-auto">
                  {registerMutation.isPending ? 'Registering...' : 'Register Employee'}
                </Button>
              </div>
            </form>
          </main>
        </div>
      </div>
    </div>
  );
};

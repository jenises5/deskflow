import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usersApi } from '../api/client';
import type { ProfileUpdate } from '../types';
import { Input, Button } from '../components/UI/Input';
import { Sidebar } from '../components/Layout/Sidebar';

export const ProfileSettings: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });

  const passwordMutation = useMutation({
    mutationFn: (data: ProfileUpdate) => usersApi.updateProfile(data),
    onSuccess: () => {
      showToast('Password updated successfully', 'success');
      setPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Password update failed', 'error'),
  });

  const [profileForm, setProfileForm] = useState<{ full_name: string; email: string }>({
    full_name: user?.full_name || '',
    email: user?.email || '',
  });

  const [showPasswordModal, setShowPasswordModal] = useState(false);

  if (!user) {
    return null;
  }

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { current_password, new_password, confirm_password } = passwordForm;
    if (new_password !== confirm_password) {
      showToast('Passwords do not match', 'error');
      return;
    }
    if (new_password.length < 8) {
      showToast('New password must be at least 8 characters', 'error');
      return;
    }
    passwordMutation.mutate({ current_password, new_password });
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const { full_name, email } = profileForm;
    usersApi.updateProfile({ full_name, email });
    showToast('Profile updated', 'success');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        <Sidebar isOpen={false} onClose={() => {}} />
        <div className="flex-1 flex flex-col">
          <header className="bg-white border-b border-gray-200 px-4 py-3 sm:px-6">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold text-gray-900">Profile Settings</h1>
              <span className="text-sm text-gray-500 capitalize">{user.role.replace('_', ' ')}</span>
            </div>
          </header>

          <main className="flex-1 overflow-x-auto p-4 sm:p-6">
            <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Personal Information</h2>
              <form onSubmit={handleProfileUpdate} className="grid gap-4 sm:grid-cols-2 max-w-2xl">
                <Input
                  label="Full Name"
                  type="text"
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm(f => ({ ...f, full_name: e.target.value }))}
                />
                <Input
                  label="Email"
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm(f => ({ ...f, email: e.target.value }))}
                  disabled
                />
                <Button
                  type="submit"
                  variant="primary"
                  className="mt-2 sm:mt-0 w-full"
                >
                  Update Profile
                </Button>
              </form>
            </div>

            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Security & Password</h2>
              <p className="text-sm text-gray-500 mb-4">Change your password for security.</p>
              <form onSubmit={handlePasswordSubmit} className="grid gap-3 sm:grid-cols-2 max-w-xl">
                <Input
                  label="Current Password"
                  type="password"
                  value={passwordForm.current_password}
                  onChange={(e) => setPasswordForm(f => ({ ...f, current_password: e.target.value }))}
                  required
                />
                <Input
                  label="New Password"
                  type="password"
                  value={passwordForm.new_password}
                  onChange={(e) => setPasswordForm(f => ({ ...f, new_password: e.target.value }))}
                  required
                  minLength={8}
                  placeholder="Minimum 8 characters"
                />
                <Input
                  label="Confirm Password"
                  type="password"
                  value={passwordForm.confirm_password}
                  onChange={(e) => setPasswordForm(f => ({ ...f, confirm_password: e.target.value }))}
                  required
                />
                <Button
                  type="submit"
                  variant="primary"
                  disabled={passwordMutation.isPending}
                  className="w-full py-2 sm:py-3"
                >
                  {passwordMutation.isPending ? 'Updating...' : 'Change Password'}
                </Button>
              </form>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowPasswordModal(true)}
                className="mt-2 w-full py-2 sm:py-3 text-sm text-primary-600 hover:text-primary-700"
              >
                Forgot password?
              </Button>
            </div>

            {showPasswordModal && (
              <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
                  <h2 className="text-xl font-bold text-gray-900 mb-4">Reset Password</h2>
                  <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
                    <Input
                      label="New Password"
                      type="password"
                      minLength={8}
                      required
                    />
                    <Input
                      label="Confirm Password"
                      type="password"
                      minLength={8}
                      required
                    />
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="secondary" onClick={() => setShowPasswordModal(false)}>Cancel</Button>
                      <Button type="submit" disabled={passwordMutation.isPending} className="w-auto">
                        Reset Password
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};

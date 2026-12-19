import React from 'react';
import { LayoutDashboard, TicketCheck, TicketPlus, Users, Settings, LogOut, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types';
import { useLocation, Link } from 'react-router-dom';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const navItems: { path: string; label: string; icon: React.ReactNode; roles: UserRole[] }[] = [
  { path: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" />, roles: ['employee', 'it_support', 'admin'] },
  { path: '/my-tickets', label: 'My Tickets', icon: <TicketCheck className="w-5 h-5" />, roles: ['employee'] },
  { path: '/tickets/create', label: 'Create Ticket', icon: <TicketPlus className="w-5 h-5" />, roles: ['employee'] },
  { path: '/it-support-tickets', label: 'Assigned Tickets', icon: <TicketCheck className="w-5 h-5" />, roles: ['it_support'] },
  { path: '/all-tickets', label: 'All Tickets', icon: <TicketCheck className="w-5 h-5" />, roles: ['admin'] },
  { path: '/users', label: 'User Management', icon: <Users className="w-5 h-5" />, roles: ['admin'] },
  { path: '/categories', label: 'Categories', icon: <Settings className="w-5 h-5" />, roles: ['admin'] },
  { path: '/profile', label: 'Profile', icon: <Settings className="w-5 h-5" />, roles: ['employee', 'it_support', 'admin'] },
];

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { user, hasRole, logout } = useAuth();
  const location = useLocation();

  const filteredItems = navItems.filter((item) =>
    user && hasRole(item.roles)
  );

  return (
    <>
      {/* Overlay for mobile */}
      <div
        className={`fixed inset-0 z-30 bg-black/50 lg:hidden transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-navy-900 transition-transform duration-300 ease-in-out lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
        aria-label="Main navigation"
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between h-16 px-4 border-b border-navy-800">
            <Link to="/dashboard" className="flex items-center gap-2 text-white font-semibold text-lg">
              <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
                <TicketCheck className="w-5 h-5 text-white" />
              </div>
              <span>DeskFlow</span>
            </Link>
            <button
              onClick={onClose}
              className="lg:hidden text-gray-400 hover:text-white transition-colors p-2"
              aria-label="Close sidebar"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main menu">
            {filteredItems.map((item) => {
              const isActive = location.pathname === item.path ||
                (item.path !== '/dashboard' && location.pathname.startsWith(item.path));
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={onClose}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary-600/20 text-primary-400'
                      : 'text-gray-300 hover:bg-navy-800 hover:text-white'
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <span className={isActive ? 'text-primary-400' : 'text-gray-400'}>
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="p-3 border-t border-navy-800">
            <div className="px-3 py-2 mb-3">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                Account
              </p>
              <div className="flex items-center gap-3 mt-2">
                <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center text-white font-medium">
                  {user?.full_name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{user?.full_name}</p>
                  <p className="text-xs text-gray-400 capitalize">{user?.role.replace('_', ' ')}</p>
                </div>
              </div>
            </div>
            <button
              onClick={logout}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-300 hover:bg-navy-800 hover:text-white transition-colors"
            >
              <LogOut className="w-5 h-5 text-gray-400" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
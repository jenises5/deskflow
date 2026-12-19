import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'gray';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  className = '',
}) => {
  const variantStyles = {
    default: 'bg-primary-100 text-primary-800',
    success: 'bg-green-100 text-green-800',
    warning: 'bg-amber-100 text-amber-800',
    danger: 'bg-red-100 text-red-800',
    info: 'bg-blue-100 text-blue-800',
    gray: 'bg-gray-100 text-gray-800',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const variants: Record<string, BadgeProps['variant']> = {
    open: 'info',
    in_progress: 'warning',
    resolved: 'success',
    closed: 'gray',
  };

  const labels: Record<string, string> = {
    open: 'Open',
    in_progress: 'In Progress',
    resolved: 'Resolved',
    closed: 'Closed',
  };

  return <Badge variant={variants[status] || 'default'}>{labels[status] || status}</Badge>;
};

export const PriorityBadge: React.FC<{ priority: string }> = ({ priority }) => {
  const variants: Record<string, BadgeProps['variant']> = {
    low: 'gray',
    medium: 'info',
    high: 'warning',
    urgent: 'danger',
  };

  const labels: Record<string, string> = {
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    urgent: 'Urgent',
  };

  return <Badge variant={variants[priority] || 'default'}>{labels[priority] || priority}</Badge>;
};

export const RoleBadge: React.FC<{ role: string }> = ({ role }) => {
  const variants: Record<string, BadgeProps['variant']> = {
    employee: 'default',
    it_support: 'info',
    admin: 'warning',
  };

  const labels: Record<string, string> = {
    employee: 'Employee',
    it_support: 'IT Support',
    admin: 'Admin',
  };

  return <Badge variant={variants[role] || 'default'}>{labels[role] || role}</Badge>;
};
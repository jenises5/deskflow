import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ticketsApi, commentsApi } from '../../api/client';
import type { TicketStatus, Ticket, Comment, CommentList } from '../../types';
import { StatusBadge, PriorityBadge, RoleBadge } from '../../components/UI/Badge';
import { Select } from '../../components/UI/Input';
import { Button } from '../../components/UI/Button';
import { Sidebar } from '../../components/Layout/Sidebar';

export const ITSupportTicketDetails: React.FC = () => {
  const { ticketId } = useParams<{ ticketId: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const ticketIdNum = ticketId ? parseInt(ticketId, 10) : 0;

  const ticketQuery = useQuery<Ticket>({
    queryKey: ['ticket', ticketIdNum],
    queryFn: () => ticketsApi.get(ticketIdNum),
    enabled: !!user && !!ticketId,
  });

  const commentsQuery = useQuery<CommentList, Error, Comment[]>({
    queryKey: ['comments', ticketIdNum],
    queryFn: () => commentsApi.list(ticketIdNum),
    enabled: !!user && !!ticketId,
    select: (data) => data.items,
  });

  const [commentMessage, setCommentMessage] = useState('');

  // Check if user can comment
  const canComment = ticketQuery.data && user && (
    user.role === 'admin' ||
    (user.role === 'it_support' && ticketQuery.data.assigned_to === user.id) ||
    (user.role === 'employee' && ticketQuery.data.created_by === user.id)
  );

  // Check if user can change status
  const canChangeStatus = ticketQuery.data && user && (
    user.role === 'admin' ||
    (user.role === 'it_support' && ticketQuery.data.assigned_to === user.id)
  );

  const updateTicketMutation = useMutation({
    mutationFn: (data: Partial<Ticket>) => ticketsApi.update(ticketIdNum, data),
    onSuccess: () => {
      showToast('Ticket updated', 'success');
      queryClient.invalidateQueries({ queryKey: ['ticket', ticketIdNum] });
    },
    onError: (err: any) => {
      showToast(err.response?.data?.detail || 'Failed to update ticket', 'error');
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: (message: string) => commentsApi.create(ticketIdNum, { message }),
    onSuccess: () => {
      showToast('Comment added', 'success');
      setCommentMessage('');
      queryClient.invalidateQueries({ queryKey: ['comments', ticketIdNum] });
    },
    onError: (err: any) => {
      showToast(err.response?.data?.detail || 'Failed to add comment', 'error');
    },
  });

  const ticket = ticketQuery.data;
  const comments = commentsQuery.data || [];

  if (!ticket) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-8">
        <p className="text-gray-500">Loading ticket...</p>
      </div>
    );
  }

  // Prevent commenting on closed tickets
  const isClosed = ticket.status === 'closed';

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        <Sidebar isOpen={false} onClose={() => {}} />
        <div className="flex-1 flex flex-col">
          {/* Header */}
          <header className="bg-white border-b border-gray-200 px-4 py-3 sm:px-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Ticket #{ticket.id}: {ticket.title}
                </h1>
                <div className="flex items-center gap-2 mt-1">
                  <StatusBadge status={ticket.status} />
                  <PriorityBadge priority={ticket.priority} />
                </div>
              </div>

              {/* Status update for IT Support */}
              {canChangeStatus && !isClosed && (
                <Select
                  label="Status"
                  options={[
                    { value: 'open', label: 'Open' },
                    { value: 'in_progress', label: 'In Progress' },
                    { value: 'resolved', label: 'Resolved' },
                    { value: 'closed', label: 'Closed' },
                  ]}
                  value={ticket.status}
                  onChange={(e) => {
                    updateTicketMutation.mutate({ status: e.target.value as TicketStatus });
                  }}
                />
              )}
            </div>
          </header>

          {/* Ticket Info Card */}
          <main className="flex-1 p-6 sm:p-8">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 max-w-4xl mx-auto">
              {/* Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
                <div>
                  <p className="text-sm text-gray-500 uppercase tracking-wider">Created</p>
                  <p className="mt-1 text-gray-900">{new Date(ticket.created_at).toLocaleDateString()}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 uppercase tracking-wider">Category</p>
                  <p className="mt-1 text-gray-900">{ticket.category?.name || '—'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 uppercase tracking-wider">Created By</p>
                  <p className="mt-1 text-gray-900">{ticket.creator?.full_name || '—'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 uppercase tracking-wider">Assigned To</p>
                  <p className="mt-1 text-gray-900">
                    {ticket.assignee?.full_name ? (
                      <span className="flex items-center gap-2">
                        <RoleBadge role={ticket.assignee.role} />
                        {ticket.assignee.full_name}
                      </span>
                    ) : 'Unassigned'}
                  </p>
                </div>
              </div>

              {/* Description */}
              <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                <p className="text-lg text-gray-700 break-words">{ticket.description}</p>
              </div>

              {/* Comments Section */}
              <div className="mb-8">
                <h2 className="text-lg font-medium text-gray-900 mb-4">Comments</h2>

                {/* Comment Form */}
                {canComment && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      addCommentMutation.mutate(commentMessage);
                    }}
                    className="mb-6 p-4 bg-white rounded-lg border border-gray-200"
                  >
                    <div className="flex gap-3">
                      <textarea
                        value={commentMessage}
                        onChange={(e) => setCommentMessage(e.target.value)}
                        rows={3}
                        className="flex-1 input"
                        placeholder={isClosed ? 'Ticket is closed - comments disabled' : 'Write a comment...'}
                        disabled={isClosed || addCommentMutation.isPending}
                      />
                      <Button
                        type="submit"
                        disabled={!commentMessage.trim() || isClosed || addCommentMutation.isPending}
                        variant="primary"
                      >
                        {addCommentMutation.isPending ? 'Posting...' : 'Add Comment'}
                      </Button>
                    </div>
                  </form>
                )}

                {!canComment && (
                  <div className="mb-6 p-4 bg-gray-50 rounded-lg text-center text-gray-500">
                    You do not have permission to comment on this ticket.
                  </div>
                )}

                {/* Comments List */}
                <div className="space-y-4 max-h-80 overflow-y-auto">
                  {comments.map((comment) => (
                    <div key={comment.id} className="flex items-start gap-4 p-3 bg-gray-50 rounded-lg">
                      <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center text-white font-medium flex-shrink-0">
                        {comment.author_name?.charAt(0).toUpperCase() || 'U'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-gray-900">{comment.author_name || 'Unknown'}</p>
                          <p className="text-xs text-gray-500">{new Date(comment.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                        </div>
                        <p className="mt-1 break-words">{comment.message}</p>
                      </div>
                    </div>
                  ))}
                  {comments.length === 0 && (
                    <p className="text-center text-gray-500 py-4">No comments yet.</p>
                  )}
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

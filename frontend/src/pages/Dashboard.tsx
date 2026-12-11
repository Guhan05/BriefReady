import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Briefcase, TrendingUp, Clock, FileText, Search, Trash2, AlertTriangle } from 'lucide-react';
import { useProjects } from '../context/ProjectContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { api } from '../services/api';
import type { ProjectStats } from '../types';
import { cn, formatDate, getStatusColor, getProjectTypeLabel } from '../lib/utils';

export function Dashboard() {
  const { projects, isLoading, fetchProjects, pagination, setPage, deleteProject } = useProjects();
  const { user } = useAuth();
  const { addToast } = useToast();
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [stats, setStats] = useState<ProjectStats>({
    total: 0,
    active: 0,
    completed: 0,
    drafts: 0,
    archived: 0,
    open_questions: 0,
  });

  const handleDelete = async (projectId: string) => {
    try {
      await deleteProject(projectId);
    } catch {
      // Error toast is already handled by ProjectContext
    }
    setConfirmDelete(null);
  };

  useEffect(() => {
    fetchProjects(pagination.page, statusFilter);
  }, [fetchProjects, statusFilter, pagination.page]);

  // Aggregate cards come from the server so they cover the whole account, not
  // just the current page. Refetch when the project count changes.
  useEffect(() => {
    let active = true;
    api
      .getProjectStats()
      .then((next) => {
        if (active) setStats(next);
      })
      .catch(() => {
        // Non-critical: leave the previous numbers in place.
      });
    return () => {
      active = false;
    };
  }, [pagination.total]);

  // Reset page to 1 when filter changes
  useEffect(() => {
    if (pagination.page !== 1) {
      setPage(1);
    }
  }, [statusFilter, setPage, pagination.page]);

  const filteredProjects = projects.filter((project) => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        project.title.toLowerCase().includes(query) ||
        project.description?.toLowerCase().includes(query) ||
        project.client_name?.toLowerCase().includes(query)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Dashboard</h1>
          <p className="text-secondary-600 mt-1">Welcome back, {user?.full_name || user?.email?.split('@')[0]}!</p>
        </div>
        <Link to="/projects/new" className="btn-primary">
          <Plus className="w-4 h-4 mr-2" />
          New Project
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Projects" value={stats.total} icon={Briefcase} color="primary" />
        <StatCard title="Active" value={stats.active} icon={TrendingUp} color="blue" />
        <StatCard title="Completed" value={stats.completed} icon={FileText} color="green" />
        <StatCard title="Drafts" value={stats.drafts} icon={Clock} color="yellow" />
      </div>

      {/* Projects Table */}
      <div className="card">
        <div className="p-4 sm:p-6 border-b border-secondary-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <h2 className="text-lg font-semibold text-secondary-900">Recent Projects</h2>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400" />
                <input
                  type="text"
                  placeholder="Search projects..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="input pl-10 w-full sm:w-64"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="input w-full sm:w-40"
              >
                <option value="">All Status</option>
                <option value="draft">Draft</option>
                <option value="analyzing">Analyzing</option>
                <option value="clarifying">Clarifying</option>
                <option value="finalized">Finalized</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-600 border-t-transparent mx-auto" />
            <p className="mt-4 text-secondary-600">Loading projects...</p>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="p-12 text-center">
            <Briefcase className="w-12 h-12 text-secondary-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-secondary-900 mb-2">No projects found</h3>
            <p className="text-secondary-600 mb-6">{searchQuery || statusFilter ? 'Try adjusting your filters' : 'Get started by creating your first project'}</p>
            {(!searchQuery && !statusFilter) && (
              <Link to="/projects/new" className="btn-primary inline-flex">
                <Plus className="w-4 h-4 mr-2" />
                Create Project
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-secondary-200">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-secondary-500 uppercase tracking-wider">Project</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-secondary-500 uppercase tracking-wider hidden md:table-cell">Type</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-secondary-500 uppercase tracking-wider hidden lg:table-cell">Client</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-secondary-500 uppercase tracking-wider">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-secondary-500 uppercase tracking-wider hidden lg:table-cell">Updated</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-secondary-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary-100">
                  {filteredProjects.map((project) => (
                    <tr key={project.id} className="hover:bg-secondary-50 transition-colors">
                      <td className="px-4 py-4">
                        <Link to={`/projects/${project.id}`} className="font-medium text-secondary-900 hover:text-primary-600">
                          {project.title}
                        </Link>
                        {project.description && (
                          <p className="text-sm text-secondary-500 truncate max-w-xs mt-1">{project.description}</p>
                        )}
                      </td>
                      <td className="px-4 py-4 hidden md:table-cell">
                        <span className="badge badge-secondary">{getProjectTypeLabel(project.project_type)}</span>
                      </td>
                      <td className="px-4 py-4 hidden lg:table-cell text-secondary-600">
                        {project.client_name || '—'}
                      </td>
                      <td className="px-4 py-4">
                        <span className={cn('badge', getStatusColor(project.status))}>
                          {project.status.charAt(0).toUpperCase() + project.status.slice(1)}
                        </span>
                      </td>
                      <td className="px-4 py-4 hidden lg:table-cell text-secondary-500 text-sm">
                        {formatDate(project.updated_at)}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/projects/${project.id}`}
                            className="p-2 text-secondary-400 hover:text-secondary-600 rounded-lg hover:bg-secondary-100"
                            title="View details"
                          >
                            <FileText className="w-4 h-4" />
                          </Link>
                          {confirmDelete === project.id ? (
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-secondary-600">Delete?</span>
                              <button
                                onClick={() => handleDelete(project.id)}
                                className="btn-danger text-sm px-3 py-1"
                              >
                                Yes
                              </button>
                              <button
                                onClick={() => setConfirmDelete(null)}
                                className="btn-secondary text-sm px-3 py-1"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setConfirmDelete(project.id)}
                              className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                              title="Delete project"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.total > pagination.pageSize && (
              <div className="p-4 border-t border-secondary-200 flex items-center justify-between">
                <p className="text-sm text-secondary-600">
                  Showing {(pagination.page - 1) * pagination.pageSize + 1} to{' '}
                  {Math.min(pagination.page * pagination.pageSize, pagination.total)} of{' '}
                  {pagination.total} projects
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage(pagination.page - 1)}
                    disabled={pagination.page === 1}
                    className="btn-secondary text-sm"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setPage(pagination.page + 1)}
                    disabled={pagination.page * pagination.pageSize >= pagination.total}
                    className="btn-secondary text-sm"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string; value: number; icon: React.ComponentType<{ className?: string }>; color: string }) {
  const colors: Record<string, string> = {
    primary: 'bg-primary-50 text-primary-600',
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    yellow: 'bg-yellow-50 text-yellow-600',
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-secondary-600">{title}</p>
          <p className="text-3xl font-bold text-secondary-900 mt-1">{value}</p>
        </div>
        <div className={cn('p-3 rounded-xl', colors[color])}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
}
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Briefcase, Search, Filter, Trash2, AlertTriangle, ArrowRight } from 'lucide-react';
import { useProjects } from '../context/ProjectContext';
import { useToast } from '../components/Toast';
import { cn, formatDate, getStatusColor, getProjectTypeLabel } from '../lib/utils';
import type { Project } from '../types';

export function Projects() {
  const { projects, isLoading, fetchProjects, pagination, setPage, deleteProject } = useProjects();
  const { addToast } = useToast();
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    fetchProjects(pagination.page, statusFilter);
  }, [fetchProjects, statusFilter, pagination.page]);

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

  const handleDelete = async (projectId: string) => {
    try {
      await deleteProject(projectId);
      addToast({ type: 'success', title: 'Project deleted', message: 'Project has been deleted' });
    } catch (err: any) {
      addToast({ type: 'error', title: 'Delete failed', message: err.response?.data?.detail });
    }
    setConfirmDelete(null);
  };

  const getProgressBarColor = (percentage: number) => {
    if (percentage >= 80) return 'bg-green-500';
    if (percentage >= 50) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Projects</h1>
          <p className="text-secondary-600 mt-1">Manage all your project briefs and clarifications</p>
        </div>
        <Link to="/projects/new" className="btn-primary">
          <Plus className="w-4 h-4 mr-2" />
          New Project
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400" />
          <input
            type="text"
            placeholder="Search projects..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input pl-10 w-full"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input w-full sm:w-48"
        >
          <option value="">All Status</option>
          <option value="draft">Draft</option>
          <option value="analyzing">Analyzing</option>
          <option value="clarifying">Clarifying</option>
          <option value="finalized">Finalized</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Projects List */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-600 border-t-transparent" />
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="card p-12 text-center">
          <Briefcase className="w-12 h-12 text-secondary-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-secondary-900 mb-2">No projects found</h3>
          <p className="text-secondary-600 mb-6">
            {searchQuery || statusFilter ? 'Try adjusting your filters' : 'Get started by creating your first project'}
          </p>
          {(!searchQuery && !statusFilter) && (
            <Link to="/projects/new" className="btn-primary inline-flex">
              <Plus className="w-4 h-4 mr-2" />
              Create Project
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredProjects.map((project) => (
            <ProjectCard 
              key={project.id} 
              project={project} 
              confirmDelete={confirmDelete}
              onDelete={handleDelete}
              onConfirmDelete={setConfirmDelete}
            />
          ))}
        </div>
      )}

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
    </div>
  );
}

interface ProjectCardProps {
  project: Project;
  confirmDelete: string | null;
  onDelete: (projectId: string) => void;
  onConfirmDelete: (projectId: string | null) => void;
}

function ProjectCard({ project, confirmDelete, onDelete, onConfirmDelete }: ProjectCardProps) {
  const progress = project.progress?.overall_percentage || 0;
  
  return (
    <div className="card p-6 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-2">
            <h3 className="font-semibold text-secondary-900 truncate">
              <Link to={`/projects/${project.id}`} className="hover:text-primary-600">
                {project.title}
              </Link>
            </h3>
            <span className={cn('badge', getStatusColor(project.status))}>
              {project.status.charAt(0).toUpperCase() + project.status.slice(1)}
            </span>
          </div>
          {project.description && (
            <p className="text-sm text-secondary-600 truncate mb-2">{project.description}</p>
          )}
          <div className="flex items-center gap-4 text-sm text-secondary-500">
            <span className="badge badge-secondary">{getProjectTypeLabel(project.project_type)}</span>
            {project.client_name && <span>Client: {project.client_name}</span>}
            <span>Updated: {formatDate(project.updated_at)}</span>
          </div>
          
          {/* Progress Bar */}
          {project.progress && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs text-secondary-500 mb-1">
                <span>Brief Progress</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <div className="h-1.5 bg-secondary-100 rounded-full overflow-hidden">
                <div 
                  className={cn('h-full rounded-full transition-all', 
                    progress >= 80 ? 'bg-green-500' : progress >= 50 ? 'bg-yellow-500' : 'bg-red-500'
                  )}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-2">
          {confirmDelete === project.id ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-secondary-600">Delete?</span>
              <button onClick={() => onDelete(project.id)} className="btn-danger text-sm px-3 py-1">
                Yes
              </button>
              <button onClick={() => onConfirmDelete(null)} className="btn-secondary text-sm px-3 py-1">
                No
              </button>
            </div>
          ) : (
            <>
              <Link
                to={`/projects/${project.id}`}
                className="btn-secondary text-sm"
              >
                View Details
                <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
              <button
                onClick={() => onConfirmDelete(project.id)}
                className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                title="Delete project"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import { api } from '../services/api';
import type { Project, ProjectCreate, ProjectUpdate, ProjectWithAnalysis, Clarification, ClarificationCreate, ClarificationAnswer, Brief } from '../types';

interface ProjectContextType {
  projects: Project[];
  currentProject: ProjectWithAnalysis | null;
  isLoading: boolean;
  error: string | null;
  pagination: { page: number; pageSize: number; total: number };
  fetchProjects: (page?: number, status?: string) => Promise<void>;
  fetchProject: (projectId: string) => Promise<void>;
  createProject: (data: ProjectCreate, file?: File) => Promise<Project>;
  updateProject: (projectId: string, data: ProjectUpdate) => Promise<Project>;
  deleteProject: (projectId: string) => Promise<void>;
  analyzeProject: (projectId: string) => Promise<void>;
  addClarification: (projectId: string, data: ClarificationCreate) => Promise<Clarification>;
  answerClarification: (projectId: string, clarificationId: string, data: ClarificationAnswer) => Promise<Clarification>;
  regenerateBrief: (projectId: string) => Promise<Brief>;
  clearCurrentProject: () => void;
  setPage: (page: number) => void;
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProject, setCurrentProject] = useState<ProjectWithAnalysis | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0 });

  const fetchProjects = useCallback(async (page = 1, status?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.getProjects(page, pagination.pageSize, status);
      setProjects(response.projects);
      setPagination(prev => ({ ...prev, page: response.page, total: response.total }));
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch projects');
    } finally {
      setIsLoading(false);
    }
  }, [pagination.pageSize]);

  const fetchProject = useCallback(async (projectId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const project = await api.getProject(projectId);
      setCurrentProject(project);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch project');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createProject = useCallback(async (data: ProjectCreate, file?: File) => {
    setIsLoading(true);
    setError(null);
    try {
      const project = await api.createProject(data, file);
      setProjects(prev => [project, ...prev]);
      setPagination(prev => ({ ...prev, total: prev.total + 1 }));
      return project;
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to create project');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const updateProject = useCallback(async (projectId: string, data: ProjectUpdate) => {
    setIsLoading(true);
    setError(null);
    try {
      const project = await api.updateProject(projectId, data);
      setProjects(prev => prev.map(p => p.id === projectId ? project : p));
      if (currentProject?.project.id === projectId) {
        setCurrentProject(prev => prev ? { ...prev, project } : null);
      }
      return project;
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update project');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [currentProject?.project.id]);

  const deleteProject = useCallback(async (projectId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await api.deleteProject(projectId);
      setProjects(prev => prev.filter(p => p.id !== projectId));
      setPagination(prev => ({ ...prev, total: prev.total - 1 }));
      if (currentProject?.project.id === projectId) {
        setCurrentProject(null);
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to delete project');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [currentProject?.project.id]);

  const analyzeProject = useCallback(async (projectId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const project = await api.analyzeProject(projectId);
      setCurrentProject(project);
      setProjects(prev => prev.map(p => p.id === projectId ? project.project : p));
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to analyze project');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const addClarification = useCallback(async (projectId: string, data: ClarificationCreate) => {
    setError(null);
    try {
      const clarification = await api.addClarification(projectId, data);
      setCurrentProject(prev => prev ? {
        ...prev,
        clarifications: [...prev.clarifications, clarification],
        progress: {
          ...prev.progress,
          clarifications_total: prev.progress.clarifications_total + 1,
        }
      } : null);
      return clarification;
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to add clarification');
      throw err;
    }
  }, []);

  const answerClarification = useCallback(async (projectId: string, clarificationId: string, data: ClarificationAnswer) => {
    setError(null);
    try {
      const clarification = await api.answerClarification(projectId, clarificationId, data);
      setCurrentProject(prev => prev ? {
        ...prev,
        clarifications: prev.clarifications.map(c => c.id === clarificationId ? clarification : c),
        progress: {
          ...prev.progress,
          clarifications_resolved: prev.clarifications.filter(c => c.is_resolved || c.id === clarificationId).length + (clarification.is_resolved ? 1 : 0),
        }
      } : null);
      return clarification;
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to answer clarification');
      throw err;
    }
  }, []);

  const regenerateBrief = useCallback(async (projectId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const brief = await api.regenerateBrief(projectId);
      setCurrentProject(prev => prev ? { ...prev, brief } : null);
      return brief;
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to regenerate brief');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearCurrentProject = useCallback(() => {
    setCurrentProject(null);
  }, []);

  const setPage = useCallback((page: number) => {
    setPagination(prev => ({ ...prev, page }));
  }, []);

  return (
    <ProjectContext.Provider value={{
      projects,
      currentProject,
      isLoading,
      error,
      pagination,
      fetchProjects,
      fetchProject,
      createProject,
      updateProject,
      deleteProject,
      analyzeProject,
      addClarification,
      answerClarification,
      regenerateBrief,
      clearCurrentProject,
      setPage,
    }}>
      {children}
    </ProjectContext.Provider>
  );
}

export function useProjects() {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error('useProjects must be used within a ProjectProvider');
  }
  return context;
}
import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { 
  Project, ProjectCreate, ProjectUpdate, ProjectListResponse, ProjectWithAnalysis,
  Brief, BriefUpdate, Clarification, ClarificationCreate, ClarificationAnswer,
  User, UserCreate, UserUpdate, Token, BriefExportRequest, PasswordChange, ProjectStats
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

class ApiService {
  private client: AxiosInstance;
  private token: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        if (this.token) {
          config.headers.Authorization = `Bearer ${this.token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          this.clearToken();
          if (!['/login', '/register'].includes(window.location.pathname)) {
            window.location.href = '/login';
          }
        }
        return Promise.reject(error);
      }
    );
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('token');
    }
  }

  getToken(): string | null {
    if (!this.token) {
      this.token = localStorage.getItem('token');
    }
    return this.token;
  }

  clearToken() {
    this.token = null;
    localStorage.removeItem('token');
  }

  // Auth
  async register(data: UserCreate): Promise<User> {
    const response = await this.client.post<User>('/auth/register', data);
    return response.data;
  }

  async login(email: string, password: string): Promise<Token> {
    const formData = new FormData();
    formData.append('username', email);
    formData.append('password', password);
    
    const response = await this.client.post<Token>('/auth/login', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async getCurrentUser(): Promise<User> {
    const response = await this.client.get<User>('/auth/me');
    return response.data;
  }

  async updateCurrentUser(data: UserUpdate): Promise<User> {
    const response = await this.client.patch<User>('/auth/me', data);
    return response.data;
  }

  async logout(): Promise<void> {
    await this.client.post('/auth/logout');
  }

  async changePassword(data: PasswordChange): Promise<{ message: string }> {
    const response = await this.client.post<{ message: string }>('/auth/change-password', data);
    return response.data;
  }

  // Projects
  async createProject(data: ProjectCreate, file?: File): Promise<Project> {
    const formData = new FormData();
    formData.append('title', data.title);
    if (data.description) formData.append('description', data.description);
    formData.append('project_type', data.project_type);
    if (data.client_name) formData.append('client_name', data.client_name);
    if (data.client_email) formData.append('client_email', data.client_email);
    if (data.budget_range) formData.append('budget_range', data.budget_range);
    if (data.timeline) formData.append('timeline', data.timeline);
    if (data.source_text) formData.append('source_text', data.source_text);
    if (data.auto_analyze !== undefined) formData.append('auto_analyze', String(data.auto_analyze));
    if (file) formData.append('file', file);

    const response = await this.client.post<Project>('/projects', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async getProjects(page = 1, pageSize = 20, status?: string): Promise<ProjectListResponse> {
    const params = new URLSearchParams({
      page: page.toString(),
      page_size: pageSize.toString(),
    });
    if (status) params.append('status', status);

    const response = await this.client.get<ProjectListResponse>(`/projects?${params}`);
    return response.data;
  }

  async getProject(projectId: string): Promise<ProjectWithAnalysis> {
    const response = await this.client.get<ProjectWithAnalysis>(`/projects/${projectId}`);
    return response.data;
  }

  async getProjectStats(): Promise<ProjectStats> {
    const response = await this.client.get<ProjectStats>('/projects/stats');
    return response.data;
  }

  async updateProject(projectId: string, data: ProjectUpdate): Promise<Project> {
    const response = await this.client.patch<Project>(`/projects/${projectId}`, data);
    return response.data;
  }

  async deleteProject(projectId: string): Promise<void> {
    await this.client.delete(`/projects/${projectId}`);
  }

  async analyzeProject(projectId: string): Promise<ProjectWithAnalysis> {
    const response = await this.client.post<ProjectWithAnalysis>(`/projects/${projectId}/analyze`);
    return response.data;
  }

  // Clarifications
  async addClarification(projectId: string, data: ClarificationCreate): Promise<Clarification> {
    const response = await this.client.post<Clarification>(`/projects/${projectId}/clarifications`, data);
    return response.data;
  }

  async answerClarification(projectId: string, clarificationId: string, data: ClarificationAnswer): Promise<Clarification> {
    const response = await this.client.patch<Clarification>(
      `/projects/${projectId}/clarifications/${clarificationId}`, 
      data
    );
    return response.data;
  }

  // Brief
  async updateBrief(projectId: string, data: BriefUpdate): Promise<Brief> {
    const response = await this.client.patch<Brief>(`/projects/${projectId}/brief`, data);
    return response.data;
  }

  async updateBriefChecklist(projectId: string, checklist: Record<string, string[]>): Promise<Brief> {
    const response = await this.client.patch<Brief>(`/projects/${projectId}/brief/checklist`, { checklist });
    return response.data;
  }

  async regenerateBrief(projectId: string): Promise<Brief> {
    const response = await this.client.post<Brief>(`/projects/${projectId}/regenerate-brief`);
    return response.data;
  }

  async exportBrief(projectId: string, data: BriefExportRequest): Promise<Blob> {
    const response = await this.client.post(`/projects/${projectId}/export`, data, {
      responseType: 'blob',
    });
    return response.data;
  }

  // Sharing / public portal
  async createShareLink(projectId: string, regenerate = false): Promise<{ token: string; path: string; expires_at?: string | null }> {
    const response = await this.client.post<{ token: string; path: string; expires_at?: string | null }>(
      `/projects/${projectId}/share`,
      null,
      { params: { regenerate } }
    );
    return response.data;
  }

  async revokeShareLink(projectId: string): Promise<void> {
    await this.client.delete(`/projects/${projectId}/share`);
  }

  async getPublicProject(token: string): Promise<any> {
    const response = await this.client.get(`/public/${token}`);
    return response.data;
  }

  async answerPublicQuestion(token: string, clarificationId: string, answer: string): Promise<any> {
    const response = await this.client.patch(`/public/${token}/questions/${clarificationId}`, { answer });
    return response.data;
  }
}

export const api = new ApiService();
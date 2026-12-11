export type ProjectType = 
  | 'software' 
  | 'design' 
  | 'marketing' 
  | 'content' 
  | 'construction' 
  | 'consulting' 
  | 'research' 
  | 'event' 
  | 'other';

export type ProjectStatus = 
  | 'draft' 
  | 'analyzing' 
  | 'clarifying' 
  | 'finalized' 
  | 'archived';

export type UserRole = 'agency' | 'freelancer' | 'admin';

export interface User {
  id: string;
  email: string;
  full_name: string | null;
  company_name: string | null;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
  last_login: string | null;
}

export interface Project {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  project_type: ProjectType;
  status: ProjectStatus;
  client_name: string | null;
  client_email: string | null;
  budget_range: string | null;
  timeline: string | null;
  source_text: string | null;
  source_file_path: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  progress?: ProjectProgress;
}

export interface ProjectProgress {
  clarifications_resolved: number;
  clarifications_total: number;
  clarifications_percentage: number;
  sections_filled: number;
  sections_total: number;
  sections_percentage: number;
  overall_percentage: number;
}

export interface ProjectCreate {
  title: string;
  description?: string;
  project_type: ProjectType;
  client_name?: string;
  client_email?: string;
  budget_range?: string;
  timeline?: string;
  source_text?: string;
  auto_analyze?: boolean;
}

export interface ProjectUpdate {
  title?: string;
  description?: string;
  project_type?: ProjectType;
  status?: ProjectStatus;
  client_name?: string;
  client_email?: string;
  budget_range?: string;
  timeline?: string;
}

export interface BriefSection {
  title: string;
  content: any;
  confidence: number;
  status?: 'confirmed' | 'unclear' | 'missing';
  source: 'ai_generated' | 'user_edited' | 'client_confirmed' | 'rule_based';
  source_quote?: string | null;
  missing_fields: string[];
}

export interface AmbiguityItem {
  term: string;
  ambiguity_type: string;
  source_quote?: string | null;
  explanation: string;
  suggested_question?: string | null;
}

export interface BriefAnalysis {
  project_type: ProjectType;
  confidence: number;
  detected_sections: BriefSection[];
  missing_information: MissingInfo[];
  suggested_questions: SuggestedQuestion[];
  ambiguities?: AmbiguityItem[];
  vague_terms?: string[];
  assumptions: string[];
  risks: string[];
  estimated_complexity: 'low' | 'medium' | 'high';
  estimated_timeline: string | null;
  estimated_budget_range: string | null;
  analysis_source?: 'openai' | 'rule_based_fallback';
  analysis_warning?: string | null;
}

export interface MissingInfo {
  category: string;
  field: string;
  importance: 'high' | 'medium' | 'low';
  suggested_questions: string[];
}

export interface SuggestedQuestion {
  id?: string;
  question: string;
  category: string;
  priority: 1 | 2 | 3;
  context: string | null;
  ai_suggested_answer: string | null;
}

export interface Clarification {
  id: string;
  project_id: string;
  question: string;
  category: string;
  priority: number;
  context: string | null;
  ai_suggested_answer?: string | null;
  answer: string | null;
  answered_by: string | null;
  answered_at: string | null;
  is_resolved: boolean;
  created_at: string;
  source?: 'ai' | 'user';
}

export interface ClarificationCreate {
  question: string;
  category: string;
  priority: 1 | 2 | 3;
  context?: string;
}

export interface ClarificationAnswer {
  answer: string;
  answered_by: string;
}

export interface Brief {
  id: string;
  project_id: string;
  version: number;
  title: string;
  executive_summary: string | null;
  objectives: string[] | null;
  scope: { in_scope: string[]; out_of_scope: string[] } | null;
  deliverables: Deliverable[] | null;
  requirements: { functional: string[]; non_functional: string[] } | null;
  timeline: TimelinePhase[] | null;
  budget_breakdown: BudgetBreakdown | null;
  assumptions: string[] | null;
  risks: string[] | null;
  success_criteria: string[] | null;
  stakeholders: Stakeholder[] | null;
  technical_specifications: any | null;
  design_requirements: any | null;
  content_requirements: any | null;
  compliance_requirements: any | null;
  is_final: boolean;
  generated_by_ai: boolean;
  section_statuses?: Record<string, string> | null;
  checklist?: Record<string, string[]> | null;
  created_at: string;
  updated_at: string;
}

export interface Deliverable {
  name: string;
  description: string;
  format: string;
  due_date: string | null;
  status: 'pending' | 'in_progress' | 'review' | 'approved';
  source_quote?: string | null;
}

export interface TimelinePhase {
  name: string;
  description: string;
  start_date: string | null;
  end_date: string | null;
  deliverables: string[];
  status: 'pending' | 'in_progress' | 'completed';
}

export interface BudgetBreakdown {
  total: number;
  currency: string;
  items: BudgetItem[];
}

export interface BudgetItem {
  category: string;
  description: string;
  amount: number;
}

export interface Stakeholder {
  name: string;
  role: string;
  email: string | null;
  responsibility: string;
}

export interface ProjectWithAnalysis {
  project: Project;
  analysis: BriefAnalysis | null;
  brief: Brief | null;
  clarifications: Clarification[];
  progress: ProjectProgress;
}

export interface ProjectProgress {
  clarifications_resolved: number;
  clarifications_total: number;
  clarifications_percentage: number;
  sections_filled: number;
  sections_total: number;
  sections_percentage: number;
  overall_percentage: number;
}

export interface ProjectListResponse {
  projects: Project[];
  total: number;
  page: number;
  page_size: number;
}

export interface ProjectStats {
  total: number;
  active: number;
  completed: number;
  drafts: number;
  archived: number;
  open_questions: number;
}

export interface Token {
  access_token: string;
  token_type: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface UserCreate {
  email: string;
  password: string;
  full_name?: string;
  company_name?: string;
  role: UserRole;
}

export interface UserUpdate {
  full_name?: string;
  company_name?: string;
}

export interface BriefUpdate {
  title?: string;
  executive_summary?: string | null;
  objectives?: string[] | null;
  scope?: { in_scope: string[]; out_of_scope: string[] } | null;
  deliverables?: Deliverable[] | null;
  requirements?: { functional: string[]; non_functional: string[] } | null;
  timeline?: TimelinePhase[] | null;
  budget_breakdown?: BudgetBreakdown | null;
  assumptions?: string[] | null;
  risks?: string[] | null;
  success_criteria?: string[] | null;
  stakeholders?: Stakeholder[] | null;
  technical_specifications?: any | null;
  design_requirements?: any | null;
  content_requirements?: any | null;
  compliance_requirements?: any | null;
  is_final?: boolean;
  checklist?: Record<string, string[]> | null;
}

export interface BriefExportRequest {
  format: 'pdf' | 'docx' | 'markdown' | 'json';
  include_unresolved?: boolean;
  template?: string;
}

export interface PasswordChange {
  current_password: string;
  new_password: string;
  confirm_password: string;
}
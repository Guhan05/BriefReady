import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, Download, RefreshCw, 
  MessageSquare, CheckCircle, AlertCircle, HelpCircle,
  Target, Flag, Package, ListTodo, Calendar, DollarSign,
  Users, Shield, Code, Palette, FileText, AlertTriangle, Plus,
  Share2, Mail, Copy, Edit, Trash2
} from 'lucide-react';
import { useProjects } from '../context/ProjectContext';
import { cn, formatDate, getPriorityLabel, getStatusColor } from '../lib/utils';
import type { Clarification, BriefSection, BriefAnalysis, Brief } from '../types';
import { ReviewPanel } from '../components/ReviewPanel';
import { EditableBrief } from '../components/EditableBrief';
import { ClientQuestionsExport } from '../components/ClientQuestionsExport';
import { useToast } from '../components/Toast';

export function ProjectDetail() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { 
    currentProject, 
    isLoading, 
    fetchProject, 
    analyzeProject, 
    answerClarification, 
    regenerateBrief,
    addClarification,
    deleteProject,
    clearCurrentProject 
  } = useProjects();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState<'overview' | 'brief' | 'clarifications' | 'analysis' | 'review' | 'questions'>('overview');
  const [newQuestion, setNewQuestion] = useState('');
  const [newQuestionCategory, setNewQuestionCategory] = useState('scope');
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [editingBrief, setEditingBrief] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (projectId) {
      fetchProject(projectId);
    }
    return () => clearCurrentProject();
  }, [projectId, fetchProject, clearCurrentProject]);

  if (!currentProject) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  const { project, analysis, brief, clarifications, progress } = currentProject;
  const unresolvedClarifications = clarifications.filter(c => !c.is_resolved);
  const resolvedClarifications = clarifications.filter(c => c.is_resolved);

  const handleAnswerClarification = async (clarification: Clarification, answer: string) => {
    try {
      await answerClarification(project.id, clarification.id, { answer, answered_by: 'client' });
    } catch (error) {
      console.error('Failed to answer clarification:', error);
    }
  };

  const handleAddQuestion = async () => {
    if (!newQuestion.trim()) return;
    try {
      await addClarification(project.id, {
        question: newQuestion,
        category: newQuestionCategory,
        priority: 2,
      });
      setNewQuestion('');
      setShowAddQuestion(false);
    } catch (error) {
      console.error('Failed to add question:', error);
    }
  };

  const handleAnalyze = async () => {
    try {
      await analyzeProject(project.id);
    } catch (error) {
      console.error('Failed to analyze:', error);
    }
  };

  const handleRegenerateBrief = async () => {
    try {
      await regenerateBrief(project.id);
    } catch (error) {
      console.error('Failed to regenerate brief:', error);
    }
  };

  const handleSaveBrief = (updatedBrief: Brief) => {
    // This would call an API to save the brief
    console.log('Saving brief:', updatedBrief);
  };

  const handleExportBrief = (format: 'pdf' | 'docx' | 'markdown' | 'json') => {
    console.log('Exporting brief as:', format);
    // This would call the export API
  };

  const handleCopyAllQuestions = () => {
    console.log('Copying all questions');
  };

  const handleEmailClient = async (questions: any[]) => {
    console.log('Emailing client with questions:', questions);
  };

  const handleGenerateLink = async (): Promise<string | null> => {
    // This would call an API to generate a shareable link
    return `https://briefready.app/projects/${project.id}/client`;
  };

  const handleDelete = async () => {
    try {
      await deleteProject(project.id);
      addToast({ type: 'success', title: 'Project deleted', message: 'Project has been deleted' });
      navigate('/dashboard');
    } catch (err: any) {
      addToast({ type: 'error', title: 'Delete failed', message: err.response?.data?.detail });
    }
    setConfirmDelete(false);
  };

  const sectionIcons: Record<string, React.ComponentType<{ className?: string }>> = {
    executive_summary: Target,
    objectives: Flag,
    scope: Package,
    deliverables: Package,
    requirements: ListTodo,
    timeline: Calendar,
    budget_breakdown: DollarSign,
    stakeholders: Users,
    assumptions: HelpCircle,
    risks: AlertTriangle,
    success_criteria: CheckCircle,
    technical_specifications: Code,
    design_requirements: Palette,
    content_requirements: FileText,
    compliance_requirements: Shield,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link to="/dashboard" className="p-2 hover:bg-secondary-100 rounded-lg">
            <ArrowLeft className="w-5 h-5 text-secondary-600" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-secondary-900">{project.title}</h1>
            <div className="flex items-center gap-3 mt-1">
              <span className={cn('badge', getStatusColor(project.status))}>
                {project.status.charAt(0).toUpperCase() + project.status.slice(1)}
              </span>
              <span className="badge badge-secondary">{project.project_type}</span>
              {project.client_name && (
                <span className="text-sm text-secondary-600">for {project.client_name}</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleRegenerateBrief} className="btn-secondary" disabled={isLoading}>
            <RefreshCw className="w-4 h-4 mr-2" /> Regenerate Brief
          </button>
          <button className="btn-outline">
            <Download className="w-4 h-4 mr-2" /> Export
          </button>
          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-secondary-600">Delete project?</span>
              <button onClick={handleDelete} className="btn-danger text-sm px-3 py-1">
                Yes, delete
              </button>
              <button onClick={() => setConfirmDelete(false)} className="btn-secondary text-sm px-3 py-1">
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
              title="Delete project"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="card p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-secondary-700">Brief Completion</span>
          <span className="text-sm font-semibold text-secondary-900">{Math.round(progress.overall_percentage)}%</span>
        </div>
        <div className="h-2 bg-secondary-100 rounded-full overflow-hidden">
          <div 
            className="h-full bg-primary-600 rounded-full transition-all duration-500"
            style={{ width: `${progress.overall_percentage}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-secondary-500 mt-2">
          <span>Clarifications: {progress.clarifications_resolved}/{progress.clarifications_total}</span>
          <span>Sections: {progress.sections_filled}/{progress.sections_total}</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-secondary-200">
        <nav className="flex gap-4" aria-label="Project tabs">
          {[
            { id: 'overview', label: 'Overview', icon: MessageSquare },
            { id: 'review', label: 'Review', icon: CheckCircle, disabled: !analysis },
            { id: 'brief', label: 'Brief', icon: FileText, disabled: !brief },
            { id: 'questions', label: `Questions (${unresolvedClarifications.length})`, icon: HelpCircle, badge: unresolvedClarifications.length > 0 },
            { id: 'clarifications', label: `Client Q&A`, icon: MessageSquare },
            { id: 'analysis', label: 'AI Analysis', icon: AlertCircle, disabled: !analysis },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => !tab.disabled && setActiveTab(tab.id as any)}
              disabled={tab.disabled}
              className={cn(
                'flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors',
                activeTab === tab.id
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-secondary-500 hover:text-secondary-700 hover:border-secondary-300',
                tab.disabled && 'opacity-50 cursor-not-allowed'
              )}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {tab.badge && (
                <span className="ml-1 px-1.5 py-0.5 text-xs font-medium bg-primary-100 text-primary-700 rounded-full">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <OverviewTab 
          project={project} 
          analysis={analysis} 
          brief={brief} 
          clarifications={clarifications}
          progress={progress}
          onAnalyze={handleAnalyze}
          isAnalyzing={isLoading}
        />
      )}

      {activeTab === 'review' && analysis && (
        <ReviewPanel
          sourceText={project.source_text || ''}
          analysis={analysis}
          brief={brief}
          onCopyQuestions={() => console.log('copy questions')}
          onExportBrief={() => console.log('export brief')}
        />
      )}

      {activeTab === 'brief' && brief && (
        <EditableBrief
          brief={brief}
          analysis={analysis}
          onSave={handleSaveBrief}
          onExport={handleExportBrief}
          readOnly={false}
        />
      )}

      {activeTab === 'questions' && analysis && (
        <ClientQuestionsExport
          analysis={analysis}
          projectTitle={project.title}
          projectId={project.id}
          onCopyAll={() => console.log('copy all')}
          onEmailClient={handleEmailClient}
          onGenerateLink={handleGenerateLink}
        />
      )}

      {activeTab === 'clarifications' && (
        <ClarificationsTab
          clarifications={clarifications}
          unresolvedClarifications={unresolvedClarifications}
          resolvedClarifications={resolvedClarifications}
          onAnswer={handleAnswerClarification}
          newQuestion={newQuestion}
          setNewQuestion={setNewQuestion}
          newQuestionCategory={newQuestionCategory}
          setNewQuestionCategory={setNewQuestionCategory}
          showAddQuestion={showAddQuestion}
          setShowAddQuestion={setShowAddQuestion}
          handleAddQuestion={handleAddQuestion}
        />
      )}

      {activeTab === 'analysis' && analysis && (
        <AnalysisTab analysis={analysis} />
      )}
    </div>
  );
}

// Overview Tab
function OverviewTab({ 
  project, 
  analysis, 
  brief, 
  clarifications, 
  progress,
  onAnalyze,
  isAnalyzing
}: {
  project: any;
  analysis: any;
  brief: any;
  clarifications: any[];
  progress: any;
  onAnalyze: () => void;
  isAnalyzing: boolean;
}) {
  return (
    <div className="space-y-6">
      {/* Project Info */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <InfoCard title="Project Type" value={project.project_type} icon={Package} />
        <InfoCard title="Client" value={project.client_name || 'Not specified'} icon={Users} />
        <InfoCard title="Timeline" value={project.timeline || 'Not specified'} icon={Calendar} />
        <InfoCard title="Budget" value={project.budget_range || 'Not specified'} icon={DollarSign} />
        <InfoCard title="Created" value={formatDate(project.created_at)} icon={Calendar} />
        <InfoCard title="Updated" value={formatDate(project.updated_at)} icon={Calendar} />
      </div>

      {/* Source Text */}
      {project.source_text && (
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-secondary-900 mb-3">Original Request</h3>
          <div className="bg-secondary-50 p-4 rounded-lg text-secondary-700 whitespace-pre-wrap">
            {project.source_text}
          </div>
        </div>
      )}

      {/* Action Required */}
      {!analysis && (
        <div className="card p-6 bg-primary-50 border-primary-200">
          <div className="flex items-start gap-4">
            <AlertCircle className="w-6 h-6 text-primary-600 mt-0.5" />
            <div>
              <h3 className="text-lg font-semibold text-primary-900">Action Required</h3>
              <p className="text-primary-700 mt-1">
                This project hasn't been analyzed yet. Click the button below to have AI analyze the request 
                and generate clarification questions.
              </p>
              <button onClick={onAnalyze} disabled={isAnalyzing} className="btn-primary mt-4">
                {isAnalyzing ? 'Analyzing...' : 'Analyze Project'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Stats */}
      {analysis && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard 
            title="Confidence" 
            value={`${Math.round(analysis.confidence * 100)}%`} 
            icon={CheckCircle} 
            color={analysis.confidence > 0.7 ? 'green' : analysis.confidence > 0.4 ? 'yellow' : 'red'}
          />
          <StatCard 
            title="Complexity" 
            value={analysis.estimated_complexity} 
            icon={AlertTriangle} 
            color={analysis.estimated_complexity === 'high' ? 'red' : analysis.estimated_complexity === 'medium' ? 'yellow' : 'green'}
          />
          <StatCard 
            title="Est. Timeline" 
            value={analysis.estimated_timeline || 'Unknown'} 
            icon={Calendar} 
            color="blue"
          />
        </div>
      )}

      {/* Assumptions & Risks */}
      {analysis && (analysis.assumptions.length > 0 || analysis.risks.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {analysis.assumptions.length > 0 && (
            <div className="card p-6">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-secondary-900 mb-3">
                <HelpCircle className="w-5 h-5 text-blue-600" />
                Assumptions
              </h3>
              <ul className="space-y-2">
                {analysis.assumptions.map((assumption: string, i: number) => (
                  <li key={i} className="text-sm text-secondary-700 flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 flex-shrink-0" />
                    {assumption}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {analysis.risks.length > 0 && (
            <div className="card p-6">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-secondary-900 mb-3">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                Risks
              </h3>
              <ul className="space-y-2">
                {analysis.risks.map((risk: string, i: number) => (
                  <li key={i} className="text-sm text-secondary-700 flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 mt-2 flex-shrink-0" />
                    {risk}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Clarifications Tab
function ClarificationsTab({
  clarifications,
  unresolvedClarifications,
  resolvedClarifications,
  onAnswer,
  newQuestion,
  setNewQuestion,
  newQuestionCategory,
  setNewQuestionCategory,
  showAddQuestion,
  setShowAddQuestion,
  handleAddQuestion,
}: any) {
  const [expandedAnswers, setExpandedAnswers] = useState<Record<string, boolean>>({});
  const [answerInputs, setAnswerInputs] = useState<Record<string, string>>({});

  const toggleExpanded = (id: string) => {
    setExpandedAnswers(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      {/* Add Question Form */}
      <div className="card p-6">
        <h3 className="text-lg font-semibold text-secondary-900 mb-4">Add Clarification Question</h3>
        {showAddQuestion ? (
          <form onSubmit={(e) => { e.preventDefault(); handleAddQuestion(); }} className="space-y-4">
            <div>
              <label className="label">Question</label>
              <textarea
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                rows={3}
                className="input"
                placeholder="What specific information do you need from the client?"
                required
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="label">Category</label>
                <select
                  value={newQuestionCategory}
                  onChange={(e) => setNewQuestionCategory(e.target.value)}
                  className="input"
                >
                  <option value="scope">Scope</option>
                  <option value="timeline">Timeline</option>
                  <option value="budget">Budget</option>
                  <option value="technical">Technical</option>
                  <option value="design">Design</option>
                  <option value="content">Content</option>
                  <option value="compliance">Compliance</option>
                  <option value="stakeholders">Stakeholders</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary">Add Question</button>
              <button type="button" onClick={() => setShowAddQuestion(false)} className="btn-secondary">Cancel</button>
            </div>
          </form>
        ) : (
          <button onClick={() => setShowAddQuestion(true)} className="btn-outline">
            <Plus className="w-4 h-4 mr-2" /> Add Question
          </button>
        )}
      </div>

      {/* Unresolved Clarifications */}
      {unresolvedClarifications.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-secondary-900 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-yellow-600" />
            Unresolved Questions ({unresolvedClarifications.length})
          </h3>
          {unresolvedClarifications.map((clarification: any) => (
            <ClarificationCard
              key={clarification.id}
              clarification={clarification}
              onAnswer={onAnswer}
              expanded={false}
              onToggleExpanded={() => {}}
              answerInput={''}
              onAnswerInputChange={() => {}}
            />
          ))}
        </div>
      )}

      {/* Resolved Clarifications */}
      {resolvedClarifications.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-secondary-900 flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-green-600" />
            Resolved Questions ({resolvedClarifications.length})
          </h3>
          {resolvedClarifications.map((clarification: any) => (
            <ClarificationCard
              key={clarification.id}
              clarification={clarification}
              onAnswer={onAnswer}
              expanded={true}
              onToggleExpanded={() => {}}
              isResolved
            />
          ))}
        </div>
      )}

      {clarifications.length === 0 && (
        <div className="card p-12 text-center">
          <HelpCircle className="w-12 h-12 text-secondary-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-secondary-900 mb-2">No clarification questions yet</h3>
          <p className="text-secondary-600 mb-6">Run AI analysis to generate suggested questions, or add your own.</p>
          <button onClick={() => setShowAddQuestion(true)} className="btn-primary">
            <Plus className="w-4 h-4 mr-2" /> Add First Question
          </button>
        </div>
      )}
    </div>
  );
}

function ClarificationCard({ 
  clarification, 
  onAnswer, 
  expanded, 
  onToggleExpanded, 
  answerInput, 
  onAnswerInputChange,
  isResolved 
}: any) {
  const { label, color } = getPriorityLabel(clarification.priority);

  return (
    <div className="card p-6">
      <div className="flex items-start gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <span className={cn('badge', color)}>{label} Priority</span>
            <span className="badge badge-secondary">{clarification.category}</span>
            {clarification.context && (
              <span className="text-xs text-secondary-500">{clarification.context}</span>
            )}
          </div>
          <p className="text-secondary-900 font-medium">{clarification.question}</p>
          
          {expanded && !isResolved && (
            <div className="mt-4 space-y-3">
              <textarea
                value={answerInput}
                onChange={(e) => onAnswerInputChange(e.target.value)}
                rows={3}
                className="input"
                placeholder="Enter your answer..."
              />
              <button
                onClick={() => onAnswer(clarification, answerInput)}
                disabled={!answerInput.trim()}
                className="btn-primary"
              >
                Submit Answer
              </button>
            </div>
          )}

          {isResolved && (
            <div className="mt-4 p-4 bg-green-50 rounded-lg">
              <div className="flex items-center gap-2 text-sm text-green-800 mb-2">
                <CheckCircle className="w-4 h-4" />
                Answered by {clarification.answered_by} on {formatDate(clarification.answered_at!)}
              </div>
              <p className="text-green-700">{clarification.answer}</p>
            </div>
          )}

          {!expanded && !isResolved && (
            <button
              onClick={onToggleExpanded}
              className="mt-3 text-sm text-primary-600 hover:text-primary-700 font-medium"
            >
              Answer this question
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Analysis Tab
function AnalysisTab({ analysis }: { analysis: any }) {
  return (
    <div className="space-y-6">
      {/* Confidence & Metadata */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Confidence" value={`${Math.round(analysis.confidence * 100)}%`} icon={CheckCircle} color={analysis.confidence > 0.7 ? 'green' : 'yellow'} />
        <StatCard title="Project Type" value={analysis.project_type} icon={Package} color="blue" />
        <StatCard title="Complexity" value={analysis.estimated_complexity} icon={AlertTriangle} color={analysis.estimated_complexity === 'high' ? 'red' : 'yellow'} />
      </div>

      {/* Detected Sections */}
      {analysis.detected_sections.length > 0 && (
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-secondary-900 mb-4">Detected Sections</h3>
          <div className="space-y-4">
            {analysis.detected_sections.map((section: BriefSection, i: number) => (
              <div key={i} className="border border-secondary-200 rounded-lg p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <h4 className="font-medium text-secondary-900">{section.title}</h4>
                    <div className="flex items-center gap-3 mt-2">
                      <ConfidenceBar confidence={section.confidence} />
                      {section.missing_fields.length > 0 && (
                        <span className="text-xs text-secondary-500">
                          Missing: {section.missing_fields.join(', ')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="mt-3 text-sm text-secondary-700">
                  {Array.isArray(section.content) 
                    ? section.content.join(', ') 
                    : typeof section.content === 'object'
                      ? JSON.stringify(section.content)
                      : section.content}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Missing Information */}
      {analysis.missing_information.length > 0 && (
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-yellow-600" />
            Missing Information
          </h3>
          <div className="space-y-3">
            {analysis.missing_information.map((item: any, i: number) => (
              <div key={i} className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="badge badge-warning">{item.category}</span>
                    <span className="ml-2 font-medium text-secondary-900">{item.field}</span>
                    <span className={cn('badge ml-2', item.importance === 'high' ? 'badge-danger' : item.importance === 'medium' ? 'badge-warning' : 'badge-success')}>
                      {item.importance}
                    </span>
                  </div>
                </div>
                {item.suggested_questions.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {item.suggested_questions.map((q: string, qi: number) => (
                      <p key={qi} className="text-sm text-secondary-700">• {q}</p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Suggested Questions */}
      {analysis.suggested_questions.length > 0 && (
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-blue-600" />
            Suggested Clarification Questions
          </h3>
          <div className="space-y-3">
            {analysis.suggested_questions.map((q: any, i: number) => (
              <div key={i} className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <p className="font-medium text-secondary-900">{q.question}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="badge badge-secondary">{q.category}</span>
                      <span className={cn('badge', q.priority === 1 ? 'badge-danger' : q.priority === 2 ? 'badge-warning' : 'badge-success')}>
                        Priority {q.priority}
                      </span>
                    </div>
                    {q.context && (
                      <p className="text-sm text-secondary-600 mt-1">{q.context}</p>
                    )}
                    {q.ai_suggested_answer && (
                      <p className="text-sm text-secondary-600 mt-1 italic">
                        AI Suggestion: {q.ai_suggested_answer}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Estimates */}
      {(analysis.estimated_timeline || analysis.estimated_budget_range) && (
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-secondary-900 mb-4">Estimates</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {analysis.estimated_timeline && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm font-medium text-blue-800">Estimated Timeline</p>
                <p className="text-blue-900 mt-1">{analysis.estimated_timeline}</p>
              </div>
            )}
            {analysis.estimated_budget_range && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm font-medium text-green-800">Estimated Budget Range</p>
                <p className="text-green-900 mt-1">{analysis.estimated_budget_range}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Helper Components
function InfoCard({ title, value, icon: Icon }: { title: string; value: string; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="card p-6">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-secondary-100 rounded-lg">
          <Icon className="w-5 h-5 text-secondary-600" />
        </div>
        <div>
          <p className="text-sm text-secondary-500">{title}</p>
          <p className="font-medium text-secondary-900">{value}</p>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string; value: string; icon: React.ComponentType<{ className?: string }>; color: string }) {
  const colors: Record<string, string> = {
    primary: 'bg-primary-50 text-primary-600',
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    red: 'bg-red-50 text-red-600',
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-secondary-600">{title}</p>
          <p className="text-2xl font-bold text-secondary-900 mt-1">{value}</p>
        </div>
        <div className={cn('p-3 rounded-xl', colors[color])}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
}

function ConfidenceBar({ confidence }: { confidence: number }) {
  const color = confidence > 0.7 ? 'bg-green-500' : confidence > 0.4 ? 'bg-yellow-500' : 'bg-red-500';
  return (
    <div className="w-24 h-2 bg-secondary-200 rounded-full overflow-hidden">
      <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${confidence * 100}%` }} />
    </div>
  );
}
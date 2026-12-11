import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  RefreshCw,
  MessageSquare,
  CheckCircle,
  AlertCircle,
  HelpCircle,
  Package,
  Calendar,
  DollarSign,
  Users,
  AlertTriangle,
  Plus,
  Trash2,
  FileText,
  Sparkles,
  Copy,
  Share2,
  X,
} from 'lucide-react';
import { useProjects } from '../context/ProjectContext';
import { api } from '../services/api';
import { cn, downloadBlob, formatDate, getErrorMessage, getPriorityLabel, getStatusColor } from '../lib/utils';
import type { Clarification, BriefSection, Brief } from '../types';
import { ReviewPanel } from '../components/ReviewPanel';
import { EditableBrief } from '../components/EditableBrief';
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
    updateBrief,
    updateChecklist,
    regenerateBrief,
    addClarification,
    deleteProject,
    clearCurrentProject,
  } = useProjects();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState<'overview' | 'review' | 'brief' | 'questions' | 'clarifications' | 'analysis'>('overview');
  const [newQuestion, setNewQuestion] = useState('');
  const [newQuestionCategory, setNewQuestionCategory] = useState('scope');
  const [newQuestionPriority, setNewQuestionPriority] = useState<1 | 2 | 3>(2);
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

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
  const unresolvedClarifications = clarifications.filter((c) => !c.is_resolved);
  const resolvedClarifications = clarifications.filter((c) => c.is_resolved);

  const handleAnswerClarification = async (
    clarification: Clarification,
    answer: string,
    answeredBy: 'client' | 'ai_suggestion' = 'client'
  ) => {
    if (!answer.trim()) return;
    try {
      await answerClarification(project.id, clarification.id, { answer: answer.trim(), answered_by: answeredBy });
    } catch (error) {
      console.error('Failed to answer clarification:', error);
    }
  };

  const handleAddQuestion = async () => {
    if (!newQuestion.trim()) return;
    try {
      await addClarification(project.id, {
        question: newQuestion.trim(),
        category: newQuestionCategory,
        priority: newQuestionPriority,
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

  const handleFinalize = async () => {
    if (!brief) return;
    try {
      await updateBrief(project.id, { is_final: true });
    } catch {
      // error toast handled by ProjectContext
    }
  };

  const handleSaveBrief = async (updatedBrief: Brief) => {
    await updateBrief(project.id, {
      title: updatedBrief.title,
      executive_summary: updatedBrief.executive_summary,
      objectives: updatedBrief.objectives,
      scope: updatedBrief.scope,
      deliverables: updatedBrief.deliverables,
      requirements: updatedBrief.requirements,
      timeline: updatedBrief.timeline,
      budget_breakdown: updatedBrief.budget_breakdown,
      assumptions: updatedBrief.assumptions,
      risks: updatedBrief.risks,
      success_criteria: updatedBrief.success_criteria,
      stakeholders: updatedBrief.stakeholders,
      technical_specifications: updatedBrief.technical_specifications,
      design_requirements: updatedBrief.design_requirements,
      content_requirements: updatedBrief.content_requirements,
      compliance_requirements: updatedBrief.compliance_requirements,
      is_final: updatedBrief.is_final,
      checklist: updatedBrief.checklist,
    });
  };

  const handleExportBrief = async (format: 'pdf' | 'docx' | 'markdown' | 'json') => {
    setExportMenuOpen(false);
    try {
      const blob = await api.exportBrief(project.id, { format, include_unresolved: true });
      const ext = format === 'markdown' ? 'md' : format;
      const slug = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'brief';
      downloadBlob(blob, `${slug}.${ext}`);
      addToast({ type: 'success', title: 'Brief exported', message: `Downloaded ${slug}.${ext}` });
    } catch (err: any) {
      addToast({ type: 'error', title: 'Export failed', message: getErrorMessage(err, 'Could not export brief') });
    }
  };

  const handleCopyAllQuestions = async () => {
    if (clarifications.length === 0) return;
    const text = clarifications
      .map(
        (c, i) =>
          `Q${i + 1} [P${c.priority} | ${c.category}]: ${c.question}${c.context ? `\nContext: ${c.context}` : ''}${
            c.answer ? `\nAnswer: ${c.answer}` : ''
          }`
      )
      .join('\n\n');
    await navigator.clipboard.writeText(text);
    addToast({ type: 'success', title: 'Questions copied', message: `${clarifications.length} questions copied to clipboard` });
  };

  const handleGenerateLink = async (regenerate = false): Promise<string | null> => {
    try {
      const { path } = await api.createShareLink(project.id, regenerate);
      return `${window.location.origin}${path}`;
    } catch (err: any) {
      addToast({ type: 'error', title: 'Could not create link', message: getErrorMessage(err, 'Please try again') });
      return null;
    }
  };

  const handleRevokeLink = async () => {
    try {
      await api.revokeShareLink(project.id);
      addToast({ type: 'success', title: 'Link revoked', message: 'The old client link no longer works.' });
    } catch (err: any) {
      addToast({ type: 'error', title: 'Could not revoke link', message: getErrorMessage(err, 'Please try again') });
      throw err;
    }
  };

  const handleDelete = async () => {
    try {
      await deleteProject(project.id);
      navigate('/dashboard');
    } catch {
      // Error toast is already handled by ProjectContext
    }
    setConfirmDelete(false);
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
            <div className="flex items-center gap-3 mt-1 flex-wrap">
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
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={handleAnalyze} className="btn-secondary text-sm" disabled={isLoading}>
            <Sparkles className="w-4 h-4 mr-1.5" /> {analysis ? 'Re-analyze' : 'Analyze'}
          </button>
          <button onClick={handleRegenerateBrief} className="btn-secondary text-sm" disabled={isLoading || !brief}>
            <RefreshCw className="w-4 h-4 mr-1.5" /> Regenerate Brief
          </button>
          <div className="relative">
            <button onClick={() => setExportMenuOpen(!exportMenuOpen)} className="btn-outline text-sm">
              <Download className="w-4 h-4 mr-1.5" /> Export
            </button>
            {exportMenuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setExportMenuOpen(false)} />
                <div className="absolute right-0 mt-2 w-40 bg-white border border-secondary-200 rounded-lg shadow-lg py-1 z-40">
                  {(['markdown', 'pdf', 'docx', 'json'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      onClick={() => handleExportBrief(fmt)}
                      className="w-full text-left px-4 py-2 text-sm text-secondary-700 hover:bg-secondary-50 uppercase"
                    >
                      Export as {fmt === 'markdown' ? 'MD' : fmt}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-secondary-600">Delete?</span>
              <button onClick={handleDelete} className="btn-danger text-sm px-3 py-1">
                Yes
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

      {/* Warning banner when AI fell back to rule-based NLP */}
      {analysis?.analysis_warning && (
        <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-amber-900">
            <p className="font-semibold">Using Rule-Based NLP Fallback Analysis</p>
            <p className="mt-0.5">{analysis.analysis_warning}</p>
          </div>
        </div>
      )}

      {/* Ready-to-finalize banner (P1-6: no auto-finalize) */}
      {project.status === 'clarifying' &&
        clarifications.length > 0 &&
        unresolvedClarifications.length === 0 &&
        brief &&
        !brief.is_final && (
          <div className="p-4 bg-green-50 border border-green-300 rounded-xl flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-green-900">
                <p className="font-semibold">All questions answered - ready to finalize</p>
                <p className="mt-0.5">Review the brief, then mark it final. This won't happen automatically.</p>
              </div>
            </div>
            <button onClick={handleFinalize} className="btn-primary text-sm whitespace-nowrap">
              Finalize Brief
            </button>
          </div>
        )}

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
      <div className="border-b border-secondary-200 overflow-x-auto">
        <nav className="flex gap-2 sm:gap-4" aria-label="Project tabs">
          {[
            { id: 'overview', label: 'Overview', icon: MessageSquare },
            { id: 'review', label: 'Review', icon: CheckCircle, disabled: !analysis },
            { id: 'brief', label: 'Brief', icon: FileText, disabled: !brief },
            {
              id: 'questions',
              label: `Questions (${clarifications.length})`,
              icon: HelpCircle,
              badge: unresolvedClarifications.length > 0 ? unresolvedClarifications.length : undefined,
            },
            { id: 'analysis', label: 'AI Analysis', icon: AlertCircle, disabled: !analysis },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => !tab.disabled && setActiveTab(tab.id as any)}
              disabled={tab.disabled}
              className={cn(
                'flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap',
                activeTab === tab.id
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-secondary-500 hover:text-secondary-700 hover:border-secondary-300',
                tab.disabled && 'opacity-50 cursor-not-allowed'
              )}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {tab.badge !== undefined && (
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
          onAnalyze={handleAnalyze}
          isAnalyzing={isLoading}
        />
      )}

      {activeTab === 'review' && (
        <ReviewPanel
          sourceText={project.source_text || ''}
          analysis={analysis}
          brief={brief}
          onAnalyze={handleAnalyze}
          onCopyQuestions={handleCopyAllQuestions}
          onExportBrief={() => handleExportBrief('markdown')}
        />
      )}

      {activeTab === 'brief' && (
        <EditableBrief
          brief={brief}
          analysis={analysis}
          projectType={project.project_type}
          onSave={handleSaveBrief}
          onExport={handleExportBrief}
          onChecklistChange={async (_, checklist) => {
            await updateChecklist(project.id, checklist);
          }}
          readOnly={false}
        />
      )}

      {activeTab === 'questions' && (
        <ClarificationsTab
          clarifications={clarifications}
          unresolvedClarifications={unresolvedClarifications}
          resolvedClarifications={resolvedClarifications}
          onAnswer={handleAnswerClarification}
          onAnalyze={handleAnalyze}
          analysis={analysis}
          onCopyAll={handleCopyAllQuestions}
          onGenerateLink={handleGenerateLink}
          onRevokeLink={handleRevokeLink}
          newQuestion={newQuestion}
          setNewQuestion={setNewQuestion}
          newQuestionCategory={newQuestionCategory}
          setNewQuestionCategory={setNewQuestionCategory}
          newQuestionPriority={newQuestionPriority}
          setNewQuestionPriority={setNewQuestionPriority}
          showAddQuestion={showAddQuestion}
          setShowAddQuestion={setShowAddQuestion}
          handleAddQuestion={handleAddQuestion}
        />
      )}

      {activeTab === 'analysis' && analysis && <AnalysisTab analysis={analysis} />}
    </div>
  );
}

function OverviewTab({
  project,
  analysis,
  onAnalyze,
  isAnalyzing,
}: {
  project: any;
  analysis: any;
  onAnalyze: () => void;
  isAnalyzing: boolean;
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <InfoCard title="Project Type" value={project.project_type} icon={Package} />
        <InfoCard title="Client" value={project.client_name || 'Not specified'} icon={Users} />
        <InfoCard title="Timeline" value={project.timeline || 'Not specified'} icon={Calendar} />
        <InfoCard title="Budget" value={project.budget_range || 'Not specified'} icon={DollarSign} />
        <InfoCard title="Created" value={formatDate(project.created_at)} icon={Calendar} />
        <InfoCard title="Updated" value={formatDate(project.updated_at)} icon={Calendar} />
      </div>

      {project.source_text && (
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-secondary-900 mb-3">Original Request</h3>
          <div className="bg-secondary-50 p-4 rounded-lg text-secondary-700 whitespace-pre-wrap">
            {project.source_text}
          </div>
        </div>
      )}

      {!analysis && (
        <div className="card p-6 bg-primary-50 border-primary-200">
          <div className="flex items-start gap-4">
            <AlertCircle className="w-6 h-6 text-primary-600 mt-0.5" />
            <div>
              <h3 className="text-lg font-semibold text-primary-900">Action Required</h3>
              <p className="text-primary-700 mt-1">
                This project hasn't been analyzed yet. Click below to analyze the request, flag ambiguities,
                and generate prioritized clarification questions.
              </p>
              <button onClick={onAnalyze} disabled={isAnalyzing} className="btn-primary mt-4">
                {isAnalyzing ? 'Analyzing...' : 'Analyze Project'}
              </button>
            </div>
          </div>
        </div>
      )}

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
            value={analysis.estimated_timeline || '<To be confirmed>'}
            icon={Calendar}
            color="blue"
          />
        </div>
      )}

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

function ClarificationsTab({
  clarifications,
  unresolvedClarifications,
  resolvedClarifications,
  onAnswer,
  onAnalyze,
  analysis,
  onCopyAll,
  onGenerateLink,
  onRevokeLink,
  newQuestion,
  setNewQuestion,
  newQuestionCategory,
  setNewQuestionCategory,
  newQuestionPriority,
  setNewQuestionPriority,
  showAddQuestion,
  setShowAddQuestion,
  handleAddQuestion,
}: any) {
  const [expandedAnswers, setExpandedAnswers] = useState<Record<string, boolean>>({});
  const [answerInputs, setAnswerInputs] = useState<Record<string, string>>({});
  const [showAll, setShowAll] = useState(false);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [shareLoading, setShareLoading] = useState(false);

  const PAGE_SIZE = 5;

  // Sort unresolved by priority (1 = high) then creation order, and cap the
  // default view at 5 questions with a "show more" control.
  const sortedUnresolved = [...unresolvedClarifications].sort(
    (a: any, b: any) => (a.priority || 2) - (b.priority || 2)
  );
  const visibleUnresolved = showAll ? sortedUnresolved : sortedUnresolved.slice(0, PAGE_SIZE);

  const toggleExpanded = (id: string) => {
    setExpandedAnswers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleShare = async (regenerate = false) => {
    setShareLoading(true);
    const link = await onGenerateLink?.(regenerate);
    setShareLink(link || null);
    setShareLoading(false);
  };

  const handleRevoke = async () => {
    setShareLoading(true);
    try {
      await onRevokeLink?.();
      setShareLink(null);
    } finally {
      setShareLoading(false);
    }
  };

  const copyShare = async () => {
    if (shareLink) {
      await navigator.clipboard.writeText(shareLink);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-secondary-900">Clarification Questions</h2>
          <p className="text-sm text-secondary-600">
            {unresolvedClarifications.length} open · {resolvedClarifications.length} answered
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={onCopyAll} className="btn-secondary text-sm">
            <Copy className="w-4 h-4 mr-1.5" /> Copy questions
          </button>
          <button onClick={() => handleShare(false)} disabled={shareLoading} className="btn-primary text-sm">
            <Share2 className="w-4 h-4 mr-1.5" /> {shareLoading ? 'Creating...' : 'Share with client'}
          </button>
        </div>
      </div>

      {shareLink && (
        <div className="card p-4 bg-primary-50 border-primary-200">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-sm font-medium text-primary-900">Client portal link</span>
            <button onClick={() => setShareLink(null)} className="text-primary-600 hover:text-primary-800">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-primary-700 mb-2">
            Anyone with this link can answer the open questions - no account required.
          </p>
          <div className="flex gap-2">
            <input readOnly value={shareLink} className="flex-1 px-3 py-2 border border-primary-300 rounded-lg bg-white text-sm font-mono" />
            <button onClick={copyShare} className="btn-primary text-sm">
              <Copy className="w-4 h-4 mr-1.5" /> Copy
            </button>
          </div>
          <div className="flex flex-wrap gap-3 mt-3 text-xs">
            <button onClick={() => handleShare(true)} disabled={shareLoading} className="text-primary-700 hover:underline font-medium">
              Rotate link
            </button>
            <button onClick={handleRevoke} disabled={shareLoading} className="text-red-600 hover:underline font-medium">
              Revoke link
            </button>
            <span className="text-primary-700/80">Links expire automatically after 30 days.</span>
          </div>
        </div>
      )}

      <div className="card p-6">
        <h3 className="text-base font-semibold text-secondary-900 mb-4">Add your own question</h3>
        {showAddQuestion ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddQuestion();
            }}
            className="space-y-4"
          >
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
              <div>
                <label className="label">Priority</label>
                <select
                  value={newQuestionPriority}
                  onChange={(e) => setNewQuestionPriority(Number(e.target.value) as 1 | 2 | 3)}
                  className="input"
                >
                  <option value={1}>High (1)</option>
                  <option value={2}>Medium (2)</option>
                  <option value={3}>Low (3)</option>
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

      {unresolvedClarifications.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-secondary-900 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-yellow-600" />
            Open Questions ({unresolvedClarifications.length})
          </h3>
          {visibleUnresolved.map((clarification: any) => (
            <ClarificationCard
              key={clarification.id}
              clarification={clarification}
              onAnswer={onAnswer}
              expanded={Boolean(expandedAnswers[clarification.id])}
              onToggleExpanded={() => toggleExpanded(clarification.id)}
              answerInput={answerInputs[clarification.id] || ''}
              onAnswerInputChange={(val: string) =>
                setAnswerInputs((prev) => ({ ...prev, [clarification.id]: val }))
              }
            />
          ))}
          {sortedUnresolved.length > PAGE_SIZE && (
            <button onClick={() => setShowAll((v) => !v)} className="text-sm text-primary-600 hover:underline">
              {showAll ? 'Show fewer questions' : `Show all ${sortedUnresolved.length} questions`}
            </button>
          )}
        </div>
      )}

      {resolvedClarifications.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-secondary-900 flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-green-600" />
            Answered Questions ({resolvedClarifications.length})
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
          <p className="text-secondary-600 mb-6">
            Run analysis to generate suggested questions, or add your own. Suggested questions become a single
            shared list you can send to the client.
          </p>
          {!analysis && (
            <button onClick={onAnalyze} className="btn-primary mb-3">
              <Sparkles className="w-4 h-4 mr-2" /> Analyze Project
            </button>
          )}
          <button onClick={() => setShowAddQuestion(true)} className="btn-outline">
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
  answerInput = '',
  onAnswerInputChange,
  isResolved,
}: any) {
  const { label, color } = getPriorityLabel(clarification.priority);
  const [usedSuggestion, setUsedSuggestion] = useState(false);

  return (
    <div className="card p-6">
      <div className="flex items-start gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <span className={cn('badge', color)}>{label} Priority</span>
            <span className="badge badge-secondary">{clarification.category}</span>
            <span className="text-xs text-secondary-400">{clarification.source === 'user' ? 'Your question' : 'AI suggested'}</span>
            {clarification.context && (
              <span className="text-xs text-secondary-500">{clarification.context}</span>
            )}
          </div>
          <p className="text-secondary-900 font-medium">{clarification.question}</p>

          {expanded && !isResolved && (
            <div className="mt-4 space-y-3">
              {clarification.ai_suggested_answer && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800 flex items-center justify-between gap-2">
                  <span>Suggested: {clarification.ai_suggested_answer}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onAnswerInputChange?.(clarification.ai_suggested_answer);
                      setUsedSuggestion(true);
                    }}
                    className="text-blue-700 font-medium underline flex-shrink-0"
                  >
                    Use suggestion
                  </button>
                </div>
              )}
              <textarea
                value={answerInput}
                onChange={(e) => onAnswerInputChange?.(e.target.value)}
                rows={3}
                className="input"
                placeholder="Enter your answer..."
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onAnswer(clarification, answerInput, usedSuggestion ? 'ai_suggestion' : 'client')}
                  disabled={!answerInput.trim()}
                  className="btn-primary"
                >
                  Submit Answer
                </button>
                <button type="button" onClick={onToggleExpanded} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </div>
          )}

          {isResolved && (
            <div className="mt-4 p-4 bg-green-50 rounded-lg">
              <div className="flex items-center gap-2 text-sm text-green-800 mb-2 flex-wrap">
                <CheckCircle className="w-4 h-4" />
                {clarification.answered_by === 'ai_suggestion' ? (
                  <span className="badge bg-blue-100 text-blue-800">AI suggested · confirmed by client</span>
                ) : (
                  <span>Answered by {clarification.answered_by || 'client'}</span>
                )}
                {clarification.answered_at ? ` on ${formatDate(clarification.answered_at)}` : ''}
              </div>
              <p className="text-green-700">{clarification.answer}</p>
            </div>
          )}

          {!expanded && !isResolved && (
            <button
              type="button"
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

function AnalysisTab({ analysis }: { analysis: any }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Confidence" value={`${Math.round(analysis.confidence * 100)}%`} icon={CheckCircle} color={analysis.confidence > 0.7 ? 'green' : 'yellow'} />
        <StatCard title="Project Type" value={analysis.project_type} icon={Package} color="blue" />
        <StatCard title="Complexity" value={analysis.estimated_complexity} icon={AlertTriangle} color={analysis.estimated_complexity === 'high' ? 'red' : 'yellow'} />
      </div>

      {analysis.detected_sections.length > 0 && (
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-secondary-900 mb-4">Detected Sections</h3>
          <div className="space-y-4">
            {analysis.detected_sections.map((section: BriefSection, i: number) => (
              <div key={i} className="border border-secondary-200 rounded-lg p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium text-secondary-900">{section.title}</h4>
                      {section.status && (
                        <span
                          className={cn(
                            'badge',
                            section.status === 'confirmed'
                              ? 'badge-success'
                              : section.status === 'unclear'
                              ? 'badge-warning'
                              : 'badge-danger'
                          )}
                        >
                          {section.status}
                        </span>
                      )}
                    </div>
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
                    ? section.content.map((c: any) => (typeof c === 'object' ? c.name || JSON.stringify(c) : c)).join(', ')
                    : typeof section.content === 'object' && section.content !== null
                    ? JSON.stringify(section.content)
                    : section.content}
                </div>
                {section.source_quote && (
                  <p className="mt-2 text-xs text-secondary-500 italic">Source: "{section.source_quote}"</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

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
                {item.suggested_questions?.length > 0 && (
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

      {(analysis.estimated_timeline || analysis.estimated_budget_range) && (
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-secondary-900 mb-4">Timeline & Budget</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {analysis.estimated_timeline && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm font-medium text-blue-800">Timeline</p>
                <p className="text-blue-900 mt-1">{analysis.estimated_timeline}</p>
              </div>
            )}
            {analysis.estimated_budget_range && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm font-medium text-green-800">Budget Range</p>
                <p className="text-green-900 mt-1">{analysis.estimated_budget_range}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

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

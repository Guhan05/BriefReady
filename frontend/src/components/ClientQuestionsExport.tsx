import { useState } from 'react';
import { 
  Copy, Mail, Download, CheckCircle, AlertCircle, HelpCircle,
  ChevronDown, ChevronUp, X, Send,
  FileText, ClipboardList, Share2
} from 'lucide-react';
import { cn } from '../lib/utils';
import type { BriefAnalysis, SuggestedQuestion } from '../types';

interface ClientQuestionsExportProps {
  analysis: BriefAnalysis | null;
  projectTitle: string;
  projectId: string;
  onCopyAll: () => void;
  onEmailClient: (questions: SuggestedQuestion[]) => void;
  onGenerateLink: () => Promise<string | null>;
}

const categoryColors: Record<string, string> = {
  scope: 'bg-blue-100 text-blue-800',
  timeline: 'bg-green-100 text-green-800',
  budget: 'bg-yellow-100 text-yellow-800',
  technical: 'bg-purple-100 text-purple-800',
  design: 'bg-pink-100 text-pink-800',
  content: 'bg-orange-100 text-orange-800',
  compliance: 'bg-red-100 text-red-800',
  stakeholders: 'bg-indigo-100 text-indigo-800',
};

const priorityConfig = {
  1: { label: 'High', color: 'bg-red-100 text-red-800', icon: AlertCircle },
  2: { label: 'Medium', color: 'bg-yellow-100 text-yellow-800', icon: HelpCircle },
  3: { label: 'Low', color: 'bg-green-100 text-green-800', icon: CheckCircle },
};

function PriorityBadge({ priority }: { priority: 1 | 2 | 3 }) {
  const config = priorityConfig[priority];
  const Icon = config.icon;
  return (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium', config.color)}>
      <Icon className="w-3 h-3" />
      {config.label}
    </span>
  );
}

function CategoryTag({ category }: { category: string }) {
  const color = categoryColors[category] || 'bg-secondary-100 text-secondary-800';
  return (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium', color)}>
      {category.charAt(0).toUpperCase() + category.slice(1)}
    </span>
  );
}

function QuestionCard({ 
  question, 
  index,
  expanded,
  onToggle,
  onCopy,
  copied,
  showAnswer = false
}: { 
  question: SuggestedQuestion; 
  index: number;
  expanded: boolean;
  onToggle: () => void;
  onCopy: () => void;
  copied: boolean;
  showAnswer?: boolean;
}) {
  return (
    <div className="card overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full p-4 flex items-start justify-between gap-4 text-left hover:bg-secondary-50 transition-colors"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-sm font-medium text-secondary-500">#{index + 1}</span>
            <CategoryTag category={question.category} />
            <PriorityBadge priority={question.priority} />
          </div>
          <p className="font-medium text-secondary-900 mb-2">{question.question}</p>
          {question.context && (
            <p className="text-sm text-secondary-600 mb-2">
              <span className="font-medium">Context:</span> {question.context}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={onCopy}
            className={cn('p-2 rounded-lg transition-colors', copied ? 'bg-green-100 text-green-600' : 'text-secondary-400 hover:text-secondary-600 hover:bg-secondary-100')}
            title={copied ? 'Copied!' : 'Copy question'}
          >
            {copied ? <CheckCircle className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
          </button>
          <button
            onClick={onToggle}
            className="p-2 text-secondary-400 hover:text-secondary-600 hover:bg-secondary-100 rounded-lg"
          >
            {expanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </button>
        </div>
      </button>
      
      {expanded && (
        <div className="px-4 pb-4 border-t border-secondary-200 bg-secondary-50 animate-slide-up">
          {question.ai_suggested_answer && (
            <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2 text-sm font-medium text-blue-800 mb-2">
                <HelpCircle className="w-4 h-4" />
                AI-Suggested Answer
              </div>
              <p className="text-blue-700 italic">{question.ai_suggested_answer}</p>
            </div>
          )}
          
          <div className="flex flex-wrap gap-2">
            <button onClick={onCopy} className="btn-secondary text-sm">
              <Copy className="w-4 h-4 mr-1.5" />
              Copy Question
            </button>
            {showAnswer && question.ai_suggested_answer && (
              <button className="btn-outline text-sm">
                <Copy className="w-4 h-4 mr-1.5" />
                Copy Answer
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ClientQuestionsExport({ 
  analysis, 
  projectTitle, 
  projectId: _projectId, 
  onCopyAll, 
  onEmailClient: _onEmailClient, 
  onGenerateLink 
}: ClientQuestionsExportProps) {
  const [expandedQuestions, setExpandedQuestions] = useState<Set<number>>(new Set());
  const [copiedIndexes, setCopiedIndexes] = useState<Set<number>>(new Set());
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareLink, setShareLink] = useState<string>('');
  const [emailTemplate, setEmailTemplate] = useState('');

  const questions = analysis?.suggested_questions || [];

  const toggleExpanded = (index: number) => {
    setExpandedQuestions(prev => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const handleCopy = async (index: number, question: SuggestedQuestion) => {
    const text = `Q${index + 1}: ${question.question}${question.context ? `\n\nContext: ${question.context}` : ''}`;
    await navigator.clipboard.writeText(text);
    setCopiedIndexes(prev => {
      const next = new Set(prev);
      next.add(index);
      return next;
    });
    setTimeout(() => {
      setCopiedIndexes(prev => {
        const next = new Set(prev);
        next.delete(index);
        return next;
      });
    }, 2000);
  };

  const handleCopyAll = async () => {
    const allText = questions.map((q, i) => 
      `Q${i + 1}: ${q.question}${q.context ? `\nContext: ${q.context}` : ''}`
    ).join('\n\n');
    await navigator.clipboard.writeText(allText);
    onCopyAll();
  };

  const handleEmailClient = () => {
    const template = generateEmailTemplate(projectTitle, questions);
    setEmailTemplate(template);
    setShowShareModal(true);
  };

  const handleGenerateLink = async () => {
    const link = await onGenerateLink();
    if (link) {
      setShareLink(link);
      setShowShareModal(true);
    }
  };

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
  };

  if (!analysis || questions.length === 0) {
    return (
      <div className="card p-8 text-center">
        <ClipboardList className="w-12 h-12 text-secondary-300 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-secondary-900 mb-2">No Questions Available</h3>
        <p className="text-secondary-600 mb-6">Run AI analysis to generate clarification questions.</p>
        <button onClick={onCopyAll} className="btn-primary">
          Run Analysis
        </button>
      </div>
    );
  }

  // Count by priority (for future use)
  // const priorityCounts = {
  //   1: questions.filter(q => q.priority === 1).length,
  //   2: questions.filter(q => q.priority === 2).length,
  //   3: questions.filter(q => q.priority === 3).length,
  // };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-4 bg-secondary-50 rounded-xl">
        <div>
          <h2 className="text-xl font-bold text-secondary-900">Client Clarification Questions</h2>
          <p className="text-secondary-600 text-sm">{projectTitle}</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          {/* Priority summary */}
          <div className="flex items-center gap-4 text-sm">
            <PriorityBadge priority={1} />
            <PriorityBadge priority={2} />
            <PriorityBadge priority={3} />
            <span className="text-secondary-500">= {questions.length} questions</span>
          </div>
          
          {/* Actions */}
          <div className="flex items-center gap-2">
            <button onClick={handleCopyAll} className="btn-secondary text-sm">
              <Copy className="w-4 h-4 mr-1.5" />
              Copy All
            </button>
            <button onClick={handleEmailClient} className="btn-outline text-sm">
              <Mail className="w-4 h-4 mr-1.5" />
              Email Client
            </button>
            <button onClick={handleGenerateLink} className="btn-primary text-sm">
              <Share2 className="w-4 h-4 mr-1.5" />
              Share Link
            </button>
          </div>
        </div>
      </div>

      {/* Questions List */}
      <div className="space-y-3">
        {questions.map((question, index) => (
          <QuestionCard
            key={question.id || index}
            question={question}
            index={index}
            expanded={expandedQuestions.has(index)}
            onToggle={() => toggleExpanded(index)}
            onCopy={() => handleCopy(index, question)}
            copied={copiedIndexes.has(index)}
            showAnswer={true}
          />
        ))}
      </div>

      {/* Export Options */}
      <div className="card p-6 bg-secondary-50 border-secondary-200">
        <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
          <Download className="w-5 h-5" />
          Export Options
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ExportButton
            format="markdown"
            label="Markdown"
            description="Copy as .md for docs/Notion"
            onClick={() => exportQuestions('markdown')}
          />
          <ExportButton
            format="csv"
            label="CSV"
            description="Import to Excel/Sheets"
            onClick={() => exportQuestions('csv')}
          />
          <ExportButton
            format="json"
            label="JSON"
            description="For developers/API"
            onClick={() => exportQuestions('json')}
          />
        </div>
      </div>

      {/* Share Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[80vh] overflow-y-auto animate-slide-up">
            <div className="p-6 border-b border-secondary-200 flex items-center justify-between">
              <h2 className="text-xl font-bold text-secondary-900">
                {shareLink ? 'Shareable Link' : 'Email Template'}
              </h2>
              <button onClick={() => setShowShareModal(false)} className="p-2 text-secondary-400 hover:text-secondary-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {shareLink ? (
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">
                    Copy this link to share with your client:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={shareLink}
                      readOnly
                      className="flex-1 px-4 py-3 border border-secondary-300 rounded-lg bg-secondary-50 font-mono text-sm"
                    />
                    <button 
                      onClick={() => copyToClipboard(shareLink)}
                      className="btn-primary"
                    >
                      <Copy className="w-4 h-4 mr-1.5" />
                      Copy Link
                    </button>
                  </div>
                  <p className="text-sm text-secondary-600">
                    This link opens a client-friendly portal where they can answer questions directly.
                  </p>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">
                    Copy this email to send to your client:
                  </label>
                  <textarea
                    value={emailTemplate}
                    readOnly
                    rows={15}
                    className="w-full px-4 py-3 border border-secondary-300 rounded-lg bg-secondary-50 font-mono text-sm resize-none"
                  />
                  <div className="flex gap-2">
                    <button 
                      onClick={() => copyToClipboard(emailTemplate)}
                      className="btn-primary"
                    >
                      <Copy className="w-4 h-4 mr-1.5" />
                      Copy Email
                    </button>
                    <button 
                      onClick={() => window.open(`mailto:?subject=Clarification Questions: ${projectTitle}&body=${encodeURIComponent(emailTemplate)}`)}
                      className="btn-outline"
                    >
                      <Send className="w-4 h-4 mr-1.5" />
                      Open in Mail
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div className="p-6 border-t border-secondary-200 flex justify-end">
              <button onClick={() => setShowShareModal(false)} className="btn-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ExportButton({ format: _format, label, description, onClick }: { 
  format: string; 
  label: string; 
  description: string; 
  onClick: () => void;
}) {
  return (
    <button onClick={onClick} className="card p-4 hover:shadow-md hover:border-primary-300 transition-all group">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-primary-100 rounded-xl group-hover:scale-110 transition-transform">
          <FileText className="w-6 h-6 text-primary-600" />
        </div>
        <div>
          <p className="font-semibold text-secondary-900">{label}</p>
          <p className="text-sm text-secondary-600">{description}</p>
        </div>
      </div>
    </button>
  );
}

function generateEmailTemplate(projectTitle: string, questions: any[]): string {
  const today = new Date().toLocaleDateString();
  const highPriority = questions.filter(q => q.priority === 1);
  const mediumPriority = questions.filter(q => q.priority === 2);
  const lowPriority = questions.filter(q => q.priority === 3);

  return `Subject: Clarification Questions: ${projectTitle}

Hi [Client Name],

Thanks for sharing the project details for "${projectTitle}". I've reviewed your request and have a few clarification questions to ensure we deliver exactly what you need.

I've organized these by priority. The high-priority items will most impact the project scope, timeline, and budget.

---

HIGH PRIORITY (Please answer first):
${highPriority.map((q, i) => `${i + 1}. ${q.question}${q.context ? `\n   Context: ${q.context}` : ''}`).join('\n\n')}

---

MEDIUM PRIORITY:
${mediumPriority.map((q, i) => `${highPriority.length + i + 1}. ${q.question}${q.context ? `\n   Context: ${q.context}` : ''}`).join('\n\n')}

---

LOW PRIORITY (Nice to have):
${lowPriority.map((q, i) => `${highPriority.length + mediumPriority.length + i + 1}. ${q.question}${q.context ? `\n   Context: ${q.context}` : ''}`).join('\n\n')}

---

You can reply directly to this email, or we can hop on a quick call to discuss. I'm aiming to finalize the project brief by [target date] so we can move forward with [next steps: proposal/timeline/quote].

Thanks!
[Your Name]
[Your Company]
[Your Contact Info]

---
Generated by BriefReady on ${today}
Project ID: ${projectTitle}
`;
}

function exportQuestions(format: string) {
  // This would be implemented to actually export
  console.log(`Exporting as ${format}`);
}
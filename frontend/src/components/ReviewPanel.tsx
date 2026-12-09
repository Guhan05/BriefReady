import React, { useState } from 'react';
import { 
  CheckCircle, AlertCircle, HelpCircle, 
  Copy, Download, Eye, ChevronRight,
} from 'lucide-react';
import { cn } from '../lib/utils';
import type { BriefAnalysis, BriefSection, Brief } from '../types';

interface ReviewPanelProps {
  sourceText: string;
  analysis: BriefAnalysis | null;
  brief: Brief | null;
  onCopyQuestions: () => void;
  onExportBrief: () => void;
}

const statusConfig = {
  confirmed: { 
    label: 'Confirmed', 
    icon: CheckCircle, 
    color: 'bg-green-100 text-green-800 border-green-200',
    bg: 'bg-green-50'
  },
  unclear: { 
    label: 'Unclear', 
    icon: AlertCircle, 
    color: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    bg: 'bg-yellow-50'
  },
  missing: { 
    label: 'Missing', 
    icon: HelpCircle, 
    color: 'bg-red-100 text-red-800 border-red-200',
    bg: 'bg-red-50'
  },
};

function StatusBadge({ status }: { status: 'confirmed' | 'unclear' | 'missing' }) {
  const config = statusConfig[status];
  const Icon = config.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border', config.color)}>
      <Icon className="w-3.5 h-3.5" />
      {config.label}
    </span>
  );
}

function Citation({ text }: { text: string }) {
  return (
    <details className="group">
      <summary className="cursor-pointer text-xs text-secondary-500 hover:text-secondary-700 flex items-center gap-1">
        <span>View citation</span>
        <ChevronRight className="w-3 h-3 transition-transform group-open:rotate-90" />
      </summary>
      <div className="mt-2 p-3 bg-secondary-50 rounded-lg text-sm text-secondary-700 border border-secondary-200">
        {text}
      </div>
    </details>
  );
}

function SectionCard({ 
  section, 
  status, 
  citation 
}: { 
  section: BriefSection; 
  status: 'confirmed' | 'unclear' | 'missing';
  citation?: string;
}) {
  const config = statusConfig[status];
  
  return (
    <div className={cn('p-4 rounded-xl border transition-all', config.bg, config.color.replace('text-', 'border-'))}>
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex-1">
          <h4 className="font-semibold text-secondary-900">{section.title}</h4>
          <div className="flex items-center gap-2 mt-2">
            <StatusBadge status={status} />
            <ConfidenceBar confidence={section.confidence} />
          </div>
        </div>
      </div>
      
      <div className="prose prose-sm max-w-none text-secondary-700 mb-3">
        {Array.isArray(section.content) ? (
          <ul className="list-disc list-inside space-y-1">
            {section.content.map((item, i) => (
              <li key={i}>{typeof item === 'object' ? JSON.stringify(item) : item}</li>
            ))}
          </ul>
        ) : typeof section.content === 'object' ? (
          <pre className="bg-secondary-100 p-2 rounded text-xs overflow-x-auto">{JSON.stringify(section.content, null, 2)}</pre>
        ) : (
          <p className="whitespace-pre-wrap">{section.content}</p>
        )}
      </div>
      
      {section.missing_fields.length > 0 && (
        <div className="mt-3 p-3 bg-secondary-50 rounded-lg">
          <p className="text-xs font-medium text-secondary-600 mb-2">Missing fields:</p>
          <div className="flex flex-wrap gap-1">
            {section.missing_fields.map((field, i) => (
              <span key={i} className="px-2 py-0.5 bg-secondary-200 text-secondary-700 rounded text-xs">
                {field}
              </span>
            ))}
          </div>
        </div>
      )}
      
      {citation && (
        <div className="mt-3">
          <Citation text={citation} />
        </div>
      )}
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

export function ReviewPanel({ sourceText, analysis, brief, onCopyQuestions, onExportBrief }: ReviewPanelProps) {
  const [viewMode, setViewMode] = useState<'split' | 'source' | 'analysis'>('split');
  const [showVagueTerms, setShowVagueTerms] = useState(true);

  if (!analysis) {
    return (
      <div className="card p-8 text-center">
        <div className="w-12 h-12 text-secondary-300 mx-auto mb-4 rounded-full bg-secondary-100 flex items-center justify-center">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </div>
        <h3 className="text-lg font-medium text-secondary-900 mb-2">No Analysis Available</h3>
        <p className="text-secondary-600 mb-6">Run AI analysis to see the review panel.</p>
        <button onClick={onCopyQuestions} className="btn-primary">
          Generate Analysis
        </button>
      </div>
    );
  }

  const enrichedSections = analysis.detected_sections.map(section => {
    let status: 'confirmed' | 'unclear' | 'missing' = 'confirmed';
    let citation = '';
    
    if (section.missing_fields.length > 0) {
      if (section.confidence < 0.4) {
        status = 'missing';
      } else if (section.confidence < 0.7) {
        status = 'unclear';
      }
    }
    
    const missingInfo = analysis.missing_information.find(m => 
      m.field.toLowerCase().includes(section.title.toLowerCase().replace(' ', '_'))
    );
    if (missingInfo) {
      citation = missingInfo.suggested_questions.join('; ');
    }
    
    return { ...section, status, citation };
  });

  const vagueTerms = [
    ...new Set(
      analysis.missing_information
        .filter(m => m.field.toLowerCase().includes('vague') || m.category === 'vague')
        .flatMap(m => m.suggested_questions)
    )
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-secondary-50 rounded-xl">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('split')}
            className={cn('px-3 py-1.5 rounded-lg text-sm font-medium transition-colors', viewMode === 'split' ? 'bg-primary-100 text-primary-700' : 'text-secondary-600 hover:bg-secondary-100')}
          >
            Split View
          </button>
          <button
            onClick={() => setViewMode('source')}
            className={cn('px-3 py-1.5 rounded-lg text-sm font-medium transition-colors', viewMode === 'source' ? 'bg-primary-100 text-primary-700' : 'text-secondary-600 hover:bg-secondary-100')}
          >
            Original Only
          </button>
          <button
            onClick={() => setViewMode('analysis')}
            className={cn('px-3 py-1.5 rounded-lg text-sm font-medium transition-colors', viewMode === 'analysis' ? 'bg-primary-100 text-primary-700' : 'text-secondary-600 hover:bg-secondary-100')}
          >
            Analysis Only
          </button>
        </div>
        
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-secondary-600">
            <input
              type="checkbox"
              checked={showVagueTerms}
              onChange={(e) => setShowVagueTerms(e.target.checked)}
              className="w-4 h-4 text-primary-600 border-secondary-300 rounded focus:ring-primary-500"
            />
            Highlight vague terms
          </label>
          
          <div className="flex items-center gap-2 border-l border-secondary-200 pl-4">
            <button onClick={onCopyQuestions} className="btn-secondary text-sm">
              <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" /></svg>
              Copy Questions
            </button>
            <button onClick={onExportBrief} className="btn-outline text-sm">
              <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
              Export Brief
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'split' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="card">
            <div className="p-4 border-b border-secondary-200 bg-secondary-50">
              <h3 className="font-semibold text-secondary-900 flex items-center gap-2">
                <svg className="w-5 h-5 text-secondary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                Original Request
              </h3>
            </div>
            <div className="p-6 max-h-[600px] overflow-y-auto">
              <pre className="whitespace-pre-wrap text-secondary-700 text-sm leading-relaxed">
                {sourceText}
              </pre>
            </div>
          </div>

          <div className="card">
            <div className="p-4 border-b border-secondary-200 bg-secondary-50">
              <h3 className="font-semibold text-secondary-900 flex items-center gap-2">
                <svg className="w-5 h-5 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                AI Analysis
              </h3>
            </div>
            <div className="p-4 max-h-[600px] overflow-y-auto space-y-4">
              {enrichedSections.map((section, i) => (
                <SectionCard 
                  key={i} 
                  section={section} 
                  status={section.status}
                  citation={section.citation}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {viewMode === 'source' && (
        <div className="card">
          <div className="p-4 border-b border-secondary-200 bg-secondary-50">
            <h3 className="font-semibold text-secondary-900">Original Request</h3>
          </div>
          <div className="p-6 max-h-[700px] overflow-y-auto">
            <pre className="whitespace-pre-wrap text-secondary-700 text-sm leading-relaxed">{sourceText}</pre>
          </div>
        </div>
      )}

      {viewMode === 'analysis' && (
        <div className="card">
          <div className="p-4 border-b border-secondary-200 bg-secondary-50">
            <h3 className="font-semibold text-secondary-900">AI Analysis</h3>
          </div>
          <div className="p-4 max-h-[700px] overflow-y-auto space-y-4">
            {enrichedSections.map((section, i) => (
              <SectionCard 
                key={i} 
                section={section} 
                status={section.status}
                citation={section.citation}
              />
            ))}
          </div>
        </div>
      )}

      {showVagueTerms && vagueTerms.length > 0 && (
        <div className="card p-6 bg-purple-50 border-purple-200">
          <h3 className="font-semibold text-purple-900 mb-4 flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
            Vague Terms Detected
          </h3>
          <p className="text-purple-700 mb-4 text-sm">
            These terms need clarification with the client. Click to copy a clarification question.
          </p>
          <div className="flex flex-wrap gap-2">
            {vagueTerms.map((term, i) => (
              <button
                key={i}
                onClick={() => navigator.clipboard.writeText(`Could you clarify what you mean by "${term}" in this context?`)}
                className="px-3 py-1.5 bg-white text-purple-800 border border-purple-200 rounded-full text-sm hover:bg-purple-50 transition-colors"
                title="Copy clarification question"
              >
                "{term}"
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard 
          title="Confirmed" 
          value={enrichedSections.filter(s => s.status === 'confirmed').length} 
          color="green" 
        />
        <StatCard 
          title="Unclear" 
          value={enrichedSections.filter(s => s.status === 'unclear').length} 
          color="yellow" 
        />
        <StatCard 
          title="Missing" 
          value={enrichedSections.filter(s => s.status === 'missing').length} 
          color="red" 
        />
        <StatCard 
          title="Avg Confidence" 
          value={`${Math.round(enrichedSections.reduce((a, b) => a + b.confidence, 0) / enrichedSections.length * 100)}%`} 
          color="blue" 
        />
      </div>
    </div>
  );
}

function StatCard({ title, value, color }: { title: string; value: string | number; color: string }) {
  const colors: Record<string, string> = {
    green: 'bg-green-50 text-green-600 border-green-200',
    yellow: 'bg-yellow-50 text-yellow-600 border-yellow-200',
    red: 'bg-red-50 text-red-600 border-red-200',
    blue: 'bg-blue-50 text-blue-600 border-blue-200',
  };
  
  return (
    <div className={cn('card p-4 text-center', colors[color])}>
      <p className="text-2xl font-bold text-secondary-900">{value}</p>
      <p className="text-xs font-medium text-secondary-600 mt-1">{title}</p>
    </div>
  );
}
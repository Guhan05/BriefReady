import React, { useState, useMemo } from 'react';
import {
  CheckCircle,
  AlertCircle,
  HelpCircle,
  Copy,
  Download,
  Eye,
  ChevronRight,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { cn } from '../lib/utils';
import type { BriefAnalysis, BriefSection, Brief, AmbiguityItem } from '../types';

interface ReviewPanelProps {
  sourceText: string;
  analysis: BriefAnalysis | null;
  brief: Brief | null;
  onAnalyze?: () => void;
  onCopyQuestions: () => void;
  onExportBrief: () => void;
}

const statusConfig = {
  confirmed: {
    label: 'Confirmed',
    icon: CheckCircle,
    color: 'bg-green-100 text-green-800 border-green-200',
    bg: 'bg-green-50/70',
  },
  unclear: {
    label: 'Unclear',
    icon: AlertCircle,
    color: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    bg: 'bg-yellow-50/70',
  },
  missing: {
    label: 'Missing',
    icon: HelpCircle,
    color: 'bg-red-100 text-red-800 border-red-200',
    bg: 'bg-red-50/70',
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
    <details className="group" open>
      <summary className="cursor-pointer text-xs text-secondary-600 hover:text-secondary-800 flex items-center gap-1 font-medium">
        <span>Source quote</span>
        <ChevronRight className="w-3 h-3 transition-transform group-open:rotate-90" />
      </summary>
      <blockquote className="mt-2 p-2.5 bg-white/80 rounded-lg text-xs text-secondary-700 border-l-2 border-primary-400 italic">
        "{text}"
      </blockquote>
    </details>
  );
}

function ConfidenceBar({ confidence }: { confidence: number }) {
  const clamped = Math.max(0, Math.min(1, confidence));
  const color = clamped > 0.7 ? 'bg-green-500' : clamped > 0.4 ? 'bg-yellow-500' : 'bg-red-500';
  return (
    <div className="flex items-center gap-2">
      <div className="w-24 h-2 bg-secondary-200 rounded-full overflow-hidden">
        <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${clamped * 100}%` }} />
      </div>
      <span className="text-xs text-secondary-500">{Math.round(clamped * 100)}%</span>
    </div>
  );
}

function HighlightedSourceText({ text, terms }: { text: string; terms: string[] }) {
  const parts = useMemo(() => {
    const cleanTerms = terms
      .map((t) => t.trim())
      .filter((t) => t.length >= 2)
      .sort((a, b) => b.length - a.length);

    if (!text || cleanTerms.length === 0) {
      return [{ text, highlighted: false }];
    }

    const escaped = cleanTerms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    // Use word boundaries to avoid partial word matches
    const regex = new RegExp(`\\b(${escaped.join('|')})\\b`, 'gi');
    const tokens = text.split(regex);
    const termSet = new Set(cleanTerms.map((t) => t.toLowerCase()));

    return tokens
      .filter((tok) => tok.length > 0)
      .map((tok) => ({
        text: tok,
        highlighted: termSet.has(tok.toLowerCase()),
      }));
  }, [text, terms]);

  return (
    <div className="whitespace-pre-wrap text-secondary-800 text-sm leading-relaxed font-sans">
      {parts.map((part, idx) =>
        part.highlighted ? (
          <mark
            key={idx}
            className="bg-amber-200 text-amber-950 px-1 py-0.5 rounded font-medium border border-amber-300"
            title="Flagged as vague or ambiguous"
          >
            {part.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part.text}</React.Fragment>
        )
      )}
    </div>
  );
}

function SectionCard({
  section,
  status,
  citation,
}: {
  section: BriefSection;
  status: 'confirmed' | 'unclear' | 'missing';
  citation?: string | null;
}) {
  const config = statusConfig[status];

  return (
    <div className={cn('p-4 rounded-xl border transition-all', config.bg, config.color.split(' ').find((c) => c.startsWith('border-')))}>
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="font-semibold text-secondary-900">{section.title}</h4>
            <span className="text-[11px] uppercase tracking-wide text-secondary-500">
              {section.source === 'rule_based' ? 'NLP Extracted' : 'AI Extracted'}
            </span>
          </div>
          <div className="flex items-center gap-3 mt-2">
            <StatusBadge status={status} />
            <ConfidenceBar confidence={section.confidence} />
          </div>
        </div>
      </div>

      <div className="text-sm text-secondary-700 mb-3">
        {Array.isArray(section.content) ? (
          section.content.length > 0 ? (
            <ul className="list-disc list-inside space-y-1">
              {section.content.map((item, i) => (
                <li key={i}>
                  {typeof item === 'object' && item !== null
                    ? item.name || item.description || JSON.stringify(item)
                    : String(item)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="italic text-secondary-500">&lt;To be confirmed&gt;</p>
          )
        ) : typeof section.content === 'object' && section.content !== null ? (
          <pre className="bg-white/70 p-2.5 rounded text-xs overflow-x-auto border border-secondary-200">
            {JSON.stringify(section.content, null, 2)}
          </pre>
        ) : (
          <p className="whitespace-pre-wrap">{section.content || '<To be confirmed>'}</p>
        )}
      </div>

      {section.missing_fields.length > 0 && (
        <div className="mt-3 p-2.5 bg-white/70 rounded-lg border border-secondary-200/70">
          <p className="text-xs font-medium text-secondary-600 mb-1.5">Missing / Unclear fields:</p>
          <div className="flex flex-wrap gap-1.5">
            {section.missing_fields.map((field, i) => (
              <span key={i} className="px-2 py-0.5 bg-secondary-100 text-secondary-700 rounded text-xs">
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

export function ReviewPanel({
  sourceText,
  analysis,
  onAnalyze,
  onCopyQuestions,
  onExportBrief,
}: ReviewPanelProps) {
  const [viewMode, setViewMode] = useState<'split' | 'source' | 'analysis'>('split');
  const [showVagueTerms, setShowVagueTerms] = useState(true);
  const [editedExplanations, setEditedExplanations] = useState<Record<number, string>>({});

  if (!analysis) {
    return (
      <div className="card p-8 text-center">
        <div className="w-12 h-12 text-secondary-400 mx-auto mb-4 rounded-full bg-secondary-100 flex items-center justify-center">
          <Info className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-medium text-secondary-900 mb-2">No Analysis Available</h3>
        <p className="text-secondary-600 mb-6">Run AI analysis to inspect the original brief side-by-side with extracted items.</p>
        {onAnalyze && (
          <button onClick={onAnalyze} className="btn-primary">
            Run Analysis
          </button>
        )}
      </div>
    );
  }

  const enrichedSections = analysis.detected_sections.map((section) => {
    let status: 'confirmed' | 'unclear' | 'missing' = section.status || 'confirmed';
    if (!section.status) {
      if (section.missing_fields.length > 0 && section.confidence < 0.4) {
        status = 'missing';
      } else if (section.missing_fields.length > 0 || section.confidence < 0.7) {
        status = 'unclear';
      }
    }

    const citation = section.source_quote || null;
    return { ...section, status, citation };
  });

  const ambiguities: AmbiguityItem[] = analysis.ambiguities || [];
  const vagueTerms: string[] = Array.from(
    new Set([
      ...(analysis.vague_terms || []),
      ...ambiguities.map((a) => a.term).filter(Boolean),
    ])
  );

  const avgConfidence =
    enrichedSections.length > 0
      ? Math.round((enrichedSections.reduce((a, b) => a + b.confidence, 0) / enrichedSections.length) * 100)
      : Math.round((analysis.confidence || 0) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-secondary-50 rounded-xl border border-secondary-200">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('split')}
            className={cn(
              'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
              viewMode === 'split' ? 'bg-primary-100 text-primary-700' : 'text-secondary-600 hover:bg-secondary-100'
            )}
          >
            Split View
          </button>
          <button
            onClick={() => setViewMode('source')}
            className={cn(
              'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
              viewMode === 'source' ? 'bg-primary-100 text-primary-700' : 'text-secondary-600 hover:bg-secondary-100'
            )}
          >
            Original Only
          </button>
          <button
            onClick={() => setViewMode('analysis')}
            className={cn(
              'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
              viewMode === 'analysis' ? 'bg-primary-100 text-primary-700' : 'text-secondary-600 hover:bg-secondary-100'
            )}
          >
            Analysis Only
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-secondary-700 cursor-pointer">
            <input
              type="checkbox"
              checked={showVagueTerms}
              onChange={(e) => setShowVagueTerms(e.target.checked)}
              className="w-4 h-4 text-primary-600 border-secondary-300 rounded focus:ring-primary-500"
            />
            Highlight vague terms ({vagueTerms.length})
          </label>

          <div className="flex items-center gap-2 border-l border-secondary-200 pl-4">
            <button onClick={onCopyQuestions} className="btn-secondary text-sm">
              <Copy className="w-4 h-4 mr-1.5" />
              Copy Questions
            </button>
            <button onClick={onExportBrief} className="btn-outline text-sm">
              <Download className="w-4 h-4 mr-1.5" />
              Export Brief
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'split' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="card">
            <div className="p-4 border-b border-secondary-200 bg-secondary-50 flex items-center justify-between">
              <h3 className="font-semibold text-secondary-900 flex items-center gap-2">
                <Eye className="w-5 h-5 text-secondary-500" />
                Original Request
              </h3>
              {showVagueTerms && vagueTerms.length > 0 && (
                <span className="text-xs text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                  {vagueTerms.length} ambiguous cue(s) highlighted
                </span>
              )}
            </div>
            <div className="p-6 max-h-[600px] overflow-y-auto">
              {sourceText ? (
                <HighlightedSourceText text={sourceText} terms={showVagueTerms ? vagueTerms : []} />
              ) : (
                <p className="text-sm text-secondary-500 italic">No source text provided.</p>
              )}
            </div>
          </div>

          <div className="card">
            <div className="p-4 border-b border-secondary-200 bg-secondary-50 flex items-center justify-between">
              <h3 className="font-semibold text-secondary-900 flex items-center gap-2">
                <Info className="w-5 h-5 text-primary-500" />
                Extracted Analysis
              </h3>
              <span className="text-xs text-secondary-500">
                {analysis.analysis_source === 'rule_based_fallback' ? 'Rule-Based NLP' : 'OpenAI LLM'}
              </span>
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
            <HighlightedSourceText text={sourceText} terms={showVagueTerms ? vagueTerms : []} />
          </div>
        </div>
      )}

      {viewMode === 'analysis' && (
        <div className="card">
          <div className="p-4 border-b border-secondary-200 bg-secondary-50">
            <h3 className="font-semibold text-secondary-900">Extracted Analysis</h3>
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

      {showVagueTerms && (ambiguities.length > 0 || vagueTerms.length > 0) && (
        <div className="card p-6 bg-amber-50/70 border-amber-200">
          <h3 className="font-semibold text-amber-950 mb-2 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            Flagged Ambiguities & Vague Terms
          </h3>
          <p className="text-amber-900/80 mb-4 text-sm">
            Review or refine the explanation for each flagged phrase, or copy a clarifying question for the client.
          </p>

          {ambiguities.length > 0 ? (
            <div className="space-y-3">
              {ambiguities.map((amb, idx) => (
                <div key={idx} className="p-4 bg-white rounded-lg border border-amber-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 bg-amber-100 text-amber-900 rounded-full text-xs font-semibold">
                        "{amb.term}"
                      </span>
                      <span className="text-xs text-secondary-500 uppercase">{amb.ambiguity_type.replace(/_/g, ' ')}</span>
                    </div>
                    {amb.suggested_question && (
                      <button
                        onClick={() => navigator.clipboard.writeText(amb.suggested_question!)}
                        className="text-xs text-primary-600 hover:text-primary-700 font-medium inline-flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copy Question
                      </button>
                    )}
                  </div>
                  {amb.source_quote && (
                    <p className="text-xs text-secondary-600 italic">In context: "{amb.source_quote}"</p>
                  )}
                  <input
                    type="text"
                    value={editedExplanations[idx] ?? amb.explanation}
                    onChange={(e) => setEditedExplanations((prev) => ({ ...prev, [idx]: e.target.value }))}
                    className="w-full px-3 py-1.5 text-sm border border-secondary-200 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    aria-label={`Explanation for ${amb.term}`}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {vagueTerms.map((term, i) => (
                <button
                  key={i}
                  onClick={() => navigator.clipboard.writeText(`Could you clarify what you mean by "${term}" in this context?`)}
                  className="px-3 py-1.5 bg-white text-amber-900 border border-amber-200 rounded-full text-sm hover:bg-amber-50 transition-colors"
                  title="Copy clarification question"
                >
                  "{term}"
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Confirmed" value={enrichedSections.filter((s) => s.status === 'confirmed').length} color="green" />
        <StatCard title="Unclear" value={enrichedSections.filter((s) => s.status === 'unclear').length} color="yellow" />
        <StatCard title="Missing" value={enrichedSections.filter((s) => s.status === 'missing').length} color="red" />
        <StatCard title="Avg Confidence" value={`${avgConfidence}%`} color="blue" />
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

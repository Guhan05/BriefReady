import { useState, useEffect, useRef } from 'react';
import {
  Edit,
  Save,
  X,
  CheckCircle,
  AlertCircle,
  HelpCircle,
  Download,
  ChevronDown,
  ChevronUp,
  Target,
  Flag,
  Package,
  ListTodo,
  Calendar,
  DollarSign,
  Users,
  Shield,
  Code,
  Palette,
  FileText,
  AlertTriangle,
  GripVertical,
} from 'lucide-react';
import { cn, getProjectTypeLabel } from '../lib/utils';
import type { Brief, BriefAnalysis } from '../types';

interface EditableBriefProps {
  brief: Brief | null;
  analysis: BriefAnalysis | null;
  projectType?: string;
  onSave: (brief: Brief) => Promise<void> | void;
  onChecklistChange?: (briefId: string, checklist: Record<string, string[]>) => Promise<void> | void;
  onExport: (format: 'pdf' | 'docx' | 'markdown' | 'json') => void;
  readOnly?: boolean;
}

const sectionConfig = [
  { key: 'executive_summary', label: 'Executive Summary', icon: Target, type: 'textarea' },
  { key: 'objectives', label: 'Objectives', icon: Flag, type: 'list' },
  { key: 'scope', label: 'Scope', icon: Package, type: 'scope' },
  { key: 'deliverables', label: 'Deliverables', icon: Package, type: 'deliverables' },
  { key: 'requirements', label: 'Requirements', icon: ListTodo, type: 'requirements' },
  { key: 'timeline', label: 'Timeline', icon: Calendar, type: 'timeline' },
  { key: 'budget_breakdown', label: 'Budget Breakdown', icon: DollarSign, type: 'budget' },
  { key: 'stakeholders', label: 'Stakeholders', icon: Users, type: 'stakeholders' },
  { key: 'assumptions', label: 'Assumptions', icon: HelpCircle, type: 'list' },
  { key: 'risks', label: 'Risks', icon: AlertTriangle, type: 'list' },
  { key: 'success_criteria', label: 'Success Criteria', icon: CheckCircle, type: 'list' },
  { key: 'technical_specifications', label: 'Technical Specifications', icon: Code, type: 'textarea' },
  { key: 'design_requirements', label: 'Design Requirements', icon: Palette, type: 'textarea' },
  { key: 'content_requirements', label: 'Content Requirements', icon: FileText, type: 'textarea' },
  { key: 'compliance_requirements', label: 'Compliance Requirements', icon: Shield, type: 'textarea' },
] as const;

const statusConfig = {
  confirmed: { label: 'Confirmed', color: 'bg-green-100 text-green-800', icon: CheckCircle },
  unclear: { label: 'Unclear', color: 'bg-yellow-100 text-yellow-800', icon: AlertCircle },
  tbc: { label: 'To be confirmed', color: 'bg-blue-100 text-blue-800', icon: HelpCircle },
  missing: { label: 'Missing', color: 'bg-red-100 text-red-800', icon: AlertCircle },
};

type StatusType = 'confirmed' | 'unclear' | 'tbc' | 'missing';

function StatusBadge({ status }: { status: StatusType }) {
  const config = statusConfig[status] || statusConfig.tbc;
  const Icon = config.icon;
  return (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium', config.color)}>
      <Icon className="w-3 h-3" />
      {config.label}
    </span>
  );
}

function formatSpecText(val: any): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object') {
    return Object.entries(val).map(([key, value]) => `${key}: ${value}`).join('\n');
  }
  return String(val);
}

function hasMeaningfulValue(value: any): boolean {
  if (!value) return false;
  if (typeof value === 'string') {
    const s = value.trim();
    return Boolean(s) && s !== '<To be confirmed>';
  }
  if (Array.isArray(value)) return value.some((v) => hasMeaningfulValue(v));
  if (typeof value === 'object') {
    if ('total' in value && 'items' in value) {
      return Boolean(value.total) || (Array.isArray(value.items) && value.items.length > 0);
    }
    return Object.values(value).some((v) => hasMeaningfulValue(v));
  }
  return Boolean(value);
}

function EditableTextarea({
  value,
  onChange,
  placeholder,
  readOnly,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  readOnly?: boolean;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      readOnly={readOnly}
      rows={4}
      className={cn(
        'w-full px-4 py-3 rounded-lg border border-secondary-300 bg-white text-secondary-900 placeholder-secondary-400',
        'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent',
        readOnly ? 'bg-secondary-50 cursor-default' : ''
      )}
    />
  );
}

function EditableList({
  items,
  onChange,
  placeholder,
  readOnly,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder?: string;
  readOnly?: boolean;
}) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');

  const handleAdd = () => {
    const next = [...items, ''];
    onChange(next);
    setEditValue('');
    setEditingIndex(items.length);
  };

  const handleRemove = (index: number) => {
    onChange(items.filter((_, i) => i !== index));
    if (editingIndex === index) setEditingIndex(null);
  };

  const handleSave = (index: number) => {
    const trimmed = editValue.trim();
    if (!trimmed) {
      handleRemove(index);
      return;
    }
    const newItems = [...items];
    newItems[index] = trimmed;
    onChange(newItems);
    setEditingIndex(null);
  };

  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-2">
          <GripVertical className="w-4 h-4 text-secondary-400 flex-shrink-0" />
          {editingIndex === index && !readOnly ? (
            <>
              <input
                type="text"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSave(index);
                  } else if (e.key === 'Escape') {
                    setEditingIndex(null);
                  }
                }}
                className="flex-1 px-3 py-2 border border-primary-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                autoFocus
              />
              <button type="button" onClick={() => handleSave(index)} className="px-2.5 py-1.5 text-green-700 bg-green-50 hover:bg-green-100 rounded text-sm">
                Save
              </button>
              <button type="button" onClick={() => setEditingIndex(null)} className="p-2 text-secondary-400 hover:text-secondary-600">
                <X className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <span className="flex-1 px-3 py-2 bg-secondary-50 rounded-lg text-secondary-900 text-sm">
                {item || '<To be confirmed>'}
              </span>
              {!readOnly && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditValue(item);
                      setEditingIndex(index);
                    }}
                    className="p-2 text-secondary-400 hover:text-secondary-600"
                    title="Edit"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => handleRemove(index)} className="p-2 text-red-400 hover:text-red-600" title="Remove">
                    <X className="w-4 h-4" />
                  </button>
                </>
              )}
            </>
          )}
        </div>
      ))}
      {!readOnly && items.length === 0 && (
        <button
          type="button"
          onClick={handleAdd}
          className="w-full py-3 border-2 border-dashed border-secondary-300 rounded-lg text-secondary-500 hover:border-primary-400 hover:text-primary-600 transition-colors text-sm"
        >
          + Add {placeholder}
        </button>
      )}
      {!readOnly && items.length > 0 && (
        <button type="button" onClick={handleAdd} className="w-full py-2 text-primary-600 hover:text-primary-700 text-sm font-medium">
          + Add another
        </button>
      )}
    </div>
  );
}

function ScopeEditor({
  scope,
  onChange,
  readOnly,
  status,
}: {
  scope: { in_scope: string[]; out_of_scope: string[] } | null;
  onChange: (scope: { in_scope: string[]; out_of_scope: string[] }) => void;
  readOnly?: boolean;
  status?: StatusType;
}) {
  const inScope = scope?.in_scope || [];
  const outOfScope = scope?.out_of_scope || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-secondary-900">In Scope</h4>
        <StatusBadge status={status || 'tbc'} />
      </div>
      <EditableList
        items={inScope}
        onChange={(items) => onChange({ ...(scope || { in_scope: [], out_of_scope: [] }), in_scope: items })}
        placeholder="in-scope item"
        readOnly={readOnly}
      />

      <div className="flex items-center justify-between mt-4 pt-4 border-t border-secondary-200">
        <h4 className="font-medium text-secondary-900">Out of Scope</h4>
        <StatusBadge status={status || 'tbc'} />
      </div>
      <EditableList
        items={outOfScope}
        onChange={(items) => onChange({ ...(scope || { in_scope: [], out_of_scope: [] }), out_of_scope: items })}
        placeholder="out-of-scope item"
        readOnly={readOnly}
      />
    </div>
  );
}

function DeliverableEditor({
  deliverables,
  onChange,
  readOnly,
  status,
}: {
  deliverables: any[] | null;
  onChange: (deliverables: any[]) => void;
  readOnly?: boolean;
  status?: StatusType;
}) {
  const items = deliverables || [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-secondary-900">Deliverables</h4>
        <StatusBadge status={status || 'tbc'} />
      </div>
      {items.map((item, index) => (
        <div key={index} className="p-4 border border-secondary-200 rounded-lg space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="font-medium text-secondary-900">Deliverable #{index + 1}</h5>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== index))}
                className="p-1 text-red-400 hover:text-red-600"
                title="Remove"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Name</label>
              <input
                value={item.name || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, name: e.target.value };
                  onChange(newItems);
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Format</label>
              <input
                value={item.format || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, format: e.target.value };
                  onChange(newItems);
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Description</label>
              <textarea
                value={item.description || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, description: e.target.value };
                  onChange(newItems);
                }}
                rows={2}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Due Date</label>
              <input
                type="text"
                value={item.due_date || ''}
                placeholder="YYYY-MM-DD or <To be confirmed>"
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, due_date: e.target.value };
                  onChange(newItems);
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Status</label>
              <select
                value={item.status || 'pending'}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, status: e.target.value };
                  onChange(newItems);
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                disabled={readOnly}
              >
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="review">Review</option>
                <option value="approved">Approved</option>
              </select>
            </div>
          </div>
        </div>
      ))}
      {!readOnly && (
        <button
          type="button"
          onClick={() => onChange([...items, { name: '', description: '', format: '', due_date: '', status: 'pending' }])}
          className="w-full py-2 text-primary-600 hover:text-primary-700 font-medium text-sm"
        >
          + Add Deliverable
        </button>
      )}
    </div>
  );
}

function RequirementsEditor({
  requirements,
  onChange,
  readOnly,
  status,
}: {
  requirements: { functional: string[]; non_functional: string[] } | null;
  onChange: (requirements: { functional: string[]; non_functional: string[] }) => void;
  readOnly?: boolean;
  status?: StatusType;
}) {
  const functional = requirements?.functional || [];
  const nonFunctional = requirements?.non_functional || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-secondary-900">Functional Requirements</h4>
        <StatusBadge status={status || 'tbc'} />
      </div>
      <EditableList
        items={functional}
        onChange={(items) => onChange({ ...(requirements || { functional: [], non_functional: [] }), functional: items })}
        placeholder="functional requirement"
        readOnly={readOnly}
      />

      <div className="flex items-center justify-between mt-4 pt-4 border-t border-secondary-200">
        <h4 className="font-medium text-secondary-900">Non-Functional Requirements</h4>
        <StatusBadge status={status || 'tbc'} />
      </div>
      <EditableList
        items={nonFunctional}
        onChange={(items) => onChange({ ...(requirements || { functional: [], non_functional: [] }), non_functional: items })}
        placeholder="non-functional requirement"
        readOnly={readOnly}
      />
    </div>
  );
}

function TimelineEditor({
  timeline,
  onChange,
  readOnly,
  status,
}: {
  timeline: any[] | null;
  onChange: (timeline: any[]) => void;
  readOnly?: boolean;
  status?: StatusType;
}) {
  const items = timeline || [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-secondary-900">Timeline Phases</h4>
        <StatusBadge status={status || 'tbc'} />
      </div>
      {items.map((item, index) => (
        <div key={index} className="p-4 border border-secondary-200 rounded-lg space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="font-medium text-secondary-900">Phase #{index + 1}</h5>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== index))}
                className="p-1 text-red-400 hover:text-red-600"
                title="Remove"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Phase Name</label>
              <input
                value={item.name || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, name: e.target.value };
                  onChange(newItems);
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Description</label>
              <input
                value={item.description || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, description: e.target.value };
                  onChange(newItems);
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Start Date</label>
              <input
                type="text"
                value={item.start_date || ''}
                placeholder="YYYY-MM-DD"
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, start_date: e.target.value };
                  onChange(newItems);
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">End Date</label>
              <input
                type="text"
                value={item.end_date || ''}
                placeholder="YYYY-MM-DD"
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, end_date: e.target.value };
                  onChange(newItems);
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
          </div>
        </div>
      ))}
      {!readOnly && (
        <button
          type="button"
          onClick={() => onChange([...items, { name: '', description: '', start_date: '', end_date: '', deliverables: [], status: 'pending' }])}
          className="w-full py-2 text-primary-600 hover:text-primary-700 font-medium text-sm"
        >
          + Add Phase
        </button>
      )}
    </div>
  );
}

function BudgetEditor({
  budget,
  onChange,
  readOnly,
  status,
}: {
  budget: any | null;
  onChange: (budget: any) => void;
  readOnly?: boolean;
  status?: StatusType;
}) {
  const items = budget?.items || [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-secondary-900">Budget Breakdown</h4>
        <StatusBadge status={status || 'tbc'} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-secondary-600 mb-1 block">Total Budget</label>
          <input
            type="number"
            value={budget?.total ?? ''}
            onChange={(e) => onChange({ ...(budget || { currency: 'USD', items: [] }), total: Number(e.target.value) })}
            className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            readOnly={readOnly}
            placeholder="e.g., 25000"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-secondary-600 mb-1 block">Currency</label>
          <input
            value={budget?.currency || 'USD'}
            onChange={(e) => onChange({ ...(budget || { total: 0, items: [] }), currency: e.target.value })}
            className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            readOnly={readOnly}
          />
        </div>
      </div>

      {items.map((item: any, index: number) => (
        <div key={index} className="p-4 border border-secondary-200 rounded-lg space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="font-medium text-secondary-900">Item #{index + 1}</h5>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onChange({ ...budget, items: items.filter((_: any, i: number) => i !== index) })}
                className="p-1 text-red-400 hover:text-red-600"
                title="Remove"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Category</label>
              <input
                value={item.category || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, category: e.target.value };
                  onChange({ ...budget, items: newItems });
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Description</label>
              <input
                value={item.description || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, description: e.target.value };
                  onChange({ ...budget, items: newItems });
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Amount</label>
              <input
                type="number"
                value={item.amount ?? ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, amount: Number(e.target.value) };
                  onChange({ ...budget, items: newItems });
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
          </div>
        </div>
      ))}
      {!readOnly && (
        <button
          type="button"
          onClick={() => onChange({ ...(budget || { total: 0, currency: 'USD' }), items: [...items, { category: '', description: '', amount: 0 }] })}
          className="w-full py-2 text-primary-600 hover:text-primary-700 font-medium text-sm"
        >
          + Add Line Item
        </button>
      )}
    </div>
  );
}

function StakeholderEditor({
  stakeholders,
  onChange,
  readOnly,
  status,
}: {
  stakeholders: any[] | null;
  onChange: (stakeholders: any[]) => void;
  readOnly?: boolean;
  status?: StatusType;
}) {
  const items = stakeholders || [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-secondary-900">Stakeholders</h4>
        <StatusBadge status={status || 'tbc'} />
      </div>
      {items.map((item, index) => (
        <div key={index} className="p-4 border border-secondary-200 rounded-lg space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="font-medium text-secondary-900">Stakeholder #{index + 1}</h5>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== index))}
                className="p-1 text-red-400 hover:text-red-600"
                title="Remove"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Name</label>
              <input
                value={item.name || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, name: e.target.value };
                  onChange(newItems);
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Role</label>
              <input
                value={item.role || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, role: e.target.value };
                  onChange(newItems);
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Email</label>
              <input
                type="email"
                value={item.email || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, email: e.target.value };
                  onChange(newItems);
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Responsibility</label>
              <input
                value={item.responsibility || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, responsibility: e.target.value };
                  onChange(newItems);
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
          </div>
        </div>
      ))}
      {!readOnly && (
        <button
          type="button"
          onClick={() => onChange([...items, { name: '', role: '', email: '', responsibility: '' }])}
          className="w-full py-2 text-primary-600 hover:text-primary-700 font-medium text-sm"
        >
          + Add Stakeholder
        </button>
      )}
    </div>
  );
}

export function EditableBrief({
  brief,
  analysis,
  projectType,
  onSave,
  onChecklistChange,
  onExport,
  readOnly = false,
}: EditableBriefProps) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftBrief, setDraftBrief] = useState<Brief | null>(brief);
  const [sectionStatuses, setSectionStatuses] = useState<Record<string, StatusType>>({});
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['executive_summary', 'deliverables', 'scope']));
  const [viewMode, setViewMode] = useState<'edit' | 'checklist' | 'draft'>('edit');
  const [checklist, setChecklist] = useState<Record<string, string[]>>({});
  const checklistTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (checklistTimer.current) window.clearTimeout(checklistTimer.current);
    };
  }, []);

  useEffect(() => {
    if (brief) {
      setDraftBrief(brief);
      setChecklist(brief.checklist || {});
      const statuses: Record<string, StatusType> = {};
      if (analysis?.detected_sections) {
        analysis.detected_sections.forEach((section) => {
          const key = section.title.toLowerCase().trim().replace(/\s+/g, '_');
          if (section.status) {
            statuses[key] = section.status;
          } else if (section.missing_fields.length > 0 && section.confidence < 0.4) {
            statuses[key] = 'missing';
          } else if (section.missing_fields.length > 0 || section.confidence < 0.7) {
            statuses[key] = 'unclear';
          } else {
            statuses[key] = 'confirmed';
          }
        });
      }
      if (brief.section_statuses) {
        Object.entries(brief.section_statuses).forEach(([rawKey, status]) => {
          const key = rawKey.toLowerCase().trim().replace(/\s+/g, '_');
          statuses[key] = status as StatusType;
        });
      }
      sectionConfig.forEach(({ key }) => {
        if (!statuses[key]) {
          statuses[key] = hasMeaningfulValue(brief[key as keyof Brief]) ? 'confirmed' : 'tbc';
        }
      });
      setSectionStatuses(statuses);
    }
  }, [brief, analysis]);

  const handleSave = async () => {
    if (!draftBrief) return;
    setSaving(true);
    try {
      await onSave({ ...draftBrief, updated_at: new Date().toISOString() });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const updateField = (key: string, value: any) => {
    setDraftBrief((prev) => (prev ? { ...prev, [key]: value } : null));
  };

  const handleChecklistToggle = (sectionKey: string, itemKey: string) => {
    if (!draftBrief || readOnly) return;
    const keys = new Set(checklist[sectionKey] || []);
    if (keys.has(itemKey)) keys.delete(itemKey);
    else keys.add(itemKey);
    const next = { ...checklist, [sectionKey]: Array.from(keys) };
    setChecklist(next);
    setDraftBrief((prev) => (prev ? { ...prev, checklist: next } : prev));

    // Debounce so ticking several items does not fire a request per click.
    if (checklistTimer.current) window.clearTimeout(checklistTimer.current);
    checklistTimer.current = window.setTimeout(() => {
      onChecklistChange?.(draftBrief.id, next);
    }, 600);
  };

  const toggleSection = (key: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAll = () => setExpandedSections(new Set(sectionConfig.map((s) => s.key)));
  const collapseAll = () => setExpandedSections(new Set());

  if (!draftBrief) {
    return (
      <div className="card p-8 text-center">
        <FileText className="w-12 h-12 text-secondary-300 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-secondary-900 mb-2">No Brief Available</h3>
        <p className="text-secondary-600">Run AI analysis to generate a structured brief draft.</p>
      </div>
    );
  }

  const progress = {
    confirmed: Object.values(sectionStatuses).filter((s) => s === 'confirmed').length,
    unclear: Object.values(sectionStatuses).filter((s) => s === 'unclear').length,
    missing: Object.values(sectionStatuses).filter((s) => s === 'missing').length,
    tbc: Object.values(sectionStatuses).filter((s) => s === 'tbc').length,
    total: sectionConfig.length,
  };
  const confirmedPct = Math.round((progress.confirmed / progress.total) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-4 bg-secondary-50 rounded-xl border border-secondary-200">
        <div>
          <h2 className="text-xl font-bold text-secondary-900">{draftBrief.title}</h2>
          <p className="text-secondary-600 text-sm">
            Version {draftBrief.version} • {projectType ? getProjectTypeLabel(projectType) : 'Project Brief'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 text-sm">
            <span className="text-secondary-600">Confirmed:</span>
            <div className="w-28 h-2 bg-secondary-200 rounded-full overflow-hidden">
              <div className="h-full bg-green-600 rounded-full transition-all" style={{ width: `${confirmedPct}%` }} />
            </div>
            <span className="font-medium">{confirmedPct}%</span>
          </div>

          <div className="flex items-center gap-1 bg-white rounded-lg p-1 border border-secondary-200">
            <button
              onClick={() => setViewMode('edit')}
              className={cn(
                'px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
                viewMode === 'edit' ? 'bg-primary-100 text-primary-700' : 'text-secondary-600 hover:bg-secondary-100'
              )}
            >
              Sections
            </button>
            <button
              onClick={() => setViewMode('draft')}
              className={cn(
                'px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
                viewMode === 'draft' ? 'bg-primary-100 text-primary-700' : 'text-secondary-600 hover:bg-secondary-100'
              )}
            >
              Draft Brief
            </button>
            <button
              onClick={() => setViewMode('checklist')}
              className={cn(
                'px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
                viewMode === 'checklist' ? 'bg-primary-100 text-primary-700' : 'text-secondary-600 hover:bg-secondary-100'
              )}
            >
              Checklist
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={() => onExport('markdown')} className="btn-secondary text-sm">
              <Download className="w-4 h-4 mr-1" />
              MD
            </button>
            <button onClick={() => onExport('pdf')} className="btn-secondary text-sm">
              <Download className="w-4 h-4 mr-1" />
              PDF
            </button>
            <button onClick={() => onExport('docx')} className="btn-secondary text-sm">
              <Download className="w-4 h-4 mr-1" />
              DOCX
            </button>
            {!readOnly && !editing && viewMode === 'edit' && (
              <button
                onClick={() => {
                  setEditing(true);
                  expandAll();
                }}
                className="btn-primary text-sm"
              >
                <Edit className="w-4 h-4 mr-1.5" />
                Edit Brief
              </button>
            )}
            {editing && (
              <div className="flex items-center gap-2">
                <button onClick={handleSave} disabled={saving} className="btn-primary text-sm">
                  <Save className="w-4 h-4 mr-1.5" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  onClick={() => {
                    setDraftBrief(brief);
                    setEditing(false);
                  }}
                  className="btn-secondary text-sm"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {viewMode === 'draft' ? (
        <DraftBriefPreview brief={draftBrief} sectionStatuses={sectionStatuses} />
      ) : (
        <>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={expandAll} className="text-xs text-primary-600 hover:underline">
              Expand all
            </button>
            <span className="text-secondary-300">|</span>
            <button type="button" onClick={collapseAll} className="text-xs text-secondary-600 hover:underline">
              Collapse all
            </button>
          </div>

          <div className="space-y-4">
            {sectionConfig.map((section) => {
              const key = section.key;
              const value = draftBrief[key as keyof Brief];
              const status = sectionStatuses[key] || 'tbc';
              const hasContent = hasMeaningfulValue(value);
              const isOpen = expandedSections.has(key);

              if (!hasContent && viewMode === 'checklist') return null;

              return (
                <div key={key} className={cn('card overflow-hidden', editing && 'border-primary-200')}>
                  <div
                    className={cn(
                      'p-4 border-b border-secondary-200 flex items-center justify-between cursor-pointer',
                      editing && 'bg-primary-50/40'
                    )}
                    onClick={() => toggleSection(key)}
                  >
                    <div className="flex items-center gap-3">
                      <section.icon className="w-5 h-5 text-primary-600" />
                      <h3 className="font-semibold text-secondary-900">{section.label}</h3>
                      <StatusBadge status={status} />
                      {!hasContent && (
                        <span className="text-xs font-mono text-secondary-500">&lt;To be confirmed&gt;</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      {!readOnly && editing && (
                        <select
                          value={status}
                          onChange={(e) => {
                            setSectionStatuses((prev) => ({ ...prev, [key]: e.target.value as StatusType }));
                          }}
                          className="px-2 py-1 text-xs border border-secondary-300 rounded focus:ring-2 focus:ring-primary-500"
                        >
                          <option value="confirmed">Confirmed</option>
                          <option value="unclear">Unclear</option>
                          <option value="missing">Missing</option>
                          <option value="tbc">To be confirmed</option>
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleSection(key)}
                        className="p-1 text-secondary-400 hover:text-secondary-600"
                      >
                        {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="p-4">
                      {viewMode === 'edit' && (
                        <SectionEditor
                          section={section}
                          value={value}
                          onChange={(val) => updateField(key, val)}
                          status={status}
                          readOnly={readOnly || !editing}
                        />
                      )}
                      {viewMode === 'checklist' && (
                        <ChecklistView
                          section={section}
                          value={value}
                          status={status}
                          readOnly={readOnly}
                          checkedKeys={checklist[key] || []}
                          onToggle={(itemKey) => handleChecklistToggle(key, itemKey)}
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="card p-6 bg-secondary-50">
        <h3 className="font-semibold text-secondary-900 mb-4">Brief Summary</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatItem label="Confirmed" value={progress.confirmed} color="green" />
          <StatItem label="Needs Clarification" value={progress.unclear} color="yellow" />
          <StatItem label="Missing" value={progress.missing} color="red" />
          <StatItem label="To Be Confirmed" value={progress.tbc} color="blue" />
        </div>
        {(progress.missing > 0 || progress.unclear > 0) && (
          <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-amber-900 text-sm">
              <strong>{progress.missing + progress.unclear} section(s) need client confirmation.</strong> Resolve the
              clarification questions or edit these sections directly before finalizing.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function DraftBriefPreview({
  brief,
  sectionStatuses,
}: {
  brief: Brief;
  sectionStatuses: Record<string, StatusType>;
}) {
  return (
    <div className="card p-6 sm:p-8 space-y-6 bg-white">
      <div className="border-b border-secondary-200 pb-4 flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="text-2xl font-bold text-secondary-900">{brief.title}</h3>
          <p className="text-sm text-secondary-500 mt-1">
            Synthesized draft brief — unresolved items remain explicitly marked as &lt;To be confirmed&gt;.
          </p>
        </div>
        <StatusBadge status={brief.is_final ? 'confirmed' : 'tbc'} />
      </div>

      {sectionConfig.map((sec) => {
        const val = brief[sec.key as keyof Brief];
        const status = sectionStatuses[sec.key] || 'tbc';
        const meaningful = hasMeaningfulValue(val);

        return (
          <div key={sec.key} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-secondary-900">{sec.label}</h4>
              <StatusBadge status={status} />
            </div>
            {!meaningful ? (
              <p className="text-sm font-mono text-amber-700 bg-amber-50 px-3 py-2 rounded border border-amber-200 inline-block">
                &lt;To be confirmed&gt;
              </p>
            ) : Array.isArray(val) ? (
              <ul className="list-disc list-inside text-sm text-secondary-700 space-y-1">
                {val.map((item: any, idx: number) => (
                  <li key={idx}>
                    {typeof item === 'object'
                      ? item.name
                        ? `${item.name}${item.description ? ` — ${item.description}` : ''}`
                        : item.description || item.category || item.format || JSON.stringify(item)
                      : String(item)}
                  </li>
                ))}
              </ul>
            ) : typeof val === 'object' ? (
              <div className="text-sm text-secondary-700 space-y-2">
                {Object.entries(val).map(([key, value]) => (
                  <div key={key}>
                    <span className="font-medium capitalize">{key.replace(/_/g, ' ')}: </span>
                    {Array.isArray(value) ? value.join(', ') : String(value)}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-secondary-700 whitespace-pre-wrap">{String(val)}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SectionEditor({
  section,
  value,
  onChange,
  status,
  readOnly,
}: {
  section: { key: string; label: string; icon: any; type: string };
  value: any;
  onChange: (val: any) => void;
  status: StatusType;
  readOnly: boolean;
}) {
  switch (section.type) {
    case 'textarea':
      return (
        <EditableTextarea
          value={formatSpecText(value)}
          onChange={onChange}
          placeholder={`Enter ${section.label.toLowerCase()}...`}
          readOnly={readOnly}
        />
      );
    case 'list':
      return (
        <EditableList
          items={Array.isArray(value) ? value : []}
          onChange={onChange}
          placeholder={section.label.toLowerCase()}
          readOnly={readOnly}
        />
      );
    case 'scope':
      return <ScopeEditor scope={value} onChange={onChange} readOnly={readOnly} status={status} />;
    case 'deliverables':
      return <DeliverableEditor deliverables={value} onChange={onChange} readOnly={readOnly} status={status} />;
    case 'requirements':
      return <RequirementsEditor requirements={value} onChange={onChange} readOnly={readOnly} status={status} />;
    case 'timeline':
      return <TimelineEditor timeline={value} onChange={onChange} readOnly={readOnly} status={status} />;
    case 'budget':
      return <BudgetEditor budget={value} onChange={onChange} readOnly={readOnly} status={status} />;
    case 'stakeholders':
      return <StakeholderEditor stakeholders={value} onChange={onChange} readOnly={readOnly} status={status} />;
    default:
      return (
        <EditableTextarea
          value={formatSpecText(value)}
          onChange={onChange}
          placeholder={`Enter ${section.label.toLowerCase()}...`}
          readOnly={readOnly}
        />
      );
  }
}

function ChecklistView({
  section,
  value,
  status,
  readOnly,
  checkedKeys,
  onToggle,
}: {
  section: (typeof sectionConfig)[number];
  value: any;
  status: StatusType;
  readOnly: boolean;
  checkedKeys: string[];
  onToggle: (itemKey: string) => void;
}) {
  // Ticks are persisted server-side on the latest brief (Brief.checklist), so
  // they follow the project across browsers/devices.
  const isChecked = (key: string) => checkedKeys.includes(key);

  const renderChecklist = () => {
    const type = section.type;
    if (!value) {
      return <div className="text-secondary-500 text-sm italic">&lt;To be confirmed&gt;</div>;
    }

    if (type === 'list') {
      const items = Array.isArray(value) ? value : [];
      return (
        <ul className="space-y-2">
          {items.map((item, i) => {
            const k = `list-${i}`;
            return (
              <li key={k} className="flex items-start gap-3 p-3 bg-secondary-50 rounded-lg">
                <input
                  type="checkbox"
                  checked={isChecked(k)}
                  onChange={() => onToggle(k)}
                  disabled={readOnly}
                  className="mt-1 w-4 h-4 text-primary-600 border-secondary-300 rounded focus:ring-primary-500"
                />
                <span className={cn('text-secondary-900 text-sm', isChecked(k) && 'line-through text-secondary-400')}>
                  {typeof item === 'object' ? (item.name || item.description || item.category || item.format || JSON.stringify(item)) : item}
                </span>
              </li>
            );
          })}
        </ul>
      );
    }

    if (type === 'deliverables') {
      const items = Array.isArray(value) ? value : [];
      return (
        <div className="space-y-3">
          {items.map((item, i) => {
            const k = `deliv-${i}`;
            return (
              <div key={k} className="p-4 border border-secondary-200 rounded-lg">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={isChecked(k)}
                    onChange={() => onToggle(k)}
                    disabled={readOnly}
                    className="mt-1 w-4 h-4 text-primary-600 rounded"
                  />
                  <div>
                    <p className={cn('font-medium text-secondary-900', isChecked(k) && 'line-through text-secondary-400')}>
                      {item.name || 'Unnamed'}
                    </p>
                    <p className="text-sm text-secondary-600">{item.description || ''}</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-secondary-500">
                      <span>Format: {item.format || '<To be confirmed>'}</span>
                      <span>Due: {item.due_date || '<To be confirmed>'}</span>
                    </div>
                    {item.source_quote && (
                      <p className="mt-2 text-xs text-secondary-400 italic">Source: "{item.source_quote}"</p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    if (type === 'requirements') {
      const req = value || { functional: [], non_functional: [] };
      return (
        <div className="space-y-4">
          {(['functional', 'non_functional'] as const).map((group) => (
            <div key={group}>
              <h5 className="font-medium text-secondary-900 mb-2 capitalize">{group.replace('_', '-')}</h5>
              <ul className="space-y-1">
                {(req[group] || []).map((item: string, i: number) => {
                  const k = `${group}-${i}`;
                  return (
                    <li key={k} className="flex items-center gap-2 p-2 bg-secondary-50 rounded">
                      <input
                        type="checkbox"
                        checked={isChecked(k)}
                        onChange={() => onToggle(k)}
                        disabled={readOnly}
                        className="w-4 h-4 text-primary-600 rounded"
                      />
                      <span className={cn('text-secondary-900 text-sm', isChecked(k) && 'line-through text-secondary-400')}>
                        {item}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      );
    }

    if (type === 'timeline') {
      const items = Array.isArray(value) ? value : [];
      return (
        <div className="space-y-3">
          {items.map((item, i) => {
            const k = `tl-${i}`;
            return (
              <div key={k} className="p-4 border border-secondary-200 rounded-lg flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={isChecked(k)}
                  onChange={() => onToggle(k)}
                  disabled={readOnly}
                  className="w-4 h-4 text-primary-600 rounded"
                />
                <div className="flex-1">
                  <p className="font-medium text-secondary-900">{item.name || 'Unnamed Phase'}</p>
                  <p className="text-sm text-secondary-600">
                    {item.description || ''} {item.end_date ? `• Target: ${item.end_date}` : ''}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className="bg-secondary-50 p-4 rounded-lg text-sm text-secondary-700">
        {typeof value === 'object' ? (
          <div className="space-y-2">
            {Object.entries(value).map(([key, val]) => (
              <div key={key}>
                <span className="font-medium capitalize">{key.replace(/_/g, ' ')}: </span>
                {Array.isArray(val) ? val.join(', ') : String(val)}
              </div>
            ))}
          </div>
        ) : value}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <StatusBadge status={status} />
        {(() => {
          const totalItems =
            section.type === 'requirements'
              ? (value?.functional?.length || 0) + (value?.non_functional?.length || 0)
              : Array.isArray(value)
              ? value.length
              : 0;
          if (!totalItems) return null;
          return (
            <span className="text-xs text-secondary-500">
              {checkedKeys.length}/{totalItems} done · saved to your account
            </span>
          );
        })()}
      </div>
      {renderChecklist()}
    </div>
  );
}

function StatItem({ label, value, color }: { label: string; value: string | number; color: string }) {
  const colors: Record<string, string> = {
    green: 'bg-green-50 text-green-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    red: 'bg-red-50 text-red-600',
    blue: 'bg-blue-50 text-blue-600',
  };
  return (
    <div className={cn('p-4 rounded-lg text-center', colors[color])}>
      <p className="text-2xl font-bold text-secondary-900">{value}</p>
      <p className="text-xs font-medium text-secondary-600 mt-1">{label}</p>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { 
  Edit, Save, X, CheckCircle, AlertCircle, HelpCircle,
  Download, ChevronDown, ChevronUp,
  Target, Flag, Package, ListTodo, Calendar, DollarSign,
  Users, Shield, Code, Palette, FileText, AlertTriangle,
  GripVertical
} from 'lucide-react';
import { cn } from '../lib/utils';
import type { Brief } from '../types';

interface EditableBriefProps {
  brief: Brief | null;
  analysis: any | null;
  onSave: (brief: Brief) => void;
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
];

const statusConfig = {
  confirmed: { label: 'Confirmed', color: 'bg-green-100 text-green-800', icon: CheckCircle },
  unclear: { label: 'Unclear', color: 'bg-yellow-100 text-yellow-800', icon: AlertCircle },
  tbc: { label: 'To be confirmed', color: 'bg-blue-100 text-blue-800', icon: HelpCircle },
  missing: { label: 'Missing', color: 'bg-red-100 text-red-800', icon: AlertCircle },
};

type StatusType = 'confirmed' | 'unclear' | 'tbc' | 'missing';

function StatusBadge({ status }: { status: StatusType }) {
  const config = statusConfig[status];
  const Icon = config.icon;
  return (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium', config.color)}>
      <Icon className="w-3 h-3" />
      {config.label}
    </span>
  );
}

function EditableTextarea({ value, onChange, placeholder, readOnly }: { 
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
        'w-full px-4 py-3 rounded-lg border bg-white text-secondary-900 placeholder-secondary-400',
        'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent',
        readOnly ? 'bg-secondary-50 cursor-not-allowed' : ''
      )}
    />
  );
}

function EditableList({ 
  items, 
  onChange, 
  placeholder, 
  readOnly,
  itemPlaceholder = 'Item'
}: { 
  items: string[]; 
  onChange: (items: string[]) => void; 
  placeholder?: string;
  readOnly?: boolean;
  itemPlaceholder?: string;
}) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');

  const handleAdd = () => {
    onChange([...items, '']);
    setEditingIndex(items.length);
  };

  const handleRemove = (index: number) => {
    onChange(items.filter((_, i) => i !== index));
  };

  const handleSave = (index: number) => {
    const newItems = [...items];
    newItems[index] = editValue;
    onChange(newItems);
    setEditingIndex(null);
  };

  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-2">
          <svg className="w-4 h-4 text-secondary-400 cursor-grab" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" /></svg>
          {editingIndex === index ? (
            <>
              <input
                type="text"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                className="flex-1 px-3 py-2 border border-primary-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                autoFocus
              />
              <button onClick={() => handleSave(index)} className="p-2 text-green-600 hover:bg-green-50 rounded">✓</button>
              <button onClick={() => setEditingIndex(null)} className="p-2 text-secondary-400 hover:text-secondary-600">✕</button>
            </>
          ) : (
            <>
              <span className="flex-1 px-3 py-2 bg-secondary-50 rounded-lg text-secondary-900">{item || '—'}</span>
              {!readOnly && (
                <>
                  <button onClick={() => { setEditValue(item); setEditingIndex(index); }} className="p-2 text-secondary-400 hover:text-secondary-600" title="Edit">✎</button>
                  <button onClick={() => handleRemove(index)} className="p-2 text-red-400 hover:text-red-600" title="Remove">✕</button>
                </>
              )}
            </>
          )}
        </div>
      ))}
      {!readOnly && items.length === 0 && (
        <button onClick={handleAdd} className="w-full py-3 border-2 border-dashed border-secondary-300 rounded-lg text-secondary-500 hover:border-primary-400 hover:text-primary-600 transition-colors">
          + Add {placeholder}
        </button>
      )}
      {!readOnly && items.length > 0 && (
        <button onClick={handleAdd} className="w-full py-2 text-primary-600 hover:text-primary-700 text-sm font-medium">
          + Add another
        </button>
      )}
    </div>
  );
}

function ScopeEditor({ scope, onChange, readOnly, status, onStatusChange }: { 
  scope: { in_scope: string[]; out_of_scope: string[] } | null; 
  onChange: (scope: { in_scope: string[]; out_of_scope: string[] }) => void;
  readOnly?: boolean;
  status?: StatusType;
  onStatusChange?: (status: StatusType) => void;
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
        placeholder="In-scope item"
        readOnly={readOnly}
      />
      
      <div className="flex items-center justify-between mt-4 pt-4 border-t border-secondary-200">
        <h4 className="font-medium text-secondary-900">Out of Scope</h4>
        <StatusBadge status={status || 'tbc'} />
      </div>
      <EditableList 
        items={outOfScope} 
        onChange={(items) => onChange({ ...(scope || { in_scope: [], out_of_scope: [] }), out_of_scope: items })} 
        placeholder="Out-of-scope item"
        readOnly={readOnly}
      />
    </div>
  );
}

function DeliverableEditor({ deliverables, onChange, readOnly, status, onStatusChange }: { 
  deliverables: any[] | null; 
  onChange: (deliverables: any[]) => void;
  readOnly?: boolean;
  status?: StatusType;
  onStatusChange?: (status: StatusType) => void;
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
              <button onClick={() => onChange(items.filter((_, i) => i !== index))} className="p-1 text-red-400 hover:text-red-600" title="Remove">✕</button>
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
                type="date"
                value={item.due_date || ''}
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
        <button onClick={() => onChange([...items, { name: '', description: '', format: '', due_date: '', status: 'pending' }])} className="w-full py-2 text-primary-600 hover:text-primary-700 font-medium">
          + Add Deliverable
        </button>
      )}
    </div>
  );
}

function RequirementsEditor({ requirements, onChange, readOnly, status, onStatusChange }: { 
  requirements: { functional: string[]; non_functional: string[] } | null; 
  onChange: (requirements: { functional: string[]; non_functional: string[] }) => void;
  readOnly?: boolean;
  status?: StatusType;
  onStatusChange?: (status: StatusType) => void;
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
        placeholder="Functional requirement"
        readOnly={readOnly}
      />
      
      <div className="flex items-center justify-between mt-4 pt-4 border-t border-secondary-200">
        <h4 className="font-medium text-secondary-900">Non-Functional Requirements</h4>
        <StatusBadge status={status || 'tbc'} />
      </div>
      <EditableList 
        items={nonFunctional} 
        onChange={(items) => onChange({ ...(requirements || { functional: [], non_functional: [] }), non_functional: items })} 
        placeholder="Non-functional requirement"
        readOnly={readOnly}
      />
    </div>
  );
}

function TimelineEditor({ timeline, onChange, readOnly, status, onStatusChange }: { 
  timeline: any[] | null; 
  onChange: (timeline: any[]) => void;
  readOnly?: boolean;
  status?: StatusType;
  onStatusChange?: (status: StatusType) => void;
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
              <button onClick={() => onChange(items.filter((_, i) => i !== index))} className="p-1 text-red-400 hover:text-red-600" title="Remove">✕</button>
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
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Start Date</label>
              <input
                type="date"
                value={item.start_date || ''}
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
                type="date"
                value={item.end_date || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, end_date: e.target.value };
                  onChange(newItems);
                }}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Deliverables (comma-separated)</label>
              <input
                value={item.deliverables?.join(', ') || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, deliverables: e.target.value.split(',').map(d => d.trim()) };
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
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>
        </div>
      ))}
      {!readOnly && (
        <button onClick={() => onChange([...items, { name: '', start_date: '', end_date: '', deliverables: [], status: 'pending' }])} className="w-full py-2 text-primary-600 hover:text-primary-700 font-medium">
          + Add Phase
        </button>
      )}
    </div>
  );
}

function BudgetEditor({ budget, onChange, readOnly, status, onStatusChange }: { 
  budget: any | null; 
  onChange: (budget: any) => void;
  readOnly?: boolean;
  status?: StatusType;
  onStatusChange?: (status: StatusType) => void;
}) {
  const items = budget?.items || [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-secondary-900">Budget Breakdown</h4>
        <StatusBadge status={status || 'tbc'} />
      </div>
      <div>
        <label className="text-xs font-medium text-secondary-600 mb-1 block">Total Budget</label>
        <input
          type="number"
          value={budget?.total || ''}
          onChange={(e) => onChange({ ...budget, total: Number(e.target.value) })}
          className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          readOnly={readOnly}
          placeholder="e.g., 25000"
        />
      </div>
      <div>
        <label className="text-xs font-medium text-secondary-600 mb-1 block">Currency</label>
        <input
          value={budget?.currency || 'USD'}
          onChange={(e) => onChange({ ...budget, currency: e.target.value })}
          className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          readOnly={readOnly}
        />
      </div>
      <div className="flex items-center justify-between mt-4 pt-4 border-t border-secondary-200">
        <h4 className="font-medium text-secondary-900">Line Items</h4>
        <StatusBadge status={status || 'tbc'} />
      </div>
      {items.map((item, index) => (
        <div key={index} className="p-4 border border-secondary-200 rounded-lg space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="font-medium text-secondary-900">Item #{index + 1}</h5>
            {!readOnly && (
              <button onClick={() => onChange({ ...budget, items: items.filter((_, i) => i !== index) })} className="p-1 text-red-400 hover:text-red-600" title="Remove">✕</button>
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
                value={item.amount || ''}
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
        <button onClick={() => onChange({ ...budget, items: [...items, { category: '', description: '', amount: 0 }] })} className="w-full py-2 text-primary-600 hover:text-primary-700 font-medium">
          + Add Line Item
        </button>
      )}
    </div>
  );
}

function StakeholderEditor({ stakeholders, onChange, readOnly, status, onStatusChange }: { 
  stakeholders: any[] | null; 
  onChange: (stakeholders: any[]) => void;
  readOnly?: boolean;
  status?: StatusType;
  onStatusChange?: (status: StatusType) => void;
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
              <button onClick={() => onChange(items.filter((_, i) => i !== index))} className="p-1 text-red-400 hover:text-red-600" title="Remove">✕</button>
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
            <div className="md:col-span-2">
              <label className="text-xs font-medium text-secondary-600 mb-1 block">Responsibility</label>
              <textarea
                value={item.responsibility || ''}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = { ...item, responsibility: e.target.value };
                  onChange(newItems);
                }}
                rows={2}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                readOnly={readOnly}
              />
            </div>
          </div>
        </div>
      ))}
      {!readOnly && (
        <button onClick={() => onChange([...items, { name: '', role: '', email: '', responsibility: '' }])} className="w-full py-2 text-primary-600 hover:text-primary-700 font-medium">
          + Add Stakeholder
        </button>
      )}
    </div>
  );
}

function SimpleListEditor({ 
  items, 
  onChange, 
  placeholder, 
  readOnly,
  status,
  onStatusChange
}: { 
  items: string[] | null; 
  onChange: (items: string[]) => void; 
  placeholder: string;
  readOnly?: boolean;
  status?: StatusType;
  onStatusChange?: (status: StatusType) => void;
}) {
  const list = items || [];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-secondary-900">{placeholder}</h4>
        <StatusBadge status={status || 'tbc'} />
      </div>
      <EditableList 
        items={list} 
        onChange={onChange} 
        placeholder={placeholder}
        readOnly={readOnly}
      />
    </div>
  );
}

export function EditableBrief({ brief, analysis, onSave, onExport, readOnly = false }: EditableBriefProps) {
  const [editing, setEditing] = useState(false);
  const [draftBrief, setDraftBrief] = useState<Brief | null>(brief);
  const [sectionStatuses, setSectionStatuses] = useState<Record<string, StatusType>>({});
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'edit' | 'checklist'>('edit');

  useEffect(() => {
    if (brief) {
      setDraftBrief(brief);
      const statuses: Record<string, StatusType> = {};
      if (analysis?.detected_sections) {
        analysis.detected_sections.forEach((section: any) => {
          const key = section.title.toLowerCase().replace(' ', '_');
          if (section.missing_fields.length > 0 && section.confidence < 0.4) {
            statuses[key] = 'missing';
          } else if (section.missing_fields.length > 0 && section.confidence < 0.7) {
            statuses[key] = 'unclear';
          } else {
            statuses[key] = 'confirmed';
          }
        });
      }
      setSectionStatuses(statuses);
    }
  }, [brief, analysis]);

  const handleSave = () => {
    if (draftBrief) {
      onSave({ ...draftBrief, updated_at: new Date().toISOString() });
      setEditing(false);
    }
  };

  const updateField = (key: string, value: any) => {
    setDraftBrief(prev => prev ? { ...prev, [key]: value } : null);
  };

  const updateSectionStatus = (key: string, status: StatusType) => {
    setSectionStatuses(prev => ({ ...prev, [key]: status }));
  };

  if (!draftBrief) {
    return (
      <div className="card p-8 text-center">
        <svg className="w-12 h-12 text-secondary-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
        <h3 className="text-lg font-medium text-secondary-900 mb-2">No Brief Available</h3>
        <p className="text-secondary-600">Generate a brief first to start editing.</p>
      </div>
    );
  }

  const progress = {
    confirmed: Object.values(sectionStatuses).filter(s => s === 'confirmed').length,
    unclear: Object.values(sectionStatuses).filter(s => s === 'unclear').length,
    missing: Object.values(sectionStatuses).filter(s => s === 'missing').length,
    tbc: Object.values(sectionStatuses).filter(s => s === 'tbc').length,
    total: sectionConfig.length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-4 bg-secondary-50 rounded-xl">
        <div>
          <h2 className="text-xl font-bold text-secondary-900">{draftBrief.title}</h2>
          <p className="text-secondary-600 text-sm">Version {draftBrief.version} • General Project</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-4 text-sm">
            <span className="text-secondary-600">Progress:</span>
            <div className="w-32 h-2 bg-secondary-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-primary-600 rounded-full transition-all" 
                style={{ width: `${((progress.confirmed + progress.tbc) / progress.total) * 100}%` }}
              />
            </div>
            <span className="font-medium">{Math.round(((progress.confirmed + progress.tbc) / progress.total) * 100)}%</span>
          </div>
          
          <div className="flex items-center gap-1.5">
            <StatusBadge status="confirmed" />
            <StatusBadge status="unclear" />
            <StatusBadge status="missing" />
            <StatusBadge status="tbc" />
          </div>

          <div className="flex items-center gap-1 bg-white rounded-lg p-1 border border-secondary-200">
            <button 
              onClick={() => setViewMode('edit')}
              className={cn('px-3 py-1.5 rounded-md text-sm font-medium transition-colors', viewMode === 'edit' ? 'bg-primary-100 text-primary-700' : 'text-secondary-600 hover:bg-secondary-100')}
            >
              Edit
            </button>
            <button 
              onClick={() => setViewMode('checklist')}
              className={cn('px-3 py-1.5 rounded-md text-sm font-medium transition-colors', viewMode === 'checklist' ? 'bg-primary-100 text-primary-700' : 'text-secondary-600 hover:bg-secondary-100')}
            >
              Checklist
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={onExport.bind(null, 'markdown')} className="btn-secondary text-sm">
              <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
              MD
            </button>
            <button onClick={onExport.bind(null, 'pdf')} className="btn-secondary text-sm">
              <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
              PDF
            </button>
            <button onClick={onExport.bind(null, 'docx')} className="btn-secondary text-sm">
              <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
              DOCX
            </button>
            {!readOnly && !editing && (
              <button onClick={() => setEditing(true)} className="btn-primary">
                <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                Edit
              </button>
            )}
            {editing && (
              <div className="flex items-center gap-2">
                <button onClick={handleSave} className="btn-primary">
                  <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16a2 2 0 01-2 2H7a2 2 0 01-2-2V5z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 7v8m0 0l3-3m-3 3l-3-3m3 3H9" /></svg>
                  Save
                </button>
                <button onClick={() => { setDraftBrief(brief as Brief); setEditing(false); }} className="btn-secondary">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {sectionConfig.map((section) => {
          const key = section.key;
          const value = draftBrief[key as keyof typeof draftBrief];
          const status = sectionStatuses[key] || 'tbc';
          const hasContent = value && (
            Array.isArray(value) ? value.length > 0 : 
            typeof value === 'object' ? Object.keys(value).length > 0 :
            Boolean(value)
          );

          if (!hasContent && viewMode === 'checklist') return null;

          return (
            <div 
              key={key} 
              className={cn('card overflow-hidden', editing && 'border-primary-200 bg-primary-50')}
            >
              <div className={cn('p-4 border-b border-secondary-200 flex items-center justify-between', editing && 'bg-primary-50')}>
                <div className="flex items-center gap-3">
                  <section.icon className="w-5 h-5 text-primary-600" />
                  <h3 className="font-semibold text-secondary-900">{section.label}</h3>
                  <StatusBadge status={status} />
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setActiveSection(activeSection === key ? null : key)}
                    className="p-1 text-secondary-400 hover:text-secondary-600"
                  >
                    {activeSection === key ? <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7 7l7-7m0 0l-7 7" /></svg> : <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7m0 0l7-7m-7 7l-7-7" /></svg>}
                  </button>
                  {!readOnly && editing && (
                    <select
                      value={status}
                      onChange={(e) => {
                        setSectionStatuses(prev => ({ ...prev, [key]: e.target.value as StatusType }));
                      }}
                      className="px-2 py-1 text-xs border border-secondary-300 rounded focus:ring-2 focus:ring-primary-500"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="unclear">Unclear</option>
                      <option value="missing">Missing</option>
                      <option value="tbc">To be confirmed</option>
                    </select>
                  )}
                </div>
              </div>
              
              {activeSection === key && (
                <div className="p-4">
                  {viewMode === 'edit' && (
                    <SectionEditor
                      section={section}
                      value={value}
                      onChange={(val) => updateField(key, val)}
                      status={status}
                      onStatusChange={(s) => setSectionStatuses(prev => ({ ...prev, [key]: s }))}
                      readOnly={readOnly || !editing}
                    />
                  )}
                  {viewMode === 'checklist' && (
                    <ChecklistView 
                      section={section} 
                      value={value} 
                      status={status}
                      readOnly={readOnly}
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="card p-6 bg-secondary-50">
        <h3 className="font-semibold text-secondary-900 mb-4">Brief Summary</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatItem label="Sections Complete" value={`${progress.confirmed + progress.tbc}/${progress.total}`} color="blue" />
          <StatItem label="Confirmed" value={progress.confirmed} color="green" />
          <StatItem label="Needs Clarification" value={progress.unclear} color="yellow" />
          <StatItem label="Missing" value={progress.missing} color="red" />
        </div>
        {progress.missing > 0 && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-800 text-sm">
              <strong>{progress.missing} section(s) missing critical information.</strong> 
              Review the "Missing" sections above and add clarification questions.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function SectionEditor({ 
  section, 
  value, 
  onChange, 
  status, 
  onStatusChange,
  readOnly 
}: { 
  section: any; 
  value: any; 
  onChange: (val: any) => void; 
  status: StatusType;
  onStatusChange: (s: StatusType) => void;
  readOnly: boolean;
}) {
  const key = section.key;
  const type = section.type;

  switch (type) {
    case 'textarea':
      return (
        <EditableTextarea 
          value={value || ''} 
          onChange={onChange} 
          placeholder={`Enter ${section.label.toLowerCase()}...`}
          readOnly={readOnly}
        />
      );
    
    case 'list':
      return (
        <EditableList 
          items={value || []} 
          onChange={onChange} 
          placeholder={`Add ${section.label.toLowerCase()}`}
          readOnly={readOnly}
        />
      );
    
    case 'scope':
      return (
        <ScopeEditor 
          scope={value} 
          onChange={onChange} 
          readOnly={readOnly} 
          status={status}
          onStatusChange={onStatusChange}
        />
      );
    
    case 'deliverables':
      return (
        <DeliverableEditor 
          deliverables={value} 
          onChange={onChange} 
          readOnly={readOnly} 
          status={status}
          onStatusChange={onStatusChange}
        />
      );
    
    case 'requirements':
      return (
        <RequirementsEditor 
          requirements={value} 
          onChange={onChange} 
          readOnly={readOnly} 
          status={status}
          onStatusChange={onStatusChange}
        />
      );
    
    case 'timeline':
      return (
        <TimelineEditor 
          timeline={value} 
          onChange={onChange} 
          readOnly={readOnly} 
          status={status}
          onStatusChange={onStatusChange}
        />
      );
    
    case 'budget':
      return (
        <BudgetEditor 
          budget={value} 
          onChange={onChange} 
          readOnly={readOnly} 
          status={status}
          onStatusChange={onStatusChange}
        />
      );
    
    case 'stakeholders':
      return (
        <StakeholderEditor 
          stakeholders={value} 
          onChange={onChange} 
          readOnly={readOnly} 
          status={status}
          onStatusChange={onStatusChange}
        />
      );
    
    default:
      return (
        <EditableTextarea 
          value={typeof value === 'object' ? JSON.stringify(value, null, 2) : (value || '')} 
          onChange={(v) => onChange(v)} 
          placeholder={`Enter ${section.label.toLowerCase()}...`}
          readOnly={readOnly}
        />
      );
  }
}

function ChecklistView({ section, value, status, readOnly }: { 
  section: any; 
  value: any; 
  status: StatusType;
  readOnly: boolean;
}) {
  const [checkedItems, setCheckedItems] = useState<Set<number>>(new Set());
  
  const toggleItem = (index: number) => {
    setCheckedItems(prev => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const renderChecklist = () => {
    const type = section.type;

    if (!value) {
      return (
        <div className="text-secondary-500 text-sm italic">
          No content yet. Switch to Edit mode to add content.
        </div>
      );
    }

    if (type === 'list' || type === 'objectives' || type === 'assumptions' || type === 'risks' || type === 'success_criteria') {
      const items = Array.isArray(value) ? value : [];
      return (
        <ul className="space-y-2">
          {items.map((item, i) => (
            <li key={i} className="flex items-start gap-3 p-3 bg-secondary-50 rounded-lg">
              <input 
                type="checkbox" 
                checked={checkedItems.has(i)}
                onChange={() => toggleItem(i)}
                disabled={readOnly}
                className="mt-1 w-4 h-4 text-primary-600 border-secondary-300 rounded focus:ring-primary-500"
              />
              <span className="text-secondary-900">{typeof item === 'object' ? JSON.stringify(item) : item}</span>
            </li>
          ))}
        </ul>
      );
    }

    if (type === 'scope') {
      const scope = value || { in_scope: [], out_of_scope: [] };
      return (
        <div className="space-y-4">
          <div>
            <h5 className="font-medium text-secondary-900 mb-2">In Scope</h5>
            <ul className="space-y-1">
              {(scope.in_scope || []).map((item, i) => (
                <li key={i} className="flex items-center gap-2 p-2 bg-secondary-50 rounded">
                  <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  <span className="text-secondary-900">{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h5 className="font-medium text-secondary-900 mb-2">Out of Scope</h5>
            <ul className="space-y-1">
              {(scope.out_of_scope || []).map((item, i) => (
                <li key={i} className="flex items-center gap-2 p-2 bg-secondary-50 rounded">
                  <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  <span className="text-secondary-900">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      );
    }

    if (type === 'deliverables') {
      const items = value || [];
      return (
        <div className="space-y-3">
          {items.map((item, i) => (
            <div key={i} className="p-4 border border-secondary-200 rounded-lg">
              <div className="flex items-start gap-3">
                <input type="checkbox" className="mt-1 w-4 h-4 text-primary-600" />
                <div>
                  <p className="font-medium text-secondary-900">{item.name || 'Unnamed'}</p>
                  <p className="text-sm text-secondary-600">{item.description || ''}</p>
                  <div className="flex items-center gap-4 mt-2 text-xs text-secondary-500">
                    <span>Format: {item.format || '—'}</span>
                    <span>Due: {item.due_date || '—'}</span>
                    <span className={cn('px-2 py-0.5 rounded text-xs', 
                      item.status === 'approved' ? 'bg-green-100 text-green-800' :
                      item.status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                      item.status === 'review' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-secondary-100 text-secondary-800'
                    )}>{item.status || 'pending'}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (type === 'requirements') {
      const req = value || { functional: [], non_functional: [] };
      return (
        <div className="space-y-4">
          <div>
            <h5 className="font-medium text-secondary-900 mb-2">Functional</h5>
            <ul className="space-y-1">
              {(req.functional || []).map((item, i) => (
                <li key={i} className="flex items-center gap-2 p-2 bg-secondary-50 rounded">
                  <input type="checkbox" className="w-4 h-4 text-primary-600" />
                  <span className="text-secondary-900">{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h5 className="font-medium text-secondary-900 mb-2">Non-Functional</h5>
            <ul className="space-y-1">
              {(req.non_functional || []).map((item, i) => (
                <li key={i} className="flex items-center gap-2 p-2 bg-secondary-50 rounded">
                  <input type="checkbox" className="w-4 h-4 text-primary-600" />
                  <span className="text-secondary-900">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      );
    }

    if (type === 'timeline') {
      const items = value || [];
      return (
        <div className="space-y-3">
          {items.map((item, i) => (
            <div key={i} className="p-4 border border-secondary-200 rounded-lg">
              <div className="flex items-center gap-3">
                <input type="checkbox" className="w-4 h-4 text-primary-600" />
                <div className="flex-1">
                  <p className="font-medium text-secondary-900">{item.name || 'Unnamed Phase'}</p>
                  <p className="text-sm text-secondary-600">
                    {item.start_date} → {item.end_date} | {item.deliverables?.join(', ') || 'No deliverables'}
                  </p>
                </div>
                <span className={cn('px-2 py-0.5 rounded text-xs',
                  item.status === 'completed' ? 'bg-green-100 text-green-800' :
                  item.status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                  'bg-secondary-100 text-secondary-800'
                )}>{item.status || 'pending'}</span>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (type === 'budget') {
      const budget = value || { total: 0, currency: 'USD', items: [] };
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between p-4 bg-primary-50 rounded-lg">
            <span className="font-semibold text-secondary-900">Total Budget</span>
            <span className="text-2xl font-bold text-primary-600">{budget.currency || 'USD'} {budget.total?.toLocaleString() || '0'}</span>
          </div>
          <div className="space-y-2">
            {(budget.items || []).map((item, i) => (
              <div key={i} className="flex items-center justify-between p-3 bg-secondary-50 rounded-lg">
                <div>
                  <p className="font-medium text-secondary-900">{item.category || 'Uncategorized'}</p>
                  <p className="text-sm text-secondary-600">{item.description || ''}</p>
                </div>
                <span className="font-semibold text-secondary-900">{budget.currency || 'USD'} {item.amount?.toLocaleString() || '0'}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (type === 'stakeholders') {
      const items = value || [];
      return (
        <div className="space-y-3">
          {items.map((item, i) => (
            <div key={i} className="p-4 border border-secondary-200 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center">
                  <span className="text-primary-600 font-medium">{item.name?.charAt(0) || '?'}</span>
                </div>
                <div>
                  <p className="font-medium text-secondary-900">{item.name || 'Unnamed'}</p>
                  <p className="text-sm text-secondary-600">{item.role || ''} • {item.email || ''}</p>
                </div>
              </div>
              <p className="text-sm text-secondary-600 mt-2">{item.responsibility || ''}</p>
            </div>
          ))}
        </div>
      );
    }

    return (
      <pre className="whitespace-pre-wrap bg-secondary-50 p-4 rounded-lg text-sm text-secondary-700 overflow-x-auto">
        {typeof value === 'object' ? JSON.stringify(value, null, 2) : value}
      </pre>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <StatusBadge status={status} />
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
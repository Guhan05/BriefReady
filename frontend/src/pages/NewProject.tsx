import { useState } from 'react';
import type { ProjectCreate } from '../types';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Upload, FileText, X, ArrowLeft, AlertCircle } from 'lucide-react';
import { useProjects } from '../context/ProjectContext';
import { cn } from '../lib/utils';

const projectSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(500),
  description: z.string().optional(),
  project_type: z.enum(['software', 'design', 'marketing', 'content', 'construction', 'consulting', 'research', 'event', 'other']),
  client_name: z.string().optional(),
  client_email: z.string().email('Invalid email').optional().or(z.literal('')),
  budget_range: z.string().optional(),
  timeline: z.string().optional(),
  source_text: z.string().optional(),
});

type ProjectForm = z.infer<typeof projectSchema>;

const PROJECT_TYPES = [
  { value: 'software', label: 'Software Development', description: 'Web apps, mobile apps, APIs, backend systems' },
  { value: 'design', label: 'Design & Creative', description: 'UI/UX, branding, graphics, illustrations' },
  { value: 'marketing', label: 'Marketing', description: 'Campaigns, SEO, social media, advertising' },
  { value: 'content', label: 'Content Creation', description: 'Blog posts, videos, documentation, copywriting' },
  { value: 'construction', label: 'Construction', description: 'Building, renovation, infrastructure projects' },
  { value: 'consulting', label: 'Consulting', description: 'Strategy, advisory, professional services' },
  { value: 'research', label: 'Research', description: 'Market research, UX research, academic research' },
  { value: 'event', label: 'Event Planning', description: 'Conferences, workshops, corporate events' },
  { value: 'other', label: 'Other', description: 'Any other project type' },
];

export function NewProject() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [requestError, setRequestError] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [analyzeAfterCreate, setAnalyzeAfterCreate] = useState(true);
  const navigate = useNavigate();
  const { createProject } = useProjects();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProjectForm>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      project_type: 'other',
    },
  });

  const handleFileSelect = (file: File) => {
    const allowedTypes = ['.pdf', '.docx', '.txt', '.md'];
    const maxSize = 10 * 1024 * 1024; // 10MB
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();

    if (!allowedTypes.includes(ext)) {
      setFileError('File type not allowed. Please upload PDF, DOCX, TXT, or MD files.');
      return;
    }

    if (file.size > maxSize) {
      setFileError('File size exceeds 10MB limit.');
      return;
    }

    setFileError('');
    setSelectedFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    setFileError('');
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text');
    if (text && !watch('source_text')) {
      setValue('source_text', text);
    }
  };

  const onSubmit = async (data: ProjectForm) => {
    if (!data.source_text?.trim() && !selectedFile) {
      setRequestError('Please paste a project request or upload a document to analyze.');
      return;
    }
    setRequestError('');
    try {
      const project = await createProject(
        { ...(data as ProjectCreate), auto_analyze: analyzeAfterCreate },
        selectedFile || undefined
      );
      navigate(`/projects/${project.id}`);
    } catch (error) {
      console.error('Failed to create project:', error);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-secondary-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-secondary-600" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">New Project</h1>
          <p className="text-secondary-600">Turn a vague request into a clear, actionable brief</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Basic Info */}
        <div className="card p-6 space-y-6">
          <h2 className="text-lg font-semibold text-secondary-900">Basic Information</h2>
          
          <div>
            <label htmlFor="title" className="label">Project Title *</label>
            <input
              {...register('title')}
              id="title"
              className={cn('input', errors.title && 'input-error')}
              placeholder="e.g., E-commerce Website Redesign"
            />
            {errors.title && <p className="mt-1.5 text-sm text-red-600">{errors.title.message}</p>}
          </div>

          <div>
            <label htmlFor="project_type" className="label">Project Type *</label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {PROJECT_TYPES.map((type) => (
                <label
                  key={type.value}
                  className={cn(
                    'relative cursor-pointer p-4 rounded-lg border-2 transition-all text-left',
                    watch('project_type') === type.value
                      ? 'border-primary-500 bg-primary-50'
                      : 'border-secondary-200 hover:border-secondary-300'
                  )}
                >
                  <input
                    {...register('project_type')}
                    type="radio"
                    value={type.value}
                    className="sr-only"
                  />
                  <div className="font-medium text-secondary-900">{type.label}</div>
                  <div className="text-sm text-secondary-500 mt-1">{type.description}</div>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="client_name" className="label">Client Name</label>
              <input
                {...register('client_name')}
                id="client_name"
                className="input"
                placeholder="Acme Corporation"
              />
            </div>
            <div>
              <label htmlFor="client_email" className="label">Client Email</label>
              <input
                {...register('client_email')}
                id="client_email"
                type="email"
                className={cn('input', errors.client_email && 'input-error')}
                placeholder="client@acme.com"
              />
              {errors.client_email && <p className="mt-1.5 text-sm text-red-600">{errors.client_email.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="budget_range" className="label">Budget Range</label>
              <input
                {...register('budget_range')}
                id="budget_range"
                className="input"
                placeholder="$10,000 - $50,000"
              />
            </div>
            <div>
              <label htmlFor="timeline" className="label">Timeline</label>
              <input
                {...register('timeline')}
                id="timeline"
                className="input"
                placeholder="8-12 weeks"
              />
            </div>
          </div>
        </div>

        {/* Project Request */}
        <div className="card p-6 space-y-6">
          <h2 className="text-lg font-semibold text-secondary-900">Project Request</h2>
          <p className="text-secondary-600">
            Paste the client's vague request, upload a document, or write a description. 
            Our AI will analyze it and generate clarification questions.
          </p>

          {/* File Upload */}
          <div 
            className={cn(
              'border-2 border-dashed rounded-xl p-6 transition-colors',
              'border-secondary-300',
              isDragOver && 'border-primary-500 bg-primary-50'
            )}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <input
              type="file"
              id="file-upload"
              accept=".pdf,.docx,.txt,.md"
              onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
              className="hidden"
            />
            
            {selectedFile ? (
              <div className="flex items-center justify-between p-4 bg-white border border-secondary-200 rounded-lg">
                <div className="flex items-center gap-3">
                  <FileText className="w-8 h-8 text-primary-600" />
                  <div>
                    <p className="font-medium text-secondary-900">{selectedFile.name}</p>
                    <p className="text-sm text-secondary-500">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={removeFile}
                  className="p-2 text-secondary-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div className="text-center">
                <Upload className="w-10 h-10 text-secondary-300 mx-auto mb-3" />
                <p className="text-secondary-600 mb-2">Drag & drop a file or click to browse</p>
                <p className="text-sm text-secondary-400">PDF, DOCX, TXT, MD (max 10MB)</p>
                <button
                  type="button"
                  onClick={() => document.getElementById('file-upload')?.click()}
                  className="mt-4 btn-outline"
                >
                  Browse Files
                </button>
              </div>
            )}
          </div>

          {fileError && (
            <p className="text-sm text-red-600 flex items-center gap-1">
              <AlertCircle className="w-4 h-4" />
              {fileError}
            </p>
          )}

          {/* Text Area */}
          <div>
            <label htmlFor="source_text" className="label">Or paste/type the request here</label>
            <textarea
              {...register('source_text')}
              id="source_text"
              rows={8}
              className={cn('input', (errors.source_text || requestError) && 'input-error')}
              placeholder="Client says: 'We need a website that looks modern and works fast. Something like Apple but for our bakery. Budget is flexible. Need it soon.'"
              onPaste={handlePaste}
            />
            {errors.source_text && <p className="mt-1.5 text-sm text-red-600">{errors.source_text.message}</p>}
            {requestError && <p className="mt-1.5 text-sm text-red-600">{requestError}</p>}
          </div>

          {/* Description */}
          <div>
            <label htmlFor="description" className="label">Your Notes (Optional)</label>
            <textarea
              {...register('description')}
              id="description"
              rows={3}
              className="input"
              placeholder="Any additional context or notes for your team..."
            />
          </div>
        </div>

        {/* Options */}
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-secondary-900 mb-4">Options</h2>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={analyzeAfterCreate}
              onChange={(e) => setAnalyzeAfterCreate(e.target.checked)}
              className="w-4 h-4 text-primary-600 border-secondary-300 rounded focus:ring-primary-500"
            />
            <div>
              <p className="font-medium text-secondary-900">Auto-analyze after creation</p>
              <p className="text-sm text-secondary-500">Run AI analysis immediately to generate clarification questions</p>
            </div>
          </label>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Creating...' : 'Create Project'}
          </button>
        </div>
      </form>
    </div>
  );
}
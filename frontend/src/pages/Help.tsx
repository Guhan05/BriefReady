import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Search, Zap, MessageSquare, FileText, HelpCircle, 
  ArrowRight, Keyboard, Mail
} from 'lucide-react';
import { cn } from '../lib/utils';

const faqs = [
  {
    question: "What is BriefReady?",
    answer: "BriefReady is a platform that helps agencies and freelancers transform vague client requests into clear, structured project briefs. It uses AI to analyze requests, identify missing information, and generate clarification questions.",
  },
  {
    question: "How does the AI analysis work?",
    answer: "When you create a project with a client's request (pasted text or uploaded document), our AI analyzes it to detect project type, extract key information, identify gaps, and suggest specific clarification questions. The analysis includes confidence scores for each detected section.",
  },
  {
    question: "What file formats are supported?",
    answer: "You can upload PDF, DOCX, TXT, and MD files up to 10MB. The system extracts text from these files and includes it in the AI analysis along with any text you paste.",
  },
  {
    question: "Can I edit the generated brief?",
    answer: "Yes! You can directly edit any section of the generated brief in the Brief tab, save your changes, or regenerate the brief after receiving clarification answers.",
  },
  {
    question: "How do clarification questions work?",
    answer: "The AI generates targeted questions based on missing information. You can also add your own questions. When clients answer, the system tracks resolution status and can regenerate the brief with the new information.",
  },
  {
    question: "Is my data secure?",
    answer: "Yes. All data is encrypted in transit (HTTPS) and at rest. We use industry-standard security practices. Your project data is only accessible to you and team members you explicitly invite.",
  },
  {
    question: "Can I export the brief?",
    answer: "Yes! You can export your project brief as Markdown, PDF, DOCX, or JSON from the Brief tab or project header, and export clarification questions as Markdown, CSV, or JSON.",
  },
  {
    question: "What project types are supported?",
    answer: "BriefReady supports Software Development, Design & Creative, Marketing, Content Creation, Construction, Consulting, Research, Event Planning, and a generic 'Other' category. The AI adapts its analysis based on the project type.",
  },
];

const shortcuts = [
  { keys: ['N'], description: 'Create new project' },
  { keys: ['/', 'K'], description: 'Focus search' },
  { keys: ['Escape'], description: 'Close modals/dropdowns' },
  { keys: ['G', 'D'], description: 'Go to Dashboard' },
  { keys: ['G', 'P'], description: 'Go to Projects' },
  { keys: ['?'], description: 'Show this help page' },
];

export function Help() {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [expandedFaq, setExpandedFaq] = React.useState<string | null>(null);

  const filteredFaqs = faqs.filter(faq => 
    faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
    faq.answer.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl font-bold text-secondary-900">Help Center</h1>
        <p className="text-secondary-600 mt-2 max-w-2xl mx-auto">
          Find answers to common questions, learn keyboard shortcuts, and get the most out of BriefReady.
        </p>
      </div>

      {/* Search */}
      <div className="card p-6">
        <div className="relative max-w-xl mx-auto">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
          <input
            type="text"
            placeholder="Search help articles..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input pl-12 py-3 text-lg"
          />
          <kbd className="absolute right-4 top-1/2 -translate-y-1/2 px-2 py-1 bg-secondary-100 rounded text-xs text-secondary-500 font-mono">
            /
          </kbd>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <QuickActionCard 
          icon={Zap} 
          title="Getting Started" 
          description="Create your first project and run AI analysis"
          action="Create Project"
          href="/projects/new"
        />
        <QuickActionCard 
          icon={MessageSquare} 
          title="Clarifications" 
          description="Learn how to manage client questions"
          action="View Guide"
          href="#clarifications"
        />
        <QuickActionCard 
          icon={FileText} 
          title="Briefs" 
          description="Understand brief structure and export options"
          action="View Guide"
          href="#briefs"
        />
      </div>

      {/* FAQ Section */}
      <div className="card">
        <div className="p-6 border-b border-secondary-200">
          <h2 className="text-xl font-semibold text-secondary-900 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-primary-600" />
            Frequently Asked Questions
          </h2>
        </div>
        <div className="divide-y divide-secondary-200">
          {filteredFaqs.map((faq, index) => (
            <details 
              key={index}
              className="group"
              open={expandedFaq === faq.question}
              onToggle={() => setExpandedFaq(expandedFaq === faq.question ? null : faq.question)}
            >
              <summary className={cn(
                'flex items-center justify-between p-6 cursor-pointer list-none',
                expandedFaq === faq.question ? 'bg-secondary-50' : 'hover:bg-secondary-50'
              )}>
                <span className="font-medium text-secondary-900 pr-8">{faq.question}</span>
                <ArrowRight className={cn(
                  'w-5 h-5 text-secondary-400 transition-transform',
                  expandedFaq === faq.question && 'rotate-90'
                )} />
              </summary>
              <div className="p-6 text-secondary-700 animate-fade-in">
                {faq.answer}
              </div>
            </details>
          ))}
        </div>
      </div>

      {/* Keyboard Shortcuts */}
      <div className="card">
        <div className="p-6 border-b border-secondary-200">
          <h2 className="text-xl font-semibold text-secondary-900 flex items-center gap-2">
            <Keyboard className="w-5 h-5 text-primary-600" />
            Keyboard Shortcuts
          </h2>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {shortcuts.map((shortcut, index) => (
              <div key={index} className="flex items-center gap-4 p-3 bg-secondary-50 rounded-lg">
                <div className="flex items-center gap-1">
                  {shortcut.keys.map((key, i) => (
                    <React.Fragment key={i}>
                      <kbd className="px-2 py-1 bg-white border border-secondary-200 rounded text-xs font-mono text-secondary-700">
                        {key}
                      </kbd>
                      {i < shortcut.keys.length - 1 && <span className="text-secondary-400">+</span>}
                    </React.Fragment>
                  ))}
                </div>
                <span className="text-sm text-secondary-600">{shortcut.description}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Contact Support */}
      <div className="card p-6 bg-primary-50 border-primary-200">
        <div className="flex items-start gap-4">
          <Mail className="w-6 h-6 text-primary-600 mt-0.5" />
          <div>
            <h3 className="text-lg font-semibold text-primary-900">Need More Help?</h3>
            <p className="text-primary-700 mt-1">
              Can't find what you're looking for? Contact our support team at
              <a href="mailto:support@briefready.io" className="text-primary-600 underline ml-1">
                support@briefready.io
              </a>
            </p>
            <p className="text-primary-600 mt-2 text-sm">
              We typically respond within 24 hours on business days.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function QuickActionCard({ icon: Icon, title, description, action, href }: { 
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action: string;
  href: string;
}) {
  const isRoute = href.startsWith('/');
  const content = (
    <div className="flex items-start gap-4">
      <div className="p-3 bg-primary-100 rounded-xl group-hover:scale-110 transition-transform">
        <Icon className="w-6 h-6 text-primary-600" />
      </div>
      <div className="flex-1">
        <h3 className="font-semibold text-secondary-900">{title}</h3>
        <p className="text-sm text-secondary-600 mt-1">{description}</p>
        <span className="inline-flex items-center gap-1 text-sm text-primary-600 font-medium mt-3 group-hover:underline">
          {action}
          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </div>
  );

  if (isRoute) {
    return (
      <Link to={href} className="card p-6 hover:shadow-md transition-shadow group">
        {content}
      </Link>
    );
  }
  return (
    <a href={href} className="card p-6 hover:shadow-md transition-shadow group">
      {content}
    </a>
  );
}
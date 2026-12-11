import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle, HelpCircle, AlertCircle, Send } from 'lucide-react';
import { api } from '../services/api';
import { cn, getErrorMessage, getPriorityLabel } from '../lib/utils';

interface PublicQuestion {
  id: string;
  question: string;
  category: string;
  priority: number;
  context?: string | null;
  is_resolved: boolean;
  answer?: string | null;
}

interface PublicProjectData {
  project_title: string;
  client_name?: string | null;
  project_type?: string;
  questions: PublicQuestion[];
}

export function PublicProject() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<PublicProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});

  // Magic-link pages must never be indexed (tokens can leak via referrers).
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow, noarchive';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    api
      .getPublicProject(token)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'This link is invalid or has expired.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const submitAnswer = async (q: PublicQuestion) => {
    const value = (answers[q.id] || '').trim();
    if (!value || !token) return;
    setSubmitting((prev) => ({ ...prev, [q.id]: true }));
    try {
      await api.answerPublicQuestion(token, q.id, value);
      setSubmitted((prev) => ({ ...prev, [q.id]: true }));
      setData((prev) =>
        prev
          ? {
              ...prev,
              questions: prev.questions.map((item) =>
                item.id === q.id ? { ...item, is_resolved: true, answer: value } : item
              ),
            }
          : prev
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Could not submit your answer. Please try again.'));
    } finally {
      setSubmitting((prev) => ({ ...prev, [q.id]: false }));
    }
  };

  return (
    <div className="min-h-screen bg-secondary-50">
      <header className="bg-white border-b border-secondary-200">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary-600 text-white flex items-center justify-center font-bold">
            B
          </div>
          <span className="font-semibold text-secondary-900">BriefReady</span>
          <span className="text-xs text-secondary-500 ml-2">Client question portal</span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {loading && (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-600 border-t-transparent" />
          </div>
        )}

        {!loading && error && (
          <div className="card p-8 text-center">
            <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
            <h1 className="text-lg font-semibold text-secondary-900 mb-2">Link unavailable</h1>
            <p className="text-secondary-600">{error}</p>
          </div>
        )}

        {!loading && !error && data && (
          <>
            <div className="card p-6">
              <h1 className="text-2xl font-bold text-secondary-900">{data.project_title}</h1>
              {data.client_name && <p className="text-secondary-600 mt-1">Prepared for {data.client_name}</p>}
              <p className="text-secondary-600 mt-3">
                Please answer the questions below so we can finalise your project brief. You do not need an account.
              </p>
            </div>

            {data.questions.length === 0 && (
              <div className="card p-8 text-center">
                <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
                <h2 className="text-lg font-semibold text-secondary-900 mb-2">No questions right now</h2>
                <p className="text-secondary-600">Your project team will reach out if anything else is needed.</p>
              </div>
            )}

            {data.questions.map((q) => {
              const answered = q.is_resolved || submitted[q.id];
              const { label, color } = getPriorityLabel(q.priority as 1 | 2 | 3);
              return (
                <div key={q.id} className="card p-6">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className={cn('badge', color)}>{label} priority</span>
                    <span className="badge badge-secondary">{q.category}</span>
                  </div>
                  <p className="font-medium text-secondary-900">{q.question}</p>
                  {q.context && <p className="text-sm text-secondary-600 mt-1">{q.context}</p>}

                  {answered ? (
                    <div className="mt-4 p-4 bg-green-50 rounded-lg">
                      <div className="flex items-center gap-2 text-sm text-green-800 mb-1">
                        <CheckCircle className="w-4 h-4" />
                        Answer submitted
                      </div>
                      <p className="text-green-700">{q.answer}</p>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      <textarea
                        value={answers[q.id] || ''}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        rows={3}
                        className="input"
                        placeholder="Type your answer here..."
                      />
                      <button
                        type="button"
                        onClick={() => submitAnswer(q)}
                        disabled={!answers[q.id]?.trim() || submitting[q.id]}
                        className="btn-primary"
                      >
                        <Send className="w-4 h-4 mr-1.5" />
                        {submitting[q.id] ? 'Submitting...' : 'Submit answer'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {data.questions.length > 0 && (
              <div className="flex items-center gap-2 text-sm text-secondary-500">
                <HelpCircle className="w-4 h-4" />
                Answers are saved immediately. You can close this page when you are done.
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

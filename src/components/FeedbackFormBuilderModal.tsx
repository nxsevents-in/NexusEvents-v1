import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/components/ui/use-toast';

type QuestionType = 'text' | 'mcq' | 'checkbox';

interface QuestionDraft {
  id: string;
  question_text: string;
  question_type: QuestionType;
  options: string[];
  required: boolean;
  // Raw text the user types for options. We parse this into `options` on blur/save
  optionsText?: string;
}

interface Props {
  eventId: string;
  open: boolean;
  onClose: () => void; // called on any close (cancel or saved)
  onSaved?: () => void;
}

const FeedbackFormBuilderModal: React.FC<Props> = ({ eventId, open, onClose, onSaved }) => {
  const [title, setTitle] = useState<string>('Event Feedback');
  const [questions, setQuestions] = useState<QuestionDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [formId, setFormId] = useState<string | null>(null);
  const { toast } = useToast();
  const notify = (message: string) => {
    toast({ title: 'Feedback Form', description: message, variant: 'destructive' });
  };

  // Load existing form + questions on open
  useEffect(() => {
    const loadExisting = async () => {
      if (!eventId) {
        setFormId(null);
        setTitle('Event Feedback');
        setQuestions([]);
        return;
      }
      try {
        const { data: form, error: formErr } = await (supabase as any)
          .from('feedback_forms')
          .select('id, title')
          .eq('event_id', eventId)
          .single();
        if (formErr) {
          // No form found: reset to empty builder state
          setFormId(null);
          setTitle('Event Feedback');
          setQuestions([]);
          return;
        }
        setFormId(form.id);
        setTitle(form.title || 'Event Feedback');
        const { data: qs, error: qErr } = await (supabase as any)
          .from('feedback_questions')
          .select('id, question_text, question_type, options, required, display_order')
          .eq('form_id', form.id)
          .order('display_order', { ascending: true });
        if (!qErr && Array.isArray(qs)) {
          setQuestions(qs.map((q: any) => ({
            id: q.id,
            question_text: q.question_text || '',
            question_type: q.question_type as QuestionType,
            options: q.options || [],
            required: !!q.required,
            optionsText: (q.options || []).join(', ')
          })));
        } else {
          setQuestions([]);
        }
      } catch (e) {
        notify('Failed to load existing feedback form. You may not have permission.');
      }
    };
    if (open && eventId) {
      loadExisting();
    }
  }, [open, eventId]);

  const addQuestion = (type: QuestionType) => {
    setQuestions(q => [
      ...q,
      {
        id: crypto.randomUUID(),
        question_text: '',
        question_type: type,
        options: [],
        required: false,
        optionsText: ''
      }
    ]);
  };

  const updateQuestion = (id: string, patch: Partial<QuestionDraft>) => {
    setQuestions(q => q.map(qq => qq.id === id ? { ...qq, ...patch } : qq));
  };

  const saveForm = async () => {
    try {
      setSaving(true);
      
      // Validate form title
      if (!title.trim()) {
        notify('Please enter a form title');
        return;
      }
      
      // Validate that there's at least one question
      if (questions.length === 0) {
        notify('Please add at least one question to the feedback form');
        return;
      }
      
      // Validate that all questions have text
      const questionsWithText = questions.filter(q => q.question_text.trim() !== '');
      if (questionsWithText.length === 0) {
        notify('Please add question text for at least one question');
        return;
      }
      
      // Normalize options from optionsText before save
      const normalizedQuestions = questionsWithText.map((q) => {
        if (q.question_type === 'mcq' || q.question_type === 'checkbox') {
          const parsed = (q.optionsText ?? q.options.join(', '))
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);
          
          // Validate that MCQ and checkbox questions have at least one option
          if (parsed.length === 0) {
            notify(`Please add at least one option for the question: "${q.question_text}"`);
            return null;
          }
          
          return { ...q, options: parsed };
        }
        return q;
      }).filter(Boolean); // Remove any null entries from validation failures
      let currentFormId = formId;
      if (currentFormId) {
        // Update existing form title
        const { error: updErr } = await (supabase as any)
          .from('feedback_forms')
          .update({ title })
          .eq('id', currentFormId);
        if (updErr) {
          notify('Failed to update form');
          return;
        }
        // Replace questions: delete then insert
        const { error: delErr } = await (supabase as any)
          .from('feedback_questions')
          .delete()
          .eq('form_id', currentFormId);
        if (delErr) {
          notify('Failed to replace questions');
          return;
        }
        if (normalizedQuestions.length) {
          const { error: insErr } = await (supabase as any)
            .from('feedback_questions')
            .insert(normalizedQuestions.map((q, idx) => ({ form_id: currentFormId, question_text: q.question_text, question_type: q.question_type, options: q.options, required: q.required, display_order: idx })));
          if (insErr) {
            notify('Failed to save questions');
            return;
          }
        }
      } else {
        // Insert new form
        const { data: form, error: formErr } = await (supabase as any)
          .from('feedback_forms')
          .insert({ event_id: eventId, title, created_by: (await supabase.auth.getUser()).data.user?.id })
          .select('*')
          .single();
        if (formErr) {
          notify('Failed to create form');
          return;
        }
        currentFormId = form.id;
        setFormId(currentFormId);
        if (normalizedQuestions.length) {
          const { error: insErr } = await (supabase as any)
            .from('feedback_questions')
            .insert(normalizedQuestions.map((q, idx) => ({ form_id: currentFormId, question_text: q.question_text, question_type: q.question_type, options: q.options, required: q.required, display_order: idx })));
          if (insErr) {
            notify('Failed to save questions');
            return;
          }
        }
      }
      // Ensure event flags are updated
      const { error: evtErr } = await (supabase as any)
        .from('events')
        .update({ feedback_enabled: true, feedback_form_id: currentFormId })
        .eq('id', eventId);
      if (evtErr) {
        notify('Failed to update event with form');
        return;
      }
      onSaved?.();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 w-full max-w-2xl rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between p-6 pb-4">
          <h3 className="font-semibold text-gray-900 dark:text-gray-100">Create Feedback Form</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">✕</button>
        </div>
        {!eventId ? (
          <div className="px-6 pb-6">
            <div className="text-sm text-red-600 dark:text-red-400">Missing event id. Please save the event first.</div>
          </div>
        ) : (
        <div className="px-6 space-y-4 max-h-[70vh] overflow-auto">
          <div>
            <label className="block text-sm mb-1 text-gray-700 dark:text-gray-300">Form title</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => addQuestion('text')}>Add Text</Button>
            <Button variant="outline" onClick={() => addQuestion('mcq')}>Add MCQ</Button>
            <Button variant="outline" onClick={() => addQuestion('checkbox')}>Add Checkbox</Button>
          </div>
          <div className="space-y-3">
            {questions.map((q) => (
              <div key={q.id} className="p-3 rounded-md border border-gray-200 dark:border-gray-700">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">{q.question_type.toUpperCase()}</span>
                  <label className="text-sm text-gray-700 dark:text-gray-300">Required
                    <input type="checkbox" className="ml-2" checked={q.required} onChange={(e) => updateQuestion(q.id, { required: e.target.checked })} />
                  </label>
                </div>
                <Input placeholder="Question" value={q.question_text} onChange={(e) => updateQuestion(q.id, { question_text: e.target.value })} />
                {(q.question_type === 'mcq' || q.question_type === 'checkbox') && (
                  <div className="mt-2">
                    <label className="block text-sm mb-1 text-gray-700 dark:text-gray-300">Options (comma separated)</label>
                    <Input
                      placeholder="e.g. Great, Average, Poor"
                      value={q.optionsText ?? q.options.join(', ')}
                      onChange={(e) => updateQuestion(q.id, { optionsText: e.target.value })}
                      onBlur={(e) => updateQuestion(q.id, { options: (e.target.value || '').split(',').map(s => s.trim()).filter(Boolean) })}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        )}
        <div className="flex justify-end gap-2 p-6 pt-4">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={saveForm} disabled={saving || !eventId}>{saving ? 'Saving…' : 'Save Form'}</Button>
        </div>
      </div>
    </div>
  );
};

export default FeedbackFormBuilderModal;



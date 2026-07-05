import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';

interface Props {
  eventId: string;
  open: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
}

const FeedbackSubmitModal: React.FC<Props> = ({ eventId, open, onClose, onSubmitted }) => {
  const [form, setForm] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const load = async () => {
      const { data: f } = await (supabase as any)
        .from('feedback_forms')
        .select('id,title,feedback_questions(*),event_id')
        .eq('event_id', eventId)
        .single();
      setForm(f);
    };
    load();
  }, [eventId, open]);

  // Prevent background scroll when modal is open
  useEffect(() => {
    if (open) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = prev; };
    }
  }, [open]);

  if (!open) return null;

  const submit = async () => {
    try {
      if (!form) return;
      // Validate required
      const nextErrors: Record<string,string> = {};
      form.feedback_questions?.forEach((q: any) => {
        if (q.required) {
          const val = answers[q.id];
          if (q.question_type === 'text' && (!val || String(val).trim() === '')) nextErrors[q.id] = 'Required';
          if ((q.question_type === 'mcq') && !val) nextErrors[q.id] = 'Required';
          if ((q.question_type === 'checkbox') && (!Array.isArray(val) || val.length === 0)) nextErrors[q.id] = 'Required';
        }
      });
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0) return;

      setSubmitting(true);
      const user = (await supabase.auth.getUser()).data.user;
      if (!user || !form) return;
      
      // Prepare responses data in JSONB format
      const responsesData: Record<string, any> = {};
      Object.entries(answers).forEach(([qid, val]) => {
        responsesData[qid] = val;
      });
      
      const { data: resp, error: respError } = await (supabase as any)
        .from('feedback_responses')
        .insert({ 
          form_id: form.id, 
          event_id: eventId, 
          user_id: user.id,
          responses: responsesData
        })
        .select('id')
        .single();
      
      if (respError || !resp) {
        console.error('Error creating feedback response:', respError);
        return;
      }
      
      onSubmitted?.();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
      <div className="bg-white dark:bg-gray-900 w-[96vw] max-w-[640px] mx-auto rounded-2xl border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Share Feedback</h3>
          <button onClick={onClose} className="text-gray-500">✕</button>
        </div>
        {!form ? (
          <div className="text-sm text-gray-500">Loading…</div>
        ) : (
          <div className="space-y-5 max-h-[65vh] overflow-auto pr-1">
            {form.feedback_questions?.sort((a: any,b: any)=>a.display_order-b.display_order).map((q: any) => (
              <div key={q.id} className="space-y-2">
                <div className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">{q.question_text}{q.required && <span className="text-red-500"> *</span>}</div>
                {q.question_type === 'text' && (
                  <>
                    <textarea className="w-full border rounded-lg p-4 bg-white dark:bg-gray-800 min-h-[140px] text-base" rows={5} onChange={(e)=>setAnswers(prev=>({...prev,[q.id]:e.target.value}))} />
                    {errors[q.id] && <div className="text-sm text-red-500 mt-2">{errors[q.id]}</div>}
                  </>
                )}
                {q.question_type === 'mcq' && (
                  <div className="space-y-3">
                    {q.options?.map((opt: string) => (
                      <label key={opt} className="flex items-center gap-3 text-base">
                        <input className="h-5 w-5" type="radio" name={q.id} value={opt} onChange={()=>setAnswers(prev=>({...prev,[q.id]:opt}))} /> <span className="text-gray-900 dark:text-gray-100">{opt}</span>
                      </label>
                    ))}
                    {errors[q.id] && <div className="text-sm text-red-500 mt-2">{errors[q.id]}</div>}
                  </div>
                )}
                {q.question_type === 'checkbox' && (
                  <div className="space-y-3">
                    {q.options?.map((opt: string) => (
                      <label key={opt} className="flex items-center gap-3 text-base">
                        <input className="h-5 w-5" type="checkbox" value={opt} onChange={(e)=>{
                          setAnswers(prev=>{
                            const arr = Array.isArray(prev[q.id]) ? [...prev[q.id]] : [];
                            if (e.target.checked) arr.push(opt); else { const i=arr.indexOf(opt); if(i>=0) arr.splice(i,1); }
                            return { ...prev, [q.id]: arr };
                          });
                        }} /> <span className="text-gray-900 dark:text-gray-100">{opt}</span>
                      </label>
                    ))}
                    {errors[q.id] && <div className="text-sm text-red-500 mt-2">{errors[q.id]}</div>}
                  </div>
                )}
              </div>
            ))}
            <p className="text-xs text-gray-500">Your feedback helps us improve event quality.</p>
          </div>
        )}
        <div className="mt-6 flex flex-col sm:flex-row justify-end gap-3">
          <Button variant="outline" onClick={onClose} className="w-full sm:w-auto h-11 text-base">Cancel</Button>
          <Button onClick={submit} disabled={submitting || Object.keys(errors).length>0} className="w-full sm:w-auto h-11 text-base">{submitting ? 'Submitting…' : 'Submit Feedback'}</Button>
        </div>
      </div>
    </div>
  );
};

export default FeedbackSubmitModal;



-- Migration to create AI chat history table for persistence
-- This allows chat history to be synced across devices for authenticated users

CREATE TABLE IF NOT EXISTS public.ai_chat_history (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    event_id UUID REFERENCES public.events(id) ON DELETE CASCADE NOT NULL,
    messages JSONB DEFAULT '[]'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, event_id)
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_ai_chat_history_user_id ON public.ai_chat_history(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_chat_history_event_id ON public.ai_chat_history(event_id);

-- Enable RLS
ALTER TABLE public.ai_chat_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "Users can view their own chat history" ON public.ai_chat_history;
CREATE POLICY "Users can view their own chat history" ON public.ai_chat_history
    FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own chat history" ON public.ai_chat_history;
CREATE POLICY "Users can insert their own chat history" ON public.ai_chat_history
    FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own chat history" ON public.ai_chat_history;
CREATE POLICY "Users can update their own chat history" ON public.ai_chat_history
    FOR UPDATE USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Add updated_at trigger
DROP TRIGGER IF EXISTS update_ai_chat_history_updated_at ON public.ai_chat_history;
CREATE TRIGGER update_ai_chat_history_updated_at
    BEFORE UPDATE ON public.ai_chat_history
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Add a comment to the table
COMMENT ON TABLE public.ai_chat_history IS 'Stores persistent AI chat history for users per event';

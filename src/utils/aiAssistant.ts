import { supabase } from "@/integrations/supabase/client";

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
}

export interface EventContext {
  title: string;
  description: string;
  date: string;
  time: string;
  venue: string;
  hostName: string;
  isRSVPed: boolean;
  userName?: string;
  userInterests?: string[];
  customFields?: any[];
  ticketPrice?: string;
  isFree?: boolean;
  contactDetails?: any[];
}

export interface AIResponse {
  text: string;
  remainingCredits?: number;
  nextRefresh?: string;
}

export const sendMessageToAI = async (
  message: string,
  history: Message[],
  eventContext: EventContext
): Promise<AIResponse> => {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    const functionUrl = import.meta.env.DEV 
      ? 'http://localhost:8888/.netlify/functions/event-assistant'
      : '/.netlify/functions/event-assistant';
      
    const response = await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        message,
        history,
        eventContext
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      const error = new Error(errorData.error || 'Failed to get response from AI');
      (error as any).status = response.status;
      (error as any).data = errorData;
      throw error;
    }

    const data = await response.json();
    return {
      text: data.text,
      remainingCredits: data.remainingCredits,
      nextRefresh: data.nextRefresh
    };
  } catch (error) {
    console.error('AI Assistant Error:', error);
    throw error;
  }
};

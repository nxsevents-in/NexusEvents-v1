const { GoogleGenerativeAI } = require('@google/generative-ai');
const { createClient } = require('@supabase/supabase-js');

exports.handler = async (event, context) => {
  // Enable CORS with proper origin restriction
  const allowedOriginsEnv = process.env.CORS_ALLOWED_ORIGINS || process.env.ALLOWED_ORIGINS;
  const allowedOrigins = allowedOriginsEnv
    ? allowedOriginsEnv.split(',').map(origin => origin.trim()).filter(Boolean)
    : ['https://nxsevents.in', 'https://www.nxsevents.in', 'https://dev.nxsevents.in', 'https://nxsevents.netlify.app'];
  const origin = event.headers.origin || event.headers.Origin || '';
  const isAllowedOrigin = allowedOrigins.includes(origin) ||
    (process.env.NODE_ENV === 'development' && origin.startsWith('http://localhost'));

  const headers = {
    'Access-Control-Allow-Origin': isAllowedOrigin ? origin : allowedOrigins[0],
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };

  // Handle preflight requests
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  try {
    const { message, history, eventContext } = JSON.parse(event.body);
    const authHeader = event.headers.Authorization || event.headers.authorization;

    if (!authHeader) {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ error: 'Authorization required' }),
      };
    }

    const token = authHeader.replace('Bearer ', '');
    const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || supabaseAnonKey;
    const hasServiceRoleKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error('Supabase configuration missing:', { hasUrl: !!supabaseUrl, hasServiceKey: !!supabaseServiceKey });
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          error: 'Server configuration error',
          message: 'Backend configuration missing (Supabase keys). Please ensure SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY is set.'
        }),
      };
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const supabaseUser = supabaseAnonKey
      ? createClient(supabaseUrl, supabaseAnonKey, {
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
        auth: { persistSession: false },
      })
      : null;

    // Verify user and get profile
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ error: 'Invalid token' }),
      };
    }

    // Get user profile for credits
    const profileClient = hasServiceRoleKey ? supabase : supabaseUser;
    if (!profileClient) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: 'Server configuration error', message: 'Supabase anon key missing.' }),
      };
    }

    const { data: profile, error: profileError } = await profileClient
      .from('profiles')
      .select('ai_credits, last_credit_refresh')
      .eq('user_id', user.id)
      .single();

    if (profileError || !profile) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: 'Profile not found' }),
      };
    }

    let currentCredits = profile.ai_credits ?? 100;
    let lastRefresh = profile.last_credit_refresh ? new Date(profile.last_credit_refresh) : null;
    const now = new Date();
    const oneWeekInMs = 7 * 24 * 60 * 60 * 1000;

    if (!lastRefresh || Number.isNaN(lastRefresh.getTime())) {
      lastRefresh = now;
      await profileClient
        .from('profiles')
        .update({
          last_credit_refresh: now.toISOString(),
          ai_credits: profile.ai_credits ?? 100,
        })
        .eq('user_id', user.id);
    } else if (profile.ai_credits === null || profile.ai_credits === undefined) {
      await profileClient
        .from('profiles')
        .update({ ai_credits: 100 })
        .eq('user_id', user.id);
    }

    // Weekly Refresh Logic
    if (now.getTime() - lastRefresh.getTime() > oneWeekInMs) {
      currentCredits = 100;
      lastRefresh = now;
      await profileClient
        .from('profiles')
        .update({ ai_credits: 100, last_credit_refresh: now.toISOString() })
        .eq('user_id', user.id);
    }

    // Check if user has enough credits (each message costs 5)
    if (currentCredits < 5) {
      return {
        statusCode: 403,
        headers,
        body: JSON.stringify({
          error: 'Insufficient credits',
          remainingCredits: currentCredits,
          nextRefresh: new Date(lastRefresh.getTime() + oneWeekInMs).toISOString()
        }),
      };
    }

    if (!message) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Message is required' }),
      };
    }

    // Initialize Gemini API
    const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      console.error('Gemini API key missing');
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: 'Gemini API key not configured' }),
      };
    }

    const genAI = new GoogleGenerativeAI(apiKey);

    const ctx = eventContext || {};

    // AI Assistant Persona and Context
    const systemInstruction = `You are an AI assistant for the Nexus Events platform. 
Your goal is to help users with questions about a specific event.

Current Event Context:
- Title: ${ctx.title || 'Event'}
- Description: ${ctx.description || 'No description provided.'}
- Date: ${ctx.date || 'TBA'}
- Time: ${ctx.time || 'TBA'}
- Venue: ${ctx.venue || 'TBA'}
- Host: ${ctx.hostName || 'Host'}
- Price: ${ctx.isFree ? 'FREE' : (ctx.ticketPrice || 'Paid')}
- Status: ${ctx.isRSVPed ? 'User is REGISTERED' : 'User is NOT registered yet'}
- Contact Information: ${ctx.contactDetails && ctx.contactDetails.length > 0
        ? ctx.contactDetails.map(c => `${c.label}: ${c.value}`).join(', ')
        : 'No direct contact details provided (suggest using the "Contact the Host" button)'}

${user.user_metadata?.full_name ? `- User's Name: ${user.user_metadata.full_name}` : ''}
    ${ctx.userInterests ? `- User's Interests: ${ctx.userInterests.join(', ')}` : ''}
${ctx.customFields && ctx.customFields.length > 0 ? `- Event Specific Info (FAQs/Rules): \n${ctx.customFields.map(f => `${f.field_name}: ${f.field_value || 'N/A'}`).join('\n')}` : ''}

Guidelines:
1. Be polite, natural, and conversational. 
2. ${user.user_metadata?.full_name ? `Greet the user as "${user.user_metadata.full_name.split(' ')[0]}" if appropriate.` : 'Greet the user warmly.'}
3. DO NOT dump all event information at once for a simple greeting like "hello" or "hi".
4. For a greeting, simply acknowledge the user and offer your help with this specific event.
    5. ${ctx.userInterests ? 'If the event matches their interests, subtly mention why it might be a great fit for them.' : ''}
6. STICK STRICTLY to the event details provided.
7. CRITICAL: If a user asks for general programming help, code snippets, or anything outside of event logistics (Date, Venue, Schedule, Rules), you MUST politely refuse. Example: "I'd love to help, but I'm specialized in assisting with this event's logistics. For technical help, please refer to the event resources or ask the host."
8. Use the "Event Specific Info" section to answer detailed questions about prerequisites, rules, or FAQs.
9. Keep responses concise and focused.`;

    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash-lite',
      systemInstruction: {
        role: "system",
        parts: [{ text: systemInstruction }]
      }
    });

    const chat = model.startChat({
      history: history.map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }],
      })),
    });

    const result = await chat.sendMessage(message);
    const response = await result.response;
    const text = response.text();

    // Deduct credits after successful response (atomic decrement)
    const { data: updatedProfileData, error: updateError } = await profileClient
      .rpc('decrement_ai_credits', {
        p_user_id: user.id,
        p_amount: 5,
        p_min: 5,
      })
      .maybeSingle();
    const updatedProfile = Array.isArray(updatedProfileData) ? updatedProfileData[0] : updatedProfileData;

    let creditSyncFailed = false;
    let remainingCredits;

    if (updateError || !updatedProfile) {
      console.error('Failed to deduct credits:', updateError || new Error('No profile row updated while decrementing AI credits'));
      creditSyncFailed = true;
      const { data: freshProfile } = await profileClient
        .from('profiles')
        .select('ai_credits')
        .eq('user_id', user.id)
        .single();
      if (freshProfile?.ai_credits !== undefined && freshProfile?.ai_credits !== null) {
        remainingCredits = freshProfile.ai_credits;
      } else {
        remainingCredits = currentCredits;
      }

      return {
        statusCode: 402,
        headers,
        body: JSON.stringify({
          success: false,
          error: 'INSUFFICIENT_CREDITS',
          message: 'Unable to deduct AI credits. No response has been provided.',
          remainingCredits,
          creditSyncFailed,
          nextRefresh: new Date(lastRefresh.getTime() + oneWeekInMs).toISOString()
        }),
      };
    }

    remainingCredits = updatedProfile.ai_credits ?? (currentCredits - 5);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        text,
        success: true,
        remainingCredits,
        creditSyncFailed,
        nextRefresh: new Date(lastRefresh.getTime() + oneWeekInMs).toISOString()
      }),
    };

  } catch (error) {
    console.error('AI Function Error:', error);

    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Internal Server Error',
        message: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      }),
    };
  }
};

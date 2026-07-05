import { supabase } from "@/integrations/supabase/client";

export interface CustomField {
  id: string;
  event_id: string;
  field_title: string;
  field_type: 'text' | 'email' | 'phone' | 'number' | 'textarea' | 'select';
  is_required: boolean;
  field_options?: string[];
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface CustomFieldResponse {
  id: string;
  event_id: string;
  user_id: string;
  field_id: string;
  response_value: string;
  created_at: string;
}

export const getEventCustomFields = async (eventId: string): Promise<CustomField[]> => {
  const { data, error } = await (supabase as any)
    .from('event_custom_fields')
    .select('*')
    .eq('event_id', eventId)
    .order('display_order');
    
  if (error) {
    console.error('Error fetching custom fields:', error);
    throw error;
  }
  
  return (data || []) as CustomField[];
};

export const saveCustomFieldResponses = async (
  eventId: string, 
  userId: string, 
  responses: Record<string, string>
): Promise<void> => {
  if (!responses || Object.keys(responses).length === 0) {
    return;
  }

  const responseData = Object.entries(responses).map(([fieldId, value]) => ({
    event_id: eventId,
    user_id: userId,
    field_id: fieldId,
    response_value: value
  }));
  
  // Use upsert to handle cases where responses already exist
  const { error } = await (supabase as any)
    .from('event_custom_field_responses')
    .upsert(responseData, { 
      onConflict: 'field_id,user_id',
      ignoreDuplicates: false 
    });
    
  if (error) {
    console.error('Error saving custom field responses:', error);
    throw error;
  }
};

export const createCustomField = async (
  eventId: string,
  fieldData: Omit<CustomField, 'id' | 'event_id' | 'created_at' | 'updated_at'>
): Promise<CustomField> => {
  const { data, error } = await (supabase as any)
    .from('event_custom_fields')
    .insert({
      event_id: eventId,
      ...fieldData
    })
    .select()
    .single();
    
  if (error) {
    console.error('Error creating custom field:', error);
    throw error;
  }
  
  return data as CustomField;
};

export const updateCustomField = async (
  fieldId: string,
  fieldData: Partial<Omit<CustomField, 'id' | 'event_id' | 'created_at' | 'updated_at'>>
): Promise<CustomField> => {
  const { data, error } = await (supabase as any)
    .from('event_custom_fields')
    .update({
      ...fieldData,
      updated_at: new Date().toISOString()
    })
    .eq('id', fieldId)
    .select()
    .single();
    
  if (error) {
    console.error('Error updating custom field:', error);
    throw error;
  }
  
  return data as CustomField;
};

export const deleteCustomField = async (fieldId: string): Promise<void> => {
  const { error } = await (supabase as any)
    .from('event_custom_fields')
    .delete()
    .eq('id', fieldId);
    
  if (error) {
    console.error('Error deleting custom field:', error);
    throw error;
  }
};

export const getCustomFieldResponses = async (eventId: string): Promise<CustomFieldResponse[]> => {
  const { data, error } = await (supabase as any)
    .from('event_custom_field_responses')
    .select('*')
    .eq('event_id', eventId);
    
  if (error) {
    console.error('Error fetching custom field responses:', error);
    throw error;
  }
  
  return (data || []) as CustomFieldResponse[];
};

export const getUserCustomFieldResponses = async (eventId: string, userId: string): Promise<CustomFieldResponse[]> => {
  const { data, error } = await (supabase as any)
    .from('event_custom_field_responses')
    .select('*')
    .eq('event_id', eventId)
    .eq('user_id', userId);
    
  if (error) {
    console.error('Error fetching user custom field responses:', error);
    throw error;
  }
  
  return (data || []) as CustomFieldResponse[];
}; 
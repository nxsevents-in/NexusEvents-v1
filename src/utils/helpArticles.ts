import { supabase } from '../integrations/supabase/client';
import { Tables } from '../integrations/supabase/types';

export type HelpArticle = Tables<'help_articles'>;

// Get all published help articles
export async function getHelpArticles(): Promise<HelpArticle[]> {
  const { data, error } = await supabase
    .from('help_articles')
    .select('*')
    .eq('is_published', true)
    .order('order_index', { ascending: true });

  if (error) {
    console.error('Error fetching help articles:', error);
    return [];
  }

  return data || [];
}

// Get help article by slug
export async function getHelpArticleBySlug(slug: string): Promise<HelpArticle | null> {
  const { data, error } = await supabase
    .from('help_articles')
    .select('*')
    .eq('slug', slug)
    .eq('is_published', true)
    .single();

  if (error) {
    console.error('Error fetching help article:', error);
    return null;
  }

  return data;
}

// Search help articles
export async function searchHelpArticles(query: string): Promise<HelpArticle[]> {
  const { data, error } = await supabase
    .from('help_articles')
    .select('*')
    .eq('is_published', true)
    .or(`title.ilike.%${query}%,content.ilike.%${query}%,excerpt.ilike.%${query}%`)
    .order('order_index', { ascending: true });

  if (error) {
    console.error('Error searching help articles:', error);
    return [];
  }

  return data || [];
}

// Get help articles by category
export async function getHelpArticlesByCategory(category: string): Promise<HelpArticle[]> {
  const { data, error } = await supabase
    .from('help_articles')
    .select('*')
    .eq('category', category)
    .eq('is_published', true)
    .order('order_index', { ascending: true });

  if (error) {
    console.error('Error fetching help articles by category:', error);
    return [];
  }

  return data || [];
}

// Get all categories
export async function getHelpCategories(): Promise<string[]> {
  const { data, error } = await supabase
    .from('help_articles')
    .select('category')
    .eq('is_published', true);

  if (error) {
    console.error('Error fetching help categories:', error);
    return [];
  }

  const categories = [...new Set(data?.map(article => article.category) || [])];
  return categories;
}

// Admin functions
export async function getAllHelpArticles(): Promise<HelpArticle[]> {
  const { data, error } = await supabase
    .from('help_articles')
    .select('*')
    .order('order_index', { ascending: true });

  if (error) {
    console.error('Error fetching all help articles:', error);
    return [];
  }

  return data || [];
}

export async function createHelpArticle(article: Omit<HelpArticle, 'id' | 'created_at' | 'updated_at'>): Promise<HelpArticle | null> {
  const { data, error } = await supabase
    .from('help_articles')
    .insert(article)
    .select()
    .single();

  if (error) {
    console.error('Error creating help article:', error);
    return null;
  }

  return data;
}

export async function updateHelpArticle(id: string, updates: Partial<HelpArticle>): Promise<HelpArticle | null> {
  const { data, error } = await supabase
    .from('help_articles')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating help article:', error);
    return null;
  }

  return data;
}

export async function deleteHelpArticle(id: string): Promise<boolean> {
  const { error } = await supabase
    .from('help_articles')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting help article:', error);
    return false;
  }

  return true;
}

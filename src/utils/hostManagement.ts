import { supabase } from "@/integrations/supabase/client";

export interface EventHost {
  id: string;
  event_id: string;
  user_id: string;
  role: 'host';
  permissions: {
    can_edit: boolean;
    can_manage_guests: boolean;
    can_manage_hosts: boolean;
  };
  added_by: string;
  added_at: string;
  profile?: {
    full_name: string;
    avatar_url: string;
    email: string;
  };
}

export interface AddHostData {
  email: string;
  role: 'host';
  permissions: {
    can_edit: boolean;
    can_manage_guests: boolean;
    can_manage_hosts: boolean;
  };
}

export const loadEventHosts = async (eventId: string): Promise<EventHost[]> => {
  try {


    const { data: hostsData, error: hostsError } = await (supabase as any)
      .from('event_hosts')
      .select('*')
      .eq('event_id', eventId);

    if (hostsError) {
      console.error('Error loading event hosts:', hostsError);
      return [];
    }

    if (!hostsData || hostsData.length === 0) {
      return [];
    }

    // Now let's get the profile data for each host
    const hostsWithProfiles = [];

    for (const host of hostsData) {
      // Get profile data (name, avatar, and email)
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', host.user_id)
        .single();

      // If no email in profile, try to get it from auth.users
      let hostEmail = profile?.email;
      if (!hostEmail && !profileError) {
        try {
          const { data: authUser, error: authError } = await supabase.auth.admin.getUserById(host.user_id);
          hostEmail = authUser?.user?.email;
        } catch (authErr) {
          // Silently handle auth user retrieval errors
        }
      }

      hostsWithProfiles.push({
        ...host,
        profile: profile ? {
          ...profile,
          email: hostEmail || profile.email
        } : null
      });
    }

    return hostsWithProfiles;
  } catch (error) {
    console.error('Error loading event hosts:', error);
    return [];
  }
};

export const addEventHost = async (eventId: string, hostData: AddHostData): Promise<{ success: boolean; message: string }> => {
  try {
    const { data, error } = await (supabase as any).rpc('add_event_host', {
      p_event_id: eventId,
      p_user_email: hostData.email,
      p_role: 'host',
      p_permissions: hostData.permissions
    });

    if (error) {
      console.error('Error adding host:', error);
      return { success: false, message: error.message };
    }

    return data;
  } catch (error) {
    console.error('Error adding host:', error);
    return { success: false, message: 'Failed to add host' };
  }
};

export const removeEventHost = async (eventId: string, userId: string): Promise<{ success: boolean; message: string }> => {
  try {
    const { data, error } = await (supabase as any).rpc('remove_event_host', {
      p_event_id: eventId,
      p_user_id: userId
    });

    if (error) {
      console.error('Error removing host:', error);
      return { success: false, message: error.message };
    }

    return data;
  } catch (error) {
    console.error('Error removing host:', error);
    return { success: false, message: 'Failed to remove host' };
  }
};

export const updateHostPermissions = async (
  eventId: string,
  userId: string,
  permissions: { can_edit: boolean; can_manage_guests: boolean; can_manage_hosts: boolean }
): Promise<{ success: boolean; message: string }> => {
  try {
    const { data, error } = await (supabase as any).rpc('update_host_permissions', {
      p_event_id: eventId,
      p_user_id: userId,
      p_permissions: permissions
    });

    if (error) {
      console.error('Error updating host permissions:', error);
      return { success: false, message: error.message };
    }

    return data;
  } catch (error) {
    console.error('Error updating host permissions:', error);
    return { success: false, message: 'Failed to update permissions' };
  }
};

export const getDefaultPermissions = (): { can_edit: boolean; can_manage_guests: boolean; can_manage_hosts: boolean } => {
  return {
    can_edit: true,
    can_manage_guests: true,
    can_manage_hosts: false
  };
};

export const getRoleDisplayName = () => {
  return 'Host';
};

export const getRoleColor = () => {
  return 'bg-green-100 text-green-800';
}; 
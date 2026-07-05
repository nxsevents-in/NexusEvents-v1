import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { 
  User, 
  Plus, 
  X, 
  Settings, 
  Trash2, 
  Shield,
  Users,
  Check,
  AlertCircle,
  HelpCircle
} from "lucide-react";
import { 
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import { NotificationService } from "@/utils/notificationService";
import { NotificationManager } from "@/utils/notifications";
import { ProfileImage } from "@/components/ProfileImage";
import {
  EventHost,
  AddHostData,
  loadEventHosts,
  addEventHost,
  removeEventHost,
  updateHostPermissions,
  getDefaultPermissions,
  getRoleDisplayName,
  getRoleColor
} from "@/utils/hostManagement";

interface HostManagementProps {
  eventId: string;
  eventCreatorId: string;
  currentUserId: string;
}

export const HostManagement = ({ eventId, eventCreatorId, currentUserId }: HostManagementProps) => {
  const [hosts, setHosts] = useState<EventHost[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showAddHost, setShowAddHost] = useState(false);
  const [newHostEmail, setNewHostEmail] = useState("");
  const [isAddingHost, setIsAddingHost] = useState(false);
  const [editingHost, setEditingHost] = useState<string | null>(null);
  const { toast } = useToast();

  const isCreator = currentUserId === eventCreatorId;
  const currentUserHost = hosts.find(h => h.user_id === currentUserId);
  const canManageHosts = isCreator || (currentUserHost?.permissions.can_manage_hosts ?? false);

  useEffect(() => {
    loadHosts();
  }, [eventId]);

  const loadHosts = async () => {
    setIsLoading(true);
    try {
      const hostsData = await loadEventHosts(eventId);
      
      // Add the event creator to the hosts list if they're not already there
      const creatorHost = hostsData.find(h => h.user_id === eventCreatorId);
      if (!creatorHost) {
        // Get creator's profile data
        const { data: creatorProfile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('user_id', eventCreatorId)
          .single();

        // Also try to get email from auth.users if not in profiles
        let creatorEmail = creatorProfile?.email;
        if (!creatorEmail) {
          const { data: authUser, error: authError } = await supabase.auth.admin.getUserById(eventCreatorId);
          creatorEmail = authUser?.user?.email;
        }
        
        const creatorHostData: EventHost = {
          id: 'creator-host',
          event_id: eventId,
          user_id: eventCreatorId,
          role: 'host',
          permissions: {
            can_edit: true,
            can_manage_guests: true,
            can_manage_hosts: true
          },
          added_by: eventCreatorId,
          added_at: new Date().toISOString(),
          profile: profileError ? null : {
            ...creatorProfile,
            email: creatorEmail
          }
        };
        
        hostsData.unshift(creatorHostData); // Add creator at the beginning
      }
      
      setHosts(hostsData);
    } catch (error) {
      console.error('HostManagement: Error loading hosts:', error);
      toast({
        title: "Error",
        description: "Failed to load hosts",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);

    }
  };

  const handleAddHost = async () => {
    if (!newHostEmail.trim()) {
      toast({
        title: "Error",
        description: "Please enter an email address",
        variant: "destructive",
      });
      return;
    }

    setIsAddingHost(true);
    try {
      const hostData: AddHostData = {
        email: newHostEmail.trim(),
        role: 'host',
        permissions: getDefaultPermissions()
      };

      const result = await addEventHost(eventId, hostData);
      
      if (result.success) {
        // Show in-app notification for the person adding the host
        try {
          const notificationManager = NotificationManager.getInstance();
          if (notificationManager.isNotificationSupported()) {
            await notificationManager.showNotification(
              'New Host Added',
              {
                body: `${hostData.email} has been added as a host for this event`,
                icon: '/assets/images/branding/favicon.ico?v=2',
                tag: 'host-added',
                data: { eventId },
                requireInteraction: false,
                silent: false
              }
            );
          }
        } catch (notificationError) {
          // Don't fail the host addition if notification fails
        }

        toast({
          title: "Success",
          description: result.message,
        });
        setNewHostEmail("");
        setShowAddHost(false);
        // Reload hosts immediately after adding
        await loadHosts();
      } else {
        toast({
          title: "Error",
          description: result.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error adding host:', error);
      toast({
        title: "Error",
        description: "Failed to add host",
        variant: "destructive",
      });
    } finally {
      setIsAddingHost(false);
    }
  };

  const handleRemoveHost = async (hostId: string, hostName: string) => {
    if (!window.confirm(`Are you sure you want to remove ${hostName} as a host?`)) {
      return;
    }

    try {
      const host = hosts.find(h => h.id === hostId);
      if (!host) return;

      const result = await removeEventHost(eventId, host.user_id);
      
      if (result.success) {
        toast({
          title: "Success",
          description: result.message,
        });
        await loadHosts();
      } else {
        toast({
          title: "Error",
          description: result.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error removing host:', error);
      toast({
        title: "Error",
        description: "Failed to remove host",
        variant: "destructive",
      });
    }
  };

  const handleUpdatePermissions = async (hostId: string, permissions: any) => {
    try {
      const host = hosts.find(h => h.id === hostId);
      if (!host) return;

      const result = await updateHostPermissions(eventId, host.user_id, permissions);
      
      if (result.success) {
        toast({
          title: "Success",
          description: "Permissions updated successfully",
        });
        await loadHosts();
      } else {
        toast({
          title: "Error",
          description: result.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error updating permissions:', error);
      toast({
        title: "Error",
        description: "Failed to update permissions",
        variant: "destructive",
      });
    }
  };

  const getPermissionIcon = (permission: string) => {
    switch (permission) {
      case 'can_edit':
        return <Settings className="w-4 h-4" />;
      case 'can_manage_guests':
        return <Users className="w-4 h-4" />;
      case 'can_manage_hosts':
        return <Shield className="w-4 h-4" />;
      default:
        return <Shield className="w-4 h-4" />;
    }
  };

  const getPermissionLabel = (permission: string) => {
    switch (permission) {
      case 'can_edit':
        return 'Edit Event';
      case 'can_manage_guests':
        return 'Manage Guests';
      case 'can_manage_hosts':
        return 'Manage Hosts';
      default:
        return permission;
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/3 mb-4"></div>
          <div className="space-y-3">
            <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded"></div>
            <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 sm:p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">Event Hosts</h3>
          <Tooltip>
            <TooltipTrigger asChild>
              <HelpCircle className="w-4 h-4 text-gray-400 cursor-help" />
            </TooltipTrigger>
            <TooltipContent>
              <p>Hosts can help you manage attendees, resources, and event details based on their permissions.</p>
            </TooltipContent>
          </Tooltip>
        </div>
        {canManageHosts && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  onClick={() => setShowAddHost(true)}
                  variant="outline"
                  className="flex items-center gap-2 w-fit h-9 px-4 rounded-xl bg-blue-50/50 dark:bg-blue-900/20 border border-blue-200/60 dark:border-blue-800/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100/50 dark:hover:bg-blue-900/30 hover:text-blue-800 dark:hover:text-blue-100 hover:border-blue-300/60 dark:hover:border-blue-700/60 shadow-sm transition-all duration-200"
                  size="sm"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Host
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Invite another user to help manage this event</p>
              </TooltipContent>
            </Tooltip>
        )}
      </div>

      {/* Add Host Form */}
      {showAddHost && canManageHosts && (
        <div className="mb-6 p-4 bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm rounded-xl border border-gray-200/30 dark:border-gray-600/30">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Email Address
              </label>
              <input
                type="email"
                value={newHostEmail}
                onChange={(e) => setNewHostEmail(e.target.value)}
                placeholder="Enter email address"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
              />
            </div>

            <div className="flex gap-2">
              <Button
                onClick={handleAddHost}
                disabled={isAddingHost || !newHostEmail.trim()}
                variant="outline"
                className="flex items-center gap-2 w-fit h-9 px-4 rounded-xl bg-blue-50/50 dark:bg-blue-900/20 border border-blue-200/60 dark:border-blue-800/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100/50 dark:hover:bg-blue-900/30 hover:text-blue-800 dark:hover:text-blue-100 hover:border-blue-300/60 dark:hover:border-blue-700/60 shadow-sm transition-all duration-200"
                size="sm"
              >
                {isAddingHost ? 'Adding...' : 'Add Host'}
              </Button>
              <Button
                onClick={() => {
                  setShowAddHost(false);
                  setNewHostEmail("");
                }}
                variant="outline"
                size="sm"
                className="rounded-lg"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Hosts List */}
      <div className="space-y-3">
        {hosts.map((host) => {
          const isCreator = host.user_id === eventCreatorId;
          return (
            <div key={host.id} className={`flex items-center justify-between p-3 rounded-xl border backdrop-blur-sm transition-all duration-300 hover:shadow-sm ${
              isCreator 
                ? 'bg-purple-100/40 dark:bg-purple-900/10 border-purple-200/50 dark:border-purple-700/50' 
                : 'bg-white/50 dark:bg-gray-800/30 border-gray-200/50 dark:border-gray-700/50'
            }`}>
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <ProfileImage
                  avatarUrl={host.profile?.avatar_url}
                  fullName={host.profile?.full_name}
                  email={host.profile?.email}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-gray-900 dark:text-gray-100 truncate">
                    {host.profile?.full_name || 'Unknown User'}
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400 truncate">
                    {host.profile?.email || 'No email'}
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className={`px-2 py-1 rounded-full text-xs font-medium cursor-help ${
                      isCreator 
                        ? 'bg-purple-100 dark:bg-purple-900/20 text-purple-800 dark:text-purple-200' 
                        : 'bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-200'
                    }`}>
                      {isCreator ? 'Creator' : 'Host'}
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{isCreator ? 'Original creator with full administrative access' : 'Co-host assisting with event management'}</p>
                  </TooltipContent>
                </Tooltip>
                
                {canManageHosts && !isCreator && host.user_id !== currentUserId && (
                  <div className="flex items-center gap-1">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            onClick={() => setEditingHost(editingHost === host.id ? null : host.id)}
                            variant="ghost"
                            size="sm"
                            className="text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 p-1.5 h-8 w-8 transition-all"
                          >
                            <Settings className="w-4 h-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Manage host permissions</p>
                        </TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            onClick={() => handleRemoveHost(host.id, host.profile?.full_name || 'this host')}
                            variant="ghost"
                            size="sm"
                            className="text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 p-1.5 h-8 w-8 transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Remove this host from the event</p>
                        </TooltipContent>
                      </Tooltip>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Permissions Editor */}
        {editingHost && (
          <div className="mt-4 p-4 bg-blue-50/50 dark:bg-blue-900/10 backdrop-blur-sm rounded-xl border border-blue-200/50 dark:border-blue-800/50 shadow-inner">
            <div className="flex items-center gap-2 mb-3">
              <AlertCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span className="text-sm font-medium text-blue-900 dark:text-blue-100">Edit Permissions</span>
            </div>
            <div className="space-y-2">
              {Object.entries(hosts.find(h => h.id === editingHost)?.permissions || {}).map(([permission, value]) => (
                <label key={permission} className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={value}
                    onChange={(e) => {
                      const host = hosts.find(h => h.id === editingHost);
                      if (host) {
                        const newPermissions = {
                          ...host.permissions,
                          [permission]: e.target.checked
                        };
                        handleUpdatePermissions(editingHost, newPermissions);
                      }
                    }}
                    className="rounded border-gray-300 dark:border-gray-600 text-blue-600 focus:ring-blue-500 bg-white dark:bg-gray-800"
                  />
                  <div className="flex items-center gap-2">
                    {getPermissionIcon(permission)}
                    <span className="text-sm text-gray-700 dark:text-gray-300">{getPermissionLabel(permission)}</span>
                  </div>
                </label>
              ))}
            </div>
            <Button
              onClick={() => setEditingHost(null)}
              variant="outline"
              size="sm"
              className="mt-3"
            >
              Done
            </Button>
          </div>
        )}

        {hosts.length === 0 && !isLoading && (
          <div className="text-center py-8">
            <Users className="w-12 h-12 text-gray-400 dark:text-gray-500 mx-auto mb-3" />
            <p className="text-gray-500 dark:text-gray-400">No hosts yet</p>
            {canManageHosts && (
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
                Add hosts to help manage your event
              </p>
            )}
          </div>
        )}

      </div>
    </div>
  </TooltipProvider>
);
}; 
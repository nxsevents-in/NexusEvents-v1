export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[]

export interface Database {
    public: {
        Tables: {
            notifications: {
                Row: {
                    id: string
                    created_at: string
                    user_id: string
                    title: string
                    message: string
                    type: string
                    is_read: boolean
                    link: string | null
                    metadata: Json | null
                    updated_at: string
                }
                Insert: {
                    id?: string
                    created_at?: string
                    user_id: string
                    title: string
                    message: string
                    type: string
                    is_read?: boolean
                    link?: string | null
                    metadata?: Json | null
                    updated_at?: string
                }
                Update: {
                    id?: string
                    created_at?: string
                    user_id?: string
                    title?: string
                    message?: string
                    type?: string
                    is_read?: boolean
                    link?: string | null
                    metadata?: Json | null
                    updated_at?: string
                }
            }
            profiles: {
                Row: {
                    id: string
                    updated_at: string | null
                    username: string | null
                    full_name: string | null
                    avatar_url: string | null
                    website: string | null
                    email: string | null
                    phone: string | null
                    onboarded_at: string | null
                    spotify_connected_at: string | null
                    zoom_connected: boolean | null
                    zoom_user_id: string | null
                    zoom_refresh_token: string | null
                    zoom_email: string | null
                    zoom_name: string | null
                }
                Insert: {
                    id: string
                    updated_at?: string | null
                    username?: string | null
                    full_name?: string | null
                    avatar_url?: string | null
                    website?: string | null
                    email?: string | null
                    phone?: string | null
                    onboarded_at?: string | null
                    spotify_connected_at?: string | null
                    zoom_connected?: boolean | null
                    zoom_user_id?: string | null
                    zoom_refresh_token?: string | null
                    zoom_email?: string | null
                    zoom_name?: string | null
                }
                Update: {
                    id?: string
                    updated_at?: string | null
                    username?: string | null
                    full_name?: string | null
                    avatar_url?: string | null
                    website?: string | null
                    email?: string | null
                    phone?: string | null
                    onboarded_at?: string | null
                    spotify_connected_at?: string | null
                    zoom_connected?: boolean | null
                    zoom_user_id?: string | null
                    zoom_refresh_token?: string | null
                    zoom_email?: string | null
                    zoom_name?: string | null
                }
            }
        }
    }
}
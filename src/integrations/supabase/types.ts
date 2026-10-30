export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      account_imports: {
        Row: {
          created_at: string
          external_username: string
          id: string
          last_synced_at: string | null
          platform: string
          stats: Json | null
          user_id: string
        }
        Insert: {
          created_at?: string
          external_username: string
          id?: string
          last_synced_at?: string | null
          platform: string
          stats?: Json | null
          user_id: string
        }
        Update: {
          created_at?: string
          external_username?: string
          id?: string
          last_synced_at?: string | null
          platform?: string
          stats?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      admin_audit_log: {
        Row: {
          action: string
          admin_email: string | null
          admin_id: string
          created_at: string
          details: Json | null
          id: string
          result: string
          target_id: string | null
          target_kind: string
          target_label: string | null
        }
        Insert: {
          action: string
          admin_email?: string | null
          admin_id: string
          created_at?: string
          details?: Json | null
          id?: string
          result?: string
          target_id?: string | null
          target_kind: string
          target_label?: string | null
        }
        Update: {
          action?: string
          admin_email?: string | null
          admin_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          result?: string
          target_id?: string | null
          target_kind?: string
          target_label?: string | null
        }
        Relationships: []
      }
      admin_settings: {
        Row: {
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      coach_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          personality: string | null
          role: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          personality?: string | null
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          personality?: string | null
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      direct_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          read_at: string | null
          recipient_id: string
          sender_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      feature_usage: {
        Row: {
          created_at: string
          feature: string
          id: string
          last_used_at: string | null
          updated_at: string
          used_count: number
          user_id: string
        }
        Insert: {
          created_at?: string
          feature: string
          id?: string
          last_used_at?: string | null
          updated_at?: string
          used_count?: number
          user_id: string
        }
        Update: {
          created_at?: string
          feature?: string
          id?: string
          last_used_at?: string | null
          updated_at?: string
          used_count?: number
          user_id?: string
        }
        Relationships: []
      }
      fide_games: {
        Row: {
          black_name: string
          black_rating: number | null
          created_at: string
          id: string
          pgn: string | null
          played_on: string | null
          result: string
          source: string | null
          time_class: string | null
          tournament: string | null
          user_id: string
          white_name: string
          white_rating: number | null
        }
        Insert: {
          black_name: string
          black_rating?: number | null
          created_at?: string
          id?: string
          pgn?: string | null
          played_on?: string | null
          result: string
          source?: string | null
          time_class?: string | null
          tournament?: string | null
          user_id: string
          white_name: string
          white_rating?: number | null
        }
        Update: {
          black_name?: string
          black_rating?: number | null
          created_at?: string
          id?: string
          pgn?: string | null
          played_on?: string | null
          result?: string
          source?: string | null
          time_class?: string | null
          tournament?: string | null
          user_id?: string
          white_name?: string
          white_rating?: number | null
        }
        Relationships: []
      }
      friendships: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          status: string
          updated_at: string
        }
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      leaderboard_entries: {
        Row: {
          category: string
          created_at: string
          id: string
          meta: Json | null
          rating: number | null
          score: number
          streak: number
          user_id: string
          username: string
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          meta?: Json | null
          rating?: number | null
          score?: number
          streak?: number
          user_id: string
          username: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          meta?: Json | null
          rating?: number | null
          score?: number
          streak?: number
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      matchmaking_queue: {
        Row: {
          expires_at: string
          id: string
          joined_at: string
          matched_with: string | null
          rating_target: number
          time_mode: string
          user_id: string
          username: string
        }
        Insert: {
          expires_at?: string
          id?: string
          joined_at?: string
          matched_with?: string | null
          rating_target: number
          time_mode: string
          user_id: string
          username: string
        }
        Update: {
          expires_at?: string
          id?: string
          joined_at?: string
          matched_with?: string | null
          rating_target?: number
          time_mode?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_url: string | null
          body: string | null
          created_at: string
          id: string
          kind: string
          read: boolean
          related_id: string | null
          related_kind: string | null
          title: string
          user_id: string
        }
        Insert: {
          action_url?: string | null
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          read?: boolean
          related_id?: string | null
          related_kind?: string | null
          title: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          read?: boolean
          related_id?: string | null
          related_kind?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_requests: {
        Row: {
          amount_idr: number
          created_at: string
          duration: string
          email: string
          id: string
          proof_note: string | null
          status: Database["public"]["Enums"]["payment_status"]
          tier: Database["public"]["Enums"]["premium_tier"]
          user_id: string
          username: string
          verification_token: string | null
          verified_at: string | null
          verified_by: string | null
          whatsapp: string | null
        }
        Insert: {
          amount_idr: number
          created_at?: string
          duration?: string
          email: string
          id?: string
          proof_note?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          tier: Database["public"]["Enums"]["premium_tier"]
          user_id: string
          username: string
          verification_token?: string | null
          verified_at?: string | null
          verified_by?: string | null
          whatsapp?: string | null
        }
        Update: {
          amount_idr?: number
          created_at?: string
          duration?: string
          email?: string
          id?: string
          proof_note?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          tier?: Database["public"]["Enums"]["premium_tier"]
          user_id?: string
          username?: string
          verification_token?: string | null
          verified_at?: string | null
          verified_by?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      premium_subscriptions: {
        Row: {
          expires_at: string | null
          id: string
          source: string | null
          started_at: string
          tier: Database["public"]["Enums"]["premium_tier"]
          updated_at: string
          user_id: string
        }
        Insert: {
          expires_at?: string | null
          id?: string
          source?: string | null
          started_at?: string
          tier?: Database["public"]["Enums"]["premium_tier"]
          updated_at?: string
          user_id: string
        }
        Update: {
          expires_at?: string | null
          id?: string
          source?: string | null
          started_at?: string
          tier?: Database["public"]["Enums"]["premium_tier"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          chesscom_username: string | null
          coach_personality: string | null
          created_at: string
          display_name: string | null
          fide_id: string | null
          lichess_username: string | null
          stalker_data: Json | null
          stalker_score: number | null
          updated_at: string
          user_id: string
          username: string
          whatsapp: string | null
          worldchess_username: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          chesscom_username?: string | null
          coach_personality?: string | null
          created_at?: string
          display_name?: string | null
          fide_id?: string | null
          lichess_username?: string | null
          stalker_data?: Json | null
          stalker_score?: number | null
          updated_at?: string
          user_id: string
          username: string
          whatsapp?: string | null
          worldchess_username?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          chesscom_username?: string | null
          coach_personality?: string | null
          created_at?: string
          display_name?: string | null
          fide_id?: string | null
          lichess_username?: string | null
          stalker_data?: Json | null
          stalker_score?: number | null
          updated_at?: string
          user_id?: string
          username?: string
          whatsapp?: string | null
          worldchess_username?: string | null
        }
        Relationships: []
      }
      redeem_codes: {
        Row: {
          active: boolean
          code_hash: string
          created_at: string
          duration_days: number | null
          grants_role: Database["public"]["Enums"]["app_role"] | null
          grants_tier: Database["public"]["Enums"]["premium_tier"]
          id: string
          label: string
          max_uses: number | null
          single_use_per_user: boolean
          uses_count: number
        }
        Insert: {
          active?: boolean
          code_hash: string
          created_at?: string
          duration_days?: number | null
          grants_role?: Database["public"]["Enums"]["app_role"] | null
          grants_tier?: Database["public"]["Enums"]["premium_tier"]
          id?: string
          label: string
          max_uses?: number | null
          single_use_per_user?: boolean
          uses_count?: number
        }
        Update: {
          active?: boolean
          code_hash?: string
          created_at?: string
          duration_days?: number | null
          grants_role?: Database["public"]["Enums"]["app_role"] | null
          grants_tier?: Database["public"]["Enums"]["premium_tier"]
          id?: string
          label?: string
          max_uses?: number | null
          single_use_per_user?: boolean
          uses_count?: number
        }
        Relationships: []
      }
      redeem_redemptions: {
        Row: {
          code_id: string
          id: string
          redeemed_at: string
          user_id: string
        }
        Insert: {
          code_id: string
          id?: string
          redeemed_at?: string
          user_id: string
        }
        Update: {
          code_id?: string
          id?: string
          redeemed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redeem_redemptions_code_id_fkey"
            columns: ["code_id"]
            isOneToOne: false
            referencedRelation: "redeem_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_games: {
        Row: {
          analysis: Json | null
          black: string | null
          created_at: string
          event: string | null
          id: string
          pgn: string
          result: string | null
          source: string | null
          user_id: string
          white: string | null
        }
        Insert: {
          analysis?: Json | null
          black?: string | null
          created_at?: string
          event?: string | null
          id?: string
          pgn: string
          result?: string | null
          source?: string | null
          user_id: string
          white?: string | null
        }
        Update: {
          analysis?: Json | null
          black?: string | null
          created_at?: string
          event?: string | null
          id?: string
          pgn?: string
          result?: string | null
          source?: string | null
          user_id?: string
          white?: string | null
        }
        Relationships: []
      }
      social_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_posts: {
        Row: {
          body: string | null
          created_at: string
          expires_at: string | null
          id: string
          media_kind: string | null
          media_url: string | null
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          media_kind?: string | null
          media_url?: string | null
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          media_kind?: string | null
          media_url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      redeem_code: { Args: { _code: string }; Returns: Json }
    }
    Enums: {
      app_role: "user" | "admin" | "developer"
      payment_status: "pending" | "verified" | "rejected" | "cancelled"
      premium_tier: "free" | "bronze" | "gold" | "diamond" | "family"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["user", "admin", "developer"],
      payment_status: ["pending", "verified", "rejected", "cancelled"],
      premium_tier: ["free", "bronze", "gold", "diamond", "family"],
    },
  },
} as const

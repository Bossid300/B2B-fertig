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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      candidates: {
        Row: {
          created_at: string
          genre: string
          id: string
          image_url: string
          pitch: string
          spot_id: string
          talent_name: string
          votes_count: number
        }
        Insert: {
          created_at?: string
          genre: string
          id?: string
          image_url: string
          pitch: string
          spot_id: string
          talent_name: string
          votes_count?: number
        }
        Update: {
          created_at?: string
          genre?: string
          id?: string
          image_url?: string
          pitch?: string
          spot_id?: string
          talent_name?: string
          votes_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "candidates_spot_id_fkey"
            columns: ["spot_id"]
            isOneToOne: false
            referencedRelation: "spots"
            referencedColumns: ["id"]
          },
        ]
      }
      spot_management: {
        Row: {
          key_hash: string
          spot_id: string
        }
        Insert: {
          key_hash: string
          spot_id: string
        }
        Update: {
          key_hash?: string
          spot_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spot_management_spot_id_fkey"
            columns: ["spot_id"]
            isOneToOne: true
            referencedRelation: "spots"
            referencedColumns: ["id"]
          },
        ]
      }
      spots: {
        Row: {
          application_ends_at: string
          capacity: number
          created_at: string
          description: string
          event_date: string
          genre: string
          id: string
          is_demo: boolean
          start_time: string
          status: string
          title: string
          venue_name: string
          voting_ends_at: string
          winner_candidate_id: string | null
        }
        Insert: {
          application_ends_at: string
          capacity: number
          created_at?: string
          description: string
          event_date: string
          genre: string
          id?: string
          is_demo?: boolean
          start_time: string
          status?: string
          title: string
          venue_name: string
          voting_ends_at: string
          winner_candidate_id?: string | null
        }
        Update: {
          application_ends_at?: string
          capacity?: number
          created_at?: string
          description?: string
          event_date?: string
          genre?: string
          id?: string
          is_demo?: boolean
          start_time?: string
          status?: string
          title?: string
          venue_name?: string
          voting_ends_at?: string
          winner_candidate_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "winner_same_spot"
            columns: ["id", "winner_candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["spot_id", "id"]
          },
        ]
      }
      votes: {
        Row: {
          candidate_id: string
          created_at: string
          id: string
          spot_id: string
          voter_key: string
        }
        Insert: {
          candidate_id: string
          created_at?: string
          id?: string
          spot_id: string
          voter_key: string
        }
        Update: {
          candidate_id?: string
          created_at?: string
          id?: string
          spot_id?: string
          voter_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "votes_spot_id_candidate_id_fkey"
            columns: ["spot_id", "candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["spot_id", "id"]
          },
          {
            foreignKeyName: "votes_spot_id_fkey"
            columns: ["spot_id"]
            isOneToOne: false
            referencedRelation: "spots"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_to_spot: {
        Args: {
          p_genre: string
          p_image: string
          p_name: string
          p_pitch: string
          p_spot: string
        }
        Returns: string
      }
      cast_spot_vote: {
        Args: { p_candidate: string; p_spot: string; p_voter: string }
        Returns: string
      }
      create_free_spot: {
        Args: { p_data: Json; p_key: string }
        Returns: string
      }
      my_spot_vote: {
        Args: { p_spot: string; p_voter: string }
        Returns: string
      }
      set_spot_phase: {
        Args: { p_key?: string; p_phase: string; p_spot: string }
        Returns: undefined
      }
      spot_phase: {
        Args: { s: Database["public"]["Tables"]["spots"]["Row"] }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const

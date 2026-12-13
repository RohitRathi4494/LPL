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
    PostgrestVersion: "14.15"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      auction_state: {
        Row: {
          current_bid: number | null
          current_bid_franchise_id: string | null
          current_category: string | null
          current_player_id: string | null
          current_result: string | null
          current_result_amount: number | null
          current_result_franchise_id: string | null
          current_result_via_rtm: boolean
          id: string
          round: number
          status: string
          updated_at: string
        }
        Insert: {
          current_bid?: number | null
          current_bid_franchise_id?: string | null
          current_category?: string | null
          current_player_id?: string | null
          current_result?: string | null
          current_result_amount?: number | null
          current_result_franchise_id?: string | null
          current_result_via_rtm?: boolean
          id?: string
          round?: number
          status?: string
          updated_at?: string
        }
        Update: {
          current_bid?: number | null
          current_bid_franchise_id?: string | null
          current_category?: string | null
          current_player_id?: string | null
          current_result?: string | null
          current_result_amount?: number | null
          current_result_franchise_id?: string | null
          current_result_via_rtm?: boolean
          id?: string
          round?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "auction_state_current_bid_franchise_id_fkey"
            columns: ["current_bid_franchise_id"]
            isOneToOne: false
            referencedRelation: "franchises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_state_current_player_id_fkey"
            columns: ["current_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_state_current_player_id_fkey"
            columns: ["current_player_id"]
            isOneToOne: false
            referencedRelation: "players_public"
            referencedColumns: ["id"]
          },
        ]
      }
      balls: {
        Row: {
          ball_number: number
          batter_player_id: string | null
          bowler_player_id: string | null
          created_at: string
          id: string
          innings_id: string
          is_bye: boolean
          is_legbye: boolean
          is_noball: boolean
          is_wicket: boolean
          is_wide: boolean
          over_number: number
          runs: number
          wicket_type: string | null
        }
        Insert: {
          ball_number: number
          batter_player_id?: string | null
          bowler_player_id?: string | null
          created_at?: string
          id?: string
          innings_id: string
          is_bye?: boolean
          is_legbye?: boolean
          is_noball?: boolean
          is_wicket?: boolean
          is_wide?: boolean
          over_number: number
          runs?: number
          wicket_type?: string | null
        }
        Update: {
          ball_number?: number
          batter_player_id?: string | null
          bowler_player_id?: string | null
          created_at?: string
          id?: string
          innings_id?: string
          is_bye?: boolean
          is_legbye?: boolean
          is_noball?: boolean
          is_wicket?: boolean
          is_wide?: boolean
          over_number?: number
          runs?: number
          wicket_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "balls_batter_player_id_fkey"
            columns: ["batter_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "balls_batter_player_id_fkey"
            columns: ["batter_player_id"]
            isOneToOne: false
            referencedRelation: "players_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "balls_bowler_player_id_fkey"
            columns: ["bowler_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "balls_bowler_player_id_fkey"
            columns: ["bowler_player_id"]
            isOneToOne: false
            referencedRelation: "players_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "balls_innings_id_fkey"
            columns: ["innings_id"]
            isOneToOne: false
            referencedRelation: "innings"
            referencedColumns: ["id"]
          },
        ]
      }
      bids: {
        Row: {
          amount: number
          created_at: string
          franchise_id: string
          id: string
          player_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          franchise_id: string
          id?: string
          player_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          franchise_id?: string
          id?: string
          player_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bids_franchise_id_fkey"
            columns: ["franchise_id"]
            isOneToOne: false
            referencedRelation: "franchises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bids_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bids_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players_public"
            referencedColumns: ["id"]
          },
        ]
      }
      franchises: {
        Row: {
          created_at: string
          id: string
          logo_url: string | null
          name: string
          nrr: number | null
          owner_name: string | null
          played_season_1: boolean
          pool: string | null
          purse_remaining: number
          purse_total: number
          rtm_against_count: number
          rtm_used: number
          short_code: string | null
          topup_1_used: boolean
          topup_2_used: boolean
        }
        Insert: {
          created_at?: string
          id?: string
          logo_url?: string | null
          name: string
          nrr?: number | null
          owner_name?: string | null
          played_season_1?: boolean
          pool?: string | null
          purse_remaining: number
          purse_total: number
          rtm_against_count?: number
          rtm_used?: number
          short_code?: string | null
          topup_1_used?: boolean
          topup_2_used?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          logo_url?: string | null
          name?: string
          nrr?: number | null
          owner_name?: string | null
          played_season_1?: boolean
          pool?: string | null
          purse_remaining?: number
          purse_total?: number
          rtm_against_count?: number
          rtm_used?: number
          short_code?: string | null
          topup_1_used?: boolean
          topup_2_used?: boolean
        }
        Relationships: []
      }
      innings: {
        Row: {
          batting_franchise_id: string
          id: string
          innings_number: number
          match_id: string
          overs: number
          total_runs: number
          total_wickets: number
        }
        Insert: {
          batting_franchise_id: string
          id?: string
          innings_number: number
          match_id: string
          overs?: number
          total_runs?: number
          total_wickets?: number
        }
        Update: {
          batting_franchise_id?: string
          id?: string
          innings_number?: number
          match_id?: string
          overs?: number
          total_runs?: number
          total_wickets?: number
        }
        Relationships: [
          {
            foreignKeyName: "innings_batting_franchise_id_fkey"
            columns: ["batting_franchise_id"]
            isOneToOne: false
            referencedRelation: "franchises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "innings_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      league_settings: {
        Row: {
          auction_day_at: string | null
          base_price: Json
          bid_increment: number
          categories: Json
          created_at: string
          default_purse: number
          franchise_count: number
          id: string
          legend_base_price: Json
          owner_base_price: Json
          purse_per_franchise: number
          registration_closes_at: string | null
          registration_fee: number
          registration_open: boolean
          retention_base_price: Json
          rtm_max_against: number
          rtm_per_franchise: number
          season: string
          season_starts_at: string | null
          season_starts_note: string | null
          squad_max: number
          squad_max_per_franchise: number
          squad_min: number
          squad_min_per_franchise: number
          step_price: Json
          topup_1: number
          topup_2: number
          upi_id: string | null
          upi_qr_url: string | null
          matchday_size: number
          young_player_cap: number
          age_as_of: string
          core_category_cap: Json
          matchday_category_cap: Json
          ground_name: string | null
          ground_tagline: string | null
          ground_address: string | null
          ground_map_url: string | null
          ground_lat: number | null
          ground_lng: number | null
          ground_whatsapp: string | null
          youtube_channel_url: string | null
          instagram_url: string | null
          hero_video_r2_key: string | null
          hero_poster_r2_key: string | null
          stat_clients: number | null
          stat_years: number | null
          stat_matches_hosted: number | null
          min_age: number
          senior_age: number
          legends_also_trained: string[] | null
          removal_contact_email: string | null
        }
        Insert: {
          auction_day_at?: string | null
          base_price?: Json
          bid_increment?: number
          categories?: Json
          created_at?: string
          default_purse?: number
          franchise_count?: number
          id?: string
          legend_base_price?: Json
          owner_base_price?: Json
          purse_per_franchise?: number
          registration_closes_at?: string | null
          registration_fee?: number
          registration_open?: boolean
          retention_base_price?: Json
          rtm_max_against?: number
          rtm_per_franchise?: number
          season?: string
          season_starts_at?: string | null
          season_starts_note?: string | null
          squad_max?: number
          squad_max_per_franchise?: number
          squad_min?: number
          squad_min_per_franchise?: number
          step_price?: Json
          topup_1?: number
          topup_2?: number
          upi_id?: string | null
          upi_qr_url?: string | null
          matchday_size?: number
          young_player_cap?: number
          age_as_of?: string
          core_category_cap?: Json
          matchday_category_cap?: Json
          ground_name?: string | null
          ground_tagline?: string | null
          ground_address?: string | null
          ground_map_url?: string | null
          ground_lat?: number | null
          ground_lng?: number | null
          ground_whatsapp?: string | null
          youtube_channel_url?: string | null
          instagram_url?: string | null
          hero_video_r2_key?: string | null
          hero_poster_r2_key?: string | null
          stat_clients?: number | null
          stat_years?: number | null
          stat_matches_hosted?: number | null
          min_age?: number
          senior_age?: number
          legends_also_trained?: string[] | null
          removal_contact_email?: string | null
        }
        Update: {
          auction_day_at?: string | null
          base_price?: Json
          bid_increment?: number
          categories?: Json
          created_at?: string
          default_purse?: number
          franchise_count?: number
          id?: string
          legend_base_price?: Json
          owner_base_price?: Json
          purse_per_franchise?: number
          registration_closes_at?: string | null
          registration_fee?: number
          registration_open?: boolean
          retention_base_price?: Json
          rtm_max_against?: number
          rtm_per_franchise?: number
          season?: string
          season_starts_at?: string | null
          season_starts_note?: string | null
          squad_max?: number
          squad_max_per_franchise?: number
          squad_min?: number
          squad_min_per_franchise?: number
          step_price?: Json
          topup_1?: number
          topup_2?: number
          upi_id?: string | null
          upi_qr_url?: string | null
          matchday_size?: number
          young_player_cap?: number
          age_as_of?: string
          core_category_cap?: Json
          matchday_category_cap?: Json
          ground_name?: string | null
          ground_tagline?: string | null
          ground_address?: string | null
          ground_map_url?: string | null
          ground_lat?: number | null
          ground_lng?: number | null
          ground_whatsapp?: string | null
          youtube_channel_url?: string | null
          instagram_url?: string | null
          hero_video_r2_key?: string | null
          hero_poster_r2_key?: string | null
          stat_clients?: number | null
          stat_years?: number | null
          stat_matches_hosted?: number | null
          min_age?: number
          senior_age?: number
          legends_also_trained?: string[] | null
          removal_contact_email?: string | null
        }
        Relationships: []
      }
      legends: {
        Row: {
          id: string
          name: string
          country: string | null
          team_or_role: string | null
          visit_type: string | null
          visit_month: string | null
          r2_key: string
          alt_text: string
          youtube_id: string | null
          quote: string | null
          is_featured: boolean
          display_order: number
          is_visible: boolean
          permission_confirmed: boolean
          permission_note: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          country?: string | null
          team_or_role?: string | null
          visit_type?: string | null
          visit_month?: string | null
          r2_key: string
          alt_text: string
          youtube_id?: string | null
          quote?: string | null
          is_featured?: boolean
          display_order?: number
          is_visible?: boolean
          permission_confirmed?: boolean
          permission_note?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          country?: string | null
          team_or_role?: string | null
          visit_type?: string | null
          visit_month?: string | null
          r2_key?: string
          alt_text?: string
          youtube_id?: string | null
          quote?: string | null
          is_featured?: boolean
          display_order?: number
          is_visible?: boolean
          permission_confirmed?: boolean
          permission_note?: string | null
          created_at?: string
        }
        Relationships: []
      }
      reels: {
        Row: {
          id: string
          youtube_id: string
          video_format: string
          title: string | null
          person_name: string
          person_role: string | null
          quote: string | null
          duration_label: string | null
          custom_poster_r2_key: string | null
          display_order: number
          is_visible: boolean
          permission_confirmed: boolean
          created_at: string
        }
        Insert: {
          id?: string
          youtube_id: string
          video_format?: string
          title?: string | null
          person_name: string
          person_role?: string | null
          quote?: string | null
          duration_label?: string | null
          custom_poster_r2_key?: string | null
          display_order?: number
          is_visible?: boolean
          permission_confirmed?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          youtube_id?: string
          video_format?: string
          title?: string | null
          person_name?: string
          person_role?: string | null
          quote?: string | null
          duration_label?: string | null
          custom_poster_r2_key?: string | null
          display_order?: number
          is_visible?: boolean
          permission_confirmed?: boolean
          created_at?: string
        }
        Relationships: []
      }
      ground_media: {
        Row: {
          id: string
          kind: string
          section: string
          title: string | null
          caption: string | null
          alt_text: string | null
          r2_key: string | null
          youtube_id: string | null
          video_format: string | null
          person_name: string | null
          person_role: string | null
          quote: string | null
          is_featured: boolean
          display_order: number
          is_visible: boolean
          consent_confirmed: boolean
          created_at: string
        }
        Insert: {
          id?: string
          kind: string
          section: string
          title?: string | null
          caption?: string | null
          alt_text?: string | null
          r2_key?: string | null
          youtube_id?: string | null
          video_format?: string | null
          person_name?: string | null
          person_role?: string | null
          quote?: string | null
          is_featured?: boolean
          display_order?: number
          is_visible?: boolean
          consent_confirmed?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          kind?: string
          section?: string
          title?: string | null
          caption?: string | null
          alt_text?: string | null
          r2_key?: string | null
          youtube_id?: string | null
          video_format?: string | null
          person_name?: string | null
          person_role?: string | null
          quote?: string | null
          is_featured?: boolean
          display_order?: number
          is_visible?: boolean
          consent_confirmed?: boolean
          created_at?: string
        }
        Relationships: []
      }
      clients: {
        Row: {
          id: string
          name: string
          logo_r2_key: string | null
          website_url: string | null
          category: string | null
          display_order: number
          is_visible: boolean
          permission_confirmed: boolean
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          logo_r2_key?: string | null
          website_url?: string | null
          category?: string | null
          display_order?: number
          is_visible?: boolean
          permission_confirmed?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          logo_r2_key?: string | null
          website_url?: string | null
          category?: string | null
          display_order?: number
          is_visible?: boolean
          permission_confirmed?: boolean
          created_at?: string
        }
        Relationships: []
      }
      ground_facts: {
        Row: {
          id: string
          label: string
          value: string | null
          icon: string | null
          display_order: number
          is_visible: boolean
          created_at: string
        }
        Insert: {
          id?: string
          label: string
          value?: string | null
          icon?: string | null
          display_order?: number
          is_visible?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          label?: string
          value?: string | null
          icon?: string | null
          display_order?: number
          is_visible?: boolean
          created_at?: string
        }
        Relationships: []
      }
      faqs: {
        Row: {
          id: string
          question: string
          answer: string
          display_order: number
          is_visible: boolean
          created_at: string
        }
        Insert: {
          id?: string
          question: string
          answer: string
          display_order?: number
          is_visible?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          question?: string
          answer?: string
          display_order?: number
          is_visible?: boolean
          created_at?: string
        }
        Relationships: []
      }
      site_popups: {
        Row: {
          id: string
          title: string
          badge: string | null
          body: string | null
          stats: Json
          cta_label: string
          cta_href: string
          footnote: string | null
          enabled: boolean
          starts_at: string | null
          ends_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          title: string
          badge?: string | null
          body?: string | null
          stats?: Json
          cta_label?: string
          cta_href?: string
          footnote?: string | null
          enabled?: boolean
          starts_at?: string | null
          ends_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          title?: string
          badge?: string | null
          body?: string | null
          stats?: Json
          cta_label?: string
          cta_href?: string
          footnote?: string | null
          enabled?: boolean
          starts_at?: string | null
          ends_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      matches: {
        Row: {
          franchise_a_id: string
          franchise_b_id: string
          ground: string | null
          id: string
          match_number: number | null
          pool: string | null
          result_margin: number | null
          result_note: string | null
          result_type: string | null
          scheduled_at: string
          stage: string
          status: string
          toss_winner_id: string | null
          winner_id: string | null
        }
        Insert: {
          franchise_a_id: string
          franchise_b_id: string
          ground?: string | null
          id?: string
          match_number?: number | null
          pool?: string | null
          result_margin?: number | null
          result_note?: string | null
          result_type?: string | null
          scheduled_at: string
          stage?: string
          status?: string
          toss_winner_id?: string | null
          winner_id?: string | null
        }
        Update: {
          franchise_a_id?: string
          franchise_b_id?: string
          ground?: string | null
          id?: string
          match_number?: number | null
          pool?: string | null
          result_margin?: number | null
          result_note?: string | null
          result_type?: string | null
          scheduled_at?: string
          stage?: string
          status?: string
          toss_winner_id?: string | null
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_franchise_a_id_fkey"
            columns: ["franchise_a_id"]
            isOneToOne: false
            referencedRelation: "franchises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_franchise_b_id_fkey"
            columns: ["franchise_b_id"]
            isOneToOne: false
            referencedRelation: "franchises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_toss_winner_id_fkey"
            columns: ["toss_winner_id"]
            isOneToOne: false
            referencedRelation: "franchises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_winner_id_fkey"
            columns: ["winner_id"]
            isOneToOne: false
            referencedRelation: "franchises"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          aadhaar_doc_key: string | null
          aadhaar_back_doc_key: string | null
          aadhaar_last4: string | null
          aadhaar_path: string | null
          aadhaar_reminded_at: string | null
          aadhaar_verified: boolean
          achievements: string | null
          age: number
          consent_at: string | null
          payment_amount: number | null
          payment_screenshot_key: string | null
          payment_utr: string | null
          payment_verified: boolean
          payment_verified_at: string | null
          payment_verified_by: string | null
          assigned_category: string | null
          batting_average: string | null
          batting_strike_rate: string | null
          batting_style: string | null
          bowling_strike_rate: string | null
          bowling_style: string | null
          company: string | null
          cricheroes_url: string | null
          dob: string | null
          economy: string | null
          email: string | null
          full_name: string
          id: string
          jersey_name: string | null
          jersey_number: string | null
          linkedin_url: string | null
          locality: string | null
          lower_size: string | null
          matches_played: string | null
          medical_history: string | null
          medical_injury: string | null
          sleeve_type: string | null
          phone: string
          photo_url: string | null
          preferred_category: string | null
          previous_team: string | null
          professional_cricket_history: string | null
          registration_code: string | null
          registration_fee_agreed: boolean
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          role: string | null
          roles: string[]
          runs_scored: string | null
          status: string
          submitted_at: string
          tshirt_size: string | null
          wickets_taken: string | null
          work_email: string | null
        }
        Insert: {
          aadhaar_last4?: string | null
          aadhaar_path?: string | null
          aadhaar_doc_key?: string | null
          aadhaar_back_doc_key?: string | null
          aadhaar_reminded_at?: string | null
          aadhaar_verified?: boolean
          achievements?: string | null
          age: number
          consent_at?: string | null
          payment_amount?: number | null
          payment_screenshot_key?: string | null
          payment_utr?: string | null
          payment_verified?: boolean
          payment_verified_at?: string | null
          payment_verified_by?: string | null
          assigned_category?: string | null
          batting_average?: string | null
          batting_strike_rate?: string | null
          batting_style?: string | null
          bowling_strike_rate?: string | null
          bowling_style?: string | null
          company?: string | null
          cricheroes_url?: string | null
          dob?: string | null
          economy?: string | null
          email?: string | null
          full_name: string
          id?: string
          jersey_name?: string | null
          jersey_number?: string | null
          linkedin_url?: string | null
          locality?: string | null
          lower_size?: string | null
          matches_played?: string | null
          medical_history?: string | null
          medical_injury?: string | null
          sleeve_type?: string | null
          phone: string
          photo_url?: string | null
          preferred_category?: string | null
          previous_team?: string | null
          professional_cricket_history?: string | null
          registration_code?: string | null
          registration_fee_agreed?: boolean
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role?: string | null
          roles?: string[]
          runs_scored?: string | null
          status?: string
          submitted_at?: string
          tshirt_size?: string | null
          wickets_taken?: string | null
          work_email?: string | null
        }
        Update: {
          aadhaar_last4?: string | null
          aadhaar_path?: string | null
          aadhaar_doc_key?: string | null
          aadhaar_back_doc_key?: string | null
          aadhaar_reminded_at?: string | null
          aadhaar_verified?: boolean
          achievements?: string | null
          age?: number
          consent_at?: string | null
          payment_amount?: number | null
          payment_screenshot_key?: string | null
          payment_utr?: string | null
          payment_verified?: boolean
          payment_verified_at?: string | null
          payment_verified_by?: string | null
          assigned_category?: string | null
          batting_average?: string | null
          batting_strike_rate?: string | null
          batting_style?: string | null
          bowling_strike_rate?: string | null
          bowling_style?: string | null
          company?: string | null
          cricheroes_url?: string | null
          dob?: string | null
          economy?: string | null
          email?: string | null
          full_name?: string
          id?: string
          jersey_name?: string | null
          jersey_number?: string | null
          linkedin_url?: string | null
          locality?: string | null
          lower_size?: string | null
          matches_played?: string | null
          medical_history?: string | null
          medical_injury?: string | null
          sleeve_type?: string | null
          phone?: string
          photo_url?: string | null
          preferred_category?: string | null
          previous_team?: string | null
          professional_cricket_history?: string | null
          registration_code?: string | null
          registration_fee_agreed?: boolean
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role?: string | null
          roles?: string[]
          runs_scored?: string | null
          status?: string
          submitted_at?: string
          tshirt_size?: string | null
          wickets_taken?: string | null
          work_email?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "players_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          franchise_id: string | null
          full_name: string | null
          id: string
          role: string
        }
        Insert: {
          created_at?: string
          franchise_id?: string | null
          full_name?: string | null
          id: string
          role: string
        }
        Update: {
          created_at?: string
          franchise_id?: string | null
          full_name?: string | null
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_franchise_id_fkey"
            columns: ["franchise_id"]
            isOneToOne: false
            referencedRelation: "franchises"
            referencedColumns: ["id"]
          },
        ]
      }
      sponsor_enquiries: {
        Row: {
          company: string
          contact_name: string
          created_at: string
          email: string
          id: string
          message: string | null
          phone: string | null
          status: string
          tier_interest: string | null
        }
        Insert: {
          company: string
          contact_name: string
          created_at?: string
          email: string
          id?: string
          message?: string | null
          phone?: string | null
          status?: string
          tier_interest?: string | null
        }
        Update: {
          company?: string
          contact_name?: string
          created_at?: string
          email?: string
          id?: string
          message?: string | null
          phone?: string | null
          status?: string
          tier_interest?: string | null
        }
        Relationships: []
      }
      sponsors: {
        Row: {
          display_order: number
          id: string
          logo_url: string | null
          name: string
          tier: string | null
          website_url: string | null
        }
        Insert: {
          display_order?: number
          id?: string
          logo_url?: string | null
          name: string
          tier?: string | null
          website_url?: string | null
        }
        Update: {
          display_order?: number
          id?: string
          logo_url?: string | null
          name?: string
          tier?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      auction_log: {
        Row: {
          action: string
          amount: number | null
          created_at: string
          franchise_id: string | null
          id: string
          payload: Json
          player_id: string | null
          undone_at: string | null
        }
        Insert: {
          action: string
          amount?: number | null
          created_at?: string
          franchise_id?: string | null
          id?: string
          payload?: Json
          player_id?: string | null
          undone_at?: string | null
        }
        Update: {
          action?: string
          amount?: number | null
          created_at?: string
          franchise_id?: string | null
          id?: string
          payload?: Json
          player_id?: string | null
          undone_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "auction_log_franchise_id_fkey"
            columns: ["franchise_id"]
            isOneToOne: false
            referencedRelation: "franchises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_log_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_log_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players_public"
            referencedColumns: ["id"]
          },
        ]
      }
      registration_log: {
        Row: {
          context: Json
          correlation_id: string | null
          created_at: string
          detail: string | null
          error_code: string | null
          error_message: string | null
          id: string
          registration_code: string | null
          step: string
          success: boolean
        }
        Insert: {
          context?: Json
          correlation_id?: string | null
          created_at?: string
          detail?: string | null
          error_code?: string | null
          error_message?: string | null
          id?: string
          registration_code?: string | null
          step: string
          success: boolean
        }
        Update: {
          context?: Json
          correlation_id?: string | null
          created_at?: string
          detail?: string | null
          error_code?: string | null
          error_message?: string | null
          id?: string
          registration_code?: string | null
          step?: string
          success?: boolean
        }
        Relationships: []
      }
      whatsapp_log: {
        Row: {
          created_at: string
          event: string
          id: string
          player_id: string | null
          success: boolean
        }
        Insert: {
          created_at?: string
          event: string
          id?: string
          player_id?: string | null
          success: boolean
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          player_id?: string | null
          success?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_log_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      squad_members: {
        Row: {
          acquisition_type: string
          category_at_acquisition: string | null
          created_at: string
          display_as_owner: boolean
          display_order: number | null
          franchise_id: string
          id: string
          player_id: string
          price: number
        }
        Insert: {
          acquisition_type: string
          category_at_acquisition?: string | null
          created_at?: string
          display_as_owner?: boolean
          display_order?: number | null
          franchise_id: string
          id?: string
          player_id: string
          price?: number
        }
        Update: {
          acquisition_type?: string
          category_at_acquisition?: string | null
          created_at?: string
          display_as_owner?: boolean
          display_order?: number | null
          franchise_id?: string
          id?: string
          player_id?: string
          price?: number
        }
        Relationships: [
          {
            foreignKeyName: "squad_members_franchise_id_fkey"
            columns: ["franchise_id"]
            isOneToOne: false
            referencedRelation: "franchises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squad_members_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squad_members_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "players_public"
            referencedColumns: ["id"]
          },
        ]
      }
      squads: {
        Row: {
          created_at: string
          franchise_id: string
          id: string
          player_id: string
          round: number
          sold_price: number
        }
        Insert: {
          created_at?: string
          franchise_id: string
          id?: string
          player_id: string
          round?: number
          sold_price: number
        }
        Update: {
          created_at?: string
          franchise_id?: string
          id?: string
          player_id?: string
          round?: number
          sold_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "squads_franchise_id_fkey"
            columns: ["franchise_id"]
            isOneToOne: false
            referencedRelation: "franchises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "players_public"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlists: {
        Row: {
          created_at: string
          franchise_id: string
          id: string
          player_id: string
          remarks: string | null
          target_amount: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          franchise_id: string
          id?: string
          player_id: string
          remarks?: string | null
          target_amount?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          franchise_id?: string
          id?: string
          player_id?: string
          remarks?: string | null
          target_amount?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlists_franchise_id_fkey"
            columns: ["franchise_id"]
            isOneToOne: false
            referencedRelation: "franchises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlists_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      players_pool: {
        Row: {
          age: number | null
          assigned_category: string | null
          batting_average: string | null
          batting_strike_rate: string | null
          bowling_strike_rate: string | null
          cricheroes_url: string | null
          economy: string | null
          full_name: string | null
          id: string | null
          matches_played: string | null
          photo_url: string | null
          roles: string[] | null
          runs_scored: string | null
          wickets_taken: string | null
        }
        Relationships: []
      }
      players_public: {
        Row: {
          age: number | null
          assigned_category: string | null
          batting_average: string | null
          batting_strike_rate: string | null
          batting_style: string | null
          bowling_strike_rate: string | null
          bowling_style: string | null
          cricheroes_url: string | null
          economy: string | null
          full_name: string | null
          id: string | null
          jersey_number: string | null
          matches_played: string | null
          photo_url: string | null
          role: string | null
          roles: string[] | null
          runs_scored: string | null
          wickets_taken: string | null
        }
        Insert: {
          age?: number | null
          assigned_category?: string | null
          batting_average?: string | null
          batting_strike_rate?: string | null
          batting_style?: string | null
          bowling_strike_rate?: string | null
          bowling_style?: string | null
          cricheroes_url?: string | null
          economy?: string | null
          full_name?: string | null
          id?: string | null
          jersey_number?: string | null
          matches_played?: string | null
          photo_url?: string | null
          role?: string | null
          roles?: string[] | null
          runs_scored?: string | null
          wickets_taken?: string | null
        }
        Update: {
          age?: number | null
          assigned_category?: string | null
          batting_average?: string | null
          batting_strike_rate?: string | null
          batting_style?: string | null
          bowling_strike_rate?: string | null
          bowling_style?: string | null
          cricheroes_url?: string | null
          economy?: string | null
          full_name?: string | null
          id?: string | null
          jersey_number?: string | null
          matches_played?: string | null
          photo_url?: string | null
          role?: string | null
          roles?: string[] | null
          runs_scored?: string | null
          wickets_taken?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      apply_topup: { Args: { p_franchise: string; p_which: number }; Returns: Json }
      check_phone_registered: { Args: { p_phone: string }; Returns: number }
      current_app_role: { Args: never; Returns: string }
      current_franchise_id: { Args: never; Returns: string }
      is_auction_staff: { Args: never; Returns: boolean }
      lock_squad_member: {
        Args: { p_franchise: string; p_player: string; p_type: string }
        Returns: Json
      }
      mark_player_unsold: { Args: { p_player: string }; Returns: Json }
      my_squad_contacts: {
        Args: never
        Returns: { player_id: string; phone: string | null }[]
      }
      release_player: { Args: { p_player: string }; Returns: Json }
      post_release_player: { Args: { p_player: string }; Returns: Json }
      post_add_player: {
        Args: { p_franchise: string; p_player: string }
        Returns: Json
      }
      post_replace_player: {
        Args: { p_franchise: string; p_out_player: string; p_in_player: string }
        Returns: Json
      }
      reset_auction: { Args: never; Returns: Json }
      unlock_squad_member: { Args: { p_player: string }; Returns: Json }
      sell_player: {
        Args: { p_player: string; p_franchise: string; p_amount: number }
        Returns: Json
      }
      sell_player_rtm: {
        Args: {
          p_player: string
          p_rtm_franchise: string
          p_primary_franchise: string
          p_amount: number
        }
        Returns: Json
      }
      undo_last_action: { Args: never; Returns: Json }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

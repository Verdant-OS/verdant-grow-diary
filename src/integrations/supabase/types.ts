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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      action_queue: {
        Row: {
          action_type: string
          approved_at: string | null
          completed_at: string | null
          created_at: string
          dedupe_key: string | null
          grow_id: string
          id: string
          originating_timeline_events: NonNullable<Json>
          plant_id: string | null
          reason: string
          rejected_at: string | null
          risk_level: string
          source: string
          status: string
          suggested_change: string
          target_device: string | null
          target_metric: string | null
          tent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          approved_at?: string | null
          completed_at?: string | null
          created_at?: string
          dedupe_key?: string | null
          grow_id: string
          id?: string
          originating_timeline_events?: NonNullable<Json>
          plant_id?: string | null
          reason: string
          rejected_at?: string | null
          risk_level?: string
          source?: string
          status?: string
          suggested_change: string
          target_device?: string | null
          target_metric?: string | null
          tent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          action_type?: string
          approved_at?: string | null
          completed_at?: string | null
          created_at?: string
          dedupe_key?: string | null
          grow_id?: string
          id?: string
          originating_timeline_events?: NonNullable<Json>
          plant_id?: string | null
          reason?: string
          rejected_at?: string | null
          risk_level?: string
          source?: string
          status?: string
          suggested_change?: string
          target_device?: string | null
          target_metric?: string | null
          tent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "action_queue_grow_id_fkey"
            columns: ["grow_id"]
            isOneToOne: false
            referencedRelation: "grows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "action_queue_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "action_queue_tent_id_fkey"
            columns: ["tent_id"]
            isOneToOne: false
            referencedRelation: "tents"
            referencedColumns: ["id"]
          },
        ]
      }
      action_queue_events: {
        Row: {
          action_queue_id: string
          created_at: string
          event_type: string
          grow_id: string
          id: string
          new_status: string | null
          note: string | null
          previous_status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_queue_id: string
          created_at?: string
          event_type: string
          grow_id: string
          id?: string
          new_status?: string | null
          note?: string | null
          previous_status?: string | null
          user_id?: string
        }
        Update: {
          action_queue_id?: string
          created_at?: string
          event_type?: string
          grow_id?: string
          id?: string
          new_status?: string | null
          note?: string | null
          previous_status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "action_queue_events_action_queue_id_fkey"
            columns: ["action_queue_id"]
            isOneToOne: false
            referencedRelation: "action_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "action_queue_events_grow_id_fkey"
            columns: ["grow_id"]
            isOneToOne: false
            referencedRelation: "grows"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_credit_grants: {
        Row: {
          created_at: string
          credits: number
          environment: string
          expires_at: string | null
          grant_ref: string | null
          id: string
          kind: string
          meta: NonNullable<Json>
          paddle_transaction_id: string | null
          reverses: string | null
          sku: string | null
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits: number
          environment: string
          expires_at?: string | null
          grant_ref?: string | null
          id?: string
          kind?: string
          meta?: NonNullable<Json>
          paddle_transaction_id?: string | null
          reverses?: string | null
          sku?: string | null
          source?: string
          user_id: string
        }
        Update: {
          created_at?: string
          credits?: number
          environment?: string
          expires_at?: string | null
          grant_ref?: string | null
          id?: string
          kind?: string
          meta?: NonNullable<Json>
          paddle_transaction_id?: string | null
          reverses?: string | null
          sku?: string | null
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_credit_grants_reverses_fkey"
            columns: ["reverses"]
            isOneToOne: false
            referencedRelation: "ai_credit_grants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_credit_spend_results: {
        Row: {
          feature: string
          recorded_at: string
          result: NonNullable<Json>
          spend_id: string
        }
        ComputedFields: never
        Insert: {
          feature: string
          recorded_at?: string
          result: NonNullable<Json>
          spend_id: string
        }
        Update: {
          feature?: string
          recorded_at?: string
          result?: NonNullable<Json>
          spend_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_credit_spend_results_spend_id_fkey"
            columns: ["spend_id"]
            isOneToOne: true
            referencedRelation: "ai_credit_spends"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_credit_spends: {
        Row: {
          created_at: string
          feature: string
          grow_id: string | null
          id: string
          idempotency_key: string
          meta: NonNullable<Json>
          model_tier: string
          period_key: string
          refund_of: string | null
          result: Json | null
          status: string
          user_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feature: string
          grow_id?: string | null
          id?: string
          idempotency_key: string
          meta?: NonNullable<Json>
          model_tier: string
          period_key: string
          refund_of?: string | null
          result?: Json | null
          status: string
          user_id: string
          weight: number
        }
        Update: {
          created_at?: string
          feature?: string
          grow_id?: string | null
          id?: string
          idempotency_key?: string
          meta?: NonNullable<Json>
          model_tier?: string
          period_key?: string
          refund_of?: string | null
          result?: Json | null
          status?: string
          user_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "ai_credit_spends_refund_of_fkey"
            columns: ["refund_of"]
            isOneToOne: false
            referencedRelation: "ai_credit_spends"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_doctor_review_completions: {
        Row: {
          completed_at: string
          recorded_by: string
          spend_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          recorded_by?: string
          spend_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          recorded_by?: string
          spend_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_doctor_review_completions_spend_id_fkey"
            columns: ["spend_id"]
            isOneToOne: true
            referencedRelation: "ai_credit_spends"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_doctor_review_evidence_receipts: {
        Row: {
          evidence: NonNullable<Json>
          model_id: string
          prompt_contract_version: string
          prompt_hmac_key_id: string
          prompt_hmac_sha256: string
          recorded_at: string
          session_id: string | null
          spend_id: string
          tool_schema_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          evidence: NonNullable<Json>
          model_id: string
          prompt_contract_version: string
          prompt_hmac_key_id: string
          prompt_hmac_sha256: string
          recorded_at?: string
          session_id?: string | null
          spend_id: string
          tool_schema_version: string
          user_id: string
        }
        Update: {
          evidence?: NonNullable<Json>
          model_id?: string
          prompt_contract_version?: string
          prompt_hmac_key_id?: string
          prompt_hmac_sha256?: string
          recorded_at?: string
          session_id?: string | null
          spend_id?: string
          tool_schema_version?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_doctor_review_evidence_receipts_spend_id_fkey"
            columns: ["spend_id"]
            isOneToOne: true
            referencedRelation: "ai_credit_spends"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_doctor_session_reviews: {
        Row: {
          created_at: string
          event_type: string
          id: string
          note: string | null
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          note?: string | null
          session_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          note?: string | null
          session_id?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_doctor_sessions: {
        Row: {
          analysis: Json | null
          context_confidence_ceiling: string | null
          context_sufficiency: Json | null
          counts_as_healthy_evidence: boolean | null
          created_at: string
          diagnosis: Json | null
          displayed_confidence: number | null
          grow_id: string | null
          id: string
          plant_id: string | null
          question: string | null
          raw_confidence: number | null
          sensor_evidence_evaluated_at: string | null
          sensor_evidence_mode: string | null
          sensor_snapshot_reason_code: string | null
          sensor_snapshot_status: string | null
          suggested_actions: NonNullable<Json>
          tent_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analysis?: Json | null
          context_confidence_ceiling?: string | null
          context_sufficiency?: Json | null
          counts_as_healthy_evidence?: boolean | null
          created_at?: string
          diagnosis?: Json | null
          displayed_confidence?: number | null
          grow_id?: string | null
          id?: string
          plant_id?: string | null
          question?: string | null
          raw_confidence?: number | null
          sensor_evidence_evaluated_at?: string | null
          sensor_evidence_mode?: string | null
          sensor_snapshot_reason_code?: string | null
          sensor_snapshot_status?: string | null
          suggested_actions?: NonNullable<Json>
          tent_id?: string | null
          user_id?: string
        }
        Update: {
          analysis?: Json | null
          context_confidence_ceiling?: string | null
          context_sufficiency?: Json | null
          counts_as_healthy_evidence?: boolean | null
          created_at?: string
          diagnosis?: Json | null
          displayed_confidence?: number | null
          grow_id?: string | null
          id?: string
          plant_id?: string | null
          question?: string | null
          raw_confidence?: number | null
          sensor_evidence_evaluated_at?: string | null
          sensor_evidence_mode?: string | null
          sensor_snapshot_reason_code?: string | null
          sensor_snapshot_status?: string | null
          suggested_actions?: NonNullable<Json>
          tent_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      alert_events: {
        Row: {
          alert_id: string
          created_at: string
          event_type: string
          grow_id: string
          id: string
          new_status: string | null
          note: string | null
          previous_status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_id: string
          created_at?: string
          event_type: string
          grow_id: string
          id?: string
          new_status?: string | null
          note?: string | null
          previous_status?: string | null
          user_id?: string
        }
        Update: {
          alert_id?: string
          created_at?: string
          event_type?: string
          grow_id?: string
          id?: string
          new_status?: string | null
          note?: string | null
          previous_status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alert_events_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alert_events_grow_id_fkey"
            columns: ["grow_id"]
            isOneToOne: false
            referencedRelation: "grows"
            referencedColumns: ["id"]
          },
        ]
      }
      alerts: {
        Row: {
          acknowledged_at: string | null
          created_at: string
          first_seen_at: string
          grow_id: string
          id: string
          last_seen_at: string
          metric: string | null
          originating_timeline_events: NonNullable<Json>
          plant_id: string | null
          reason: string
          resolved_at: string | null
          severity: string
          source: string
          status: string
          tent_id: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          created_at?: string
          first_seen_at?: string
          grow_id: string
          id?: string
          last_seen_at?: string
          metric?: string | null
          originating_timeline_events?: NonNullable<Json>
          plant_id?: string | null
          reason: string
          resolved_at?: string | null
          severity: string
          source?: string
          status?: string
          tent_id?: string | null
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          acknowledged_at?: string | null
          created_at?: string
          first_seen_at?: string
          grow_id?: string
          id?: string
          last_seen_at?: string
          metric?: string | null
          originating_timeline_events?: NonNullable<Json>
          plant_id?: string | null
          reason?: string
          resolved_at?: string | null
          severity?: string
          source?: string
          status?: string
          tent_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerts_grow_id_fkey"
            columns: ["grow_id"]
            isOneToOne: false
            referencedRelation: "grows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_tent_id_fkey"
            columns: ["tent_id"]
            isOneToOne: false
            referencedRelation: "tents"
            referencedColumns: ["id"]
          },
        ]
      }
      badge_award_runtime: {
        Row: {
          enabled: boolean
          id: number
          reconcile_after: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id: number
          reconcile_after?: string | null
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          id?: number
          reconcile_after?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      badge_awards: {
        Row: {
          badge_key: string
          created_at: string
          evidence_changed_at: string | null
          first_recognized_at: string
          hidden_at: string | null
          id: string
          restored_at: string | null
          revoked_at: string | null
          rule_version: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_key: string
          created_at?: string
          evidence_changed_at?: string | null
          first_recognized_at?: string
          hidden_at?: string | null
          id?: string
          restored_at?: string | null
          revoked_at?: string | null
          rule_version?: number
          user_id: string
        }
        Update: {
          badge_key?: string
          created_at?: string
          evidence_changed_at?: string | null
          first_recognized_at?: string
          hidden_at?: string | null
          id?: string
          restored_at?: string | null
          revoked_at?: string | null
          rule_version?: number
          user_id?: string
        }
        Relationships: []
      }
      badge_evidence: {
        Row: {
          award_id: string
          created_at: string
          diary_entry_id: string | null
          grow_id: string | null
          id: string
          photo_object_name: string | null
          plant_id: string | null
          subject_kind: string
          tent_id: string | null
        }
        ComputedFields: never
        Insert: {
          award_id: string
          created_at?: string
          diary_entry_id?: string | null
          grow_id?: string | null
          id?: string
          photo_object_name?: string | null
          plant_id?: string | null
          subject_kind?: string
          tent_id?: string | null
        }
        Update: {
          award_id?: string
          created_at?: string
          diary_entry_id?: string | null
          grow_id?: string | null
          id?: string
          photo_object_name?: string | null
          plant_id?: string | null
          subject_kind?: string
          tent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "badge_evidence_award_id_fkey"
            columns: ["award_id"]
            isOneToOne: true
            referencedRelation: "badge_awards"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          founder_number: number | null
          id: string
          plan_id: string
          provider: string | null
          provider_customer_id: string | null
          provider_subscription_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          founder_number?: number | null
          id?: string
          plan_id?: string
          provider?: string | null
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          founder_number?: number | null
          id?: string
          plan_id?: string
          provider?: string | null
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      breeding_program_steps: {
        Row: {
          completed_at: string | null
          created_at: string
          criteria_met: NonNullable<Json>
          generation_label: string
          id: string
          instruction_summary: string
          note: string | null
          program_id: string
          required_criteria: NonNullable<Json>
          status: string
          step_index: number
          step_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          criteria_met?: NonNullable<Json>
          generation_label: string
          id?: string
          instruction_summary: string
          note?: string | null
          program_id: string
          required_criteria?: NonNullable<Json>
          status?: string
          step_index: number
          step_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          criteria_met?: NonNullable<Json>
          generation_label?: string
          id?: string
          instruction_summary?: string
          note?: string | null
          program_id?: string
          required_criteria?: NonNullable<Json>
          status?: string
          step_index?: number
          step_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "breeding_program_steps_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "breeding_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      breeding_programs: {
        Row: {
          created_at: string
          cross_pair_label: string | null
          current_step_id: string | null
          grow_id: string | null
          id: string
          name: string
          notes: string | null
          p1_maternal_label: string | null
          p1_paternal_label: string | null
          sop_version: string
          starting_generation: string
          status: string
          target_traits: string[]
          tent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cross_pair_label?: string | null
          current_step_id?: string | null
          grow_id?: string | null
          id?: string
          name: string
          notes?: string | null
          p1_maternal_label?: string | null
          p1_paternal_label?: string | null
          sop_version?: string
          starting_generation?: string
          status?: string
          target_traits?: string[]
          tent_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          cross_pair_label?: string | null
          current_step_id?: string | null
          grow_id?: string | null
          id?: string
          name?: string
          notes?: string | null
          p1_maternal_label?: string | null
          p1_paternal_label?: string | null
          sop_version?: string
          starting_generation?: string
          status?: string
          target_traits?: string[]
          tent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "breeding_programs_current_step_fk"
            columns: ["current_step_id"]
            isOneToOne: false
            referencedRelation: "breeding_program_steps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "breeding_programs_grow_id_fkey"
            columns: ["grow_id"]
            isOneToOne: false
            referencedRelation: "grows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "breeding_programs_tent_id_fkey"
            columns: ["tent_id"]
            isOneToOne: false
            referencedRelation: "tents"
            referencedColumns: ["id"]
          },
        ]
      }
      breeding_step_evidence: {
        Row: {
          created_at: string
          criterion_key: string
          diary_entry_id: string
          id: string
          note: string | null
          program_id: string
          step_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criterion_key: string
          diary_entry_id: string
          id?: string
          note?: string | null
          program_id: string
          step_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          criterion_key?: string
          diary_entry_id?: string
          id?: string
          note?: string | null
          program_id?: string
          step_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "breeding_step_evidence_diary_entry_id_fkey"
            columns: ["diary_entry_id"]
            isOneToOne: false
            referencedRelation: "diary_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "breeding_step_evidence_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "breeding_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "breeding_step_evidence_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "breeding_program_steps"
            referencedColumns: ["id"]
          },
        ]
      }
      bridge_tokens: {
        Row: {
          created_at: string
          expires_at: string
          first_used_at: string | null
          id: string
          ingest_count: number
          last_used_at: string | null
          name: string
          revoked_at: string | null
          tent_id: string
          token_hash: string
          token_prefix: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          first_used_at?: string | null
          id?: string
          ingest_count?: number
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
          tent_id: string
          token_hash: string
          token_prefix: string
          user_id?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          first_used_at?: string | null
          id?: string
          ingest_count?: number
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
          tent_id?: string
          token_hash?: string
          token_prefix?: string
          user_id?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          admin_notes: string | null
          attachment_path: string | null
          category: string
          created_at: string
          email: string
          grow_context: string | null
          id: string
          message: string
          name: string
          reviewed_at: string | null
          reviewed_by: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          attachment_path?: string | null
          category: string
          created_at?: string
          email: string
          grow_context?: string | null
          id?: string
          message: string
          name: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          attachment_path?: string | null
          category?: string
          created_at?: string
          email?: string
          grow_context?: string | null
          id?: string
          message?: string
          name?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      customer_feedback: {
        Row: {
          admin_notes: string | null
          ai_doctor_rating: number | null
          contact_email: string | null
          created_at: string
          follow_up_ok: boolean
          grow_context: string | null
          id: string
          one_improvement: string | null
          overall_rating: number
          quicklog_rating: number | null
          reviewed_at: string | null
          reviewed_by: string | null
          sensors_rating: number | null
          trust_rating: number | null
          user_agent: string | null
          user_id: string | null
          whats_friction: string | null
          whats_working: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          ai_doctor_rating?: number | null
          contact_email?: string | null
          created_at?: string
          follow_up_ok?: boolean
          grow_context?: string | null
          id?: string
          one_improvement?: string | null
          overall_rating: number
          quicklog_rating?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sensors_rating?: number | null
          trust_rating?: number | null
          user_agent?: string | null
          user_id?: string | null
          whats_friction?: string | null
          whats_working?: string | null
        }
        Update: {
          admin_notes?: string | null
          ai_doctor_rating?: number | null
          contact_email?: string | null
          created_at?: string
          follow_up_ok?: boolean
          grow_context?: string | null
          id?: string
          one_improvement?: string | null
          overall_rating?: number
          quicklog_rating?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sensors_rating?: number | null
          trust_rating?: number | null
          user_agent?: string | null
          user_id?: string | null
          whats_friction?: string | null
          whats_working?: string | null
        }
        Relationships: []
      }
      diary_entries: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          entry_at: string
          grow_id: string
          id: string
          logged_at: string | null
          note: string
          photo_url: string | null
          plant_id: string | null
          retracted_at: string | null
          stage: string | null
          tent_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          entry_at?: string
          grow_id: string
          id?: string
          logged_at?: string | null
          note: string
          photo_url?: string | null
          plant_id?: string | null
          retracted_at?: string | null
          stage?: string | null
          tent_id?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          entry_at?: string
          grow_id?: string
          id?: string
          logged_at?: string | null
          note?: string
          photo_url?: string | null
          plant_id?: string | null
          retracted_at?: string | null
          stage?: string | null
          tent_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "diary_entries_grow_id_fkey"
            columns: ["grow_id"]
            isOneToOne: false
            referencedRelation: "grows"
            referencedColumns: ["id"]
          },
        ]
      }
      diary_entry_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          changed_at: string
          changed_fields: NonNullable<Json>
          diary_entry_id: string
          id: string
          previous_snapshot: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          changed_at?: string
          changed_fields?: NonNullable<Json>
          diary_entry_id: string
          id?: string
          previous_snapshot?: Json | null
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          changed_at?: string
          changed_fields?: NonNullable<Json>
          diary_entry_id?: string
          id?: string
          previous_snapshot?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      ecowitt_custom_upload_claims: {
        Row: {
          bound_at: string | null
          created_at: string
          id: string
          interval_seconds: number
          last_captured_at: string | null
          last_received_at: string | null
          passkey_sha256: string | null
          revoked_at: string | null
          stationtype: string | null
          tent_id: string
          token_sha256: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bound_at?: string | null
          created_at?: string
          id?: string
          interval_seconds?: number
          last_captured_at?: string | null
          last_received_at?: string | null
          passkey_sha256?: string | null
          revoked_at?: string | null
          stationtype?: string | null
          tent_id: string
          token_sha256: string
          user_id: string
        }
        Update: {
          bound_at?: string | null
          created_at?: string
          id?: string
          interval_seconds?: number
          last_captured_at?: string | null
          last_received_at?: string | null
          passkey_sha256?: string | null
          revoked_at?: string | null
          stationtype?: string | null
          tent_id?: string
          token_sha256?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ecowitt_custom_upload_claims_tent_id_fkey"
            columns: ["tent_id"]
            isOneToOne: false
            referencedRelation: "tents"
            referencedColumns: ["id"]
          },
        ]
      }
      edge_function_metric_events: {
        Row: {
          counters: Json | null
          created_at: string
          deploy_version: string
          duration_ms: number | null
          duration_ms_max_in_window: number | null
          duration_ms_mean_in_window: number | null
          event_type: string
          fn: string
          id: number
          idempotency_key: string | null
          observed_at: string
          outcome: string | null
          request_id: string | null
          requests_in_window: number | null
          supabase_env: string
          window_ms: number | null
        }
        ComputedFields: never
        Insert: {
          counters?: Json | null
          created_at?: string
          deploy_version?: string
          duration_ms?: number | null
          duration_ms_max_in_window?: number | null
          duration_ms_mean_in_window?: number | null
          event_type: string
          fn: string
          id?: number
          idempotency_key?: string | null
          observed_at?: string
          outcome?: string | null
          request_id?: string | null
          requests_in_window?: number | null
          supabase_env?: string
          window_ms?: number | null
        }
        Update: {
          counters?: Json | null
          created_at?: string
          deploy_version?: string
          duration_ms?: number | null
          duration_ms_max_in_window?: number | null
          duration_ms_mean_in_window?: number | null
          event_type?: string
          fn?: string
          id?: number
          idempotency_key?: string | null
          observed_at?: string
          outcome?: string | null
          request_id?: string | null
          requests_in_window?: number | null
          supabase_env?: string
          window_ms?: number | null
        }
        Relationships: []
      }
      edge_metrics_alert_dispatches: {
        Row: {
          fire_count: number
          fn: string
          last_fired_at: string
          last_requests_in_window: number
          last_threshold: number
          last_value: number
          metric: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          fire_count?: number
          fn: string
          last_fired_at?: string
          last_requests_in_window: number
          last_threshold: number
          last_value: number
          metric: string
          updated_at?: string
        }
        Update: {
          fire_count?: number
          fn?: string
          last_fired_at?: string
          last_requests_in_window?: number
          last_threshold?: number
          last_value?: number
          metric?: string
          updated_at?: string
        }
        Relationships: []
      }
      edge_metrics_webhook_attempts: {
        Row: {
          attempt: number
          attempted_at: string
          created_at: string
          delay_before_ms: number
          dispatch_id: string
          duration_ms: number
          error: string | null
          fn: string
          id: string
          metric: string
          ok: boolean
          outcome: string
          request_id: string | null
          requests_in_window: number | null
          status_code: number | null
          threshold: number | null
          transient: boolean
          value: number | null
        }
        ComputedFields: never
        Insert: {
          attempt: number
          attempted_at?: string
          created_at?: string
          delay_before_ms?: number
          dispatch_id: string
          duration_ms?: number
          error?: string | null
          fn: string
          id?: string
          metric: string
          ok?: boolean
          outcome: string
          request_id?: string | null
          requests_in_window?: number | null
          status_code?: number | null
          threshold?: number | null
          transient?: boolean
          value?: number | null
        }
        Update: {
          attempt?: number
          attempted_at?: string
          created_at?: string
          delay_before_ms?: number
          dispatch_id?: string
          duration_ms?: number
          error?: string | null
          fn?: string
          id?: string
          metric?: string
          ok?: boolean
          outcome?: string
          request_id?: string | null
          requests_in_window?: number | null
          status_code?: number | null
          threshold?: number | null
          transient?: boolean
          value?: number | null
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      environment_events: {
        Row: {
          co2_ppm: number | null
          created_at: string
          event_id: string
          humidity_pct: number | null
          light_hours: number | null
          light_on: boolean | null
          temperature_c: number | null
          user_id: string
          vpd_kpa: number | null
        }
        ComputedFields: never
        Insert: {
          co2_ppm?: number | null
          created_at?: string
          event_id: string
          humidity_pct?: number | null
          light_hours?: number | null
          light_on?: boolean | null
          temperature_c?: number | null
          user_id: string
          vpd_kpa?: number | null
        }
        Update: {
          co2_ppm?: number | null
          created_at?: string
          event_id?: string
          humidity_pct?: number | null
          light_hours?: number | null
          light_on?: boolean | null
          temperature_c?: number | null
          user_id?: string
          vpd_kpa?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "environment_events_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "grow_events"
            referencedColumns: ["id"]
          },
        ]
      }
      feeding_events: {
        Row: {
          created_at: string
          ec_in: number | null
          ec_ms_cm: number | null
          ec_out: number | null
          event_id: string
          line_id: string
          nutrient_brand: string | null
          ph: number | null
          products: NonNullable<Json>
          recipe: NonNullable<Json>
          runoff_ec: number | null
          runoff_ml: number | null
          runoff_ph: number | null
          schedule_week: number | null
          user_id: string
          volume_ml: number | null
          water_temp_c: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ec_in?: number | null
          ec_ms_cm?: number | null
          ec_out?: number | null
          event_id: string
          line_id: string
          nutrient_brand?: string | null
          ph?: number | null
          products?: NonNullable<Json>
          recipe?: NonNullable<Json>
          runoff_ec?: number | null
          runoff_ml?: number | null
          runoff_ph?: number | null
          schedule_week?: number | null
          user_id: string
          volume_ml?: number | null
          water_temp_c?: number | null
        }
        Update: {
          created_at?: string
          ec_in?: number | null
          ec_ms_cm?: number | null
          ec_out?: number | null
          event_id?: string
          line_id?: string
          nutrient_brand?: string | null
          ph?: number | null
          products?: NonNullable<Json>
          recipe?: NonNullable<Json>
          runoff_ec?: number | null
          runoff_ml?: number | null
          runoff_ph?: number | null
          schedule_week?: number | null
          user_id?: string
          volume_ml?: number | null
          water_temp_c?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "feeding_events_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "grow_events"
            referencedColumns: ["id"]
          },
        ]
      }
      founders: {
        Row: {
          created_at: string
          display_name: string | null
          display_style: Database["public"]["Enums"]["founder_display_style"]
          founder_number: number
          id: string
          milestone_status: Database["public"]["Enums"]["founder_milestone_status"]
          optional_link: string | null
          paddle_subscription_ref: string | null
          show_on_wall: boolean
          status: Database["public"]["Enums"]["founder_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          display_style?: Database["public"]["Enums"]["founder_display_style"]
          founder_number: number
          id?: string
          milestone_status?: Database["public"]["Enums"]["founder_milestone_status"]
          optional_link?: string | null
          paddle_subscription_ref?: string | null
          show_on_wall?: boolean
          status?: Database["public"]["Enums"]["founder_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          display_style?: Database["public"]["Enums"]["founder_display_style"]
          founder_number?: number
          id?: string
          milestone_status?: Database["public"]["Enums"]["founder_milestone_status"]
          optional_link?: string | null
          paddle_subscription_ref?: string | null
          show_on_wall?: boolean
          status?: Database["public"]["Enums"]["founder_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      genetics_accessions: {
        Row: {
          acquisition_date: string | null
          archived_at: string | null
          created_at: string
          cultivar_name: string | null
          generation: string | null
          id: string
          known_state: string
          line_name: string | null
          linked_clone_id: string | null
          linked_cross_id: string | null
          linked_keeper_id: string | null
          linked_plant_id: string | null
          notes: string | null
          selection_id: string | null
          source_kind: string
          source_party: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acquisition_date?: string | null
          archived_at?: string | null
          created_at?: string
          cultivar_name?: string | null
          generation?: string | null
          id?: string
          known_state?: string
          line_name?: string | null
          linked_clone_id?: string | null
          linked_cross_id?: string | null
          linked_keeper_id?: string | null
          linked_plant_id?: string | null
          notes?: string | null
          selection_id?: string | null
          source_kind?: string
          source_party?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          acquisition_date?: string | null
          archived_at?: string | null
          created_at?: string
          cultivar_name?: string | null
          generation?: string | null
          id?: string
          known_state?: string
          line_name?: string | null
          linked_clone_id?: string | null
          linked_cross_id?: string | null
          linked_keeper_id?: string | null
          linked_plant_id?: string | null
          notes?: string | null
          selection_id?: string | null
          source_kind?: string
          source_party?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "genetics_accessions_linked_clone_id_fkey"
            columns: ["linked_clone_id"]
            isOneToOne: false
            referencedRelation: "pheno_keeper_clones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "genetics_accessions_linked_cross_id_fkey"
            columns: ["linked_cross_id"]
            isOneToOne: false
            referencedRelation: "pheno_crosses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "genetics_accessions_linked_keeper_id_fkey"
            columns: ["linked_keeper_id"]
            isOneToOne: false
            referencedRelation: "pheno_keepers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "genetics_accessions_linked_plant_id_fkey"
            columns: ["linked_plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      genetics_mutation_idempotency: {
        Row: {
          created_at: string
          idempotency_key: string
          operation: string
          request_hash: string
          result: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          idempotency_key: string
          operation: string
          request_hash: string
          result: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          idempotency_key?: string
          operation?: string
          request_hash?: string
          result?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      genetics_screening_results: {
        Row: {
          collected_date: string | null
          created_at: string
          evidence_reference: string | null
          id: string
          laboratory: string | null
          recorded_at: string
          recorded_by: string
          result: string
          result_date: string | null
          sample_reference: string | null
          subject_id: string
          subject_type: string
          supersedes_id: string | null
          target: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collected_date?: string | null
          created_at?: string
          evidence_reference?: string | null
          id?: string
          laboratory?: string | null
          recorded_at?: string
          recorded_by: string
          result: string
          result_date?: string | null
          sample_reference?: string | null
          subject_id: string
          subject_type: string
          supersedes_id?: string | null
          target: string
          user_id: string
        }
        Update: {
          collected_date?: string | null
          created_at?: string
          evidence_reference?: string | null
          id?: string
          laboratory?: string | null
          recorded_at?: string
          recorded_by?: string
          result?: string
          result_date?: string | null
          sample_reference?: string | null
          subject_id?: string
          subject_type?: string
          supersedes_id?: string | null
          target?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "genetics_screening_results_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "genetics_screening_results"
            referencedColumns: ["id"]
          },
        ]
      }
      grow_events: {
        Row: {
          created_at: string
          deleted_at: string | null
          event_type: string
          grow_id: string
          id: string
          is_deleted: boolean
          logged_at: string | null
          note: string | null
          occurred_at: string
          plant_id: string | null
          schema_version: number
          source: string
          tent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          event_type: string
          grow_id: string
          id?: string
          is_deleted?: boolean
          logged_at?: string | null
          note?: string | null
          occurred_at?: string
          plant_id?: string | null
          schema_version?: number
          source?: string
          tent_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          event_type?: string
          grow_id?: string
          id?: string
          is_deleted?: boolean
          logged_at?: string | null
          note?: string | null
          occurred_at?: string
          plant_id?: string | null
          schema_version?: number
          source?: string
          tent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      grow_targets: {
        Row: {
          created_at: string
          grow_id: string
          id: string
          notes: string | null
          ppfd_max: number | null
          ppfd_min: number | null
          rh_max: number | null
          rh_min: number | null
          soil_ec_max: number | null
          soil_ec_min: number | null
          soil_temp_max: number | null
          soil_temp_min: number | null
          soil_wc_max: number | null
          soil_wc_min: number | null
          temp_max: number | null
          temp_min: number | null
          updated_at: string
          user_id: string
          vpd_max: number | null
          vpd_min: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grow_id: string
          id?: string
          notes?: string | null
          ppfd_max?: number | null
          ppfd_min?: number | null
          rh_max?: number | null
          rh_min?: number | null
          soil_ec_max?: number | null
          soil_ec_min?: number | null
          soil_temp_max?: number | null
          soil_temp_min?: number | null
          soil_wc_max?: number | null
          soil_wc_min?: number | null
          temp_max?: number | null
          temp_min?: number | null
          updated_at?: string
          user_id?: string
          vpd_max?: number | null
          vpd_min?: number | null
        }
        Update: {
          created_at?: string
          grow_id?: string
          id?: string
          notes?: string | null
          ppfd_max?: number | null
          ppfd_min?: number | null
          rh_max?: number | null
          rh_min?: number | null
          soil_ec_max?: number | null
          soil_ec_min?: number | null
          soil_temp_max?: number | null
          soil_temp_min?: number | null
          soil_wc_max?: number | null
          soil_wc_min?: number | null
          temp_max?: number | null
          temp_min?: number | null
          updated_at?: string
          user_id?: string
          vpd_max?: number | null
          vpd_min?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "grow_targets_grow_id_fkey"
            columns: ["grow_id"]
            isOneToOne: true
            referencedRelation: "grows"
            referencedColumns: ["id"]
          },
        ]
      }
      grows: {
        Row: {
          created_at: string
          grow_type: string
          id: string
          is_archived: boolean
          name: string
          notes: string | null
          stage: string
          started_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grow_type?: string
          id?: string
          is_archived?: boolean
          name: string
          notes?: string | null
          stage?: string
          started_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          grow_type?: string
          id?: string
          is_archived?: boolean
          name?: string
          notes?: string | null
          stage?: string
          started_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      harvests: {
        Row: {
          created_at: string
          grow_id: string
          grow_type: string
          harvested_at: string
          id: string
          medium: string | null
          notes: string | null
          user_id: string
          yield_grams: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grow_id: string
          grow_type: string
          harvested_at?: string
          id?: string
          medium?: string | null
          notes?: string | null
          user_id: string
          yield_grams?: number | null
        }
        Update: {
          created_at?: string
          grow_id?: string
          grow_type?: string
          harvested_at?: string
          id?: string
          medium?: string | null
          notes?: string | null
          user_id?: string
          yield_grams?: number | null
        }
        Relationships: []
      }
      lead_events: {
        Row: {
          actor_user_id: string
          created_at: string
          event_type: string
          id: string
          lead_id: string
          new_status: string | null
          note: string | null
          old_status: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string
          created_at?: string
          event_type: string
          id?: string
          lead_id: string
          new_status?: string | null
          note?: string | null
          old_status?: string | null
        }
        Update: {
          actor_user_id?: string
          created_at?: string
          event_type?: string
          id?: string
          lead_id?: string
          new_status?: string | null
          note?: string | null
          old_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          company: string | null
          contacted_at: string | null
          created_at: string
          email: string
          follow_up_at: string | null
          id: string
          lead_type: string
          message: string | null
          name: string | null
          operator_notes: string | null
          role: string | null
          source: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          contacted_at?: string | null
          created_at?: string
          email: string
          follow_up_at?: string | null
          id?: string
          lead_type?: string
          message?: string | null
          name?: string | null
          operator_notes?: string | null
          role?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          company?: string | null
          contacted_at?: string | null
          created_at?: string
          email?: string
          follow_up_at?: string | null
          id?: string
          lead_type?: string
          message?: string | null
          name?: string | null
          operator_notes?: string | null
          role?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      lovable_paddle_events: {
        Row: {
          environment: string
          event_type: string
          id: string
          last_error: string | null
          paddle_event_id: string
          paddle_subscription_id: string | null
          paddle_transaction_id: string | null
          payload: NonNullable<Json>
          price_external_id: string | null
          processed_ok: boolean
          processing_status: string
          product_external_id: string | null
          received_at: string
          skip_reason: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          environment: string
          event_type: string
          id?: string
          last_error?: string | null
          paddle_event_id: string
          paddle_subscription_id?: string | null
          paddle_transaction_id?: string | null
          payload: NonNullable<Json>
          price_external_id?: string | null
          processed_ok?: boolean
          processing_status?: string
          product_external_id?: string | null
          received_at?: string
          skip_reason?: string | null
          user_id?: string | null
        }
        Update: {
          environment?: string
          event_type?: string
          id?: string
          last_error?: string | null
          paddle_event_id?: string
          paddle_subscription_id?: string | null
          paddle_transaction_id?: string | null
          payload?: NonNullable<Json>
          price_external_id?: string | null
          processed_ok?: boolean
          processing_status?: string
          product_external_id?: string | null
          received_at?: string
          skip_reason?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      manual_sensor_correction_operations: {
        Row: {
          anchor_reading_id: string
          changed_at: string
          id: string
          legacy_evidence: NonNullable<Json>
          observed_at: string
          request: NonNullable<Json>
          resolved_changes: NonNullable<Json>
          revision: number
          tent_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anchor_reading_id: string
          changed_at: string
          id: string
          legacy_evidence: NonNullable<Json>
          observed_at: string
          request: NonNullable<Json>
          resolved_changes: NonNullable<Json>
          revision?: number
          tent_id: string
          user_id: string
        }
        Update: {
          anchor_reading_id?: string
          changed_at?: string
          id?: string
          legacy_evidence?: NonNullable<Json>
          observed_at?: string
          request?: NonNullable<Json>
          resolved_changes?: NonNullable<Json>
          revision?: number
          tent_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_sensor_correction_operations_anchor_reading_id_fkey"
            columns: ["anchor_reading_id"]
            isOneToOne: false
            referencedRelation: "sensor_readings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_sensor_correction_operations_anchor_reading_id_fkey"
            columns: ["anchor_reading_id"]
            isOneToOne: false
            referencedRelation: "sensor_readings_effective"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_sensor_correction_operations_tent_id_fkey"
            columns: ["tent_id"]
            isOneToOne: false
            referencedRelation: "tents"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_sensor_snapshot_edits: {
        Row: {
          change_reason: string | null
          changed_at: string
          changed_fields: string[]
          id: string
          new_values: NonNullable<Json>
          old_values: NonNullable<Json>
          original_reading_id: string
          plant_id: string | null
          replacement_reading_id: string | null
          source_after: string
          source_before: string
          tent_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          change_reason?: string | null
          changed_at?: string
          changed_fields: string[]
          id?: string
          new_values: NonNullable<Json>
          old_values: NonNullable<Json>
          original_reading_id: string
          plant_id?: string | null
          replacement_reading_id?: string | null
          source_after: string
          source_before: string
          tent_id: string
          user_id?: string
        }
        Update: {
          change_reason?: string | null
          changed_at?: string
          changed_fields?: string[]
          id?: string
          new_values?: NonNullable<Json>
          old_values?: NonNullable<Json>
          original_reading_id?: string
          plant_id?: string | null
          replacement_reading_id?: string | null
          source_after?: string
          source_before?: string
          tent_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_sensor_snapshot_edits_original_reading_id_fkey"
            columns: ["original_reading_id"]
            isOneToOne: false
            referencedRelation: "sensor_readings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_sensor_snapshot_edits_original_reading_id_fkey"
            columns: ["original_reading_id"]
            isOneToOne: false
            referencedRelation: "sensor_readings_effective"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_sensor_snapshot_edits_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_sensor_snapshot_edits_replacement_reading_id_fkey"
            columns: ["replacement_reading_id"]
            isOneToOne: false
            referencedRelation: "sensor_readings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_sensor_snapshot_edits_replacement_reading_id_fkey"
            columns: ["replacement_reading_id"]
            isOneToOne: false
            referencedRelation: "sensor_readings_effective"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_sensor_snapshot_edits_tent_id_fkey"
            columns: ["tent_id"]
            isOneToOne: false
            referencedRelation: "tents"
            referencedColumns: ["id"]
          },
        ]
      }
      nug_events: {
        Row: {
          amount: number
          award_day: string
          created_at: string
          id: string
          kind: string
          meta: NonNullable<Json>
          source_id: string | null
          source_table: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          award_day?: string
          created_at?: string
          id?: string
          kind: string
          meta?: NonNullable<Json>
          source_id?: string | null
          source_table?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          award_day?: string
          created_at?: string
          id?: string
          kind?: string
          meta?: NonNullable<Json>
          source_id?: string | null
          source_table?: string | null
          user_id?: string
        }
        Relationships: []
      }
      observation_events: {
        Row: {
          affected_area: string | null
          created_at: string
          details: NonNullable<Json>
          event_id: string
          severity: string | null
          symptom_type: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          affected_area?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_id: string
          severity?: string | null
          symptom_type?: string[]
          user_id: string
        }
        Update: {
          affected_area?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_id?: string
          severity?: string | null
          symptom_type?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "observation_events_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "grow_events"
            referencedColumns: ["id"]
          },
        ]
      }
      paddle_customers: {
        Row: {
          created_at: string
          email: string | null
          environment: string
          locale: string | null
          name: string | null
          paddle_customer_id: string
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          environment: string
          locale?: string | null
          name?: string | null
          paddle_customer_id: string
          status?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          environment?: string
          locale?: string | null
          name?: string | null
          paddle_customer_id?: string
          status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      paddle_events: {
        Row: {
          environment: string
          event_id: string
          event_type: string
          id: string
          payload: NonNullable<Json>
          received_at: string
          signature_verified: boolean
        }
        ComputedFields: never
        Insert: {
          environment: string
          event_id: string
          event_type: string
          id?: string
          payload: NonNullable<Json>
          received_at?: string
          signature_verified?: boolean
        }
        Update: {
          environment?: string
          event_id?: string
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
          received_at?: string
          signature_verified?: boolean
        }
        Relationships: []
      }
      paid_return_cohort_memberships: {
        Row: {
          captured_from: string
          first_paid_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          captured_from?: string
          first_paid_at?: string
          user_id: string
        }
        Update: {
          captured_from?: string
          first_paid_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payments_confirmation_resend_retries: {
        Row: {
          attempts: number
          created_at: string
          dedupe_key: string
          environment: string
          last_attempt_at: string | null
          last_detail: string | null
          last_reason: string | null
          max_attempts: number
          next_attempt_at: string
          paddle_event_id: string
          paddle_transaction_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          dedupe_key: string
          environment: string
          last_attempt_at?: string | null
          last_detail?: string | null
          last_reason?: string | null
          max_attempts?: number
          next_attempt_at?: string
          paddle_event_id: string
          paddle_transaction_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          dedupe_key?: string
          environment?: string
          last_attempt_at?: string | null
          last_detail?: string | null
          last_reason?: string | null
          max_attempts?: number
          next_attempt_at?: string
          paddle_event_id?: string
          paddle_transaction_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      payments_email_dispatches: {
        Row: {
          dedupe_key: string
          dispatched_at: string
          environment: string
          paddle_event_id: string
          paddle_transaction_id: string | null
          template_name: string
        }
        ComputedFields: never
        Insert: {
          dedupe_key: string
          dispatched_at?: string
          environment: string
          paddle_event_id: string
          paddle_transaction_id?: string | null
          template_name: string
        }
        Update: {
          dedupe_key?: string
          dispatched_at?: string
          environment?: string
          paddle_event_id?: string
          paddle_transaction_id?: string | null
          template_name?: string
        }
        Relationships: []
      }
      pheno_candidate_scores: {
        Row: {
          created_at: string
          hunt_id: string
          id: string
          note: string | null
          plant_id: string
          traits: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hunt_id: string
          id?: string
          note?: string | null
          plant_id: string
          traits?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          hunt_id?: string
          id?: string
          note?: string | null
          plant_id?: string
          traits?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pheno_candidate_scores_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_candidate_scores_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      pheno_crosses: {
        Row: {
          created_at: string
          cross_name: string | null
          cross_type: string
          crossed_at: string | null
          female_keeper_id: string
          hunt_id: string | null
          id: string
          male_keeper_id: string | null
          note: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cross_name?: string | null
          cross_type?: string
          crossed_at?: string | null
          female_keeper_id: string
          hunt_id?: string | null
          id?: string
          male_keeper_id?: string | null
          note?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          cross_name?: string | null
          cross_type?: string
          crossed_at?: string | null
          female_keeper_id?: string
          hunt_id?: string | null
          id?: string
          male_keeper_id?: string | null
          note?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pheno_crosses_female_keeper_id_fkey"
            columns: ["female_keeper_id"]
            isOneToOne: false
            referencedRelation: "pheno_keepers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_crosses_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_crosses_male_keeper_id_fkey"
            columns: ["male_keeper_id"]
            isOneToOne: false
            referencedRelation: "pheno_keepers"
            referencedColumns: ["id"]
          },
        ]
      }
      pheno_hunts: {
        Row: {
          breeding_objective: NonNullable<Json>
          created_at: string
          evidence_goals: NonNullable<Json>
          grow_id: string
          id: string
          name: string
          notes: string | null
          setup_completed_at: string | null
          tent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          breeding_objective?: NonNullable<Json>
          created_at?: string
          evidence_goals?: NonNullable<Json>
          grow_id: string
          id?: string
          name: string
          notes?: string | null
          setup_completed_at?: string | null
          tent_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          breeding_objective?: NonNullable<Json>
          created_at?: string
          evidence_goals?: NonNullable<Json>
          grow_id?: string
          id?: string
          name?: string
          notes?: string | null
          setup_completed_at?: string | null
          tent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pheno_hunts_grow_id_fkey"
            columns: ["grow_id"]
            isOneToOne: false
            referencedRelation: "grows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_hunts_tent_id_fkey"
            columns: ["tent_id"]
            isOneToOne: false
            referencedRelation: "tents"
            referencedColumns: ["id"]
          },
        ]
      }
      pheno_keeper_clones: {
        Row: {
          clone_label: string
          clone_plant_id: string | null
          created_at: string
          id: string
          keeper_id: string
          note: string | null
          parent_clone_id: string | null
          taken_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clone_label: string
          clone_plant_id?: string | null
          created_at?: string
          id?: string
          keeper_id: string
          note?: string | null
          parent_clone_id?: string | null
          taken_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          clone_label?: string
          clone_plant_id?: string | null
          created_at?: string
          id?: string
          keeper_id?: string
          note?: string | null
          parent_clone_id?: string | null
          taken_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pheno_keeper_clones_clone_plant_id_fkey"
            columns: ["clone_plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_keeper_clones_keeper_id_fkey"
            columns: ["keeper_id"]
            isOneToOne: false
            referencedRelation: "pheno_keepers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_keeper_clones_parent_clone_id_fkey"
            columns: ["parent_clone_id"]
            isOneToOne: false
            referencedRelation: "pheno_keeper_clones"
            referencedColumns: ["id"]
          },
        ]
      }
      pheno_keeper_decisions: {
        Row: {
          created_at: string
          decided_at: string | null
          decision: string
          hunt_id: string
          id: string
          note: string | null
          plant_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decision?: string
          hunt_id: string
          id?: string
          note?: string | null
          plant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decision?: string
          hunt_id?: string
          id?: string
          note?: string | null
          plant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pheno_keeper_decisions_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_keeper_decisions_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      pheno_keeper_decisions_log: {
        Row: {
          created_at: string
          decided_at: string
          decision: string
          hunt_id: string
          id: string
          note: string | null
          plant_id: string
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string
          decision: string
          hunt_id: string
          id?: string
          note?: string | null
          plant_id: string
          reason: string
          user_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string
          decision?: string
          hunt_id?: string
          id?: string
          note?: string | null
          plant_id?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pheno_keeper_decisions_log_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_keeper_decisions_log_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      pheno_keepers: {
        Row: {
          created_at: string
          hunt_id: string
          id: string
          keeper_name: string
          note: string | null
          source_plant_id: string
          stability_runs: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hunt_id: string
          id?: string
          keeper_name: string
          note?: string | null
          source_plant_id: string
          stability_runs?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          hunt_id?: string
          id?: string
          keeper_name?: string
          note?: string | null
          source_plant_id?: string
          stability_runs?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pheno_keepers_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_keepers_source_plant_id_fkey"
            columns: ["source_plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      pheno_lab_results: {
        Row: {
          cbd_pct: number | null
          created_at: string
          dominant_terpenes: NonNullable<Json>
          hunt_id: string
          id: string
          note: string | null
          plant_id: string
          source: string
          tested_at: string | null
          thc_pct: number | null
          total_cannabinoids_pct: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cbd_pct?: number | null
          created_at?: string
          dominant_terpenes?: NonNullable<Json>
          hunt_id: string
          id?: string
          note?: string | null
          plant_id: string
          source?: string
          tested_at?: string | null
          thc_pct?: number | null
          total_cannabinoids_pct?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cbd_pct?: number | null
          created_at?: string
          dominant_terpenes?: NonNullable<Json>
          hunt_id?: string
          id?: string
          note?: string | null
          plant_id?: string
          source?: string
          tested_at?: string | null
          thc_pct?: number | null
          total_cannabinoids_pct?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pheno_lab_results_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_lab_results_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      pheno_reversals: {
        Row: {
          applied_at: string | null
          created_at: string
          id: string
          keeper_id: string
          method: string
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          created_at?: string
          id?: string
          keeper_id: string
          method?: string
          note?: string | null
          user_id: string
        }
        Update: {
          applied_at?: string | null
          created_at?: string
          id?: string
          keeper_id?: string
          method?: string
          note?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pheno_reversals_keeper_id_fkey"
            columns: ["keeper_id"]
            isOneToOne: false
            referencedRelation: "pheno_keepers"
            referencedColumns: ["id"]
          },
        ]
      }
      pheno_score_rounds: {
        Row: {
          aroma_descriptors: NonNullable<Json>
          created_at: string
          hunt_id: string
          id: string
          loud_traits: NonNullable<Json>
          nose_note: string | null
          note: string | null
          observed_at: string | null
          plant_id: string
          round: string
          traits: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aroma_descriptors?: NonNullable<Json>
          created_at?: string
          hunt_id: string
          id?: string
          loud_traits?: NonNullable<Json>
          nose_note?: string | null
          note?: string | null
          observed_at?: string | null
          plant_id: string
          round: string
          traits?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          aroma_descriptors?: NonNullable<Json>
          created_at?: string
          hunt_id?: string
          id?: string
          loud_traits?: NonNullable<Json>
          nose_note?: string | null
          note?: string | null
          observed_at?: string | null
          plant_id?: string
          round?: string
          traits?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pheno_score_rounds_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_score_rounds_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      pheno_sex_observations: {
        Row: {
          created_at: string
          herm_observed: boolean
          hunt_id: string
          id: string
          note: string | null
          observed_at: string
          plant_id: string
          sex: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          herm_observed?: boolean
          hunt_id: string
          id?: string
          note?: string | null
          observed_at?: string
          plant_id: string
          sex?: string
          user_id: string
        }
        Update: {
          created_at?: string
          herm_observed?: boolean
          hunt_id?: string
          id?: string
          note?: string | null
          observed_at?: string
          plant_id?: string
          sex?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pheno_sex_observations_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_sex_observations_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      pheno_smoke_tests: {
        Row: {
          created_at: string
          effect_descriptors: NonNullable<Json>
          flavor_descriptors: NonNullable<Json>
          hunt_id: string
          id: string
          note: string | null
          plant_id: string
          potency_impression: number | null
          smoothness: number | null
          tested_at: string | null
          updated_at: string
          user_id: string
          verdict: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          effect_descriptors?: NonNullable<Json>
          flavor_descriptors?: NonNullable<Json>
          hunt_id: string
          id?: string
          note?: string | null
          plant_id: string
          potency_impression?: number | null
          smoothness?: number | null
          tested_at?: string | null
          updated_at?: string
          user_id: string
          verdict?: string | null
        }
        Update: {
          created_at?: string
          effect_descriptors?: NonNullable<Json>
          flavor_descriptors?: NonNullable<Json>
          hunt_id?: string
          id?: string
          note?: string | null
          plant_id?: string
          potency_impression?: number | null
          smoothness?: number | null
          tested_at?: string | null
          updated_at?: string
          user_id?: string
          verdict?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pheno_smoke_tests_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_smoke_tests_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      pheno_stress_observations: {
        Row: {
          created_at: string
          disease_pest_notes: string | null
          end_date: string | null
          hunt_id: string
          id: string
          intensity: string
          linked_diary_entry_id: string | null
          notes: string | null
          plant_id: string
          plant_response: string | null
          recommendation: string
          recovery_notes: string | null
          start_date: string
          status: string
          stress_factor: string
          updated_at: string
          user_id: string
          yield_impact_notes: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          disease_pest_notes?: string | null
          end_date?: string | null
          hunt_id: string
          id?: string
          intensity: string
          linked_diary_entry_id?: string | null
          notes?: string | null
          plant_id: string
          plant_response?: string | null
          recommendation: string
          recovery_notes?: string | null
          start_date: string
          status: string
          stress_factor: string
          updated_at?: string
          user_id: string
          yield_impact_notes?: string | null
        }
        Update: {
          created_at?: string
          disease_pest_notes?: string | null
          end_date?: string | null
          hunt_id?: string
          id?: string
          intensity?: string
          linked_diary_entry_id?: string | null
          notes?: string | null
          plant_id?: string
          plant_response?: string | null
          recommendation?: string
          recovery_notes?: string | null
          start_date?: string
          status?: string
          stress_factor?: string
          updated_at?: string
          user_id?: string
          yield_impact_notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pheno_stress_observations_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_stress_observations_linked_diary_entry_id_fkey"
            columns: ["linked_diary_entry_id"]
            isOneToOne: false
            referencedRelation: "diary_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_stress_observations_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      phenoid_candidate_extras: {
        Row: {
          breeding_score: number | null
          capture_mode: string
          cut_status: string
          frame_index: number
          hunt_id: string
          id: string
          imported_at: string
          loud_shortlist: boolean
          model_id: string
          model_version: string
          nose_score: number | null
          pack_index: number
          pack_label: string
          pack_size: number
          phenoid_uuid: string
          plant_id: string
          rating: number | null
          resin_score: number | null
          scored_by: string
          source: string
          stack_id: string
          structure_score: number | null
          updated_at: string
          user_id: string
          winner_score: number | null
          yield_score: number | null
        }
        ComputedFields: never
        Insert: {
          breeding_score?: number | null
          capture_mode?: string
          cut_status?: string
          frame_index?: number
          hunt_id: string
          id?: string
          imported_at?: string
          loud_shortlist?: boolean
          model_id?: string
          model_version?: string
          nose_score?: number | null
          pack_index?: number
          pack_label?: string
          pack_size?: number
          phenoid_uuid: string
          plant_id: string
          rating?: number | null
          resin_score?: number | null
          scored_by?: string
          source?: string
          stack_id?: string
          structure_score?: number | null
          updated_at?: string
          user_id: string
          winner_score?: number | null
          yield_score?: number | null
        }
        Update: {
          breeding_score?: number | null
          capture_mode?: string
          cut_status?: string
          frame_index?: number
          hunt_id?: string
          id?: string
          imported_at?: string
          loud_shortlist?: boolean
          model_id?: string
          model_version?: string
          nose_score?: number | null
          pack_index?: number
          pack_label?: string
          pack_size?: number
          phenoid_uuid?: string
          plant_id?: string
          rating?: number | null
          resin_score?: number | null
          scored_by?: string
          source?: string
          stack_id?: string
          structure_score?: number | null
          updated_at?: string
          user_id?: string
          winner_score?: number | null
          yield_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "phenoid_candidate_extras_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phenoid_candidate_extras_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      phenoid_fights: {
        Row: {
          basis: string
          crew: string
          fight_uuid: string
          fought_at: string
          hunt_id: string
          id: string
          note: string
          plant_a_id: string
          plant_b_id: string
          user_id: string
          winner: string
        }
        ComputedFields: never
        Insert: {
          basis?: string
          crew?: string
          fight_uuid: string
          fought_at?: string
          hunt_id: string
          id?: string
          note?: string
          plant_a_id: string
          plant_b_id: string
          user_id: string
          winner: string
        }
        Update: {
          basis?: string
          crew?: string
          fight_uuid?: string
          fought_at?: string
          hunt_id?: string
          id?: string
          note?: string
          plant_a_id?: string
          plant_b_id?: string
          user_id?: string
          winner?: string
        }
        Relationships: [
          {
            foreignKeyName: "phenoid_fights_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phenoid_fights_plant_a_id_fkey"
            columns: ["plant_a_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phenoid_fights_plant_b_id_fkey"
            columns: ["plant_b_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      phenoid_ingest_idempotency: {
        Row: {
          created_at: string
          idempotency_key: string
          result: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          idempotency_key: string
          result: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          idempotency_key?: string
          result?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      photo_events: {
        Row: {
          caption: string | null
          created_at: string
          event_id: string
          height_px: number | null
          photo_url: string
          taken_at: string | null
          user_id: string
          width_px: number | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          event_id: string
          height_px?: number | null
          photo_url: string
          taken_at?: string | null
          user_id: string
          width_px?: number | null
        }
        Update: {
          caption?: string | null
          created_at?: string
          event_id?: string
          height_px?: number | null
          photo_url?: string
          taken_at?: string | null
          user_id?: string
          width_px?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "photo_events_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "grow_events"
            referencedColumns: ["id"]
          },
        ]
      }
      pi_ingest_bridge_credentials: {
        Row: {
          allowed_tent_ids: string[]
          bridge_id: string
          created_at: string
          id: string
          is_active: boolean
          last_used_at: string | null
          secret_ciphertext: string | null
          secret_hash: string
          secret_hint: string | null
          secret_key_version: number | null
          secret_nonce: string | null
          secret_status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allowed_tent_ids?: string[]
          bridge_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          secret_ciphertext?: string | null
          secret_hash: string
          secret_hint?: string | null
          secret_key_version?: number | null
          secret_nonce?: string | null
          secret_status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          allowed_tent_ids?: string[]
          bridge_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          secret_ciphertext?: string | null
          secret_hash?: string
          secret_hint?: string | null
          secret_key_version?: number | null
          secret_nonce?: string | null
          secret_status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pi_ingest_idempotency_keys: {
        Row: {
          bridge_id: string
          captured_at: string
          created_at: string
          device_id: string
          id: string
          idempotency_key: string
          metric: string
          sensor_reading_id: string | null
          tent_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bridge_id: string
          captured_at: string
          created_at?: string
          device_id: string
          id?: string
          idempotency_key: string
          metric: string
          sensor_reading_id?: string | null
          tent_id: string
          user_id?: string
        }
        Update: {
          bridge_id?: string
          captured_at?: string
          created_at?: string
          device_id?: string
          id?: string
          idempotency_key?: string
          metric?: string
          sensor_reading_id?: string | null
          tent_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pi_ingest_idempotency_keys_sensor_reading_id_fkey"
            columns: ["sensor_reading_id"]
            isOneToOne: false
            referencedRelation: "sensor_readings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pi_ingest_idempotency_keys_sensor_reading_id_fkey"
            columns: ["sensor_reading_id"]
            isOneToOne: false
            referencedRelation: "sensor_readings_effective"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pi_ingest_idempotency_keys_tent_id_fkey"
            columns: ["tent_id"]
            isOneToOne: false
            referencedRelation: "tents"
            referencedColumns: ["id"]
          },
        ]
      }
      plant_origin_assignment_events: {
        Row: {
          action: string
          changed_at: string
          created_at: string
          from_batch_id: string | null
          id: string
          plant_id: string
          reason: string | null
          to_batch_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_at?: string
          created_at?: string
          from_batch_id?: string | null
          id?: string
          plant_id: string
          reason?: string | null
          to_batch_id: string
          user_id: string
        }
        Update: {
          action?: string
          changed_at?: string
          created_at?: string
          from_batch_id?: string | null
          id?: string
          plant_id?: string
          reason?: string | null
          to_batch_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plant_origin_assignment_events_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      plant_origin_assignments: {
        Row: {
          assigned_at: string
          assigned_reason: string | null
          batch_id: string
          created_at: string
          id: string
          plant_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_reason?: string | null
          batch_id: string
          created_at?: string
          id?: string
          plant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_at?: string
          assigned_reason?: string | null
          batch_id?: string
          created_at?: string
          id?: string
          plant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plant_origin_assignments_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "propagation_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plant_origin_assignments_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: true
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      plants: {
        Row: {
          candidate_label: string | null
          candidate_number: number | null
          created_at: string
          grow_id: string | null
          health: string
          id: string
          is_archived: boolean
          last_note: string | null
          medium: string | null
          name: string
          pheno_hunt_id: string | null
          photo_url: string | null
          plant_type: string
          pot_size: string | null
          schema_version: number
          stage: string
          started_at: string
          strain: string | null
          tent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_label?: string | null
          candidate_number?: number | null
          created_at?: string
          grow_id?: string | null
          health?: string
          id?: string
          is_archived?: boolean
          last_note?: string | null
          medium?: string | null
          name: string
          pheno_hunt_id?: string | null
          photo_url?: string | null
          plant_type?: string
          pot_size?: string | null
          schema_version?: number
          stage?: string
          started_at?: string
          strain?: string | null
          tent_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          candidate_label?: string | null
          candidate_number?: number | null
          created_at?: string
          grow_id?: string | null
          health?: string
          id?: string
          is_archived?: boolean
          last_note?: string | null
          medium?: string | null
          name?: string
          pheno_hunt_id?: string | null
          photo_url?: string | null
          plant_type?: string
          pot_size?: string | null
          schema_version?: number
          stage?: string
          started_at?: string
          strain?: string | null
          tent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plants_grow_id_fkey"
            columns: ["grow_id"]
            isOneToOne: false
            referencedRelation: "grows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plants_pheno_hunt_id_fkey"
            columns: ["pheno_hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          current_badge: string | null
          display_name: string | null
          level: number
          marketing_opt_in: boolean
          marketing_opt_in_at: string | null
          nugs_total: number
          referral_code: string | null
          tier: string
          time_zone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_badge?: string | null
          display_name?: string | null
          level?: number
          marketing_opt_in?: boolean
          marketing_opt_in_at?: string | null
          nugs_total?: number
          referral_code?: string | null
          tier?: string
          time_zone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_badge?: string | null
          display_name?: string | null
          level?: number
          marketing_opt_in?: boolean
          marketing_opt_in_at?: string | null
          nugs_total?: number
          referral_code?: string | null
          tier?: string
          time_zone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      propagation_batch_status_events: {
        Row: {
          batch_id: string
          changed_at: string
          created_at: string
          from_status: string | null
          id: string
          reason: string | null
          to_status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          changed_at?: string
          created_at?: string
          from_status?: string | null
          id?: string
          reason?: string | null
          to_status: string
          user_id: string
        }
        Update: {
          batch_id?: string
          changed_at?: string
          created_at?: string
          from_status?: string | null
          id?: string
          reason?: string | null
          to_status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "propagation_batch_status_events_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "propagation_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      propagation_batches: {
        Row: {
          batch_code: string
          counts_unknown: boolean
          created_at: string
          cut_date: string | null
          grow_id: string | null
          id: string
          initial_quantity: number | null
          mother_plant_id: string | null
          name: string | null
          notes: string | null
          origin_unknown: boolean
          propagation_method: string
          received_date: string | null
          rooted_date: string | null
          source_accession_id: string | null
          started_date: string | null
          status: string
          tent_id: string | null
          updated_at: string
          user_id: string
          viable_quantity: number | null
        }
        ComputedFields: never
        Insert: {
          batch_code: string
          counts_unknown?: boolean
          created_at?: string
          cut_date?: string | null
          grow_id?: string | null
          id?: string
          initial_quantity?: number | null
          mother_plant_id?: string | null
          name?: string | null
          notes?: string | null
          origin_unknown?: boolean
          propagation_method?: string
          received_date?: string | null
          rooted_date?: string | null
          source_accession_id?: string | null
          started_date?: string | null
          status?: string
          tent_id?: string | null
          updated_at?: string
          user_id: string
          viable_quantity?: number | null
        }
        Update: {
          batch_code?: string
          counts_unknown?: boolean
          created_at?: string
          cut_date?: string | null
          grow_id?: string | null
          id?: string
          initial_quantity?: number | null
          mother_plant_id?: string | null
          name?: string | null
          notes?: string | null
          origin_unknown?: boolean
          propagation_method?: string
          received_date?: string | null
          rooted_date?: string | null
          source_accession_id?: string | null
          started_date?: string | null
          status?: string
          tent_id?: string | null
          updated_at?: string
          user_id?: string
          viable_quantity?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "propagation_batches_grow_id_fkey"
            columns: ["grow_id"]
            isOneToOne: false
            referencedRelation: "grows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propagation_batches_mother_plant_id_fkey"
            columns: ["mother_plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propagation_batches_source_accession_id_fkey"
            columns: ["source_accession_id"]
            isOneToOne: false
            referencedRelation: "genetics_accessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propagation_batches_tent_id_fkey"
            columns: ["tent_id"]
            isOneToOne: false
            referencedRelation: "tents"
            referencedColumns: ["id"]
          },
        ]
      }
      quarantine_episodes: {
        Row: {
          closed_at: string | null
          closure_kind: string | null
          closure_screening_result_id: string | null
          created_at: string
          id: string
          opened_at: string
          opened_reason: string | null
          reopened_at: string | null
          status: string
          subject_id: string
          subject_type: string
          target: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closure_kind?: string | null
          closure_screening_result_id?: string | null
          created_at?: string
          id?: string
          opened_at?: string
          opened_reason?: string | null
          reopened_at?: string | null
          status?: string
          subject_id: string
          subject_type: string
          target: string
          updated_at?: string
          user_id: string
        }
        Update: {
          closed_at?: string | null
          closure_kind?: string | null
          closure_screening_result_id?: string | null
          created_at?: string
          id?: string
          opened_at?: string
          opened_reason?: string | null
          reopened_at?: string | null
          status?: string
          subject_id?: string
          subject_type?: string
          target?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quarantine_episodes_closure_screening_result_id_fkey"
            columns: ["closure_screening_result_id"]
            isOneToOne: false
            referencedRelation: "genetics_screening_results"
            referencedColumns: ["id"]
          },
        ]
      }
      quarantine_transition_events: {
        Row: {
          action: string
          changed_at: string
          created_at: string
          episode_id: string
          id: string
          is_override: boolean
          reason: string | null
          screening_result_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_at?: string
          created_at?: string
          episode_id: string
          id?: string
          is_override?: boolean
          reason?: string | null
          screening_result_id?: string | null
          user_id: string
        }
        Update: {
          action?: string
          changed_at?: string
          created_at?: string
          episode_id?: string
          id?: string
          is_override?: boolean
          reason?: string | null
          screening_result_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quarantine_transition_events_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "quarantine_episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quarantine_transition_events_screening_result_id_fkey"
            columns: ["screening_result_id"]
            isOneToOne: false
            referencedRelation: "genetics_screening_results"
            referencedColumns: ["id"]
          },
        ]
      }
      quicklog_audit_events: {
        Row: {
          created_at: string
          grow_event_id: string | null
          id: string
          idempotency_key: string | null
          reason: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grow_event_id?: string | null
          id?: string
          idempotency_key?: string | null
          reason?: string | null
          status: string
          user_id: string
        }
        Update: {
          created_at?: string
          grow_event_id?: string | null
          id?: string
          idempotency_key?: string | null
          reason?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      quicklog_entry_revisions: {
        Row: {
          actor_id: string
          created_at: string
          diary_entry_id: string | null
          grow_event_id: string | null
          id: string
          kind: string
          new_state: Json | null
          previous_state: NonNullable<Json>
          reason_code: string
          reason_note: string | null
          revision_no: number
          root_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          diary_entry_id?: string | null
          grow_event_id?: string | null
          id?: string
          kind: string
          new_state?: Json | null
          previous_state?: NonNullable<Json>
          reason_code: string
          reason_note?: string | null
          revision_no: number
          root_id: string
          user_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          diary_entry_id?: string | null
          grow_event_id?: string | null
          id?: string
          kind?: string
          new_state?: Json | null
          previous_state?: NonNullable<Json>
          reason_code?: string
          reason_note?: string | null
          revision_no?: number
          root_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quicklog_entry_revisions_diary_entry_id_fkey"
            columns: ["diary_entry_id"]
            isOneToOne: false
            referencedRelation: "diary_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quicklog_entry_revisions_grow_event_id_fkey"
            columns: ["grow_event_id"]
            isOneToOne: false
            referencedRelation: "grow_events"
            referencedColumns: ["id"]
          },
        ]
      }
      quicklog_idempotency: {
        Row: {
          created_at: string
          grow_event_id: string
          idempotency_key: string
          request_hash: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grow_event_id: string
          idempotency_key: string
          request_hash?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          grow_event_id?: string
          idempotency_key?: string
          request_hash?: string | null
          user_id?: string
        }
        Relationships: []
      }
      quicklog_revision_idempotency: {
        Row: {
          created_at: string
          idempotency_key: string
          receipt: NonNullable<Json>
          request: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          idempotency_key: string
          receipt: NonNullable<Json>
          request: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          idempotency_key?: string
          receipt?: NonNullable<Json>
          request?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          code: string
          converted_at: string | null
          created_at: string
          environment: string
          id: string
          meta: NonNullable<Json>
          referee_credits: number
          referee_user_id: string
          referrer_credits: number
          referrer_user_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          code: string
          converted_at?: string | null
          created_at?: string
          environment: string
          id?: string
          meta?: NonNullable<Json>
          referee_credits?: number
          referee_user_id: string
          referrer_credits?: number
          referrer_user_id: string
          status?: string
        }
        Update: {
          code?: string
          converted_at?: string | null
          created_at?: string
          environment?: string
          id?: string
          meta?: NonNullable<Json>
          referee_credits?: number
          referee_user_id?: string
          referrer_credits?: number
          referrer_user_id?: string
          status?: string
        }
        Relationships: []
      }
      sensor_ingest_audit_log: {
        Row: {
          auth_type: string
          bridge_token_id: string | null
          captured_at: string
          created_at: string
          id: string
          rows_inserted: number
          rows_received: number
          source: string
          tent_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth_type: string
          bridge_token_id?: string | null
          captured_at: string
          created_at?: string
          id?: string
          rows_inserted?: number
          rows_received?: number
          source: string
          tent_id: string
          user_id: string
        }
        Update: {
          auth_type?: string
          bridge_token_id?: string | null
          captured_at?: string
          created_at?: string
          id?: string
          rows_inserted?: number
          rows_received?: number
          source?: string
          tent_id?: string
          user_id?: string
        }
        Relationships: []
      }
      sensor_readings: {
        Row: {
          captured_at: string | null
          created_at: string
          device_id: string | null
          id: string
          metric: string
          notes: string | null
          quality: string
          raw_payload: Json | null
          source: string
          tent_id: string
          ts: string
          unit_unconfirmed: boolean
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          captured_at?: string | null
          created_at?: string
          device_id?: string | null
          id?: string
          metric: string
          notes?: string | null
          quality?: string
          raw_payload?: Json | null
          source?: string
          tent_id: string
          ts?: string
          unit_unconfirmed?: boolean
          user_id?: string
          value: number
        }
        Update: {
          captured_at?: string | null
          created_at?: string
          device_id?: string | null
          id?: string
          metric?: string
          notes?: string | null
          quality?: string
          raw_payload?: Json | null
          source?: string
          tent_id?: string
          ts?: string
          unit_unconfirmed?: boolean
          user_id?: string
          value?: number
        }
        Relationships: []
      }
      signup_acquisition_attributions: {
        Row: {
          created_at: string
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          source: string
          user_id: string
        }
        Update: {
          created_at?: string
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      stripe_payment_receipts: {
        Row: {
          environment: string
          payment_id: string
          price_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          environment: string
          payment_id: string
          price_id: string
          status: string
          updated_at?: string
          user_id: string
        }
        Update: {
          environment?: string
          payment_id?: string
          price_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          billing_provider: string
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          paddle_customer_id: string | null
          paddle_subscription_id: string | null
          price_id: string
          product_id: string
          scheduled_change_action: string | null
          scheduled_change_at: string | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_provider?: string
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id?: string | null
          paddle_subscription_id?: string | null
          price_id: string
          product_id: string
          scheduled_change_action?: string | null
          scheduled_change_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_provider?: string
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id?: string | null
          paddle_subscription_id?: string | null
          price_id?: string
          product_id?: string
          scheduled_change_action?: string | null
          scheduled_change_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      tents: {
        Row: {
          brand: string | null
          created_at: string
          grow_id: string | null
          hardware_config: Json | null
          id: string
          is_archived: boolean
          light_on: boolean
          light_schedule: string | null
          light_wattage: number | null
          name: string
          schema_version: number
          size: string | null
          stage: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          created_at?: string
          grow_id?: string | null
          hardware_config?: Json | null
          id?: string
          is_archived?: boolean
          light_on?: boolean
          light_schedule?: string | null
          light_wattage?: number | null
          name: string
          schema_version?: number
          size?: string | null
          stage?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          brand?: string | null
          created_at?: string
          grow_id?: string | null
          hardware_config?: Json | null
          id?: string
          is_archived?: boolean
          light_on?: boolean
          light_schedule?: string | null
          light_wattage?: number | null
          name?: string
          schema_version?: number
          size?: string | null
          stage?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tents_grow_id_fkey"
            columns: ["grow_id"]
            isOneToOne: false
            referencedRelation: "grows"
            referencedColumns: ["id"]
          },
        ]
      }
      training_events: {
        Row: {
          affected_nodes: number | null
          created_at: string
          event_id: string
          intensity: string | null
          technique: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          affected_nodes?: number | null
          created_at?: string
          event_id: string
          intensity?: string | null
          technique: string
          user_id: string
        }
        Update: {
          affected_nodes?: number | null
          created_at?: string
          event_id?: string
          intensity?: string | null
          technique?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_events_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "grow_events"
            referencedColumns: ["id"]
          },
        ]
      }
      unlocks: {
        Row: {
          id: string
          key: string
          unlocked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          key: string
          unlocked_at?: string
          user_id: string
        }
        Update: {
          id?: string
          key?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_agreement_acceptances: {
        Row: {
          accepted_at: string
          agreement_type: Database["public"]["Enums"]["agreement_type"]
          created_at: string
          effective_date: string
          id: string
          user_agent: string | null
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          agreement_type: Database["public"]["Enums"]["agreement_type"]
          created_at?: string
          effective_date: string
          id?: string
          user_agent?: string | null
          user_id: string
          version: string
        }
        Update: {
          accepted_at?: string
          agreement_type?: Database["public"]["Enums"]["agreement_type"]
          created_at?: string
          effective_date?: string
          id?: string
          user_agent?: string | null
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      user_quests: {
        Row: {
          completed_at: string
          id: string
          quest_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          id?: string
          quest_key: string
          user_id: string
        }
        Update: {
          completed_at?: string
          id?: string
          quest_key?: string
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
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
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
      vpd_calibration_records: {
        Row: {
          device_id: string
          evidence_source: string
          humidity_correction_offset_pct: number | null
          humidity_reference_rh_pct: number
          humidity_sensor_rh_pct: number
          humidity_verified_at: string
          id: string
          notes: string | null
          placement: string
          recorded_at: string
          sensor_commissioned_at: string | null
          sensor_label: string | null
          temperature_correction_offset_c: number | null
          temperature_reference: string
          temperature_reference_value_c: number
          temperature_sensor_value_c: number
          temperature_verified_at: string
          temperature_verified_at_operating_conditions: boolean
          tent_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          device_id: string
          evidence_source?: string
          humidity_correction_offset_pct?: never
          humidity_reference_rh_pct: number
          humidity_sensor_rh_pct: number
          humidity_verified_at: string
          id?: string
          notes?: string | null
          placement: string
          recorded_at?: string
          sensor_commissioned_at?: string | null
          sensor_label?: string | null
          temperature_correction_offset_c?: never
          temperature_reference: string
          temperature_reference_value_c: number
          temperature_sensor_value_c: number
          temperature_verified_at: string
          temperature_verified_at_operating_conditions?: boolean
          tent_id: string
          user_id?: string
        }
        Update: {
          device_id?: string
          evidence_source?: string
          humidity_correction_offset_pct?: never
          humidity_reference_rh_pct?: number
          humidity_sensor_rh_pct?: number
          humidity_verified_at?: string
          id?: string
          notes?: string | null
          placement?: string
          recorded_at?: string
          sensor_commissioned_at?: string | null
          sensor_label?: string | null
          temperature_correction_offset_c?: never
          temperature_reference?: string
          temperature_reference_value_c?: number
          temperature_sensor_value_c?: number
          temperature_verified_at?: string
          temperature_verified_at_operating_conditions?: boolean
          tent_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vpd_calibration_records_tent_id_fkey"
            columns: ["tent_id"]
            isOneToOne: false
            referencedRelation: "tents"
            referencedColumns: ["id"]
          },
        ]
      }
      vpd_measurement_provenance: {
        Row: {
          air_temperature_reading_id: string
          algorithm_version: string | null
          calibration_record_id: string | null
          humidity_reading_id: string
          id: string
          leaf_temperature_c: number | null
          leaf_temperature_measured_at: string | null
          leaf_temperature_method: string | null
          measurement_basis: string
          recorded_at: string
          tent_id: string
          user_id: string
          vpd_reading_id: string
        }
        ComputedFields: never
        Insert: {
          air_temperature_reading_id: string
          algorithm_version?: string | null
          calibration_record_id?: string | null
          humidity_reading_id: string
          id?: string
          leaf_temperature_c?: number | null
          leaf_temperature_measured_at?: string | null
          leaf_temperature_method?: string | null
          measurement_basis: string
          recorded_at?: string
          tent_id: string
          user_id?: string
          vpd_reading_id: string
        }
        Update: {
          air_temperature_reading_id?: string
          algorithm_version?: string | null
          calibration_record_id?: string | null
          humidity_reading_id?: string
          id?: string
          leaf_temperature_c?: number | null
          leaf_temperature_measured_at?: string | null
          leaf_temperature_method?: string | null
          measurement_basis?: string
          recorded_at?: string
          tent_id?: string
          user_id?: string
          vpd_reading_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vpd_measurement_provenance_air_temperature_reading_id_fkey"
            columns: ["air_temperature_reading_id"]
            isOneToOne: false
            referencedRelation: "sensor_readings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vpd_measurement_provenance_air_temperature_reading_id_fkey"
            columns: ["air_temperature_reading_id"]
            isOneToOne: false
            referencedRelation: "sensor_readings_effective"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vpd_measurement_provenance_calibration_record_id_fkey"
            columns: ["calibration_record_id"]
            isOneToOne: false
            referencedRelation: "vpd_calibration_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vpd_measurement_provenance_humidity_reading_id_fkey"
            columns: ["humidity_reading_id"]
            isOneToOne: false
            referencedRelation: "sensor_readings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vpd_measurement_provenance_humidity_reading_id_fkey"
            columns: ["humidity_reading_id"]
            isOneToOne: false
            referencedRelation: "sensor_readings_effective"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vpd_measurement_provenance_tent_id_fkey"
            columns: ["tent_id"]
            isOneToOne: false
            referencedRelation: "tents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vpd_measurement_provenance_vpd_reading_id_fkey"
            columns: ["vpd_reading_id"]
            isOneToOne: true
            referencedRelation: "sensor_readings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vpd_measurement_provenance_vpd_reading_id_fkey"
            columns: ["vpd_reading_id"]
            isOneToOne: true
            referencedRelation: "sensor_readings_effective"
            referencedColumns: ["id"]
          },
        ]
      }
      vpd_targets: {
        Row: {
          created_at: string
          id: string
          stage: string
          updated_at: string
          user_id: string | null
          vpd_high_kpa: number
          vpd_low_kpa: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          stage: string
          updated_at?: string
          user_id?: string | null
          vpd_high_kpa: number
          vpd_low_kpa: number
        }
        Update: {
          created_at?: string
          id?: string
          stage?: string
          updated_at?: string
          user_id?: string | null
          vpd_high_kpa?: number
          vpd_low_kpa?: number
        }
        Relationships: []
      }
      watering_events: {
        Row: {
          created_at: string
          ec_ms_cm: number | null
          event_id: string
          ph: number | null
          runoff_ec: number | null
          runoff_ml: number | null
          runoff_ph: number | null
          user_id: string
          volume_ml: number | null
          water_temp_c: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ec_ms_cm?: number | null
          event_id: string
          ph?: number | null
          runoff_ec?: number | null
          runoff_ml?: number | null
          runoff_ph?: number | null
          user_id: string
          volume_ml?: number | null
          water_temp_c?: number | null
        }
        Update: {
          created_at?: string
          ec_ms_cm?: number | null
          event_id?: string
          ph?: number | null
          runoff_ec?: number | null
          runoff_ml?: number | null
          runoff_ph?: number | null
          user_id?: string
          volume_ml?: number | null
          water_temp_c?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "watering_events_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "grow_events"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      founders_wall_public: {
        Row: {
          founder_number: number | null
          optional_link: string | null
          public_display_name: string | null
        }
        ComputedFields: never
        Insert: {
          founder_number?: number | null
          optional_link?: never
          public_display_name?: never
        }
        Update: {
          founder_number?: number | null
          optional_link?: never
          public_display_name?: never
        }
        Relationships: []
      }
      pheno_sex_observations_latest: {
        Row: {
          herm_observed: boolean | null
          hunt_id: string | null
          note: string | null
          observed_at: string | null
          plant_id: string | null
          sex: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "pheno_sex_observations_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "pheno_hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pheno_sex_observations_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      sensor_readings_effective: {
        Row: {
          captured_at: string | null
          corrected_at: string | null
          correction_operation_id: string | null
          correction_valid: boolean | null
          created_at: string | null
          device_id: string | null
          id: string | null
          legacy_evidence: Json | null
          metric: string | null
          notes: string | null
          quality: string | null
          raw_payload: Json | null
          source: string | null
          tent_id: string | null
          ts: string | null
          unit_unconfirmed: boolean | null
          user_id: string | null
          value: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      action_queue_create: {
        Args: {
          p_action_type: string
          p_audit_note?: string
          p_dedupe_key?: string
          p_grow_id: string
          p_originating_timeline_events?: Json
          p_plant_id?: string
          p_reason: string
          p_risk_level?: string
          p_source?: string
          p_suggested_change: string
          p_target_metric?: string
          p_tent_id?: string
        }
        Returns: Json
      }
      action_queue_transition: {
        Args: {
          p_action_queue_id: string
          p_expected_status: string
          p_note?: string
          p_transition: string
        }
        Returns: Json
      }
      admin_schema_audit:
        | { Args: { _migrations: string[]; _tables: string[] }; Returns: Json }
        | {
            Args: { _columns?: Json; _migrations: string[]; _tables: string[] }
            Returns: Json
          }
      ai_credit_allowance: {
        Args: { p_plan_id: string }
        Returns: {
          per_grow: number
          per_month: number
        }[]
      }
      ai_credit_attach_result: {
        Args: {
          p_expected_feature: string
          p_expected_user_id: string
          p_result: Json
          p_spend_id: string
        }
        Returns: Json
      }
      ai_credit_effective_credit_plan_id: {
        Args: {
          p_current_period_end: string
          p_now: string
          p_plan_id: string
          p_status: string
        }
        Returns: string
      }
      ai_credit_refund:
        | {
            Args: {
              p_expected_user_id: string
              p_idempotency_key: string
              p_reason?: string
              p_spend_id: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_idempotency_key: string
              p_reason?: string
              p_spend_id: string
            }
            Returns: Json
          }
      ai_credit_spend:
        | {
            Args: {
              p_feature: string
              p_grow_id: string
              p_idempotency_key: string
              p_model_tier: string
              p_result?: Json
            }
            Returns: Json
          }
        | {
            Args: {
              p_billing_environment: string
              p_feature: string
              p_grow_id: string
              p_idempotency_key: string
              p_model_tier: string
              p_result?: Json
              p_user_id: string
            }
            Returns: Json
          }
      ai_doctor_finalize_review: {
        Args: {
          p_evidence: Json
          p_expected_user_id: string
          p_model_id: string
          p_prompt_contract_version: string
          p_prompt_hmac_key_id: string
          p_prompt_hmac_sha256: string
          p_result: Json
          p_session_id?: string
          p_spend_id: string
          p_tool_schema_version: string
        }
        Returns: Json
      }
      allocate_lovable_founder_lifetime: {
        Args: {
          p_environment: string
          p_now: string
          p_paddle_customer_id: string
          p_paddle_transaction_id: string
          p_user_id: string
        }
        Returns: Json
      }
      award_nugs: {
        Args: {
          _amount: number
          _kind: string
          _meta?: Json
          _quest_key?: string
        }
        Returns: Json
      }
      badge_awards_evaluate_owner: {
        Args: { badge_key: string }
        Returns: Json
      }
      badge_awards_owned_diary_photo_name: {
        Args: { owner_id: string; raw: string }
        Returns: string
      }
      badge_awards_reconcile: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      billing_entitlement_resolution_operator_audit: {
        Args: { p_limit?: number }
        Returns: Json
      }
      bind_ecowitt_custom_upload_claim: {
        Args: {
          p_bound_at: string
          p_claim_id: string
          p_passkey_sha256: string
          p_stationtype: string
        }
        Returns: boolean
      }
      bump_bridge_token_usage: {
        Args: { p_id: string; p_inserted: number }
        Returns: undefined
      }
      clawback_lovable_credit_pack: {
        Args: { p_environment: string; p_paddle_transaction_id: string }
        Returns: Json
      }
      commit_ecowitt_custom_upload_ingest: {
        Args: {
          p_captured_at: string
          p_claim_id: string
          p_passkey_sha256: string
          p_readings: Json
          p_received_at: string
          p_stationtype: string
        }
        Returns: string
      }
      compute_level: {
        Args: { total: number }
        Returns: {
          level: number
          tier: string
        }[]
      }
      convert_referral: {
        Args: {
          p_code: string
          p_environment: string
          p_referee_user_id: string
          p_referrer_user_id: string
          p_verified: boolean
        }
        Returns: Json
      }
      create_ecowitt_custom_upload_claim: {
        Args: { p_tent_id: string }
        Returns: {
          claim_id: string
          upload_token: string
        }[]
      }
      create_feeding_event: {
        Args: {
          _ec_in?: number
          _ec_out?: number
          _grow_id: string
          _line_id: string
          _note?: string
          _occurred_at?: string
          _ph?: number
          _plant_id?: string
          _products: Json
          _runoff_ec?: number
          _runoff_ml?: number
          _runoff_ph?: number
          _tent_id?: string
          _water_temp_c?: number
        }
        Returns: string
      }
      create_watering_event: {
        Args: {
          _ec_ms_cm?: number
          _grow_id: string
          _note?: string
          _occurred_at?: string
          _ph?: number
          _plant_id?: string
          _runoff_ec?: number
          _runoff_ml?: number
          _runoff_ph?: number
          _tent_id?: string
          _volume_ml: number
          _water_temp_c?: number
        }
        Returns: string
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_confirmation_has_receipt: {
        Args: { confirmed_at: string; sent_at: string }
        Returns: boolean
      }
      email_confirmation_has_trusted_identity: {
        Args: {
          account_email: string
          account_id: string
          confirmed_at: string
          sent_at: string
        }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      evaluate_vpd_drift_ewma: {
        Args: {
          p_alpha?: number
          p_min_readings?: number
          p_stage: string
          p_tent_id: string
          p_window_minutes?: number
        }
        Returns: {
          classification: string
          ewma: number
          high_kpa: number
          low_kpa: number
          sample_count: number
        }[]
      }
      founder_lifetime_slots_remaining: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      founders_seats_consumed: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      founders_wall_count: { Args: Record<PropertyKey, never>; Returns: number }
      generate_referral_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      genetics_accession_archive: {
        Args: {
          p_accession_id: string
          p_archived: boolean
          p_idempotency_key: string
        }
        Returns: Json
      }
      genetics_accession_upsert: {
        Args: { p_idempotency_key: string; p_payload: Json }
        Returns: Json
      }
      genetics_assign_plants: {
        Args: {
          p_batch_id: string
          p_idempotency_key: string
          p_plant_ids: string[]
          p_reason?: string
        }
        Returns: Json
      }
      genetics_batch_upsert: {
        Args: { p_idempotency_key: string; p_payload: Json }
        Returns: Json
      }
      genetics_lineage_has_cycle: {
        Args: {
          p_owner: string
          p_start_id: string
          p_start_kind: string
          p_target_id: string
          p_target_kind: string
        }
        Returns: boolean
      }
      genetics_lock_lineage: { Args: { p_owner: string }; Returns: undefined }
      genetics_quarantine_open: {
        Args: { p_idempotency_key: string; p_payload: Json }
        Returns: Json
      }
      genetics_quarantine_transition: {
        Args: {
          p_action: string
          p_episode_id: string
          p_idempotency_key: string
          p_reason?: string
          p_screening_result_id?: string
        }
        Returns: Json
      }
      genetics_screening_record: {
        Args: { p_idempotency_key: string; p_payload: Json }
        Returns: Json
      }
      genetics_subject_evidence: {
        Args: { p_owner: string; p_subject_id: string; p_subject_type: string }
        Returns: Json
      }
      genetics_trace_resolve: {
        Args: {
          p_direction?: string
          p_max_depth?: number
          p_max_nodes?: number
          p_subject_id: string
          p_subject_type: string
        }
        Returns: Json
      }
      get_latest_tent_sensor_snapshot: {
        Args: { _tent_id: string }
        Returns: Json
      }
      grant_lovable_credit_pack: {
        Args: {
          p_credits: number
          p_environment: string
          p_expected_user_id: string
          p_paddle_transaction_id: string
          p_sku: string
        }
        Returns: Json
      }
      grant_lovable_credits: {
        Args: {
          p_credits: number
          p_environment: string
          p_expected_user_id: string
          p_grant_ref: string
          p_source: string
        }
        Returns: Json
      }
      has_pheno_tracker_entitlement: {
        Args: { _user_id: string }
        Returns: boolean
      }
      has_phenoid_entitlement: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      max_level_for_user: { Args: { _user_id: string }; Returns: number }
      merge_duplicate_plant: {
        Args: { source_plant_id: string; target_plant_id: string }
        Returns: Json
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      paid_return_operator_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      pheno_candidate_diary_entries_top_n: {
        Args: { p_limit_per_plant?: number; p_plant_ids: string[] }
        Returns: {
          details: Json
          entry_at: string
          id: string
          note: string
          photo_url: string
          plant_id: string
        }[]
      }
      pheno_ingest: {
        Args: { p_idempotency_key: string; p_payload: Json }
        Returns: Json
      }
      pi_ingest_commit_batch: {
        Args: {
          p_bridge_id: string
          p_rows: Json
          p_tent_id: string
          p_user_id: string
        }
        Returns: {
          inserted: number
          rejected: number
        }[]
      }
      profiles_time_zone_is_valid: { Args: { z: string }; Returns: boolean }
      purge_billing_subscription_update_audit: {
        Args: { p_retention_days?: number }
        Returns: Json
      }
      purge_edge_function_metric_events: {
        Args: {
          other_days?: number
          request_metric_days?: number
          snapshot_days?: number
        }
        Returns: {
          deleted_count: number
          event_type: string
        }[]
      }
      quicklog_correct_entry:
        | {
            Args: {
              p_changes: Json
              p_diary_entry_id?: string
              p_grow_event_id?: string
              p_idempotency_key: string
              p_reason_code: string
              p_reason_note?: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_changes: Json
              p_diary_entry_id?: string
              p_grow_event_id?: string
              p_reason_code: string
              p_reason_note?: string
            }
            Returns: Json
          }
      quicklog_event_request_hash_pre_logged_at: {
        Args: {
          p_details: Json
          p_event_type: string
          p_feed: Json
          p_grow_id: string
          p_note: string
          p_occurred_at: string
          p_photo_url: string
          p_plant_id: string
          p_sensor_snapshot: Json
          p_tent_id: string
          p_water: Json
        }
        Returns: string
      }
      quicklog_retract_entry:
        | {
            Args: {
              p_diary_entry_id?: string
              p_grow_event_id?: string
              p_idempotency_key: string
              p_reason_code: string
              p_reason_note?: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_diary_entry_id?: string
              p_grow_event_id?: string
              p_reason_code: string
              p_reason_note?: string
            }
            Returns: Json
          }
      quicklog_revision_apply_once: {
        Args: {
          p_changes: Json
          p_diary_entry_id: string
          p_grow_event_id: string
          p_idempotency_key: string
          p_kind: string
          p_reason_code: string
          p_reason_note: string
        }
        Returns: Json
      }
      quicklog_revision_rebase_captured_at: {
        Args: { p_details: Json; p_new: string; p_old: string }
        Returns: Json
      }
      quicklog_revision_resolve_root: {
        Args: { p_diary_entry_id: string; p_grow_event_id: string; uid: string }
        Returns: Record<string, unknown>
      }
      quicklog_revision_sibling_env_ids: {
        Args: {
          p_parent: Omit<
            Database["public"]["Tables"]["grow_events"]["Row"],
            Database["public"]["Tables"]["grow_events"]["ComputedFields"]
          >
          uid: string
        }
        Returns: string[]
      }
      quicklog_save_event: {
        Args: {
          p_details?: Json
          p_event_type: string
          p_feed?: Json
          p_grow_id: string
          p_idempotency_key: string
          p_note?: string
          p_occurred_at?: string
          p_photo_url?: string
          p_plant_id?: string
          p_sensor_snapshot?: Json
          p_tent_id?: string
          p_water?: Json
        }
        Returns: Json
      }
      quicklog_save_event_pre_logged_at: {
        Args: {
          p_details?: Json
          p_event_type: string
          p_feed?: Json
          p_grow_id: string
          p_idempotency_key: string
          p_note?: string
          p_occurred_at?: string
          p_photo_url?: string
          p_plant_id?: string
          p_sensor_snapshot?: Json
          p_tent_id?: string
          p_water?: Json
        }
        Returns: Json
      }
      quicklog_save_manual: {
        Args: {
          p_action: string
          p_details?: Json
          p_humidity_pct?: number
          p_idempotency_key?: string
          p_note?: string
          p_occurred_at?: string
          p_stage?: string
          p_target_id: string
          p_target_type: string
          p_temperature_c?: number
          p_volume_ml?: number
          p_vpd_kpa?: number
        }
        Returns: Json
      }
      quicklog_save_manual_pre_logged_at: {
        Args: {
          p_action: string
          p_details?: Json
          p_humidity_pct?: number
          p_idempotency_key?: string
          p_note?: string
          p_occurred_at?: string
          p_stage?: string
          p_target_id: string
          p_target_type: string
          p_temperature_c?: number
          p_volume_ml?: number
          p_vpd_kpa?: number
        }
        Returns: Json
      }
      quicklog_try_parse_logged_at: {
        Args: { p_value: string }
        Returns: string
      }
      quicklog_try_parse_uuid: { Args: { p_value: string }; Returns: string }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      read_manual_sensor_correction_evidence: {
        Args: { p_reading_ids: string[] }
        Returns: Json
      }
      record_ai_doctor_review_completion: {
        Args: { p_expected_user_id: string; p_spend_id: string }
        Returns: Json
      }
      record_own_agreement_acceptances: {
        Args: { p_acceptances: Json }
        Returns: number
      }
      record_signup_acquisition_first_touch: {
        Args: { p_source: string }
        Returns: boolean
      }
      reserve_ecowitt_custom_upload_receipt: {
        Args: {
          p_captured_at: string
          p_claim_id: string
          p_received_at: string
        }
        Returns: string
      }
      resolve_legacy_manual_sensor_reading: {
        Args: { p_id: string }
        Returns: {
          evidence: Json
          root_id: string
          valid: boolean
          value: number
        }[]
      }
      revoke_ecowitt_custom_upload_claim: {
        Args: { p_claim_id: string }
        Returns: boolean
      }
      revoke_lovable_founder_lifetime_by_transaction: {
        Args: {
          p_environment: string
          p_now: string
          p_paddle_transaction_id: string
        }
        Returns: Json
      }
      rotate_ecowitt_custom_upload_claim: {
        Args: { p_claim_id: string }
        Returns: string
      }
      save_manual_sensor_correction: {
        Args: { p_request: Json }
        Returns: Json
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      signup_acquisition_operator_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      signup_acquisition_readiness_operator_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      signup_to_paid_operator_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      stripe_record_credit_payment: {
        Args: {
          p_environment: string
          p_payment_id: string
          p_price_id: string
          p_refunded?: boolean
          p_user_id: string
        }
        Returns: undefined
      }
      verdant_normalize_search_text: {
        Args: { p_text: string }
        Returns: string
      }
      verdant_search: {
        Args: { max_results?: number; q: string }
        Returns: {
          entity_type: string
          id: string
          label: string
          match_kind: string
          rank: number
          score: number
          sublabel: string
        }[]
      }
    }
    Enums: {
      agreement_type: "terms" | "privacy"
      app_role: "operator" | "customer" | "staff"
      founder_display_style:
        | "custom_name"
        | "first_initial"
        | "number_only"
        | "hidden"
      founder_milestone_status: "pending" | "met" | "missed"
      founder_status: "confirmed" | "refunded" | "revoked"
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
      agreement_type: ["terms", "privacy"],
      app_role: ["operator", "customer", "staff"],
      founder_display_style: [
        "custom_name",
        "first_initial",
        "number_only",
        "hidden",
      ],
      founder_milestone_status: ["pending", "met", "missed"],
      founder_status: ["confirmed", "refunded", "revoked"],
    },
  },
} as const

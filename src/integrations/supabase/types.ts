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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      account_deletion_requests: {
        Row: {
          created_at: string
          handled_at: string | null
          id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handled_at?: string | null
          id?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_deletion_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_log: {
        Row: {
          created_at: string
          description: string | null
          icon_name: string
          id: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          icon_name?: string
          id?: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          icon_name?: string
          id?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      catalog_items: {
        Row: {
          active: boolean
          category: string
          created_at: string
          created_by: string | null
          default_price: number
          default_unit: string
          description: string
          id: string
          tags: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          created_at?: string
          created_by?: string | null
          default_price: number
          default_unit?: string
          description: string
          id?: string
          tags?: string[] | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          created_by?: string | null
          default_price?: number
          default_unit?: string
          description?: string
          id?: string
          tags?: string[] | null
          updated_at?: string
        }
        Relationships: []
      }
      chat_conversations: {
        Row: {
          client_id: string
          created_at: string
          id: string
          last_client_notified_at: string | null
          last_message_at: string
          last_message_preview: string | null
          last_staff_notified_at: string | null
          project_id: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          last_client_notified_at?: string | null
          last_message_at?: string
          last_message_preview?: string | null
          last_staff_notified_at?: string | null
          project_id: string
          subject?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          last_client_notified_at?: string | null
          last_message_at?: string
          last_message_preview?: string | null
          last_staff_notified_at?: string | null
          project_id?: string
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_conversations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          attachment_name: string | null
          attachment_path: string | null
          attachment_size_bytes: number | null
          attachment_type: string | null
          content: string | null
          conversation_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          reply_to_id: string | null
          sender_id: string
          sender_name: string
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size_bytes?: number | null
          attachment_type?: string | null
          content?: string | null
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          reply_to_id?: string | null
          sender_id: string
          sender_name?: string
          sender_role: string
        }
        Update: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size_bytes?: number | null
          attachment_type?: string | null
          content?: string | null
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          reply_to_id?: string | null
          sender_id?: string
          sender_name?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      company_settings: {
        Row: {
          address: string | null
          iban: string | null
          id: string
          name: string
          oib: string | null
          singleton: boolean
          stamp_path: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          iban?: string | null
          id?: string
          name?: string
          oib?: string | null
          singleton?: boolean
          stamp_path?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          iban?: string | null
          id?: string
          name?: string
          oib?: string | null
          singleton?: boolean
          stamp_path?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      contractor_applications: {
        Row: {
          about: string | null
          admin_notes: string | null
          created_at: string
          email: string
          experience: string
          id: string
          legal_form: string
          location: string
          name: string
          phone: string
          profession: string
          status: string
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          admin_notes?: string | null
          created_at?: string
          email: string
          experience: string
          id?: string
          legal_form: string
          location: string
          name: string
          phone: string
          profession: string
          status?: string
        }
        Update: {
          about?: string | null
          admin_notes?: string | null
          created_at?: string
          email?: string
          experience?: string
          id?: string
          legal_form?: string
          location?: string
          name?: string
          phone?: string
          profession?: string
          status?: string
        }
        Relationships: []
      }
      conversation_reads: {
        Row: {
          conversation_id: string
          last_read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_reads_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      offer_items: {
        Row: {
          catalog_item_id: string | null
          category: string
          created_at: string
          description: string
          discount_percent: number
          id: string
          line_total: number
          offer_id: string
          quantity: number
          sort_order: number
          unit: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          catalog_item_id?: string | null
          category: string
          created_at?: string
          description: string
          discount_percent?: number
          id?: string
          line_total?: number
          offer_id: string
          quantity?: number
          sort_order?: number
          unit?: string
          unit_price: number
        }
        Update: {
          catalog_item_id?: string | null
          category?: string
          created_at?: string
          description?: string
          discount_percent?: number
          id?: string
          line_total?: number
          offer_id?: string
          quantity?: number
          sort_order?: number
          unit?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "offer_items_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_items_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      offers: {
        Row: {
          created_at: string
          created_by: string | null
          document_id: string | null
          id: string
          issue_date: string | null
          manager_name: string | null
          notes: string | null
          offer_number: string
          payment_terms: string | null
          project_id: string
          sent_at: string | null
          status: string
          subtotal: number
          title: string
          total_amount: number
          updated_at: string
          valid_until: string | null
          vat_amount: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          id?: string
          issue_date?: string | null
          manager_name?: string | null
          notes?: string | null
          offer_number: string
          payment_terms?: string | null
          project_id: string
          sent_at?: string | null
          status?: string
          subtotal?: number
          title?: string
          total_amount?: number
          updated_at?: string
          valid_until?: string | null
          vat_amount?: number
          vat_rate?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          id?: string
          issue_date?: string | null
          manager_name?: string | null
          notes?: string | null
          offer_number?: string
          payment_terms?: string | null
          project_id?: string
          sent_at?: string | null
          status?: string
          subtotal?: number
          title?: string
          total_amount?: number
          updated_at?: string
          valid_until?: string | null
          vat_amount?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "offers_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "project_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_applications: {
        Row: {
          city: string
          company_name: string
          contact_person: string
          created_at: string
          email: string
          experience_years: number | null
          id: string
          message: string | null
          oib: string | null
          phone: string
          services: string[]
        }
        ComputedFields: never
        Insert: {
          city: string
          company_name: string
          contact_person: string
          created_at?: string
          email: string
          experience_years?: number | null
          id?: string
          message?: string | null
          oib?: string | null
          phone: string
          services?: string[]
        }
        Update: {
          city?: string
          company_name?: string
          contact_person?: string
          created_at?: string
          email?: string
          experience_years?: number | null
          id?: string
          message?: string | null
          oib?: string | null
          phone?: string
          services?: string[]
        }
        Relationships: []
      }
      ponude: {
        Row: {
          amount: number
          code: string
          created_at: string
          date: string
          id: string
          project_id: string | null
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          code: string
          created_at?: string
          date?: string
          id?: string
          project_id?: string | null
          status?: string
          title: string
          user_id: string
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          date?: string
          id?: string
          project_id?: string | null
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ponude_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      poruke: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          receiver_id: string | null
          sender_id: string
          sender_name: string
          text: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          receiver_id?: string | null
          sender_id: string
          sender_name?: string
          text: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          receiver_id?: string | null
          sender_id?: string
          sender_name?: string
          text?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address: string | null
          avatar_path: string | null
          created_at: string | null
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          avatar_path?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
        }
        Update: {
          address?: string | null
          avatar_path?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
        }
        Relationships: []
      }
      project_activity_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          metadata: Json | null
          project_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          project_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          project_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_activity_log_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_documents: {
        Row: {
          client_comment: string | null
          created_at: string | null
          created_by: string | null
          currency: string | null
          description: string | null
          document_number: string
          document_type: string
          due_date: string | null
          file_name: string
          file_size_bytes: number | null
          id: string
          project_id: string
          sent_at: string | null
          signature_data: string | null
          signed_at: string | null
          signed_by_name: string | null
          signed_by_user_id: string | null
          signed_ip: string | null
          status: string
          storage_path: string
          title: string
          total_amount: number | null
          updated_at: string | null
          valid_until: string | null
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          client_comment?: string | null
          created_at?: string | null
          created_by?: string | null
          currency?: string | null
          description?: string | null
          document_number: string
          document_type?: string
          due_date?: string | null
          file_name: string
          file_size_bytes?: number | null
          id?: string
          project_id: string
          sent_at?: string | null
          signature_data?: string | null
          signed_at?: string | null
          signed_by_name?: string | null
          signed_by_user_id?: string | null
          signed_ip?: string | null
          status?: string
          storage_path: string
          title: string
          total_amount?: number | null
          updated_at?: string | null
          valid_until?: string | null
          viewed_at?: string | null
        }
        Update: {
          client_comment?: string | null
          created_at?: string | null
          created_by?: string | null
          currency?: string | null
          description?: string | null
          document_number?: string
          document_type?: string
          due_date?: string | null
          file_name?: string
          file_size_bytes?: number | null
          id?: string
          project_id?: string
          sent_at?: string | null
          signature_data?: string | null
          signed_at?: string | null
          signed_by_name?: string | null
          signed_by_user_id?: string | null
          signed_ip?: string | null
          status?: string
          storage_path?: string
          title?: string
          total_amount?: number | null
          updated_at?: string | null
          valid_until?: string | null
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_documents_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_internal_notes: {
        Row: {
          internal_notes: string | null
          project_id: string
        }
        ComputedFields: never
        Insert: {
          internal_notes?: string | null
          project_id: string
        }
        Update: {
          internal_notes?: string | null
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_internal_notes_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_phases: {
        Row: {
          completed_at: string | null
          created_at: string | null
          end_date: string | null
          id: string
          name: string
          notes: string | null
          phase_order: number
          project_id: string
          start_date: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          name: string
          notes?: string | null
          phase_order: number
          project_id: string
          start_date?: string | null
          status?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          name?: string
          notes?: string | null
          phase_order?: number
          project_id?: string
          start_date?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_phases_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_photos: {
        Row: {
          created_at: string | null
          description: string | null
          file_name: string
          file_size_bytes: number | null
          id: string
          is_public: boolean
          mime_type: string | null
          phase_id: string | null
          photo_type: string
          project_id: string
          storage_path: string
          taken_at: string | null
          title: string | null
          uploaded_by: string | null
          week_number: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          file_name: string
          file_size_bytes?: number | null
          id?: string
          is_public?: boolean
          mime_type?: string | null
          phase_id?: string | null
          photo_type?: string
          project_id: string
          storage_path: string
          taken_at?: string | null
          title?: string | null
          uploaded_by?: string | null
          week_number?: number | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          file_name?: string
          file_size_bytes?: number | null
          id?: string
          is_public?: boolean
          mime_type?: string | null
          phase_id?: string | null
          photo_type?: string
          project_id?: string
          storage_path?: string
          taken_at?: string | null
          title?: string | null
          uploaded_by?: string | null
          week_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "project_photos_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "project_phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_photos_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_share_links: {
        Row: {
          created_at: string | null
          created_by: string | null
          expires_at: string | null
          id: string
          project_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          id?: string
          project_id: string
          token?: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          id?: string
          project_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_share_links_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_tasks: {
        Row: {
          assigned_to_text: string | null
          assigned_to_user_id: string | null
          completed_at: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          name: string
          phase_id: string | null
          priority: string | null
          progress_percent: number | null
          project_id: string
          requires_client_presence: boolean | null
          start_date: string | null
          status: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to_text?: string | null
          assigned_to_user_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          name: string
          phase_id?: string | null
          priority?: string | null
          progress_percent?: number | null
          project_id: string
          requires_client_presence?: boolean | null
          start_date?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          assigned_to_text?: string | null
          assigned_to_user_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          name?: string
          phase_id?: string | null
          priority?: string | null
          progress_percent?: number | null
          project_id?: string
          requires_client_presence?: boolean | null
          start_date?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_tasks_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "project_phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          address: string | null
          area_sqm: number | null
          city: string | null
          client_email: string | null
          client_id: string | null
          client_name: string
          client_phone: string | null
          created_at: string
          currency: string | null
          current_phase: number | null
          end_date: string | null
          hero_image_url: string | null
          id: string
          is_draft: boolean
          is_public: boolean
          location: string | null
          neighborhood: string | null
          paid_amount: number | null
          progress: number
          progress_percent: number | null
          project_manager_id: string | null
          property_type: string | null
          public_description: string | null
          public_included: string[] | null
          public_slug: string | null
          public_testimonial: string | null
          source_request_id: string | null
          start_date: string | null
          status: string
          title: string
          total_phases: number | null
          total_price: number | null
          type: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          area_sqm?: number | null
          city?: string | null
          client_email?: string | null
          client_id?: string | null
          client_name?: string
          client_phone?: string | null
          created_at?: string
          currency?: string | null
          current_phase?: number | null
          end_date?: string | null
          hero_image_url?: string | null
          id?: string
          is_draft?: boolean
          is_public?: boolean
          location?: string | null
          neighborhood?: string | null
          paid_amount?: number | null
          progress?: number
          progress_percent?: number | null
          project_manager_id?: string | null
          property_type?: string | null
          public_description?: string | null
          public_included?: string[] | null
          public_slug?: string | null
          public_testimonial?: string | null
          source_request_id?: string | null
          start_date?: string | null
          status?: string
          title: string
          total_phases?: number | null
          total_price?: number | null
          type?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          address?: string | null
          area_sqm?: number | null
          city?: string | null
          client_email?: string | null
          client_id?: string | null
          client_name?: string
          client_phone?: string | null
          created_at?: string
          currency?: string | null
          current_phase?: number | null
          end_date?: string | null
          hero_image_url?: string | null
          id?: string
          is_draft?: boolean
          is_public?: boolean
          location?: string | null
          neighborhood?: string | null
          paid_amount?: number | null
          progress?: number
          progress_percent?: number | null
          project_manager_id?: string | null
          property_type?: string | null
          public_description?: string | null
          public_included?: string[] | null
          public_slug?: string | null
          public_testimonial?: string | null
          source_request_id?: string | null
          start_date?: string | null
          status?: string
          title?: string
          total_phases?: number | null
          total_price?: number | null
          type?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_source_request_id_fkey"
            columns: ["source_request_id"]
            isOneToOne: false
            referencedRelation: "renovation_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      racuni: {
        Row: {
          amount: number
          code: string
          created_at: string
          date: string
          id: string
          project_id: string | null
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          code: string
          created_at?: string
          date?: string
          id?: string
          project_id?: string | null
          status?: string
          title: string
          user_id: string
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          date?: string
          id?: string
          project_id?: string | null
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "racuni_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      renovation_requests: {
        Row: {
          admin_notes: string | null
          city: string | null
          client_id: string | null
          condition: string
          created_at: string
          email: string
          estimated_range: string | null
          id: string
          location: string
          material: string
          message: string | null
          name: string
          phone: string
          property_address: string | null
          property_type: string
          scope: string
          sqm: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          city?: string | null
          client_id?: string | null
          condition: string
          created_at?: string
          email: string
          estimated_range?: string | null
          id?: string
          location: string
          material: string
          message?: string | null
          name: string
          phone: string
          property_address?: string | null
          property_type: string
          scope: string
          sqm?: number | null
          status?: string
        }
        Update: {
          admin_notes?: string | null
          city?: string | null
          client_id?: string | null
          condition?: string
          created_at?: string
          email?: string
          estimated_range?: string | null
          id?: string
          location?: string
          material?: string
          message?: string | null
          name?: string
          phone?: string
          property_address?: string | null
          property_type?: string
          scope?: string
          sqm?: number | null
          status?: string
        }
        Relationships: []
      }
      user_notification_preferences: {
        Row: {
          email_day_before_visit: boolean
          email_new_document: boolean
          email_new_message: boolean
          email_project_status: boolean
          email_weekly_report: boolean
          push_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email_day_before_visit?: boolean
          email_new_document?: boolean
          email_new_message?: boolean
          email_project_status?: boolean
          email_weekly_report?: boolean
          push_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          email_day_before_visit?: boolean
          email_new_document?: boolean
          email_new_message?: boolean
          email_project_status?: boolean
          email_weekly_report?: boolean
          push_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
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
      admin_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      chat_get_or_create_conversation: {
        Args: { _project_id: string }
        Returns: string
      }
      chat_manager_name: { Args: { _conversation_id: string }; Returns: string }
      chat_unread_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          conversation_id: string
          unread_count: number
        }[]
      }
      create_project_from_request: {
        Args: {
          details: Json
          phases: Json
          request_id: string
          save_draft?: boolean
        }
        Returns: string
      }
      generate_document_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_offer_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      mark_conversation_read: {
        Args: { _conversation_id: string }
        Returns: undefined
      }
      mark_document_viewed: {
        Args: { _document_id: string }
        Returns: undefined
      }
      project_managers: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          id: string
        }[]
      }
      recalc_project_progress: {
        Args: { _project_id: string }
        Returns: undefined
      }
      respond_to_document: {
        Args: {
          _comment: string
          _document_id: string
          _response: string
          _signer_name: string
        }
        Returns: undefined
      }
      team_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          id: string
          role: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const


export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "alerts": {
                  Row: {
                    "call_id": string,"created_at": string,"hospital_id": string,"id": string,"level": string,"seen_at": string | null,"seen_by": string | null,"taken_at": string | null,"taken_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "call_id": string,"created_at"?: string,"hospital_id": string,"id"?: string,"level": string,"seen_at"?: string | null,"seen_by"?: string | null,"taken_at"?: string | null,"taken_by"?: string | null
                  }
                  Update: {
                    "call_id"?: string,"created_at"?: string,"hospital_id"?: string,"id"?: string,"level"?: string,"seen_at"?: string | null,"seen_by"?: string | null,"taken_at"?: string | null,"taken_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "alerts_seen_by_same_hospital_fk"
      columns: ["seen_by","hospital_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "alerts_call_same_hospital_fk"
      columns: ["call_id","hospital_id"]
isOneToOne: false
      referencedRelation: "calls"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "alerts_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alerts_taken_by_same_hospital_fk"
      columns: ["taken_by","hospital_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","hospital_id"]
    }
                  ]
                },"blocked_numbers": {
                  Row: {
                    "call_id": string,"created_at": string,"hospital_id": string,"id": string,"phone": string,"reason": string
                  }
                  ComputedFields: never
                  Insert: {
                    "call_id": string,"created_at"?: string,"hospital_id": string,"id"?: string,"phone": string,"reason": string
                  }
                  Update: {
                    "call_id"?: string,"created_at"?: string,"hospital_id"?: string,"id"?: string,"phone"?: string,"reason"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocked_numbers_call_same_hospital_fk"
      columns: ["call_id","hospital_id"]
isOneToOne: false
      referencedRelation: "calls"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "blocked_numbers_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    }
                  ]
                },"call_symptoms": {
                  Row: {
                    "call_id": string,"document_id": string | null,"hospital_id": string,"id": string,"level": string,"position": number | null,"quote": string | null,"quote_english": string | null,"quote_found": boolean,"reason": string,"symptom": string,"turn_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "call_id": string,"document_id"?: string | null,"hospital_id": string,"id"?: string,"level": string,"position"?: number | null,"quote"?: string | null,"quote_english"?: string | null,"quote_found"?: boolean,"reason": string,"symptom": string,"turn_id"?: string | null
                  }
                  Update: {
                    "call_id"?: string,"document_id"?: string | null,"hospital_id"?: string,"id"?: string,"level"?: string,"position"?: number | null,"quote"?: string | null,"quote_english"?: string | null,"quote_found"?: boolean,"reason"?: string,"symptom"?: string,"turn_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "call_symptoms_call_same_hospital_fk"
      columns: ["call_id","hospital_id"]
isOneToOne: false
      referencedRelation: "calls"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "call_symptoms_document_same_hospital_fk"
      columns: ["document_id","hospital_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "call_symptoms_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "call_symptoms_turn_same_hospital_fk"
      columns: ["turn_id","hospital_id"]
isOneToOne: false
      referencedRelation: "transcript_turns"
      referencedColumns: ["id","hospital_id"]
    }
                  ]
                },"calls": {
                  Row: {
                    "answered_at": string | null,"asha_joined_at": string | null,"asha_level": string | null,"changed_at": string | null,"changed_by": string | null,"created_at": string,"created_by": string | null,"end_reason": string | null,"ended_at": string | null,"hospital_id": string,"id": string,"language": string | null,"level": string | null,"level_reason": string | null,"patient_id": string,"plan_status": string,"retry_of": string | null,"review_attempts": number,"review_finished_at": string | null,"review_level": string | null,"review_model": string | null,"review_prompt": string | null,"review_started_at": string | null,"review_status": string,"said_goodbye": boolean | null,"scheduled_at": string,"staff_level": string | null,"staff_level_at": string | null,"staff_level_by": string | null,"started_by": string | null,"status": string,"summary": string | null,"trigger": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answered_at"?: string | null,"asha_joined_at"?: string | null,"asha_level"?: string | null,"changed_at"?: string | null,"changed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"end_reason"?: string | null,"ended_at"?: string | null,"hospital_id": string,"id"?: string,"language"?: string | null,"level"?: string | null,"level_reason"?: string | null,"patient_id": string,"plan_status"?: string,"retry_of"?: string | null,"review_attempts"?: number,"review_finished_at"?: string | null,"review_level"?: string | null,"review_model"?: string | null,"review_prompt"?: string | null,"review_started_at"?: string | null,"review_status"?: string,"said_goodbye"?: boolean | null,"scheduled_at": string,"staff_level"?: string | null,"staff_level_at"?: string | null,"staff_level_by"?: string | null,"started_by"?: string | null,"status"?: string,"summary"?: string | null,"trigger": string
                  }
                  Update: {
                    "answered_at"?: string | null,"asha_joined_at"?: string | null,"asha_level"?: string | null,"changed_at"?: string | null,"changed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"end_reason"?: string | null,"ended_at"?: string | null,"hospital_id"?: string,"id"?: string,"language"?: string | null,"level"?: string | null,"level_reason"?: string | null,"patient_id"?: string,"plan_status"?: string,"retry_of"?: string | null,"review_attempts"?: number,"review_finished_at"?: string | null,"review_level"?: string | null,"review_model"?: string | null,"review_prompt"?: string | null,"review_started_at"?: string | null,"review_status"?: string,"said_goodbye"?: boolean | null,"scheduled_at"?: string,"staff_level"?: string | null,"staff_level_at"?: string | null,"staff_level_by"?: string | null,"started_by"?: string | null,"status"?: string,"summary"?: string | null,"trigger"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "calls_staff_level_by_same_hospital_fk"
      columns: ["staff_level_by","hospital_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "calls_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "calls_patient_same_hospital_fk"
      columns: ["patient_id","hospital_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "calls_retry_of_fkey"
      columns: ["retry_of"]
isOneToOne: false
      referencedRelation: "calls"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "calls_retry_of_same_hospital_fk"
      columns: ["retry_of","hospital_id"]
isOneToOne: false
      referencedRelation: "calls"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "calls_changed_by_same_hospital_fk"
      columns: ["changed_by","hospital_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "calls_created_by_same_hospital_fk"
      columns: ["created_by","hospital_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "calls_started_by_same_hospital_fk"
      columns: ["started_by","hospital_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","hospital_id"]
    }
                  ]
                },"care_topics": {
                  Row: {
                    "hospital_id": string,"id": string,"kind": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hospital_id": string,"id"?: string,"kind": string,"name": string
                  }
                  Update: {
                    "hospital_id"?: string,"id"?: string,"kind"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_topics_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    }
                  ]
                },"document_chunks": {
                  Row: {
                    "content": string,"document_id": string,"embedding": string,"hospital_id": string,"id": string,"page": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"document_id": string,"embedding": string,"hospital_id": string,"id"?: string,"page"?: number | null
                  }
                  Update: {
                    "content"?: string,"document_id"?: string,"embedding"?: string,"hospital_id"?: string,"id"?: string,"page"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_chunks_document_same_hospital_fk"
      columns: ["document_id","hospital_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "document_chunks_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "created_at": string,"error": string | null,"file_name": string,"hospital_id": string,"id": string,"index_attempt": number,"index_started_at": string | null,"patient_id": string | null,"status": string,"storage_path": string,"topic_id": string | null,"uploaded_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error"?: string | null,"file_name": string,"hospital_id": string,"id"?: string,"index_attempt"?: number,"index_started_at"?: string | null,"patient_id"?: string | null,"status"?: string,"storage_path": string,"topic_id"?: string | null,"uploaded_by": string
                  }
                  Update: {
                    "created_at"?: string,"error"?: string | null,"file_name"?: string,"hospital_id"?: string,"id"?: string,"index_attempt"?: number,"index_started_at"?: string | null,"patient_id"?: string | null,"status"?: string,"storage_path"?: string,"topic_id"?: string | null,"uploaded_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_patient_same_hospital_fk"
      columns: ["patient_id","hospital_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "documents_topic_same_hospital_fk"
      columns: ["topic_id","hospital_id"]
isOneToOne: false
      referencedRelation: "care_topics"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "documents_uploaded_by_same_hospital_fk"
      columns: ["uploaded_by","hospital_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","hospital_id"]
    }
                  ]
                },"hospitals": {
                  Row: {
                    "call_days": (number)[],"call_time": string,"calling_end": string,"calling_start": string,"city": string,"created_at": string,"default_language": string,"emergency_phone": string,"id": string,"name": string,"phone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "call_days"?: (number)[],"call_time"?: string,"calling_end"?: string,"calling_start"?: string,"city": string,"created_at"?: string,"default_language"?: string,"emergency_phone"?: string,"id"?: string,"name": string,"phone": string
                  }
                  Update: {
                    "call_days"?: (number)[],"call_time"?: string,"calling_end"?: string,"calling_start"?: string,"city"?: string,"created_at"?: string,"default_language"?: string,"emergency_phone"?: string,"id"?: string,"name"?: string,"phone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"instructions": {
                  Row: {
                    "created_at": string,"from_call_id": string | null,"hospital_id": string,"id": string,"patient_id": string,"quote": string | null,"removed_at": string | null,"scope": string,"text": string,"used_in_call_id": string | null,"written_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"from_call_id"?: string | null,"hospital_id": string,"id"?: string,"patient_id": string,"quote"?: string | null,"removed_at"?: string | null,"scope": string,"text": string,"used_in_call_id"?: string | null,"written_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"from_call_id"?: string | null,"hospital_id"?: string,"id"?: string,"patient_id"?: string,"quote"?: string | null,"removed_at"?: string | null,"scope"?: string,"text"?: string,"used_in_call_id"?: string | null,"written_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "instructions_from_call_same_hospital_fk"
      columns: ["from_call_id","hospital_id"]
isOneToOne: false
      referencedRelation: "calls"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "instructions_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instructions_patient_same_hospital_fk"
      columns: ["patient_id","hospital_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "instructions_used_in_call_same_hospital_fk"
      columns: ["used_in_call_id","hospital_id"]
isOneToOne: false
      referencedRelation: "calls"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "instructions_written_by_same_hospital_fk"
      columns: ["written_by","hospital_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","hospital_id"]
    }
                  ]
                },"invites": {
                  Row: {
                    "created_by": string,"expires_at": string,"full_name": string,"hospital_id": string,"id": string,"purpose": string,"role": string,"staff_id": string | null,"token_hash": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_by": string,"expires_at": string,"full_name": string,"hospital_id": string,"id"?: string,"purpose": string,"role": string,"staff_id"?: string | null,"token_hash": string,"used_at"?: string | null
                  }
                  Update: {
                    "created_by"?: string,"expires_at"?: string,"full_name"?: string,"hospital_id"?: string,"id"?: string,"purpose"?: string,"role"?: string,"staff_id"?: string | null,"token_hash"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_created_by_same_hospital_fk"
      columns: ["created_by","hospital_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "invites_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_staff_same_hospital_fk"
      columns: ["staff_id","hospital_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","hospital_id"]
    }
                  ]
                },"patient_conditions": {
                  Row: {
                    "hospital_id": string,"patient_id": string,"topic_id": string,"topic_kind": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "hospital_id": string,"patient_id": string,"topic_id": string
                  }
                  Update: {
                    "hospital_id"?: string,"patient_id"?: string,"topic_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_conditions_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_conditions_patient_same_hospital_fk"
      columns: ["patient_id","hospital_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "patient_conditions_topic_same_hospital_fk"
      columns: ["topic_id","hospital_id","topic_kind"]
isOneToOne: false
      referencedRelation: "care_topics"
      referencedColumns: ["id","hospital_id","kind"]
    }
                  ]
                },"patient_pages": {
                  Row: {
                    "hospital_id": string,"open_until": string,"patient_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hospital_id": string,"open_until": string,"patient_id": string
                  }
                  Update: {
                    "hospital_id"?: string,"open_until"?: string,"patient_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_pages_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_pages_patient_same_hospital_fk"
      columns: ["patient_id","hospital_id"]
isOneToOne: true
      referencedRelation: "patients"
      referencedColumns: ["id","hospital_id"]
    }
                  ]
                },"patient_questions": {
                  Row: {
                    "call_id": string,"hospital_id": string,"id": string,"position": number,"question": string,"quote": string | null,"turn_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "call_id": string,"hospital_id": string,"id"?: string,"position": number,"question": string,"quote"?: string | null,"turn_id"?: string | null
                  }
                  Update: {
                    "call_id"?: string,"hospital_id"?: string,"id"?: string,"position"?: number,"question"?: string,"quote"?: string | null,"turn_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_questions_call_same_hospital_fk"
      columns: ["call_id","hospital_id"]
isOneToOne: false
      referencedRelation: "calls"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "patient_questions_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_questions_turn_same_hospital_fk"
      columns: ["turn_id","hospital_id"]
isOneToOne: false
      referencedRelation: "transcript_turns"
      referencedColumns: ["id","hospital_id"]
    }
                  ]
                },"patients": {
                  Row: {
                    "age": number | null,"created_at": string,"discharge_date": string,"doctor_id": string | null,"doctor_role": string | null,"full_name": string,"gender": string | null,"hospital_id": string,"hospital_patient_no": string | null,"id": string,"language": string | null,"link_token": string,"medicines": string | null,"nurse_id": string | null,"nurse_role": string | null,"phone": string,"ring_channel": string,"surgery_date": string | null,"surgery_id": string,"surgery_kind": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "age"?: number | null,"created_at"?: string,"discharge_date": string,"doctor_id"?: string | null,"full_name": string,"gender"?: string | null,"hospital_id": string,"hospital_patient_no"?: string | null,"id"?: string,"language"?: string | null,"link_token"?: string,"medicines"?: string | null,"nurse_id"?: string | null,"phone": string,"ring_channel"?: string,"surgery_date"?: string | null,"surgery_id": string,"updated_at"?: string
                  }
                  Update: {
                    "age"?: number | null,"created_at"?: string,"discharge_date"?: string,"doctor_id"?: string | null,"full_name"?: string,"gender"?: string | null,"hospital_id"?: string,"hospital_patient_no"?: string | null,"id"?: string,"language"?: string | null,"link_token"?: string,"medicines"?: string | null,"nurse_id"?: string | null,"phone"?: string,"ring_channel"?: string,"surgery_date"?: string | null,"surgery_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "patients_doctor_same_hospital_fk"
      columns: ["doctor_id","hospital_id","doctor_role"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","hospital_id","role"]
    },{
      foreignKeyName: "patients_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patients_nurse_same_hospital_fk"
      columns: ["nurse_id","hospital_id","nurse_role"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","hospital_id","role"]
    },{
      foreignKeyName: "patients_surgery_same_hospital_fk"
      columns: ["surgery_id","hospital_id","surgery_kind"]
isOneToOne: false
      referencedRelation: "care_topics"
      referencedColumns: ["id","hospital_id","kind"]
    }
                  ]
                },"next_plans": {
                  Row: {
                    "attempt": number,"day": number | null,"guides_searched": boolean,"hospital_id": string,"left_out": boolean,"model": string | null,"patient_id": string,"prompt": string | null,"started_at": string | null,"status": string,"version": number,"written_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt"?: number,"day"?: number | null,"guides_searched"?: boolean,"hospital_id": string,"left_out"?: boolean,"model"?: string | null,"patient_id": string,"prompt"?: string | null,"started_at"?: string | null,"status"?: string,"version"?: number,"written_at"?: string | null
                  }
                  Update: {
                    "attempt"?: number,"day"?: number | null,"guides_searched"?: boolean,"hospital_id"?: string,"left_out"?: boolean,"model"?: string | null,"patient_id"?: string,"prompt"?: string | null,"started_at"?: string | null,"status"?: string,"version"?: number,"written_at"?: string | null
                  }
                  Relationships: []
                },"next_questions": {
                  Row: {
                    "document_id": string | null,"edited_by": string | null,"hospital_id": string,"id": string,"note_ids": string[],"original": string | null,"page": number | null,"passage": string | null,"patient_id": string,"position": number,"question": string,"source": string,"state": string,"topic": string | null,"used_in_call_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "document_id"?: string | null,"edited_by"?: string | null,"hospital_id": string,"id"?: string,"note_ids"?: string[],"original"?: string | null,"page"?: number | null,"passage"?: string | null,"patient_id": string,"position": number,"question": string,"source": string,"state"?: string,"topic"?: string | null,"used_in_call_id"?: string | null
                  }
                  Update: {
                    "document_id"?: string | null,"edited_by"?: string | null,"hospital_id"?: string,"id"?: string,"note_ids"?: string[],"original"?: string | null,"page"?: number | null,"passage"?: string | null,"patient_id"?: string,"position"?: number,"question"?: string,"source"?: string,"state"?: string,"topic"?: string | null,"used_in_call_id"?: string | null
                  }
                  Relationships: []
                },"plan_questions": {
                  Row: {
                    "answered": boolean | null,"asked_at": string | null,"call_id": string,"document_id": string | null,"hospital_id": string,"id": string,"instruction_id": string | null,"is_required": boolean,"next_question_id": string | null,"note_ids": string[],"page": number | null,"position": number,"question": string,"source": string,"topic": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "answered"?: boolean | null,"asked_at"?: string | null,"call_id": string,"document_id"?: string | null,"hospital_id": string,"id"?: string,"instruction_id"?: string | null,"is_required"?: boolean,"next_question_id"?: string | null,"note_ids"?: string[],"page"?: number | null,"position": number,"question": string,"source": string,"topic"?: string | null
                  }
                  Update: {
                    "answered"?: boolean | null,"asked_at"?: string | null,"call_id"?: string,"document_id"?: string | null,"hospital_id"?: string,"id"?: string,"instruction_id"?: string | null,"is_required"?: boolean,"next_question_id"?: string | null,"note_ids"?: string[],"page"?: number | null,"position"?: number,"question"?: string,"source"?: string,"topic"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_questions_call_same_hospital_fk"
      columns: ["call_id","hospital_id"]
isOneToOne: false
      referencedRelation: "calls"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "plan_questions_document_same_hospital_fk"
      columns: ["document_id","hospital_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "plan_questions_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_questions_instruction_fk"
      columns: ["instruction_id"]
isOneToOne: false
      referencedRelation: "instructions"
      referencedColumns: ["id"]
    }
                  ]
                },"reply_timings": {
                  Row: {
                    "call_id": string,"end_of_speech_ms": number | null,"hospital_id": string,"id": string,"llm_first_word_ms": number | null,"search_ms": number | null,"stt_ms": number | null,"total_ms": number | null,"tts_first_sound_ms": number | null,"turn_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "call_id": string,"end_of_speech_ms"?: number | null,"hospital_id": string,"id"?: string,"llm_first_word_ms"?: number | null,"search_ms"?: number | null,"stt_ms"?: number | null,"total_ms"?: number | null,"tts_first_sound_ms"?: number | null,"turn_id": string
                  }
                  Update: {
                    "call_id"?: string,"end_of_speech_ms"?: number | null,"hospital_id"?: string,"id"?: string,"llm_first_word_ms"?: number | null,"search_ms"?: number | null,"stt_ms"?: number | null,"total_ms"?: number | null,"tts_first_sound_ms"?: number | null,"turn_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reply_timings_call_same_hospital_fk"
      columns: ["call_id","hospital_id"]
isOneToOne: false
      referencedRelation: "calls"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "reply_timings_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reply_timings_turn_same_hospital_fk"
      columns: ["turn_id","hospital_id"]
isOneToOne: false
      referencedRelation: "transcript_turns"
      referencedColumns: ["id","hospital_id"]
    }
                  ]
                },"staff": {
                  Row: {
                    "full_name": string,"hospital_id": string,"id": string,"is_active": boolean,"recovery_email": string | null,"role": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "full_name": string,"hospital_id": string,"id": string,"is_active"?: boolean,"recovery_email"?: string | null,"role": string,"username": string
                  }
                  Update: {
                    "full_name"?: string,"hospital_id"?: string,"id"?: string,"is_active"?: boolean,"recovery_email"?: string | null,"role"?: string,"username"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    }
                  ]
                },"topic_aliases": {
                  Row: {
                    "alias": string,"hospital_id": string,"id": string,"kind": string,"topic_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alias": string,"hospital_id": string,"id"?: string,"kind": string,"topic_id": string
                  }
                  Update: {
                    "alias"?: string,"hospital_id"?: string,"id"?: string,"kind"?: string,"topic_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "topic_aliases_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "topic_aliases_topic_same_hospital_fk"
      columns: ["topic_id","hospital_id","kind"]
isOneToOne: false
      referencedRelation: "care_topics"
      referencedColumns: ["id","hospital_id","kind"]
    }
                  ]
                },"transcript_turns": {
                  Row: {
                    "call_id": string,"hospital_id": string,"id": string,"position": number,"said_at": string,"speaker": string,"text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "call_id": string,"hospital_id": string,"id"?: string,"position": number,"said_at"?: string,"speaker": string,"text": string
                  }
                  Update: {
                    "call_id"?: string,"hospital_id"?: string,"id"?: string,"position"?: number,"said_at"?: string,"speaker"?: string,"text"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transcript_turns_call_same_hospital_fk"
      columns: ["call_id","hospital_id"]
isOneToOne: false
      referencedRelation: "calls"
      referencedColumns: ["id","hospital_id"]
    },{
      foreignKeyName: "transcript_turns_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
      agent_call_state: { Args: { p_call_id: string }; Returns: boolean };
      agent_end_call: { Args: { p_call_id: string; p_reason: string }; Returns: boolean };
      agent_load_call: { Args: { p_call_id: string }; Returns: Json };
      agent_save_problems: { Args: { p_call_id: string; p_position: number; p_problems: Json }; Returns: boolean };
      agent_save_line: { Args: { p_call_id: string; p_position: number; p_speaker: string; p_text: string; p_said_at: string }; Returns: string };
      agent_save_timing: { Args: { p_call_id: string; p_position: number; p_end_of_speech_ms: number; p_stt_ms: number; p_llm_first_word_ms: number; p_tts_first_sound_ms: number; p_total_ms: number }; Returns: boolean };
      claim_guide_index: { Args: { p_document_id: string }; Returns: Json };
      fail_guide_index: { Args: { p_document_id: string; p_attempt: number; p_error: string }; Returns: boolean };
      save_guide_passages: { Args: { p_document_id: string; p_attempt: number; p_passages: Json }; Returns: boolean };
      search_guide_passages: { Args: { p_hospital_id: string; p_topic_ids: string[]; p_embedding: string; p_count: number }; Returns: { chunk_id: string; document_id: string; topic_id: string; file_name: string; page: number | null; content: string; distance: number }[] };
      claim_review: { Args: { p_call_id: string }; Returns: Json };
      claim_plan: { Args: { p_patient_id: string }; Returns: Json };
      save_plan: { Args: { p_patient_id: string; p_attempt: number; p_version: number; p_plan: Json }; Returns: boolean };
      fail_plan: { Args: { p_patient_id: string; p_attempt: number }; Returns: boolean };
      add_next_question: { Args: { p_patient_id: string; p_text: string }; Returns: string | null };
      change_next_question: { Args: { p_id: string; p_text: string }; Returns: boolean };
      remove_next_question: { Args: { p_id: string }; Returns: boolean };
      undo_next_question: { Args: { p_id: string }; Returns: boolean };
      fail_review: { Args: { p_call_id: string; p_attempt: number }; Returns: boolean };
      mark_call_seen: { Args: { p_call_id: string }; Returns: boolean };
      patient_list: { Args: { p_search: string; p_page: number; p_size: number }; Returns: Json };
      save_review: { Args: { p_call_id: string; p_attempt: number; p_result: Json }; Returns: boolean };
      set_call_level: { Args: { p_call_id: string; p_level: string }; Returns: boolean };
      rejoin_call: { Args: { p_token: string; p_call_id: string }; Returns: Json };
            "answer_call":
{ Args: { "p_call_id": string,"p_token": string }; Returns: Json },
"call_now":
{ Args: { "p_confirm_hours"?: boolean,"p_patient_id": string }; Returns: string },
"cancel_call":
{ Args: { "p_call_id": string }; Returns: boolean },
"close_stale_calls":
{ Args: Record<PropertyKey, never>; Returns: number },
"decline_call":
{ Args: { "p_call_id": string,"p_token": string }; Returns: boolean },
"hang_up_call":
{ Args: { "p_call_id": string,"p_token": string }; Returns: boolean },
"live_call":
{ Args: { "p_patient_id": string }; Returns: Json },
"patient_check":
{ Args: { "p_mode"?: string,"p_token": string }; Returns: Json },
"replace_link":
{ Args: { "p_patient_id": string }; Returns: undefined },
            "consume_invite":
{ Args: { "p_token_hash": string }; Returns: {
              "created_by": string,
"expires_at": string,
"full_name": string,
"hospital_id": string,
"id": string,
"purpose": string,
"role": string,
"staff_id": string | null,
"token_hash": string,
"used_at": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "invites"
        isOneToOne: true
        isSetofReturn: false
      } },
"join_topics":
{ Args: { "p_drop": string,"p_keep": string }; Returns: Json },
"import_patients":
{ Args: { "p_choices": Json,"p_rows": Json }; Returns: Json },
"save_patient":
{ Args: { "p_age": number | null,"p_condition_ids": string[],"p_condition_names": string[],"p_discharge_date": string,"p_doctor_id": string | null,"p_expected_updated_at": string | null,"p_full_name": string,"p_gender": string | null,"p_hospital_patient_no": string | null,"p_language": string | null,"p_medicines": string | null,"p_notes": string | null,"p_nurse_id": string | null,"p_patient_id": string | null,"p_phone": string,"p_plan": string[],"p_surgery_date": string | null,"p_surgery_name": string }; Returns: Json },
"create_hospital_with_admin":
{ Args: { "p_admin_id": string,"p_admin_name": string,"p_calling_end": string,"p_calling_start": string,"p_city": string,"p_default_language": string,"p_emergency_phone": string,"p_hospital_name": string,"p_phone": string,"p_recovery_email": string,"p_username": string }; Returns: string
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const

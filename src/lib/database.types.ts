// Generated from the CircleDish2 Supabase project (public schema).
// Regenerate with: npx supabase gen types typescript --project-id rwvyjzosswlqagqwpflt > src/lib/database.types.ts
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type CircleRole = "owner" | "admin" | "member";
type CommentKind = "comment" | "made_it" | "story";
type PhotoKind = "original" | "food";
type RecipeSource = "typed" | "card" | "link";
type RecipeStatus = "draft" | "published";
type RecipeVisibility = "private" | "shareable" | "public";

type RecipeRow = {
  author_id: string | null;
  author_name: string;
  cook_minutes: number | null;
  created_at: string;
  credit_name: string | null;
  credit_note: string | null;
  id: string;
  ingredients: Json;
  notes: string | null;
  origin_story: string | null;
  prep_minutes: number | null;
  published_at: string | null;
  search: unknown;
  servings: string | null;
  source: RecipeSource;
  source_url: string | null;
  status: RecipeStatus;
  steps: Json;
  summary: string | null;
  tags: string[];
  title: string;
  updated_at: string;
  visibility: RecipeVisibility;
};

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" };
  public: {
    Tables: {
      circle_invites: {
        Row: {
          circle_id: string;
          created_at: string;
          created_by: string | null;
          email: string | null;
          expires_at: string;
          id: string;
          max_uses: number | null;
          revoked_at: string | null;
          role: CircleRole;
          token: string;
          use_count: number;
        };
        Insert: {
          circle_id: string;
          created_at?: string;
          created_by?: string | null;
          email?: string | null;
          expires_at?: string;
          id?: string;
          max_uses?: number | null;
          revoked_at?: string | null;
          role?: CircleRole;
          token?: string;
          use_count?: number;
        };
        Update: Partial<Database["public"]["Tables"]["circle_invites"]["Row"]>;
        Relationships: [
          { foreignKeyName: "circle_invites_circle_id_fkey"; columns: ["circle_id"]; isOneToOne: false; referencedRelation: "circles"; referencedColumns: ["id"] },
          { foreignKeyName: "circle_invites_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      circle_members: {
        Row: { circle_id: string; joined_at: string; role: CircleRole; user_id: string };
        Insert: { circle_id: string; joined_at?: string; role?: CircleRole; user_id: string };
        Update: { circle_id?: string; joined_at?: string; role?: CircleRole; user_id?: string };
        Relationships: [
          { foreignKeyName: "circle_members_circle_id_fkey"; columns: ["circle_id"]; isOneToOne: false; referencedRelation: "circles"; referencedColumns: ["id"] },
          { foreignKeyName: "circle_members_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      circle_hidden_tags: {
        Row: { circle_id: string; hidden_at: string; hidden_by: string | null; tag: string };
        Insert: { circle_id: string; hidden_at?: string; hidden_by?: string | null; tag: string };
        Update: { circle_id?: string; hidden_at?: string; hidden_by?: string | null; tag?: string };
        Relationships: [
          { foreignKeyName: "circle_hidden_tags_circle_id_fkey"; columns: ["circle_id"]; isOneToOne: false; referencedRelation: "circles"; referencedColumns: ["id"] },
          { foreignKeyName: "circle_hidden_tags_hidden_by_fkey"; columns: ["hidden_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      circles: {
        Row: {
          cover_path: string | null;
          created_at: string;
          description: string | null;
          id: string;
          members_can_invite: boolean;
          name: string;
          owner_id: string | null;
          updated_at: string;
        };
        Insert: {
          cover_path?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          members_can_invite?: boolean;
          name: string;
          owner_id?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["circles"]["Row"]>;
        Relationships: [
          { foreignKeyName: "circles_owner_id_fkey"; columns: ["owner_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          created_at: string;
          display_name: string;
          id: string;
          terms_accepted_at: string | null;
          updated_at: string;
        };
        Insert: {
          avatar_path?: string | null;
          created_at?: string;
          display_name?: string;
          id: string;
          terms_accepted_at?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
        Relationships: [];
      };
      recipe_circles: {
        Row: { added_at: string; added_by: string | null; circle_id: string; recipe_id: string };
        Insert: { added_at?: string; added_by?: string | null; circle_id: string; recipe_id: string };
        Update: { added_at?: string; added_by?: string | null; circle_id?: string; recipe_id?: string };
        Relationships: [
          { foreignKeyName: "recipe_circles_added_by_fkey"; columns: ["added_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "recipe_circles_circle_id_fkey"; columns: ["circle_id"]; isOneToOne: false; referencedRelation: "circles"; referencedColumns: ["id"] },
          { foreignKeyName: "recipe_circles_recipe_id_fkey"; columns: ["recipe_id"]; isOneToOne: false; referencedRelation: "recipes"; referencedColumns: ["id"] },
        ];
      };
      recipe_comments: {
        Row: {
          author_id: string | null;
          author_name: string;
          body: string;
          circle_id: string;
          created_at: string;
          id: string;
          kind: CommentKind;
          photo_path: string | null;
          recipe_id: string;
          updated_at: string;
        };
        Insert: {
          author_id?: string | null;
          author_name?: string;
          body?: string;
          circle_id: string;
          created_at?: string;
          id?: string;
          kind?: CommentKind;
          photo_path?: string | null;
          recipe_id: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["recipe_comments"]["Row"]>;
        Relationships: [
          { foreignKeyName: "recipe_comments_author_id_fkey"; columns: ["author_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "recipe_comments_circle_id_fkey"; columns: ["circle_id"]; isOneToOne: false; referencedRelation: "circles"; referencedColumns: ["id"] },
          { foreignKeyName: "recipe_comments_recipe_id_fkey"; columns: ["recipe_id"]; isOneToOne: false; referencedRelation: "recipes"; referencedColumns: ["id"] },
        ];
      };
      recipe_photos: {
        Row: {
          caption: string | null;
          circle_id: string | null;
          created_at: string;
          id: string;
          kind: PhotoKind;
          position: number;
          recipe_id: string;
          storage_path: string;
          uploaded_by: string | null;
        };
        Insert: {
          caption?: string | null;
          circle_id?: string | null;
          created_at?: string;
          id?: string;
          kind?: PhotoKind;
          position?: number;
          recipe_id: string;
          storage_path: string;
          uploaded_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["recipe_photos"]["Row"]>;
        Relationships: [
          { foreignKeyName: "recipe_photos_circle_id_fkey"; columns: ["circle_id"]; isOneToOne: false; referencedRelation: "circles"; referencedColumns: ["id"] },
          { foreignKeyName: "recipe_photos_recipe_id_fkey"; columns: ["recipe_id"]; isOneToOne: false; referencedRelation: "recipes"; referencedColumns: ["id"] },
          { foreignKeyName: "recipe_photos_uploaded_by_fkey"; columns: ["uploaded_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      recipes: {
        Row: RecipeRow;
        Insert: Partial<Omit<RecipeRow, "title">> & { title: string };
        Update: Partial<RecipeRow>;
        Relationships: [
          { foreignKeyName: "recipes_author_id_fkey"; columns: ["author_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      accept_invite: { Args: { p_token: string }; Returns: string };
      claim_usage: { Args: { p_kind: string; p_units?: number }; Returns: string };
      get_invite: {
        Args: { p_token: string };
        Returns: {
          circle_description: string | null;
          circle_id: string | null;
          circle_name: string | null;
          invited_by: string;
          member_count: number | null;
          valid: boolean;
          for_you: boolean;
          open_link: boolean;
          invited_email_hint: string | null;
        }[];
      };
      recipe_origin: {
        Args: { p_recipe: string };
        Returns: { circle_id: string; circle_name: string; owner_name: string; shared_at: string }[];
      };
      search_circle_recipes: {
        Args: { p_circle: string; p_credit?: string; p_query?: string; p_tag?: string };
        Returns: RecipeRow[];
        SetofOptions: { from: "*"; to: "recipes"; isOneToOne: false; isSetofReturn: true };
      };
      transfer_circle_ownership: { Args: { p_circle: string; p_new_owner: string }; Returns: undefined };
    };
    Enums: {
      circle_role: CircleRole;
      comment_kind: CommentKind;
      photo_kind: PhotoKind;
      recipe_source: RecipeSource;
      recipe_status: RecipeStatus;
      recipe_visibility: RecipeVisibility;
    };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
export type Enums<T extends keyof Database["public"]["Enums"]> = Database["public"]["Enums"][T];

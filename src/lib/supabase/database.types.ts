// Matches the versioned SQL migrations under supabase/migrations.
// Regenerate with the Supabase CLI when moving to a linked CLI workflow.
export type WardrobeItemRow = {
  id: string;
  user_id: string;
  name: string;
  category: string;
  color: string;
  season: string;
  style: string;
  notes: string;
  image_id: string | null;
  deleting: boolean;
  created_at: string;
  updated_at: string;
};

export type WardrobeImageRow = {
  id: string;
  item_id: string;
  user_id: string;
  extension: "jpg" | "png" | "webp";
  path: string;
  status: "pending" | "active" | "cleanup" | "removed";
  created_at: string;
};

type WardrobeFields = Pick<WardrobeItemRow, "name" | "category" | "color" | "season" | "style" | "notes">;
type SavedOutfitRow = {
  id: string; user_id: string; mode: "anchor" | "refresh" | "purchase" | "reference";
  title: string; reason: string; created_at: string; updated_at: string;
};
type OutfitItemRow = { outfit_id: string; user_id: string; position: number; item_id: string | null; item_name: string };
type OutfitFeedbackRow = {
  outfit_id: string; user_id: string; sentiment: "want" | "improve";
  reason: string; created_at: string; updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; display_name: string; created_at: string; updated_at: string };
        Insert: { id: string; display_name?: string; created_at?: string; updated_at?: string };
        Update: { display_name?: string };
        Relationships: [];
      };
      wardrobe_items: {
        Row: WardrobeItemRow;
        Insert: Omit<WardrobeFields, "notes"> & { id?: string; user_id: string; notes?: string };
        Update: Partial<WardrobeFields>;
        Relationships: [];
      };
      wardrobe_images: {
        Row: WardrobeImageRow;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      saved_outfits: {
        Row: SavedOutfitRow;
        Insert: Pick<SavedOutfitRow, "user_id" | "mode" | "title"> & { id?: string; reason?: string };
        Update: Partial<Pick<SavedOutfitRow, "title" | "reason">>;
        Relationships: [];
      };
      outfit_items: {
        Row: OutfitItemRow;
        Insert: OutfitItemRow;
        Update: Partial<Pick<OutfitItemRow, "position" | "item_id" | "item_name">>;
        Relationships: [];
      };
      outfit_feedback: {
        Row: OutfitFeedbackRow;
        Insert: Pick<OutfitFeedbackRow, "outfit_id" | "user_id" | "sentiment"> & { reason?: string };
        Update: Partial<Pick<OutfitFeedbackRow, "sentiment" | "reason">>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      prepare_wardrobe_image: {
        Args: { p_item_id: string; p_image_id: string; p_extension: string };
        Returns: WardrobeImageRow[];
      };
      activate_wardrobe_image: {
        Args: { p_item_id: string; p_image_id: string };
        Returns: WardrobeItemRow[];
      };
      discard_wardrobe_image: { Args: { p_image_id: string }; Returns: undefined };
      begin_wardrobe_delete: { Args: { p_item_id: string }; Returns: undefined };
      finish_wardrobe_image_cleanup: { Args: { p_image_id: string }; Returns: undefined };
      finish_wardrobe_delete: { Args: { p_item_id: string }; Returns: undefined };
      can_upload_wardrobe_object: { Args: { p_name: string }; Returns: boolean };
      list_wardrobe_cleanup: { Args: { p_item_id?: string | null }; Returns: WardrobeImageRow[] };
      get_wardrobe_maintenance: { Args: Record<PropertyKey, never>; Returns: { pending_images: number; cleanup_images: number }[] };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
// const supabaseUrl = "https://gmfpnnudwzarmhkavhcr.supabase.co";
// const supabaseAnonKey = "sb_publishable_wFB-AolpNzsy4AakLV0w9Q_NhbLllLP";
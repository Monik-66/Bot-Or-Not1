import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://tbbrmqanjskkoyjlhtkp.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRiYnJtcWFuanNra295amxodGtwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0MTUwNjIsImV4cCI6MjA4OTk5MTA2Mn0.T8KKP_xU37jMnJxf6VpAPYXz2zGR51OMHheER8fn7XU";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

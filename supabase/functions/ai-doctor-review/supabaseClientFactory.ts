// Default Supabase client factory for ai-doctor-review.
//
// index.ts loads this module with a string-literal dynamic import, so the
// deploy bundler includes it, and the static import below puts supabase-js in
// the deployed module graph. Vitest never loads this file: tests inject
// createClient through the handler's deps.
export { createClient } from "npm:@supabase/supabase-js@2";


import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://tigbggnipczicellfcaz.supabase.co';

const supabaseKey = 'sb_publishable_Cd5uBzQ06O40dnCua3J1_Q_7VbuwgXM';

export const supabase = createClient(supabaseUrl, supabaseKey);

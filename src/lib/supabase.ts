import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY!;

export const supabase = createClient(url, key, {
  auth: {
    storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export type Collection = {
  id: string;
  owner_id: string;
  name: string;
  emoji: string;
  color: string;
  created_at: string;
  updated_at: string;
  source_chat?: string | null;
};

export type Member = {
  collection_id: string;
  user_id: string;
  role: 'owner' | 'editor' | 'viewer';
  joined_at: string;
};

export type Profile = { id: string; email: string | null; display_name: string };

export type Item = {
  id: string;
  collection_id: string;
  created_by: string | null;
  kind: 'link' | 'coupon' | 'note';
  url: string | null;
  title: string | null;
  description: string | null;
  image_url: string | null;
  site_name: string | null;
  domain: string | null;
  note: string | null;
  coupon_code: string | null;
  coupon_store: string | null;
  expires_on: string | null;
  pinned: boolean;
  source: 'app' | 'share' | 'whatsapp';
  meta_status: 'pending' | 'done' | 'failed';
  shared_at: string | null;
  created_at: string;
  updated_at: string;
};

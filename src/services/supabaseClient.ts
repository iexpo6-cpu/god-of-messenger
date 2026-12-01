import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { auth } from './firebase';

const supabaseUrl = (import.meta as any).env?.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY as string | undefined;

let cachedClient: SupabaseClient | null = null;

export const isSupabaseConfigured = (): boolean => {
    return Boolean(
        supabaseUrl &&
        supabaseAnonKey &&
        supabaseUrl.startsWith('https://') &&
        supabaseAnonKey.length > 20
    );
};

/**
 * Supabase 요청마다 로그인한 Firebase 사용자의 ID 토큰을 붙인다.
 * Supabase 쪽에서 Firebase를 서드파티 인증(Third-Party Auth)으로 등록해 두면
 * RLS 정책에서 토큰의 sub(= Firebase UID)로 "본인 데이터만" 접근하도록 막을 수 있다.
 * 로그인하지 않았으면 null을 돌려주어 anon 키로 요청한다(공개 데이터 조회만 가능).
 */
const getFirebaseAccessToken = async (): Promise<string | null> => {
    const user = auth.currentUser;
    if (!user) return null;
    try {
        return await user.getIdToken();
    } catch (err) {
        console.warn('[Supabase] Firebase ID 토큰 발급 실패:', err);
        return null;
    }
};

export const getSupabaseClient = (): SupabaseClient | null => {
    if (!isSupabaseConfigured()) return null;
    if (!cachedClient && supabaseUrl && supabaseAnonKey) {
        cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
            accessToken: getFirebaseAccessToken
        });
    }
    return cachedClient;
};

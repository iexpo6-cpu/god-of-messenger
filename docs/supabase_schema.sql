-- ============================================================================
-- 신의 사자 RPG — Supabase 하이브리드 세이브/로드 & 차원교신 경매장/배틀 스키마
-- Supabase Dashboard > SQL Editor에 전체 내용을 붙여넣고 Run을 클릭하세요.
-- 이 파일은 여러 번 실행해도 안전합니다(기존 프로젝트에 다시 실행하면 보안 정책이 갱신됨).
--
-- [사전 준비 — 반드시 먼저]
--   Supabase Dashboard > Authentication > Sign In / Providers > Third-Party Auth
--   > "Firebase Auth" 추가 > Firebase 프로젝트 ID: gen-lang-client-0671234150
--   클라이언트는 로그인한 사용자의 Firebase ID 토큰을 Supabase로 보내고,
--   아래 RLS 정책은 그 토큰의 sub(= Firebase UID)로 본인 데이터만 허용합니다.
-- ============================================================================

-- 1. 유저 세이브 슬롯 메타데이터 테이블 (텍스트 경량 세이브)
CREATE TABLE IF NOT EXISTS public.save_slots (
    user_id TEXT NOT NULL,
    slot_num INTEGER NOT NULL,
    character_name TEXT NOT NULL DEFAULT '이름 없음',
    level INTEGER NOT NULL DEFAULT 1,
    storage_path TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    meta_json JSONB DEFAULT '{}'::jsonb,
    PRIMARY KEY (user_id, slot_num)
);

-- 2. 차원교신 숏코드 공유 테이블 (BT / SM / IT 호환)
CREATE TABLE IF NOT EXISTS public.dimension_shares (
    short_code TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('battle', 'summon', 'item')),
    storage_path TEXT,
    inline_data TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days')
);

-- 3. 차원교신 실물 경매장 매물 테이블 (아이템 / 동료)
CREATE TABLE IF NOT EXISTS public.dimension_market_listings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_uid TEXT NOT NULL,
    seller_name TEXT NOT NULL,
    listing_type TEXT NOT NULL CHECK (listing_type IN ('item', 'companion')),
    title TEXT NOT NULL,
    rarity_or_tier TEXT NOT NULL DEFAULT '',
    level_or_cp BIGINT NOT NULL DEFAULT 0,
    price_gold BIGINT NOT NULL DEFAULT 0 CHECK (price_gold >= 0),
    price_mana_crystal BIGINT NOT NULL DEFAULT 0 CHECK (price_mana_crystal >= 0),
    storage_path TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'sold', 'cancelled')),
    buyer_uid TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days')
);

CREATE INDEX IF NOT EXISTS idx_market_active
    ON public.dimension_market_listings (listing_type, status, created_at DESC);

-- 4. 차원 경매장 판매 대금 정산함 테이블
CREATE TABLE IF NOT EXISTS public.dimension_settlements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_uid TEXT NOT NULL,
    listing_id UUID REFERENCES public.dimension_market_listings(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    gold_amount BIGINT NOT NULL DEFAULT 0,
    mana_crystal_amount BIGINT NOT NULL DEFAULT 0,
    claimed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_settlements_seller
    ON public.dimension_settlements (seller_uid, claimed, created_at DESC);

-- 5. 차원 배틀 공개 도전 목록 테이블
CREATE TABLE IF NOT EXISTS public.dimension_battle_rosters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_uid TEXT NOT NULL UNIQUE,
    challenger_name TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 1,
    combat_power BIGINT NOT NULL DEFAULT 0,
    shinryoku_type TEXT NOT NULL DEFAULT '무속성',
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    storage_path TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_battle_rosters_cp
    ON public.dimension_battle_rosters (combat_power DESC, updated_at DESC);

-- ============================================================================
-- 6. Storage 버킷 생성 (save-bundles, dimension-shares)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES
    ('save-bundles', 'save-bundles', false, 10485760),    -- 10MB 제한 (경량 텍스트 전용, 비공개)
    ('dimension-shares', 'dimension-shares', true, 20971520) -- 20MB 제한 (이미지 포함 교신/매물)
ON CONFLICT (id) DO NOTHING;

-- 세이브 버킷은 공개 URL로 읽히면 안 되므로 기존 프로젝트도 비공개로 전환
UPDATE storage.buckets SET public = false WHERE id = 'save-bundles';

-- ============================================================================
-- 7. 현재 요청자의 Firebase UID
--    토큰 발급자(iss)와 대상(aud)이 우리 Firebase 프로젝트일 때만 sub를 돌려준다.
--    로그인하지 않은 요청(anon 키만 사용)은 NULL.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.firebase_uid()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
    SELECT CASE
        WHEN (auth.jwt() ->> 'iss') = 'https://securetoken.google.com/gen-lang-client-0671234150'
         AND (auth.jwt() ->> 'aud') = 'gen-lang-client-0671234150'
        THEN NULLIF(auth.jwt() ->> 'sub', '')
    END
$$;

-- ============================================================================
-- 8. RLS (Row Level Security) 정책
--    Firebase 토큰에는 role 클레임이 없어 요청이 anon 역할로 들어올 수 있으므로
--    정책은 anon, authenticated 모두에 걸고 firebase_uid()로 소유자를 판별한다.
-- ============================================================================
ALTER TABLE public.save_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dimension_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dimension_market_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dimension_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dimension_battle_rosters ENABLE ROW LEVEL SECURITY;

-- 예전 "누구나 전부 허용" 정책 제거
DROP POLICY IF EXISTS "allow_all_save_slots" ON public.save_slots;
DROP POLICY IF EXISTS "allow_all_dimension_shares" ON public.dimension_shares;
DROP POLICY IF EXISTS "allow_all_market_listings" ON public.dimension_market_listings;
DROP POLICY IF EXISTS "allow_all_settlements" ON public.dimension_settlements;
DROP POLICY IF EXISTS "allow_all_battle_rosters" ON public.dimension_battle_rosters;
DROP POLICY IF EXISTS "allow_all_storage_objects" ON storage.objects;

-- 8-1. 세이브 슬롯: 본인 것만 읽기/쓰기/삭제
DROP POLICY IF EXISTS "save_slots_owner_all" ON public.save_slots;
CREATE POLICY "save_slots_owner_all" ON public.save_slots
    FOR ALL TO anon, authenticated
    USING (user_id = public.firebase_uid())
    WITH CHECK (user_id = public.firebase_uid());

-- 8-2. 숏코드 공유: 누구나 조회, 로그인 사용자만 등록(수정/삭제 불가)
DROP POLICY IF EXISTS "dimension_shares_read" ON public.dimension_shares;
CREATE POLICY "dimension_shares_read" ON public.dimension_shares
    FOR SELECT TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "dimension_shares_insert" ON public.dimension_shares;
CREATE POLICY "dimension_shares_insert" ON public.dimension_shares
    FOR INSERT TO anon, authenticated
    WITH CHECK (
        public.firebase_uid() IS NOT NULL
        AND short_code ~ '^(BT|SM|IT)-[A-Z0-9]{4,10}$'
        AND (inline_data IS NULL OR length(inline_data) <= 100000)
        AND (storage_path IS NULL OR storage_path = 'shares/' || short_code || '.txt')
        AND expires_at <= NOW() + INTERVAL '31 days'
    );

-- 8-3. 경매장 매물: 누구나 조회, 본인 명의로만 등록, 본인 매물만 삭제.
--      상태 변경(판매/취소)은 아래 RPC 함수로만 가능(직접 UPDATE 불가).
DROP POLICY IF EXISTS "market_listings_read" ON public.dimension_market_listings;
CREATE POLICY "market_listings_read" ON public.dimension_market_listings
    FOR SELECT TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "market_listings_insert_own" ON public.dimension_market_listings;
CREATE POLICY "market_listings_insert_own" ON public.dimension_market_listings
    FOR INSERT TO anon, authenticated
    WITH CHECK (
        seller_uid = public.firebase_uid()
        AND status = 'active'
        AND buyer_uid IS NULL
        AND expires_at <= NOW() + INTERVAL '31 days'
    );

DROP POLICY IF EXISTS "market_listings_delete_own" ON public.dimension_market_listings;
CREATE POLICY "market_listings_delete_own" ON public.dimension_market_listings
    FOR DELETE TO anon, authenticated
    USING (seller_uid = public.firebase_uid());

-- 8-4. 정산함: 본인 것만 조회·수령(삭제). 생성은 구매 RPC만 가능.
DROP POLICY IF EXISTS "settlements_read_own" ON public.dimension_settlements;
CREATE POLICY "settlements_read_own" ON public.dimension_settlements
    FOR SELECT TO anon, authenticated
    USING (seller_uid = public.firebase_uid());

DROP POLICY IF EXISTS "settlements_delete_own" ON public.dimension_settlements;
CREATE POLICY "settlements_delete_own" ON public.dimension_settlements
    FOR DELETE TO anon, authenticated
    USING (seller_uid = public.firebase_uid());

-- 8-5. 배틀 도전 목록: 누구나 조회, 본인 항목만 등록/수정/삭제.
--      승/패(wins, losses)는 아래 컬럼 권한 + RPC로만 변경 가능.
DROP POLICY IF EXISTS "battle_rosters_read" ON public.dimension_battle_rosters;
CREATE POLICY "battle_rosters_read" ON public.dimension_battle_rosters
    FOR SELECT TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "battle_rosters_insert_own" ON public.dimension_battle_rosters;
CREATE POLICY "battle_rosters_insert_own" ON public.dimension_battle_rosters
    FOR INSERT TO anon, authenticated
    WITH CHECK (owner_uid = public.firebase_uid() AND wins = 0 AND losses = 0);

DROP POLICY IF EXISTS "battle_rosters_update_own" ON public.dimension_battle_rosters;
CREATE POLICY "battle_rosters_update_own" ON public.dimension_battle_rosters
    FOR UPDATE TO anon, authenticated
    USING (owner_uid = public.firebase_uid())
    WITH CHECK (owner_uid = public.firebase_uid());

DROP POLICY IF EXISTS "battle_rosters_delete_own" ON public.dimension_battle_rosters;
CREATE POLICY "battle_rosters_delete_own" ON public.dimension_battle_rosters
    FOR DELETE TO anon, authenticated
    USING (owner_uid = public.firebase_uid());

-- 8-6. Storage
--   save-bundles      : "{uid}/slot_N.lz"            → 본인 폴더만 읽기/쓰기/삭제
--   dimension-shares  : 누구나 읽기
--     shares/{코드}.txt                              → 로그인 사용자 등록만(덮어쓰기/삭제 불가)
--     market/{종류}/{uid}/{id}.json                  → 판매자 본인만 쓰기/삭제
--     battle-rosters/{uid}.json                      → 본인만 쓰기/삭제
DROP POLICY IF EXISTS "save_bundles_owner_all" ON storage.objects;
CREATE POLICY "save_bundles_owner_all" ON storage.objects
    FOR ALL TO anon, authenticated
    USING (bucket_id = 'save-bundles' AND (storage.foldername(name))[1] = public.firebase_uid())
    WITH CHECK (bucket_id = 'save-bundles' AND (storage.foldername(name))[1] = public.firebase_uid());

DROP POLICY IF EXISTS "dimension_shares_objects_read" ON storage.objects;
CREATE POLICY "dimension_shares_objects_read" ON storage.objects
    FOR SELECT TO anon, authenticated
    USING (bucket_id = 'dimension-shares');

DROP POLICY IF EXISTS "dimension_shares_objects_insert" ON storage.objects;
CREATE POLICY "dimension_shares_objects_insert" ON storage.objects
    FOR INSERT TO anon, authenticated
    WITH CHECK (
        bucket_id = 'dimension-shares'
        AND public.firebase_uid() IS NOT NULL
        AND (
            (storage.foldername(name))[1] = 'shares'
            OR ((storage.foldername(name))[1] = 'market' AND (storage.foldername(name))[3] = public.firebase_uid())
            OR name = 'battle-rosters/' || public.firebase_uid() || '.json'
        )
    );

DROP POLICY IF EXISTS "dimension_shares_objects_update_own" ON storage.objects;
CREATE POLICY "dimension_shares_objects_update_own" ON storage.objects
    FOR UPDATE TO anon, authenticated
    USING (
        bucket_id = 'dimension-shares'
        AND (
            ((storage.foldername(name))[1] = 'market' AND (storage.foldername(name))[3] = public.firebase_uid())
            OR name = 'battle-rosters/' || public.firebase_uid() || '.json'
        )
    )
    WITH CHECK (
        bucket_id = 'dimension-shares'
        AND (
            ((storage.foldername(name))[1] = 'market' AND (storage.foldername(name))[3] = public.firebase_uid())
            OR name = 'battle-rosters/' || public.firebase_uid() || '.json'
        )
    );

DROP POLICY IF EXISTS "dimension_shares_objects_delete_own" ON storage.objects;
CREATE POLICY "dimension_shares_objects_delete_own" ON storage.objects
    FOR DELETE TO anon, authenticated
    USING (
        bucket_id = 'dimension-shares'
        AND (
            ((storage.foldername(name))[1] = 'market' AND (storage.foldername(name))[3] = public.firebase_uid())
            OR name = 'battle-rosters/' || public.firebase_uid() || '.json'
        )
    );

-- ============================================================================
-- 9. 원자적(Atomic) 경매장 거래 & 전적 기록 RPC 함수
--    요청자 신원은 파라미터가 아니라 토큰(firebase_uid())으로 확인한다.
--    (p_buyer_uid / p_seller_uid 파라미터는 기존 클라이언트 호환용으로 남겨 두고 일치 여부만 검사)
-- ============================================================================

-- 9-1. 매물 구매 (동시 구매 경합 방지: FOR UPDATE 행 잠금)
CREATE OR REPLACE FUNCTION public.purchase_dimension_listing(
    p_listing_id UUID,
    p_buyer_uid TEXT
)
RETURNS TABLE (
    success BOOLEAN,
    message TEXT,
    storage_path TEXT,
    price_gold BIGINT,
    price_mana_crystal BIGINT,
    title TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_row public.dimension_market_listings%ROWTYPE;
    v_uid TEXT := public.firebase_uid();
BEGIN
    IF v_uid IS NULL OR v_uid IS DISTINCT FROM p_buyer_uid THEN
        RETURN QUERY SELECT FALSE, '로그인이 필요합니다.'::TEXT, NULL::TEXT, 0::BIGINT, 0::BIGINT, ''::TEXT;
        RETURN;
    END IF;

    SELECT * INTO v_row
    FROM public.dimension_market_listings
    WHERE id = p_listing_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN QUERY SELECT FALSE, '존재하지 않는 매물입니다.'::TEXT, NULL::TEXT, 0::BIGINT, 0::BIGINT, ''::TEXT;
        RETURN;
    END IF;

    IF v_row.status <> 'active' OR v_row.expires_at < NOW() THEN
        RETURN QUERY SELECT FALSE, '이미 판매되었거나 취소·만료된 매물입니다.'::TEXT, NULL::TEXT, 0::BIGINT, 0::BIGINT, v_row.title;
        RETURN;
    END IF;

    IF v_row.seller_uid = v_uid THEN
        RETURN QUERY SELECT FALSE, '본인이 등록한 매물은 구매할 수 없습니다. [내 매물]에서 취소를 이용해 주세요.'::TEXT, NULL::TEXT, 0::BIGINT, 0::BIGINT, v_row.title;
        RETURN;
    END IF;

    UPDATE public.dimension_market_listings
    SET status = 'sold',
        buyer_uid = v_uid
    WHERE id = p_listing_id;

    -- 10% 경매장 거래 수수료 차감 후 판매자 정산함 기록 (자전거래 방어)
    INSERT INTO public.dimension_settlements (
        seller_uid, listing_id, title, gold_amount, mana_crystal_amount, claimed
    ) VALUES (
        v_row.seller_uid,
        v_row.id,
        v_row.title,
        FLOOR(v_row.price_gold * 0.9)::BIGINT,
        FLOOR(v_row.price_mana_crystal * 0.9)::BIGINT,
        FALSE
    );

    RETURN QUERY SELECT TRUE, '구매 성공'::TEXT, v_row.storage_path, v_row.price_gold, v_row.price_mana_crystal, v_row.title;
END;
$$;

-- 9-2. 매물 등록 취소 (실물 반환용)
CREATE OR REPLACE FUNCTION public.cancel_dimension_listing(
    p_listing_id UUID,
    p_seller_uid TEXT
)
RETURNS TABLE (
    success BOOLEAN,
    message TEXT,
    storage_path TEXT,
    title TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_row public.dimension_market_listings%ROWTYPE;
    v_uid TEXT := public.firebase_uid();
BEGIN
    IF v_uid IS NULL OR v_uid IS DISTINCT FROM p_seller_uid THEN
        RETURN QUERY SELECT FALSE, '로그인이 필요합니다.'::TEXT, NULL::TEXT, ''::TEXT;
        RETURN;
    END IF;

    SELECT * INTO v_row
    FROM public.dimension_market_listings
    WHERE id = p_listing_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN QUERY SELECT FALSE, '존재하지 않는 매물입니다.'::TEXT, NULL::TEXT, ''::TEXT;
        RETURN;
    END IF;

    IF v_row.seller_uid <> v_uid THEN
        RETURN QUERY SELECT FALSE, '본인의 매물만 취소할 수 있습니다.'::TEXT, NULL::TEXT, v_row.title;
        RETURN;
    END IF;

    IF v_row.status <> 'active' THEN
        RETURN QUERY SELECT FALSE, '이미 판매되었거나 취소된 매물입니다.'::TEXT, NULL::TEXT, v_row.title;
        RETURN;
    END IF;

    UPDATE public.dimension_market_listings
    SET status = 'cancelled'
    WHERE id = p_listing_id;

    RETURN QUERY SELECT TRUE, '등록 취소 성공'::TEXT, v_row.storage_path, v_row.title;
END;
$$;

-- 9-3. 차원 배틀 승/패 전적 기록 (로그인 사용자만, 본인 항목에는 기록 불가)
CREATE OR REPLACE FUNCTION public.record_dimension_battle_result(
    p_roster_id UUID,
    p_challenger_won BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid TEXT := public.firebase_uid();
BEGIN
    IF v_uid IS NULL THEN
        RETURN;
    END IF;

    IF p_challenger_won THEN
        UPDATE public.dimension_battle_rosters
        SET losses = losses + 1
        WHERE id = p_roster_id AND owner_uid <> v_uid;
    ELSE
        UPDATE public.dimension_battle_rosters
        SET wins = wins + 1
        WHERE id = p_roster_id AND owner_uid <> v_uid;
    END IF;
END;
$$;

-- ============================================================================
-- 10. 권한 부여
--     행 단위 접근은 위 RLS가 막는다. 여기서는 직접 UPDATE를 컬럼 단위로 더 좁힌다.
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;

-- 예전에 부여한 테이블 전체 UPDATE 권한 회수 후 필요한 컬럼만 다시 부여
REVOKE UPDATE ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
GRANT UPDATE ON public.save_slots TO anon, authenticated;
GRANT UPDATE (owner_uid, challenger_name, level, combat_power, shinryoku_type, storage_path, updated_at)
    ON public.dimension_battle_rosters TO anon, authenticated;

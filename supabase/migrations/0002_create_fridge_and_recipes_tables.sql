-- ==========================================
-- 1. 테이블 생성 (CREATE TABLE)
-- ==========================================

-- 1-1. fridge_items (우리 집 냉장고 식재료)
CREATE TABLE IF NOT EXISTS public.fridge_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  quantity TEXT,
  memo TEXT,
  expiry_date DATE,
  is_hidden_expiry BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1-2. recipes (AI 추천 및 공유 레시피)
CREATE TABLE IF NOT EXISTS public.recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  author_name TEXT,
  title TEXT NOT NULL,
  ingredients JSONB NOT NULL DEFAULT '[]'::jsonb,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
  is_shared BOOLEAN NOT NULL DEFAULT FALSE,
  likes_count INT4 NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1-3. recipe_likes (레시피 보관함/하트 찜 연동)
CREATE TABLE IF NOT EXISTS public.recipe_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, recipe_id)
);


-- ==========================================
-- 2. RLS 활성화 (ALTER TABLE)
-- ==========================================
ALTER TABLE public.fridge_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_likes ENABLE ROW LEVEL SECURITY;


-- ==========================================
-- 3. 권한 부여 (GRANT)
-- ==========================================
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fridge_items TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recipes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recipe_likes TO anon, authenticated;


-- ==========================================
-- 4. RLS 정책 (CREATE POLICY)
-- ==========================================

-- fridge_items policies
CREATE POLICY "Authenticated users can view their own fridge items"
  ON public.fridge_items
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Authenticated users can insert their own fridge items"
  ON public.fridge_items
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authenticated users can update their own fridge items"
  ON public.fridge_items
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authenticated users can delete their own fridge items"
  ON public.fridge_items
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- recipes policies
CREATE POLICY "Authenticated users can view shared or own recipes"
  ON public.recipes
  FOR SELECT
  TO authenticated
  USING (is_shared = TRUE OR auth.uid() = author_id);

CREATE POLICY "Authenticated users can insert their own recipes"
  ON public.recipes
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = author_id);

CREATE POLICY "Authenticated users can update their own recipes"
  ON public.recipes
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = author_id)
  WITH CHECK (auth.uid() = author_id);

CREATE POLICY "Authenticated users can delete their own recipes"
  ON public.recipes
  FOR DELETE
  TO authenticated
  USING (auth.uid() = author_id);

-- recipe_likes policies
CREATE POLICY "Authenticated users can view their own recipe likes"
  ON public.recipe_likes
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Authenticated users can insert their own recipe likes"
  ON public.recipe_likes
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authenticated users can update their own recipe likes"
  ON public.recipe_likes
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authenticated users can delete their own recipe likes"
  ON public.recipe_likes
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

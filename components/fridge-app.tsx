"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { GoogleLoginCard } from "@/components/google-login-card";
import { useAuth } from "@/contexts/auth-context";
import { createClient } from "@/lib/supabase/client";
import {
  INITIAL_INGREDIENTS,
  MOCK_AI_RECIPES,
  MOCK_SHARED_RECIPES,
  type AiRecipeItem,
  type IngredientCategory,
  type IngredientItem,
  type SharedRecipeItem,
  type StorageZone,
} from "@/lib/mock-data";

type ActiveTab = "fridge" | "ai-recipes" | "archive" | "board";
type SortOption = "expiry" | "name" | "storage";

function getDDayBadge(dDay: number) {
  if (dDay <= 1) {
    return {
      label: dDay <= 0 ? "D-Day (임박)" : `D-${dDay} (임박)`,
      className: "bg-[#ffbfbf]/60 text-[#9f2d2d] border-[#f5a3a3]",
    };
  }
  if (dDay <= 3) {
    return {
      label: `D-${dDay} (주의)`,
      className: "bg-[#fef3c7] text-[#92400e] border-[#fde68a]",
    };
  }
  return {
    label: `D-${dDay} (여유)`,
    className: "bg-[#dff6d8]/80 text-[#2b6b29] border-[#bde6b3]",
  };
}

interface FridgeItemRow {
  id: string;
  user_id: string;
  name: string;
  quantity: string | null;
  memo: string | null;
  expiry_date: string | null;
  is_hidden_expiry: boolean;
  created_at: string;
}

function calcDDay(expiryDate: string | null, todayDate: Date | null): number {
  if (!expiryDate || !todayDate) return 9999;
  const [y, m, d] = expiryDate.split("-").map(Number);
  if (!y || !m || !d) return 9999;
  const target = new Date(y, m - 1, d);
  return Math.ceil(
    (target.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24)
  );
}

function SidebarCalendar({ items }: { items: FridgeItemRow[] }) {
  const [todayInfo, setTodayInfo] = useState<{
    year: number;
    month: number;
    today: number;
  } | null>(null);

  useEffect(() => {
    const now = new Date();
    setTodayInfo({
      year: now.getFullYear(),
      month: now.getMonth(),
      today: now.getDate(),
    });
  }, []);

  const daysOfWeek = ["일", "월", "화", "수", "목", "금", "토"];

  const expiryMap = useMemo(() => {
    const map = new Map<number, string[]>();
    if (!todayInfo) return map;
    for (const item of items) {
      if (item.is_hidden_expiry || !item.expiry_date) continue;
      const [y, m, d] = item.expiry_date.split("-").map(Number);
      if (y === todayInfo.year && m === todayInfo.month + 1 && d) {
        const list = map.get(d) ?? [];
        list.push(item.name);
        map.set(d, list);
      }
    }
    return map;
  }, [items, todayInfo]);

  if (!todayInfo) {
    return (
      <div className="p-3 border-t border-[#f3e8c8]">
        <div className="rounded-2xl border border-[#f3e8c8] bg-white p-3 shadow-2xs h-48 animate-pulse" />
      </div>
    );
  }

  const { year, month, today } = todayInfo;
  const leadingEmpty = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();

  const cells: (number | null)[] = [
    ...Array.from({ length: leadingEmpty }, () => null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];

  return (
    <div className="p-3 border-t border-[#f3e8c8]">
      <div className="rounded-2xl border border-[#f3e8c8] bg-white p-3 shadow-2xs">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-800">
            {year}년 {month + 1}월
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] font-medium">
            오늘 {today}일
          </span>
        </div>
        <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] text-slate-400 mb-1">
          {daysOfWeek.map((d) => (
            <div key={d} className="py-0.5 font-medium">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-0.5 text-center text-[11px]">
          {cells.map((day, idx) => {
            if (day === null) {
              return <div key={`empty-${idx}`} className="h-6" />;
            }
            const expiringNames = expiryMap.get(day);
            const hasExpiry = Boolean(expiringNames && expiringNames.length > 0);
            return (
              <div
                key={day}
                title={
                  hasExpiry ? `유통기한: ${expiringNames!.join(", ")}` : undefined
                }
                className={`relative h-6 flex items-center justify-center rounded-lg ${
                  day === today
                    ? "bg-[#fde68a] text-slate-900 font-bold"
                    : hasExpiry
                    ? "bg-[#fff1f2] text-rose-700 font-semibold"
                    : "text-slate-600 hover:bg-[#fffbeb]"
                }`}
              >
                {day}
                {hasExpiry && (
                  <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-rose-500" />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function FridgeApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("fridge");
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [ingredients, setIngredients] = useState<FridgeItemRow[]>([]);
  const [sortBy, setSortBy] = useState<"expiry" | "created">("expiry");
  const [statusFilter, setStatusFilter] = useState<"all" | "urgent" | "relaxed">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FridgeItemRow | null>(null);
  const [todayDate, setTodayDate] = useState<Date | null>(null);

  useEffect(() => {
    const now = new Date();
    setTodayDate(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  }, []);

  // 전역 AuthContext 상태
  const { user, signInWithGoogle, signOut } = useAuth();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  // 로그인한 사용자의 fridge_items 조회 (비로그인/로그아웃 시 사용자 상태 전체 초기화)
  useEffect(() => {
    if (!user) {
      setIngredients([]);
      setAiRecipes([]);
      setManualRecipes([]);
      setSelectedForAi([]);
      setRecommendMode(null);
      setAiError(null);
      setArchiveFilter("all");
      setBoardFilter("all");
      setSharedRecipes((prev) =>
        prev.map((item) => ({ ...item, isBookmarked: false }))
      );
      return;
    }

    let cancelled = false;
    supabase
      .from("fridge_items")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          console.error("Failed to fetch fridge_items:", error.message);
          return;
        }
        setIngredients((data as FridgeItemRow[]) ?? []);
      });

    return () => {
      cancelled = true;
    };
  }, [user, supabase]);

  // 공유 게시판 실제 DB(recipes) 조회
  useEffect(() => {
    let cancelled = false;
    supabase
      .from("recipes")
      .select("id, author_id, author_name, title, ingredients, likes_count, created_at")
      .eq("is_shared", true)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          console.error("Failed to fetch shared recipes:", error.message);
          return;
        }
        const mapped = (data ?? []).map((row) => ({
          id: row.id as string,
          authorId: row.author_id as string,
          author: (row.author_name as string) ?? "자취생",
          title: row.title as string,
          summary: Array.isArray(row.ingredients)
            ? `사용 재료: ${(row.ingredients as string[]).join(", ")}`
            : "",
          cookTime: "15분",
          likes: (row.likes_count as number) ?? 0,
          isBookmarked: false,
          tags: [],
        }));
        setSharedRecipes(mapped);
      });

    return () => {
      cancelled = true;
    };
  }, [user, supabase]);

  // 더 빨리 털어먹는 레시피 탭용 상태
  const [selectedForAi, setSelectedForAi] = useState<string[]>([]);
  const [recommendMode, setRecommendMode] = useState<"urgent" | "all" | null>(
    null
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiRecipes, setAiRecipes] = useState<
    {
      id: string;
      title: string;
      usedIngredients: string[];
      missingIngredients: string[];
      steps: string[];
      estimatedTime: string;
      isBookmarked?: boolean;
      isShared?: boolean;
      dbId?: string;
    }[]
  >([]);

  // 레시피 보관함 / 공유 게시판 상태
  const [sharedRecipes, setSharedRecipes] = useState<
    (SharedRecipeItem & { authorId?: string })[]
  >([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [boardSearchQuery, setBoardSearchQuery] = useState("");
  const [boardSortBy, setBoardSortBy] = useState<"latest" | "likes">("latest");
  const [boardFilter, setBoardFilter] = useState<"all" | "mine">("all");
  const [archiveFilter, setArchiveFilter] = useState<"all" | "manual" | "liked">(
    "all"
  );
  const [isManualRecipeModalOpen, setIsManualRecipeModalOpen] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualIngredients, setManualIngredients] = useState("");
  const [manualSteps, setManualSteps] = useState("");
  const [manualShareNow, setManualShareNow] = useState(false);
  const [manualRecipes, setManualRecipes] = useState<
    {
      id: string;
      title: string;
      ingredients: string[];
      steps: string[];
      isShared?: boolean;
    }[]
  >([]);

  // 식재료 추가/수정 모달 폼 상태
  const [newName, setNewName] = useState("");
  const [newQuantity, setNewQuantity] = useState("");
  const [newExpiry, setNewExpiry] = useState("");
  const [newMemo, setNewMemo] = useState("");
  const [newIsHidden, setNewIsHidden] = useState(false);

  const filteredIngredients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = ingredients.filter((item) => {
      if (q && !item.name.toLowerCase().includes(q)) {
        return false;
      }
      const dDay = calcDDay(item.expiry_date, todayDate);
      if (statusFilter === "urgent") {
        return !item.is_hidden_expiry && dDay <= 3;
      }
      if (statusFilter === "relaxed") {
        return item.is_hidden_expiry || dDay > 3;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "expiry") {
        if (a.is_hidden_expiry !== b.is_hidden_expiry) {
          return a.is_hidden_expiry ? 1 : -1;
        }
        return calcDDay(a.expiry_date, todayDate) - calcDDay(b.expiry_date, todayDate);
      }
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [ingredients, sortBy, statusFilter, searchQuery]);

  const filteredBoardRecipes = useMemo(() => {
    const q = boardSearchQuery.trim().toLowerCase();
    const list = sharedRecipes.filter((item) => {
      if (boardFilter === "mine") {
        if (!user) return false;
        if (item.authorId !== user.id) {
          return false;
        }
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q)
      );
    });

    if (boardSortBy === "likes") {
      return [...list].sort((a, b) => b.likes - a.likes);
    }
    return list;
  }, [sharedRecipes, boardSearchQuery, boardSortBy, boardFilter, user]);

  const handleDeleteSharedRecipe = async (id: string) => {
    setSharedRecipes((prev) => prev.filter((item) => item.id !== id));
    setAiRecipes((prev) =>
      prev.map((r) => (r.dbId === id ? { ...r, isShared: false } : r))
    );
    setManualRecipes((prev) =>
      prev.map((r) => (r.id === id ? { ...r, isShared: false } : r))
    );

    if (user) {
      await supabase
        .from("recipes")
        .delete()
        .eq("id", id)
        .eq("author_id", user.id);
    }
  };

  const bookmarkedCount = useMemo(
    () =>
      sharedRecipes.filter((r) => r.isBookmarked).length +
      aiRecipes.filter((r) => r.isBookmarked).length,
    [sharedRecipes, aiRecipes]
  );

  const openAddModal = () => {
    if (!user) {
      setIsLoginModalOpen(true);
      return;
    }
    setEditingItem(null);
    setNewName("");
    setNewQuantity("");
    setNewMemo("");
    const d = new Date();
    d.setDate(d.getDate() + 7);
    setNewExpiry(d.toISOString().slice(0, 10));
    setNewIsHidden(false);
    setIsAddModalOpen(true);
  };

  const openEditModal = (item: FridgeItemRow) => {
    if (!user) {
      setIsLoginModalOpen(true);
      return;
    }
    setEditingItem(item);
    setNewName(item.name);
    setNewQuantity(item.quantity ?? "");
    setNewMemo(item.memo ?? "");
    setNewExpiry(item.expiry_date ?? new Date().toISOString().slice(0, 10));
    setNewIsHidden(item.is_hidden_expiry);
    setIsAddModalOpen(true);
  };

  const handleToggleHidden = async (item: FridgeItemRow) => {
    if (!user) {
      setIsLoginModalOpen(true);
      return;
    }
    const nextHidden = !item.is_hidden_expiry;
    setIngredients((prev) =>
      prev.map((row) =>
        row.id === item.id ? { ...row, is_hidden_expiry: nextHidden } : row
      )
    );
    const { error } = await supabase
      .from("fridge_items")
      .update({ is_hidden_expiry: nextHidden })
      .eq("id", item.id)
      .eq("user_id", user.id);

    if (error) {
      console.error("Failed to toggle is_hidden_expiry:", error.message);
      setIngredients((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? { ...row, is_hidden_expiry: item.is_hidden_expiry }
            : row
        )
      );
    }
  };

  const handleDeleteIngredient = async (id: string) => {
    if (!user) {
      setIsLoginModalOpen(true);
      return;
    }
    const prevList = ingredients;
    setIngredients((prev) => prev.filter((item) => item.id !== id));
    const { error } = await supabase
      .from("fridge_items")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      console.error("Failed to delete fridge_item:", error.message);
      setIngredients(prevList);
    }
  };

  const handleSaveIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setIsLoginModalOpen(true);
      return;
    }
    if (!newName.trim()) return;

    const payload = {
      name: newName.trim(),
      quantity: newQuantity.trim() || null,
      memo: newMemo.trim() || null,
      expiry_date: newIsHidden ? null : newExpiry || null,
      is_hidden_expiry: newIsHidden,
    };

    if (editingItem) {
      const { data, error } = await supabase
        .from("fridge_items")
        .update(payload)
        .eq("id", editingItem.id)
        .eq("user_id", user.id)
        .select()
        .single();

      if (error) {
        console.error("Failed to update fridge_item:", error.message);
        return;
      }
      if (data) {
        setIngredients((prev) =>
          prev.map((row) =>
            row.id === editingItem.id ? (data as FridgeItemRow) : row
          )
        );
      }
    } else {
      const { error: userError } = await supabase.from("users").upsert(
        {
          id: user.id,
          email: user.email ?? null,
          name:
            user.user_metadata?.full_name ??
            user.user_metadata?.name ??
            null,
          avatar_url: user.user_metadata?.avatar_url ?? null,
        },
        { onConflict: "id" }
      );

      if (userError) {
        console.error("Failed to upsert public.users:", userError.message);
        alert(`사용자 정보 동기화 오류: ${userError.message}`);
        return;
      }

      const { data, error } = await supabase
        .from("fridge_items")
        .insert({ ...payload, user_id: user.id })
        .select()
        .single();

      if (error) {
        console.error("Failed to insert fridge_item:", error.message);
        return;
      }
      if (data) {
        setIngredients((prev) => [data as FridgeItemRow, ...prev]);
      }
    }

    setEditingItem(null);
    setNewName("");
    setNewQuantity("");
    setNewMemo("");
    setNewIsHidden(false);
    setIsAddModalOpen(false);
  };

  const toggleAiIngredient = (name: string) => {
    setSelectedForAi((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const fetchAiRecommendations = async (
    targetNames?: string[],
    mode: "urgent" | "all" = "all"
  ) => {
    const names = targetNames ?? selectedForAi;
    if (names.length === 0) {
      setAiError("추천받을 식재료를 1개 이상 선택해주세요.");
      return;
    }
    setRecommendMode(mode);
    setAiLoading(true);
    setAiError(null);
    try {
      const payload = names.map((name) => {
        const found = ingredients.find((i) => i.name === name);
        return {
          name,
          quantity: found?.quantity ?? null,
          dDay: found ? calcDDay(found.expiry_date, todayDate) : undefined,
        };
      });

      const res = await fetch("/api/recipes/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ingredients: payload, mode }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "레시피 추천에 실패했습니다.");
      }
      setAiRecipes(data.recipes ?? []);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "레시피 추천 중 오류가 발생했습니다."
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleRecommendFromFridgeItem = (item: FridgeItemRow) => {
    setSelectedForAi([item.name]);
    setActiveTab("ai-recipes");
    void fetchAiRecommendations([item.name]);
  };

  const handleBookmarkAiRecipe = async (recipeId: string) => {
    if (!user) {
      setIsLoginModalOpen(true);
      return;
    }
    const target = aiRecipes.find((r) => r.id === recipeId);
    if (!target) return;

    const nextBookmarked = !target.isBookmarked;
    let dbRecipeId = target.dbId;

    if (!dbRecipeId) {
      const { data, error } = await supabase
        .from("recipes")
        .insert({
          author_id: user.id,
          author_name:
            user.user_metadata?.full_name ?? user.email ?? "자취생",
          title: target.title,
          ingredients: target.usedIngredients,
          steps: target.steps,
          is_ai_generated: true,
          is_shared: false,
          likes_count: nextBookmarked ? 1 : 0,
        })
        .select("id")
        .single();

      if (error) {
        console.error("Failed to save recipe:", error.message);
        return;
      }
      dbRecipeId = data.id;
    }

    if (nextBookmarked) {
      await supabase.from("recipe_likes").upsert(
        { user_id: user.id, recipe_id: dbRecipeId },
        { onConflict: "user_id,recipe_id" }
      );
    } else {
      await supabase
        .from("recipe_likes")
        .delete()
        .eq("user_id", user.id)
        .eq("recipe_id", dbRecipeId);
    }

    setAiRecipes((prev) =>
      prev.map((r) =>
        r.id === recipeId
          ? { ...r, isBookmarked: nextBookmarked, dbId: dbRecipeId }
          : r
      )
    );
  };

  const handleShareAiRecipe = async (recipeId: string) => {
    if (!user) {
      setIsLoginModalOpen(true);
      return;
    }
    const target = aiRecipes.find((r) => r.id === recipeId);
    if (!target || target.isShared) return;

    const alreadyShared = sharedRecipes.some(
      (item) => item.authorId === user.id && item.title === target.title
    );
    if (alreadyShared) {
      setAiRecipes((prev) =>
        prev.map((r) => (r.id === recipeId ? { ...r, isShared: true } : r))
      );
      return;
    }

    const authorName =
      user.user_metadata?.full_name ?? user.email ?? "자취생";
    let dbId = target.dbId;

    if (dbId) {
      const { error } = await supabase
        .from("recipes")
        .update({ is_shared: true })
        .eq("id", dbId)
        .eq("author_id", user.id);
      if (error) {
        console.error("Failed to share recipe:", error.message);
        return;
      }
    } else {
      const { data, error } = await supabase
        .from("recipes")
        .insert({
          author_id: user.id,
          author_name: authorName,
          title: target.title,
          ingredients: target.usedIngredients,
          steps: target.steps,
          is_ai_generated: true,
          is_shared: true,
          likes_count: 0,
        })
        .select("id")
        .single();
      if (error) {
        console.error("Failed to insert shared recipe:", error.message);
        return;
      }
      dbId = data.id;
    }

    setAiRecipes((prev) =>
      prev.map((r) =>
        r.id === recipeId ? { ...r, isShared: true, dbId } : r
      )
    );

    const newSharedItem: SharedRecipeItem & { authorId?: string } = {
      id: dbId ?? `shared-${Date.now()}`,
      authorId: user.id,
      author: authorName,
      title: target.title,
      summary: `사용 재료: ${target.usedIngredients.join(", ")}`,
      cookTime: target.estimatedTime,
      likes: 0,
      isBookmarked: Boolean(target.isBookmarked),
      tags: [],
    };

    setSharedRecipes((prev) => [
      newSharedItem,
      ...prev.filter((item) => item.id !== newSharedItem.id),
    ]);
  };

  const handleSaveManualRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setIsLoginModalOpen(true);
      return;
    }
    if (!manualTitle.trim()) return;

    const ingList = manualIngredients
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const stepList = manualSteps
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const authorName =
      user.user_metadata?.full_name ?? user.email ?? "자취생";

    const { data, error } = await supabase
      .from("recipes")
      .insert({
        author_id: user.id,
        author_name: authorName,
        title: manualTitle.trim(),
        ingredients: ingList,
        steps: stepList,
        is_ai_generated: false,
        is_shared: manualShareNow,
        likes_count: 1,
      })
      .select("id")
      .single();

    if (error) {
      console.error("Failed to save manual recipe:", error.message);
      return;
    }

    if (data?.id) {
      await supabase.from("recipe_likes").upsert(
        { user_id: user.id, recipe_id: data.id },
        { onConflict: "user_id,recipe_id" }
      );
      setManualRecipes((prev) => [
        {
          id: data.id,
          title: manualTitle.trim(),
          ingredients: ingList,
          steps: stepList,
          isShared: manualShareNow,
        },
        ...prev,
      ]);

      if (manualShareNow) {
        setSharedRecipes((prev) => [
          {
            id: data.id,
            authorId: user.id,
            author: authorName,
            title: manualTitle.trim(),
            summary:
              ingList.length > 0
                ? `사용 재료: ${ingList.join(", ")}`
                : "직접 등록한 레시피",
            cookTime: "15분",
            likes: 1,
            isBookmarked: true,
            tags: [],
          },
          ...prev,
        ]);
      }
    }

    setManualTitle("");
    setManualIngredients("");
    setManualSteps("");
    setManualShareNow(false);
    setIsManualRecipeModalOpen(false);
  };

  const handleShareManualRecipe = async (recipeId: string) => {
    if (!user) {
      setIsLoginModalOpen(true);
      return;
    }
    const target = manualRecipes.find((r) => r.id === recipeId);
    if (!target || target.isShared) return;

    const { error } = await supabase
      .from("recipes")
      .update({ is_shared: true })
      .eq("id", recipeId)
      .eq("author_id", user.id);

    if (error) {
      console.error("Failed to share manual recipe:", error.message);
      return;
    }

    setManualRecipes((prev) =>
      prev.map((r) => (r.id === recipeId ? { ...r, isShared: true } : r))
    );

    const authorName =
      user.user_metadata?.full_name ?? user.email ?? "자취생";
    setSharedRecipes((prev) => [
      {
        id: target.id,
        authorId: user.id,
        author: authorName,
        title: target.title,
        summary:
          target.ingredients.length > 0
            ? `사용 재료: ${target.ingredients.join(", ")}`
            : "직접 등록한 레시피",
        cookTime: "15분",
        likes: 1,
        isBookmarked: true,
        tags: [],
      },
      ...prev.filter((item) => item.id !== target.id),
    ]);
  };

  const toggleSharedHeart = (id: string) => {
    setSharedRecipes((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              isBookmarked: !r.isBookmarked,
              likes: r.isBookmarked ? r.likes - 1 : r.likes + 1,
            }
          : r
      )
    );
  };

  const handleCopyShare = (id: string) => {
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="min-h-screen flex bg-[#fffdf5] text-slate-900">
      {/* 좌측 사이드바 (연노란색 메인 테마) */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:sticky md:top-0 md:h-screen md:overflow-hidden border-r border-[#f3e8c8] bg-[#fffbeb]">
        <div className="h-14 px-4 flex items-center gap-2.5 border-b border-[#f3e8c8] shrink-0">
          <img
            src="/image.png"
            alt="털어먹자 로고"
            className="w-8 h-8 rounded-xl object-cover shadow-2xs shrink-0"
          />
          <div className="flex flex-col min-w-0">
            <span className="text-base font-bold tracking-tight text-slate-900 leading-tight">
              털어먹자!
            </span>
            <span className="text-[11px] text-slate-500 truncate mt-0.5">
              식재료 우선 소진 레시피 추천 서비스
            </span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("fridge")}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              activeTab === "fridge"
                ? "bg-white text-slate-900 shadow-xs border border-[#f3e8c8]"
                : "text-slate-600 hover:bg-[#fef3c7]/60 hover:text-slate-900"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span>🧊</span>
              <span>우리 집 냉장고</span>
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] font-semibold">
              {ingredients.length}
            </span>
          </button>

          <div>
            <button
              type="button"
              onClick={() => setActiveTab("ai-recipes")}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                activeTab === "ai-recipes"
                  ? "bg-white text-slate-900 shadow-xs border border-[#f3e8c8]"
                  : "text-slate-600 hover:bg-[#fef3c7]/60 hover:text-slate-900"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span>✨</span>
                <span>더 빨리 털어먹는 레시피</span>
              </span>
            </button>
            <div className="pl-8 pr-2 pt-1 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("ai-recipes");
                  const urgentNames = ingredients
                    .filter(
                      (i) =>
                        !i.is_hidden_expiry &&
                        calcDDay(i.expiry_date, todayDate) <= 3
                    )
                    .map((i) => i.name);
                  if (urgentNames.length === 0) {
                    setRecommendMode("urgent");
                    setAiRecipes([]);
                    setAiError(
                      ingredients.length === 0
                        ? "냉장고에 등록된 식재료가 없습니다. 먼저 식재료를 추가해주세요."
                        : "현재 유통기한 임박(D-3 이내) 식재료가 없습니다. '레시피 추천받기'로 냉장고 전체 재료를 활용해 보세요!"
                    );
                    return;
                  }
                  setSelectedForAi(urgentNames);
                  void fetchAiRecommendations(urgentNames, "urgent");
                }}
                className={`w-full text-left px-2.5 py-1 rounded-lg text-xs transition-colors cursor-pointer ${
                  activeTab === "ai-recipes" && recommendMode === "urgent"
                    ? "text-slate-900 font-semibold bg-[#fef3c7]/70"
                    : "text-slate-500 hover:text-slate-900 hover:bg-[#fef3c7]/50"
                }`}
              >
                • 임박 재료 자동 추천
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("ai-recipes");
                  const allNames = ingredients.map((i) => i.name);
                  if (allNames.length === 0) {
                    setRecommendMode("all");
                    setAiRecipes([]);
                    setAiError(
                      "냉장고에 등록된 식재료가 없습니다. 먼저 식재료를 추가해주세요."
                    );
                    return;
                  }
                  setSelectedForAi(allNames);
                  void fetchAiRecommendations(allNames, "all");
                }}
                className={`w-full text-left px-2.5 py-1 rounded-lg text-xs transition-colors cursor-pointer ${
                  activeTab === "ai-recipes" && recommendMode === "all"
                    ? "text-slate-900 font-semibold bg-[#fef3c7]/70"
                    : "text-slate-500 hover:text-slate-900 hover:bg-[#fef3c7]/50"
                }`}
              >
                • 레시피 추천받기
              </button>
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => {
                setActiveTab("archive");
                setArchiveFilter("all");
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                activeTab === "archive"
                  ? "bg-white text-slate-900 shadow-xs border border-[#f3e8c8]"
                  : "text-slate-600 hover:bg-[#fef3c7]/60 hover:text-slate-900"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span>🔖</span>
                <span>레시피 보관함</span>
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] font-semibold">
                {bookmarkedCount + manualRecipes.length}
              </span>
            </button>
            <div className="pl-8 pr-2 pt-1 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("archive");
                  setArchiveFilter("manual");
                }}
                className={`w-full text-left px-2.5 py-1 rounded-lg text-xs transition-colors cursor-pointer ${
                  activeTab === "archive" && archiveFilter === "manual"
                    ? "text-slate-900 font-semibold bg-[#fef3c7]/70"
                    : "text-slate-500 hover:text-slate-900 hover:bg-[#fef3c7]/50"
                }`}
              >
                • 수기 레시피
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("archive");
                  setArchiveFilter("liked");
                }}
                className={`w-full text-left px-2.5 py-1 rounded-lg text-xs transition-colors cursor-pointer ${
                  activeTab === "archive" && archiveFilter === "liked"
                    ? "text-slate-900 font-semibold bg-[#fef3c7]/70"
                    : "text-slate-500 hover:text-slate-900 hover:bg-[#fef3c7]/50"
                }`}
              >
                • 찜한 레시피
              </button>
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => {
                setActiveTab("board");
                setBoardFilter("all");
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                activeTab === "board"
                  ? "bg-white text-slate-900 shadow-xs border border-[#f3e8c8]"
                  : "text-slate-600 hover:bg-[#fef3c7]/60 hover:text-slate-900"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span>💬</span>
                <span>레시피 공유 게시판</span>
              </span>
            </button>
            <div className="pl-8 pr-2 pt-1 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("board");
                  setBoardFilter("all");
                }}
                className={`w-full text-left px-2.5 py-1 rounded-lg text-xs transition-colors cursor-pointer ${
                  activeTab === "board" && boardFilter === "all"
                    ? "text-slate-900 font-semibold bg-[#fef3c7]/70"
                    : "text-slate-500 hover:text-slate-900 hover:bg-[#fef3c7]/50"
                }`}
              >
                • 전체 게시물
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("board");
                  setBoardFilter("mine");
                }}
                className={`w-full text-left px-2.5 py-1 rounded-lg text-xs transition-colors cursor-pointer ${
                  activeTab === "board" && boardFilter === "mine"
                    ? "text-slate-900 font-semibold bg-[#fef3c7]/70"
                    : "text-slate-500 hover:text-slate-900 hover:bg-[#fef3c7]/50"
                }`}
              >
                • 내가 올린 게시물
              </button>
            </div>
          </div>
        </nav>

        {/* 왼쪽 사이드바 하단 달력 (고정) */}
        <div className="shrink-0">
          <SidebarCalendar items={ingredients} />
        </div>
      </aside>

      {/* 메인 콘텐츠 영역 */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 상단 헤더 */}
        <header className="h-14 px-4 sm:px-6 border-b border-[#f3e8c8] bg-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              {activeTab === "fridge" && "우리 집 냉장고"}
              {activeTab === "ai-recipes" && "더 빨리 털어먹는 레시피"}
              {activeTab === "archive" && "레시피 보관함"}
              {activeTab === "board" && "레시피 공유 게시판"}
            </h1>
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#fef3c7] text-[#92400e] border border-[#fde68a]">
              UI 미리보기
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* 구글 로그인 / 사용자 프로필 팝오버 */}
            {user ? (
              <div className="relative group">
                <button
                  type="button"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#f3e8c8] bg-[#fffbeb] hover:bg-[#fef3c7] overflow-hidden shadow-2xs transition-colors cursor-pointer"
                  aria-label="사용자 프로필"
                >
                  {user.user_metadata?.avatar_url ? (
                    <img
                      src={user.user_metadata.avatar_url}
                      alt={
                        user.user_metadata?.full_name ??
                        user.email ??
                        "프로필"
                      }
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="text-xs font-bold text-slate-900">
                      {(
                        user.user_metadata?.full_name?.[0] ??
                        user.email?.[0] ??
                        "U"
                      ).toUpperCase()}
                    </span>
                  )}
                </button>

                <div className="hidden group-hover:block absolute right-0 top-full pt-2 z-50">
                  <div className="w-44 rounded-xl border border-[#f3e8c8] bg-white shadow-lg p-2 text-left">
                    <div className="px-2.5 py-1.5 border-b border-[#f3e8c8] mb-1">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {user.user_metadata?.full_name ?? "사용자"}
                      </p>
                      {user.email && (
                        <p className="text-[11px] text-slate-500 truncate">
                          {user.email}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await signOut();
                        router.replace("/auth");
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsLoginModalOpen(true)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#f3e8c8] bg-white hover:bg-[#fffbeb] text-xs font-medium text-slate-700 shadow-2xs transition-colors cursor-pointer"
              >
                <span>로그인</span>
              </button>
            )}
          </div>
        </header>

        {/* 모바일 전용 상단 탭 네비게이션 */}
        <div className="flex md:hidden border-b border-[#f3e8c8] bg-[#fffbeb] px-3 py-2 gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab("fridge")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              activeTab === "fridge"
                ? "bg-white text-slate-900 border border-[#f3e8c8] shadow-2xs"
                : "text-slate-600"
            }`}
          >
            🧊 우리 집 냉장고
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ai-recipes")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              activeTab === "ai-recipes"
                ? "bg-white text-slate-900 border border-[#f3e8c8] shadow-2xs"
                : "text-slate-600"
            }`}
          >
            ✨ 더 빨리 털어먹는 레시피
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("archive")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              activeTab === "archive"
                ? "bg-white text-slate-900 border border-[#f3e8c8] shadow-2xs"
                : "text-slate-600"
            }`}
          >
            🔖 레시피 보관함
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("board")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              activeTab === "board"
                ? "bg-white text-slate-900 border border-[#f3e8c8] shadow-2xs"
                : "text-slate-600"
            }`}
          >
            💬 레시피 공유 게시판
          </button>
        </div>

        {/* 본문 영역 */}
        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          {/* 1. 메인 화면: 내 냉장고 재고 관리 */}
          {activeTab === "fridge" && (
            <div className="space-y-5">
              {/* 툴바: 검색, 정렬, 식재료 추가 버튼 */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="식재료 또는 메모 검색..."
                    className="h-9 px-3 rounded-xl border border-[#f3e8c8] bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#fde68a]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(
                        e.target.value as "all" | "urgent" | "relaxed"
                      )
                    }
                    className="h-9 px-2.5 rounded-xl border border-[#f3e8c8] bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#fde68a] cursor-pointer"
                    aria-label="보관 상태 필터"
                  >
                    <option value="all">보관 상태 전체</option>
                    <option value="urgent">임박 (D-3 이내)</option>
                    <option value="relaxed">여유</option>
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as "expiry" | "created")
                    }
                    className="h-9 px-2.5 rounded-xl border border-[#f3e8c8] bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#fde68a] cursor-pointer"
                    aria-label="정렬 기준"
                  >
                    <option value="expiry">유통기한 임박순</option>
                    <option value="created">등록순</option>
                  </select>

                  <button
                    type="button"
                    onClick={openAddModal}
                    className="h-9 px-4 rounded-xl bg-[#fde68a] hover:bg-[#fcd34d] text-slate-900 text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                  >
                    + 식재료 추가
                  </button>
                </div>
              </div>

              {/* 식재료 목록 테이블 */}
              <div className="rounded-2xl border border-[#f3e8c8] bg-white overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#f3e8c8] bg-[#fffbeb] text-[11px] font-medium text-slate-500">
                        <th className="py-3 px-4">식재료</th>
                        <th className="py-3 px-4">남은 수량</th>
                        <th className="py-3 px-4">기타 메모</th>
                        <th className="py-3 px-4">유통기한</th>
                        <th className="py-3 px-4">상태 (D-day)</th>
                        <th className="py-3 px-4 text-right">관리</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredIngredients.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-10 text-center text-xs text-slate-500"
                          >
                            {user
                              ? "등록된 식재료가 없습니다. '+ 식재료 추가'로 냉장고를 채워보세요!"
                              : "로그인하면 나만의 냉장고 식재료를 관리할 수 있습니다."}
                          </td>
                        </tr>
                      ) : (
                        filteredIngredients.map((item) => {
                          const dDay = calcDDay(item.expiry_date, todayDate);
                          const badge = getDDayBadge(dDay);
                          return (
                            <tr
                              key={item.id}
                              className="hover:bg-[#fffbeb]/60 transition-colors"
                            >
                              <td className="py-3 px-4">
                                <div className="font-medium text-slate-900">
                                  {item.name}
                                </div>
                              </td>
                              <td
                                className={`py-3 px-4 text-xs font-medium ${
                                  item.is_hidden_expiry
                                    ? "text-slate-400"
                                    : "text-slate-900"
                                }`}
                              >
                                {item.quantity || "-"}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600">
                                {item.memo || "-"}
                              </td>
                              <td
                                className={`py-3 px-4 text-xs font-mono ${
                                  item.is_hidden_expiry
                                    ? "text-slate-400"
                                    : "text-slate-600"
                                }`}
                              >
                                {item.is_hidden_expiry
                                  ? "미표시"
                                  : item.expiry_date || "-"}
                              </td>
                              <td className="py-3 px-4">
                                {!item.is_hidden_expiry && item.expiry_date ? (
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${badge.className}`}
                                  >
                                    {badge.label}
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-slate-400">
                                    -
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRecommendFromFridgeItem(item)
                                    }
                                    className="px-2 py-1 rounded-lg border border-[#fde68a] bg-[#fffbeb] hover:bg-[#fef3c7] text-[11px] font-medium text-[#92400e] transition-colors cursor-pointer"
                                  >
                                    이 재료로 레시피 추천
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleHidden(item)}
                                    className={`px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                                      item.is_hidden_expiry
                                        ? "border-slate-300 bg-slate-100 text-slate-600"
                                        : "border-[#f3e8c8] bg-white hover:bg-[#fffbeb] text-slate-600"
                                    }`}
                                  >
                                    미표시
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(item)}
                                    className="px-2 py-1 rounded-lg border border-[#f3e8c8] bg-white hover:bg-[#fffbeb] text-[11px] font-medium text-slate-700 transition-colors cursor-pointer"
                                  >
                                    수정
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteIngredient(item.id)
                                    }
                                    className="px-2 py-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-[11px] font-medium text-rose-600 transition-colors cursor-pointer"
                                  >
                                    삭제
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 2. 보조 화면: 더 빨리 털어먹는 레시피 */}
          {activeTab === "ai-recipes" && (
            <div className="space-y-6">
              {aiLoading ? (
                <div className="rounded-2xl border border-[#f3e8c8] bg-[#fffbeb] p-10 text-center text-xs text-slate-600">
                  ✨ 냉장고 식재료로 맞춤형 레시피를 생성하고 있습니다...
                </div>
              ) : aiError ? (
                <div className="rounded-2xl border border-[#f3e8c8] bg-[#fffbeb] p-10 text-center text-xs text-rose-600 font-medium">
                  {aiError}
                </div>
              ) : aiRecipes.length === 0 ? (
                <div className="rounded-2xl border border-[#f3e8c8] bg-[#fffbeb] p-10 text-center text-xs text-slate-500">
                  왼쪽 사이드바에서 &apos;임박 재료 자동 추천&apos; 또는
                  &apos;레시피 추천받기&apos;를 선택해 보세요.
                </div>
              ) : null}

              {!aiLoading && aiRecipes.length > 0 && (
                <>
                  {recommendMode && (
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#fef3c7] text-[#92400e] border border-[#fde68a]">
                        {recommendMode === "urgent"
                          ? "🔥 임박 재료 기준 추천"
                          : "🧊 냉장고 보유 재료 기준 추천"}
                      </span>
                      {selectedForAi.length > 0 && (
                        <span className="text-xs text-slate-500">
                          대상 재료: {selectedForAi.join(", ")}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(archiveFilter === "all" || archiveFilter === "manual") &&
                    manualRecipes.map((recipe) => (
                    <div
                      key={recipe.id}
                      className="rounded-2xl border border-[#f3e8c8] bg-white p-5 flex flex-col justify-between shadow-2xs"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#dff6d8] text-[#2b6b29] font-medium">
                            수기 레시피
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 mt-2">
                          {recipe.title}
                        </h3>
                        {recipe.ingredients.length > 0 && (
                          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                            필요 식재료: {recipe.ingredients.join(", ")}
                          </p>
                        )}
                        {recipe.steps.length > 0 && (
                          <ol className="mt-3 space-y-1 text-xs text-slate-600 list-decimal list-inside">
                            {recipe.steps.map((s, idx) => (
                              <li key={idx}>{s}</li>
                            ))}
                          </ol>
                        )}
                      </div>
                      <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={recipe.isShared}
                          onClick={() => void handleShareManualRecipe(recipe.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                            recipe.isShared
                              ? "bg-[#dff6d8] text-[#2b6b29] border-[#bde6b3] cursor-default"
                              : "bg-[#fffbeb] text-slate-800 border-[#fde68a] hover:bg-[#fef3c7]"
                          }`}
                        >
                          {recipe.isShared
                            ? "공유게시판 올림"
                            : "공유 게시판에 올리기"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setManualRecipes((prev) =>
                              prev.filter((r) => r.id !== recipe.id)
                            )
                          }
                          className="px-2 py-1 rounded-lg text-[11px] font-medium border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                  ))}

                  {(archiveFilter === "all" || archiveFilter === "liked") &&
                    aiRecipes.map((recipe) => (
                    <div
                      key={recipe.id}
                      className="rounded-2xl border border-[#f3e8c8] bg-white p-5 flex flex-col justify-between hover:border-[#fde68a] transition-colors shadow-2xs"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#dff6d8] text-[#2b6b29] border border-[#bde6b3]">
                            AI 맞춤 레시피
                          </span>
                          <span className="text-[11px] text-slate-500">
                            예상 조리시간: {recipe.estimatedTime}
                          </span>
                        </div>

                        <h3 className="text-base font-semibold text-slate-900 mt-3">
                          {recipe.title}
                        </h3>

                        <div className="mt-4 space-y-2">
                          <div className="text-[11px] text-slate-500">
                            사용 재료:{" "}
                            <span className="text-slate-800 font-medium">
                              {recipe.usedIngredients.join(", ")}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            부족한 재료:{" "}
                            <span className="text-[#9f2d2d] font-medium">
                              {recipe.missingIngredients.length > 0
                                ? recipe.missingIngredients.join(", ")
                                : "없음"}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100">
                          <p className="text-[11px] font-medium text-slate-700 mb-1.5">
                            단계별 조리 순서
                          </p>
                          <ol className="space-y-1 text-xs text-slate-600 list-decimal list-inside">
                            {recipe.steps.map((step, idx) => (
                              <li key={idx} className="leading-snug">
                                {step}
                              </li>
                            ))}
                          </ol>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => void handleBookmarkAiRecipe(recipe.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            recipe.isBookmarked
                              ? "bg-[#ffbfbf]/40 text-[#9f2d2d] border-[#f5a3a3]"
                              : "bg-white text-slate-600 border-[#f3e8c8] hover:bg-[#fffbeb]"
                          }`}
                        >
                          <span>{recipe.isBookmarked ? "❤️" : "🤍"}</span>
                          <span>
                            {recipe.isBookmarked ? "보관함 저장됨" : "보관함 저장"}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={recipe.isShared}
                          onClick={() => void handleShareAiRecipe(recipe.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            recipe.isShared
                              ? "bg-[#dff6d8] text-[#2b6b29] border-[#bde6b3] cursor-default"
                              : "bg-[#fffbeb] text-slate-800 border-[#fde68a] hover:bg-[#fef3c7]"
                          }`}
                        >
                          {recipe.isShared
                            ? "✓ 공유 게시판에 올림"
                            : "공유 게시판에 올리기"}
                        </button>
                      </div>
                    </div>
                  ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* 3. 보조 화면: 레시피 보관함 (하트로 보관한 레시피 모음) */}
          {activeTab === "archive" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="inline-flex rounded-xl border border-[#f3e8c8] bg-white p-0.5 self-start">
                  <button
                    type="button"
                    onClick={() => setArchiveFilter("all")}
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      archiveFilter === "all"
                        ? "bg-[#fde68a] text-slate-900"
                        : "text-slate-600 hover:bg-[#fffbeb]"
                    }`}
                  >
                    전체
                  </button>
                  <button
                    type="button"
                    onClick={() => setArchiveFilter("manual")}
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      archiveFilter === "manual"
                        ? "bg-[#fde68a] text-slate-900"
                        : "text-slate-600 hover:bg-[#fffbeb]"
                    }`}
                  >
                    수기 레시피
                  </button>
                  <button
                    type="button"
                    onClick={() => setArchiveFilter("liked")}
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      archiveFilter === "liked"
                        ? "bg-[#fde68a] text-slate-900"
                        : "text-slate-600 hover:bg-[#fffbeb]"
                    }`}
                  >
                    찜한 레시피
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      setIsLoginModalOpen(true);
                      return;
                    }
                    setIsManualRecipeModalOpen(true);
                  }}
                  className="h-9 px-4 rounded-xl bg-[#fde68a] hover:bg-[#fcd34d] text-slate-900 text-xs font-semibold transition-colors cursor-pointer shadow-2xs shrink-0 self-start sm:self-auto"
                >
                  + 레시피 수기 등록
                </button>
              </div>

              {(archiveFilter === "all" &&
                bookmarkedCount === 0 &&
                manualRecipes.length === 0) ||
              (archiveFilter === "manual" && manualRecipes.length === 0) ||
              (archiveFilter === "liked" && bookmarkedCount === 0) ? (
                <div className="rounded-2xl border border-[#f3e8c8] bg-[#fffbeb] p-10 text-center text-xs text-slate-500">
                  보관함에 저장된 레시피가 없습니다. 마음에 드는 레시피의
                  하트(🤍)를 눌러 보관해보세요!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(archiveFilter === "all" || archiveFilter === "manual") &&
                    manualRecipes.map((recipe) => (
                    <div
                      key={recipe.id}
                      className="rounded-2xl border border-[#f3e8c8] bg-white p-5 flex flex-col justify-between shadow-2xs"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#dff6d8] text-[#2b6b29] font-medium">
                            수기 레시피
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 mt-2">
                          {recipe.title}
                        </h3>
                        {recipe.ingredients.length > 0 && (
                          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                            필요 식재료: {recipe.ingredients.join(", ")}
                          </p>
                        )}
                        {recipe.steps.length > 0 && (
                          <ol className="mt-3 space-y-1 text-xs text-slate-600 list-decimal list-inside">
                            {recipe.steps.map((s, idx) => (
                              <li key={idx}>{s}</li>
                            ))}
                          </ol>
                        )}
                      </div>
                      <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={recipe.isShared}
                          onClick={() => void handleShareManualRecipe(recipe.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                            recipe.isShared
                              ? "bg-[#dff6d8] text-[#2b6b29] border-[#bde6b3] cursor-default"
                              : "bg-[#fffbeb] text-slate-800 border-[#fde68a] hover:bg-[#fef3c7]"
                          }`}
                        >
                          {recipe.isShared
                            ? "공유게시판 올림"
                            : "공유 게시판에 올리기"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setManualRecipes((prev) =>
                              prev.filter((r) => r.id !== recipe.id)
                            )
                          }
                          className="px-2 py-1 rounded-lg text-[11px] font-medium border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                  ))}

                  {(archiveFilter === "all" || archiveFilter === "liked") &&
                    aiRecipes
                    .filter((r) => r.isBookmarked)
                    .map((recipe) => (
                      <div
                        key={recipe.id}
                        className="rounded-2xl border border-[#f3e8c8] bg-white p-5 flex flex-col justify-between shadow-2xs"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] font-medium">
                              AI 추천 레시피
                            </span>
                            <span className="text-[11px] text-slate-500">
                              ⏱ {recipe.estimatedTime}
                            </span>
                          </div>
                          <h3 className="text-base font-semibold text-slate-900 mt-2">
                            {recipe.title}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                            사용 재료: {recipe.usedIngredients.join(", ")}
                          </p>
                        </div>

                        <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => void handleBookmarkAiRecipe(recipe.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border bg-[#ffbfbf]/40 text-[#9f2d2d] border-[#f5a3a3] cursor-pointer"
                          >
                            <span>❤️</span>
                            <span>저장됨</span>
                          </button>
                          <span className="text-[11px] text-slate-400">
                            보관됨
                          </span>
                        </div>
                      </div>
                    ))}

                  {(archiveFilter === "all" || archiveFilter === "liked") &&
                    sharedRecipes
                    .filter((r) => r.isBookmarked)
                    .map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-[#f3e8c8] bg-white p-5 flex flex-col justify-between shadow-2xs"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-500">
                              by {item.author}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              ⏱ {item.cookTime}
                            </span>
                          </div>

                          <h3 className="text-base font-semibold text-slate-900 mt-2">
                            {item.title}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                            {item.summary}
                          </p>
                        </div>

                        <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => toggleSharedHeart(item.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border bg-[#ffbfbf]/40 text-[#9f2d2d] border-[#f5a3a3] cursor-pointer"
                          >
                            <span>❤️</span>
                            <span>{item.likes}</span>
                          </button>
                          <div className="flex items-center gap-2">
                            {user &&
                              (item.author ===
                                (user.user_metadata?.full_name ?? user.email) ||
                                item.author === user.email) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteSharedRecipe(item.id)
                                  }
                                  className="px-2 py-1 rounded-lg text-[11px] font-medium border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                >
                                  삭제
                                </button>
                              )}
                            <span className="text-[11px] text-slate-400">
                              보관됨
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
              )}
            </div>
          )}

          {/* 4. 보조 화면: 레시피 공유 게시판 */}
          {activeTab === "board" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={boardSearchQuery}
                    onChange={(e) => setBoardSearchQuery(e.target.value)}
                    placeholder="레시피 제목, 재료, 작성자 검색..."
                    className="h-9 w-64 px-3 rounded-xl border border-[#f3e8c8] bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#fde68a]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-xl border border-[#f3e8c8] bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => setBoardFilter("all")}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        boardFilter === "all"
                          ? "bg-[#fde68a] text-slate-900"
                          : "text-slate-600 hover:bg-[#fffbeb]"
                      }`}
                    >
                      전체 게시물
                    </button>
                    <button
                      type="button"
                      onClick={() => setBoardFilter("mine")}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        boardFilter === "mine"
                          ? "bg-[#fde68a] text-slate-900"
                          : "text-slate-600 hover:bg-[#fffbeb]"
                      }`}
                    >
                      내가 올린 게시물
                    </button>
                  </div>

                  <select
                    value={boardSortBy}
                    onChange={(e) =>
                      setBoardSortBy(e.target.value as "latest" | "likes")
                    }
                    className="h-9 px-2.5 rounded-xl border border-[#f3e8c8] bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#fde68a] cursor-pointer"
                    aria-label="게시판 정렬 기준"
                  >
                    <option value="latest">최신순</option>
                    <option value="likes">하트순</option>
                  </select>
                </div>
              </div>

              {filteredBoardRecipes.length === 0 ? (
                <div className="rounded-2xl border border-[#f3e8c8] bg-[#fffbeb] p-10 text-center text-xs text-slate-500">
                  조건에 맞는 공유 레시피가 없습니다.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {filteredBoardRecipes.map((item) => {
                    const isMine =
                      Boolean(user) && item.authorId === user?.id;
                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-[#f3e8c8] bg-white p-5 flex flex-col justify-between shadow-2xs"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-500">
                              by {item.author}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              ⏱ {item.cookTime}
                            </span>
                          </div>

                          <h3 className="text-base font-semibold text-slate-900 mt-2">
                            {item.title}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                            {item.summary}
                          </p>
                        </div>

                        <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => toggleSharedHeart(item.id)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              item.isBookmarked
                                ? "bg-[#ffbfbf]/40 text-[#9f2d2d] border-[#f5a3a3]"
                                : "bg-white text-slate-600 border-[#f3e8c8] hover:bg-[#fffbeb]"
                            }`}
                          >
                            <span>{item.isBookmarked ? "❤️" : "🤍"}</span>
                            <span>{item.likes}</span>
                          </button>
                          <div className="flex items-center gap-1.5">
                            {isMine && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteSharedRecipe(item.id)
                                }
                                className="px-2.5 py-1 rounded-lg text-xs font-medium border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 transition-colors cursor-pointer"
                              >
                                삭제
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleCopyShare(item.id)}
                              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-[#f3e8c8] bg-white hover:bg-[#fffbeb] text-slate-700 transition-colors cursor-pointer"
                            >
                              {copiedId === item.id ? "링크 복사됨!" : "공유"}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* 레시피 수기 등록 모달 UI */}
      {isManualRecipeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#f3e8c8] bg-white shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#f3e8c8] bg-[#fffbeb] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                레시피 수기 등록
              </h2>
              <button
                type="button"
                onClick={() => setIsManualRecipeModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-sm cursor-pointer"
                aria-label="닫기"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveManualRecipe} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  제목
                </label>
                <input
                  type="text"
                  required
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="예: 자취생 초간단 김치볶음밥"
                  className="w-full h-9 px-3 rounded-xl border border-[#f3e8c8] text-sm focus:outline-none focus:ring-2 focus:ring-[#fde68a]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  필요 식재료 (쉼표로 구분)
                </label>
                <input
                  type="text"
                  value={manualIngredients}
                  onChange={(e) => setManualIngredients(e.target.value)}
                  placeholder="예: 김치, 밥 1공기, 대파, 계란"
                  className="w-full h-9 px-3 rounded-xl border border-[#f3e8c8] text-sm focus:outline-none focus:ring-2 focus:ring-[#fde68a]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  단계별 조리 순서 (줄바꿈으로 구분)
                </label>
                <textarea
                  rows={4}
                  value={manualSteps}
                  onChange={(e) => setManualSteps(e.target.value)}
                  placeholder={"1. 대파와 김치를 잘게 썹니다.\n2. 팬에 기름을 두르고 볶다가 밥을 넣습니다."}
                  className="w-full p-3 rounded-xl border border-[#f3e8c8] text-sm focus:outline-none focus:ring-2 focus:ring-[#fde68a]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={manualShareNow}
                  onChange={(e) => setManualShareNow(e.target.checked)}
                  className="rounded border-[#f3e8c8] text-[#fde68a] focus:ring-[#fde68a]"
                />
                <span>공유 게시판에도 함께 올리기</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsManualRecipeModalOpen(false)}
                  className="h-9 px-3.5 rounded-xl border border-[#f3e8c8] bg-white hover:bg-[#fffbeb] text-xs font-medium text-slate-700 cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl bg-[#fde68a] hover:bg-[#fcd34d] text-slate-900 text-xs font-semibold cursor-pointer"
                >
                  저장하기
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 로그인 팝업 모달 UI */}
      {isLoginModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <GoogleLoginCard
            onGoogleLogin={() => {
              signInWithGoogle();
            }}
            onClose={() => setIsLoginModalOpen(false)}
          />
        </div>
      )}

      {/* 식재료 추가 모달 UI */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-ingredient-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#f3e8c8] bg-white shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#f3e8c8] bg-[#fffbeb] flex items-center justify-between">
              <h2
                id="add-ingredient-title"
                className="text-sm font-semibold text-slate-900"
              >
                {editingItem ? "식재료 수정" : "새 식재료 추가"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setIsAddModalOpen(false);
                }}
                className="text-slate-400 hover:text-slate-700 text-sm cursor-pointer"
                aria-label="닫기"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveIngredient} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  식재료명
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="예: 양배추, 닭가슴살"
                  className="w-full h-9 px-3 rounded-xl border border-[#f3e8c8] text-sm focus:outline-none focus:ring-2 focus:ring-[#fde68a]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  남은 수량
                </label>
                <input
                  type="text"
                  value={newQuantity}
                  onChange={(e) => setNewQuantity(e.target.value)}
                  placeholder="예: 반 개, 4알, 150g"
                  className="w-full h-9 px-3 rounded-xl border border-[#f3e8c8] text-sm focus:outline-none focus:ring-2 focus:ring-[#fde68a]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  기타 메모
                </label>
                <input
                  type="text"
                  value={newMemo}
                  onChange={(e) => setNewMemo(e.target.value)}
                  placeholder="예: 손질 완료, 반만 남음"
                  className="w-full h-9 px-3 rounded-xl border border-[#f3e8c8] text-sm focus:outline-none focus:ring-2 focus:ring-[#fde68a]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700">
                    유통기한
                  </label>
                  <button
                    type="button"
                    onClick={() => setNewIsHidden((prev) => !prev)}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                      newIsHidden
                        ? "bg-[#fef3c7] text-[#92400e] border-[#fde68a]"
                        : "bg-white text-slate-500 border-[#f3e8c8] hover:bg-[#fffbeb]"
                    }`}
                  >
                    {newIsHidden ? "미표시 선택됨" : "미표시"}
                  </button>
                </div>
                <input
                  type="date"
                  value={newExpiry}
                  disabled={newIsHidden}
                  onChange={(e) => setNewExpiry(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-[#f3e8c8] text-sm disabled:bg-slate-50 disabled:text-slate-400"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="h-9 px-3.5 rounded-xl border border-[#f3e8c8] bg-white hover:bg-[#fffbeb] text-xs font-medium text-slate-700 cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl bg-[#fde68a] hover:bg-[#fcd34d] text-slate-900 text-xs font-semibold cursor-pointer"
                >
                  추가하기
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

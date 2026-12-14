export type StorageZone = "냉장" | "냉동" | "실온";
export type IngredientCategory =
  | "채소"
  | "육류/수산"
  | "유제품/계란"
  | "양념/소스"
  | "가공/기타";

export interface IngredientItem {
  id: string;
  name: string;
  category: IngredientCategory;
  storage: StorageZone;
  quantity: number;
  unit: string;
  expiryDate: string; // YYYY-MM-DD
  dDay: number; // 음수면 만료, 0이면 D-Day, 양수면 남은 일수
  memo?: string;
  isHidden?: boolean;
}

export interface AiRecipeItem {
  id: string;
  title: string;
  description: string;
  cookTime: string;
  difficulty: "쉬움" | "보통" | "어려움";
  matchRate: number;
  usedIngredients: string[];
  missingIngredients: string[];
  steps: string[];
  likes: number;
  isBookmarked: boolean;
}

export interface SharedRecipeItem {
  id: string;
  title: string;
  author: string;
  cookTime: string;
  likes: number;
  isBookmarked: boolean;
  tags: string[];
  summary: string;
}

export const INITIAL_INGREDIENTS: IngredientItem[] = [
  {
    id: "ing-1",
    name: "대파",
    category: "채소",
    storage: "냉장",
    quantity: 2,
    unit: "대",
    expiryDate: "2026-12-14",
    dDay: 1,
  },
  {
    id: "ing-2",
    name: "두부",
    category: "가공/기타",
    storage: "냉장",
    quantity: 1,
    unit: "모",
    expiryDate: "2026-12-15",
    dDay: 2,
  },
  {
    id: "ing-3",
    name: "우유",
    category: "유제품/계란",
    storage: "냉장",
    quantity: 500,
    unit: "ml",
    expiryDate: "2026-12-16",
    dDay: 3,
  },
  {
    id: "ing-4",
    name: "돼지고기 앞다리살",
    category: "육류/수산",
    storage: "냉장",
    quantity: 400,
    unit: "g",
    expiryDate: "2026-12-17",
    dDay: 4,
  },
  {
    id: "ing-5",
    name: "계란",
    category: "유제품/계란",
    storage: "냉장",
    quantity: 8,
    unit: "알",
    expiryDate: "2026-12-21",
    dDay: 8,
  },
  {
    id: "ing-6",
    name: "양파",
    category: "채소",
    storage: "실온",
    quantity: 3,
    unit: "개",
    expiryDate: "2026-12-25",
    dDay: 12,
  },
  {
    id: "ing-7",
    name: "냉동 새우",
    category: "육류/수산",
    storage: "냉동",
    quantity: 15,
    unit: "마리",
    expiryDate: "2027-02-10",
    dDay: 59,
  },
  {
    id: "ing-8",
    name: "진간장",
    category: "양념/소스",
    storage: "실온",
    quantity: 1,
    unit: "병",
    expiryDate: "2027-06-30",
    dDay: 199,
  },
];

export const MOCK_AI_RECIPES: AiRecipeItem[] = [
  {
    id: "ai-1",
    title: "대파 듬뿍 두부조림",
    description:
      "유통기한이 임박한 대파와 두부를 한 번에 활용할 수 있는 밥도둑 반찬입니다.",
    cookTime: "15분",
    difficulty: "쉬움",
    matchRate: 95,
    usedIngredients: ["대파", "두부", "진간장"],
    missingIngredients: ["고춧가루", "다진 마늘"],
    steps: [
      "두부는 먹기 좋은 크기로 썰어 키친타월로 물기를 제거합니다.",
      "팬에 기름을 두르고 두부를 앞뒤로 노릇하게 굽습니다.",
      "송송 썬 대파와 간장 양념을 넣고 중약불에서 자작하게 조립니다.",
    ],
    likes: 42,
    isBookmarked: false,
  },
  {
    id: "ai-2",
    title: "돼지고기 대파 두루치기",
    description:
      "앞다리살과 대파, 양파를 매콤달콤하게 볶아내는 든든한 한 끼 메인 요리입니다.",
    cookTime: "20분",
    difficulty: "보통",
    matchRate: 88,
    usedIngredients: ["돼지고기 앞다리살", "대파", "양파", "진간장"],
    missingIngredients: ["고추장", "설탕"],
    steps: [
      "돼지고기는 한입 크기로 썰고, 대파와 양파는 큼직하게 썹니다.",
      "양념장을 만들어 고기에 먼저 버무려 10분간 재웁니다.",
      "센 불에서 고기와 채소를 빠르게 볶아 불향을 살립니다.",
    ],
    likes: 67,
    isBookmarked: true,
  },
  {
    id: "ai-3",
    title: "새우 계란 볶음밥",
    description:
      "냉동 새우와 계란, 대파로 10분 만에 완성하는 간단하고 고소한 볶음밥입니다.",
    cookTime: "12분",
    difficulty: "쉬움",
    matchRate: 82,
    usedIngredients: ["냉동 새우", "계란", "대파", "진간장"],
    missingIngredients: ["밥"],
    steps: [
      "팬에 파기름을 낸 뒤 해동한 새우를 넣고 볶습니다.",
      "한쪽에 계란을 풀어 스크램블한 뒤 밥을 넣고 함께 볶습니다.",
      "가장자리에 간장을 둘러 향을 입히고 마무리합니다.",
    ],
    likes: 53,
    isBookmarked: false,
  },
];

export const MOCK_SHARED_RECIPES: SharedRecipeItem[] = [
  {
    id: "sh-1",
    title: "초간단 대파 기름 계란덮밥",
    author: "요리왕이누",
    cookTime: "10분",
    likes: 128,
    isBookmarked: true,
    tags: ["자취요리", "10분완성", "대파활용"],
    summary: "파기름만 잘 내도 전문점 못지않은 풍미가 살아나는 덮밥 레시피",
  },
  {
    id: "sh-2",
    title: "우유로 만드는 부드러운 크림 리조또",
    author: "홈쿡러",
    cookTime: "25분",
    likes: 84,
    isBookmarked: true,
    tags: ["우유활용", "양식", "원팬요리"],
    summary: "생크림 없이 남은 우유와 치즈만으로 꾸덕하게 만드는 리조또",
  },
  {
    id: "sh-3",
    title: "냉동실 파먹기 새우 감바스",
    author: "미식가",
    cookTime: "15분",
    likes: 215,
    isBookmarked: false,
    tags: ["술안주", "냉동새우", "홈파티"],
    summary: "냉동 새우와 마늘, 올리브유만 있으면 뚝딱 완성되는 감바스",
  },
];

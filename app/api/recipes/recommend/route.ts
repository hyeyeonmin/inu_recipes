import { NextResponse } from "next/server";

interface InputIngredient {
  name: string;
  quantity?: string | null;
  dDay?: number;
}

export interface RecommendedRecipe {
  id: string;
  title: string;
  usedIngredients: string[];
  missingIngredients: string[];
  steps: string[];
  estimatedTime: string;
}

function buildFallbackRecipes(
  items: InputIngredient[],
  mode: "urgent" | "all" = "all"
): RecommendedRecipe[] {
  const names = items.map((i) => i.name).filter(Boolean);
  const main = names[0] ?? "냉장고 재료";
  const sub = names[1] ?? "대파";

  if (mode === "urgent") {
    return [
      {
        id: `ai-${Date.now()}-1`,
        title: `[임박 소진] ${main} 듬뿍 초간단 볶음`,
        usedIngredients: names,
        missingIngredients: ["식용유 1큰술", "소금·후추 약간"],
        steps: [
          `유통기한이 임박한 ${main}을(를) 먹기 좋은 크기로 넉넉히 손질합니다.`,
          "달군 팬에 식용유를 두르고 센 불에서 빠르게 볶아 수분을 날려줍니다.",
          "소금과 후추로 간을 맞춰 따뜻할 때 바로 즐깁니다.",
        ],
        estimatedTime: "8분",
      },
      {
        id: `ai-${Date.now()}-2`,
        title: `[임박 소진] ${main} 활용 원팬 덮밥`,
        usedIngredients: names,
        missingIngredients: ["밥 1공기", "간장 1큰술", "참기름 약간"],
        steps: [
          `${main}을(를) 한입 크기로 썰어 준비합니다.`,
          "팬에 간장 1큰술과 함께 3분간 볶아 감칠맛을 냅니다.",
          "따뜻한 밥 위에 올리고 참기름을 둘러 완성합니다.",
        ],
        estimatedTime: "10분",
      },
    ];
  }

  return [
    {
      id: `ai-${Date.now()}-1`,
      title: `${names.slice(0, 3).join(" · ")} 모둠 볶음밥`,
      usedIngredients: names,
      missingIngredients: ["밥 1공기", "간장 1큰술", "식용유 약간"],
      steps: [
        `냉장고 속 ${names.join(", ")}을(를) 고르게 잘게 썰어줍니다.`,
        "달군 팬에 식용유를 두르고 재료를 중불에서 2~3분간 볶아줍니다.",
        "밥과 간장 1큰술을 넣고 센 불에서 고슬고슬하게 볶아 완성합니다.",
      ],
      estimatedTime: "12분",
    },
    {
      id: `ai-${Date.now()}-2`,
      title: `${main}${sub !== "대파" ? `와 ${sub}` : ""} 조화 자취생 샐러드 볼`,
      usedIngredients: names,
      missingIngredients: ["올리브오일 1큰술", "레몬즙 또는 식초 약간"],
      steps: [
        `${names.join(", ")}을(를) 깨끗이 씻어 한입 크기로 손질합니다.`,
        "볼에 손질한 재료들을 보기 좋게 담아줍니다.",
        "올리브오일과 식초를 가볍게 뿌려 상큼하게 마무리합니다.",
      ],
      estimatedTime: "10분",
    },
  ];
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      ingredients?: InputIngredient[];
      mode?: "urgent" | "all";
    };
    const ingredients = Array.isArray(body?.ingredients)
      ? body.ingredients
      : [];
    const mode = body?.mode === "urgent" ? "urgent" : "all";

    if (ingredients.length === 0) {
      return NextResponse.json(
        { error: "최소 1개 이상의 식재료를 선택해주세요." },
        { status: 400 }
      );
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      const modeGuide =
        mode === "urgent"
          ? "유통기한이 임박한 아래 식재료만을 주재료/핵심 재료로 활용해 빠르게 소진할 수 있는 자취생 레시피 2가지를 추천하세요."
          : "냉장고에 보유 중인 아래 전체 식재료를 고르게 조합해 만들 수 있는 자취생 레시피 2가지를 추천하세요.";

      const prompt = `당신은 자취생 맞춤형 요리 AI입니다. ${modeGuide}
대상 식재료: ${ingredients
        .map((i) => `${i.name}${i.quantity ? `(${i.quantity})` : ""}`)
        .join(", ")}

응답 형식(JSON 배열만 출력, 마크다운 코드블록 없이):
[
  {
    "title": "레시피 제목",
    "usedIngredients": ["사용한 보유 재료1", "재료2"],
    "missingIngredients": ["부족한 기본 양념/재료1"],
    "steps": ["1단계 설명", "2단계 설명", "3단계 설명"],
    "estimatedTime": "15분"
  }
]`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );

      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text) as Omit<RecommendedRecipe, "id">[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            return NextResponse.json({
              recipes: parsed.map((r, idx) => ({
                ...r,
                id: `ai-${Date.now()}-${idx}`,
              })),
            });
          }
        }
      }
    }

    return NextResponse.json({ recipes: buildFallbackRecipes(ingredients, mode) });
  } catch (error) {
    console.error("Recipe recommend API error:", error);
    return NextResponse.json(
      { error: "레시피 추천 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

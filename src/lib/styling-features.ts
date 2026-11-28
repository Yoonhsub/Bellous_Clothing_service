export type StylingMode = "anchor" | "refresh" | "purchase" | "reference";

export type StylingFeature = {
  id: StylingMode;
  title: string;
  description: string;
};

export const stylingFeatures = [
  {
    id: "anchor",
    title: "이 옷, 어떻게 입을까?",
    description: "좋아하는 한 벌을 고르면 내 옷장에서 함께 입을 조합을 찾아요.",
  },
  {
    id: "refresh",
    title: "조금만 바꿔볼까?",
    description: "오늘의 코디에서 한두 가지만 바꿔 새로운 분위기를 만들어요.",
  },
  {
    id: "purchase",
    title: "사기 전에 맞춰볼까?",
    description: "눈여겨본 새 옷이 이미 가진 옷들과 잘 어울릴지 살펴봐요.",
  },
  {
    id: "reference",
    title: "이 느낌, 내 옷으로?",
    description: "마음에 드는 스타일을 참고해 내 옷으로 비슷한 느낌을 찾아요.",
  },
] as const satisfies readonly StylingFeature[];

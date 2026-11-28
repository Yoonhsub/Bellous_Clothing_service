export const CATEGORIES = [
  { value: "top", label: "상의" }, { value: "bottom", label: "하의" },
  { value: "outerwear", label: "아우터" }, { value: "onepiece", label: "원피스·세트" },
  { value: "shoes", label: "신발" }, { value: "bag", label: "가방" },
  { value: "accessory", label: "액세서리" },
] as const;
export const COLORS = [
  { value: "black", label: "검정" }, { value: "white", label: "흰색" },
  { value: "gray", label: "회색" }, { value: "beige", label: "베이지" },
  { value: "brown", label: "갈색" }, { value: "red", label: "빨강" },
  { value: "orange", label: "주황" }, { value: "yellow", label: "노랑" },
  { value: "green", label: "초록" }, { value: "blue", label: "파랑" },
  { value: "purple", label: "보라" }, { value: "pink", label: "분홍" },
  { value: "multicolor", label: "여러 색" },
] as const;
export const SEASONS = [
  { value: "spring", label: "봄" }, { value: "summer", label: "여름" },
  { value: "autumn", label: "가을" }, { value: "winter", label: "겨울" },
  { value: "all", label: "사계절" },
] as const;
export const STYLES = [
  { value: "casual", label: "캐주얼" }, { value: "minimal", label: "미니멀" },
  { value: "classic", label: "클래식" }, { value: "street", label: "스트리트" },
  { value: "sporty", label: "스포티" }, { value: "formal", label: "포멀" },
  { value: "other", label: "기타" },
] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";
export const WARDROBE_BUCKET = "wardrobe";
export const PAGE_SIZE = 24;

export function optionLabel(options: readonly { value: string; label: string }[], value: string) {
  return options.find(option => option.value === value)?.label ?? value;
}

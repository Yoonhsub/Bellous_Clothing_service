import { readText } from "@/lib/auth/validation";
import { CATEGORIES, COLORS, SEASONS, STYLES, IMAGE_ACCEPT, MAX_IMAGE_BYTES } from "./options";
import type { WardrobeState } from "./types";

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function validateWardrobeFields(form: FormData) {
  const values = {
    name: readText(form, "name").trim(), category: readText(form, "category"),
    color: readText(form, "color"), season: readText(form, "season"),
    style: readText(form, "style"), notes: readText(form, "notes").trim(),
  };
  const fieldErrors: NonNullable<WardrobeState["fieldErrors"]> = {};
  if (!values.name || [...values.name].length > 80) fieldErrors.name = "이름을 1~80자로 입력해 주세요.";
  if ([...values.notes].length > 500) fieldErrors.notes = "메모는 500자 이내로 입력해 주세요.";
  const choices = { category: CATEGORIES, color: COLORS, season: SEASONS, style: STYLES };
  for (const key of ["category", "color", "season", "style"] as const) {
    if (!choices[key].some(option => option.value === values[key])) fieldErrors[key] = "목록에서 하나를 선택해 주세요.";
  }
  return { values, fieldErrors, valid: Object.keys(fieldErrors).length === 0 };
}

export function validateImageFile(file: File): string | null {
  if (!IMAGE_ACCEPT.split(",").includes(file.type)) return "JPG, PNG, WebP 사진을 선택해 주세요.";
  if (file.size === 0) return "내용이 없는 사진이에요. 다른 사진을 선택해 주세요.";
  if (file.size > MAX_IMAGE_BYTES) return "사진은 5MB 이하로 선택해 주세요.";
  return null;
}

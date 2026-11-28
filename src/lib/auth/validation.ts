import type { AuthState } from "./types";

export function readText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export function validateCredentials(formData: FormData, mode: "login" | "signup") {
  const email = readText(formData, "email").trim().toLowerCase();
  const password = readText(formData, "password");
  const displayName = readText(formData, "displayName").trim();
  const fieldErrors: NonNullable<AuthState["fieldErrors"]> = {};

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.email = "올바른 이메일 주소를 입력해 주세요.";
  }
  if (!password) fieldErrors.password = "비밀번호를 입력해 주세요.";

  if (mode === "signup") {
    if (password.length < 8) fieldErrors.password = "비밀번호는 8자 이상 입력해 주세요.";
    if (new TextEncoder().encode(password).length > 72) {
      fieldErrors.password = "비밀번호가 너무 깁니다. 조금 짧게 입력해 주세요.";
    }
    if (password !== readText(formData, "confirmPassword")) {
      fieldErrors.confirmPassword = "비밀번호가 일치하지 않습니다.";
    }
    if (!displayName || [...displayName].length > 50) {
      fieldErrors.displayName = "닉네임을 1~50자로 입력해 주세요.";
    }
  } else if (password.length > 1024) {
    fieldErrors.password = "비밀번호를 다시 확인해 주세요.";
  }

  return { email, password, displayName, fieldErrors, valid: Object.keys(fieldErrors).length === 0 };
}

export function authErrorMessage(code?: string): string {
  switch (code) {
    case "invalid_credentials":
      return "이메일 또는 비밀번호를 확인해 주세요.";
    case "email_not_confirmed":
      return "이메일로 받은 인증 링크를 먼저 열어 주세요.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
    case "over_email_send_daily_limit":
      return "요청이 많아요. 잠시 후 다시 시도해 주세요.";
    case "weak_password":
      return "더 안전한 다른 비밀번호를 사용해 주세요.";
    case "signup_disabled":
      return "지금은 새 계정을 만들 수 없습니다. 잠시 후 다시 시도해 주세요.";
    default:
      return "요청을 완료하지 못했어요. 잠시 후 다시 시도해 주세요.";
  }
}

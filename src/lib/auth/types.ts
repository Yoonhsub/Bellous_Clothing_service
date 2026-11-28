export type AuthState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<"email" | "password" | "confirmPassword" | "displayName", string>>;
  values?: { email?: string; displayName?: string };
};

export type ProfileState = {
  status: "idle" | "error" | "success";
  message?: string;
  displayName?: string;
};

"use client";

import { useActionState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateProfile } from "@/app/account/actions";
import type { ProfileState } from "@/lib/auth/types";
import styles from "./auth.module.css";

const initialState: ProfileState = { status: "idle" };

export function ProfileForm({ displayName }: { displayName: string }) {
  const [state, formAction, pending] = useActionState(updateProfile, initialState);

  return (
    <form action={formAction} noValidate aria-busy={pending} className={styles.form}>
      <fieldset disabled={pending} className={styles.fieldset}>
        <legend className={styles.srOnly}>프로필 수정</legend>
        <div className={styles.field}>
          <label htmlFor="profile-display-name">닉네임</label>
          <input
            id="profile-display-name"
            name="displayName"
            autoComplete="nickname"
            defaultValue={state.displayName ?? displayName}
            maxLength={50}
            required
            aria-describedby="profile-name-hint"
          />
          <p id="profile-name-hint" className={styles.hint}>Bellous에서 사용할 이름이에요. 1~50자로 입력해 주세요.</p>
        </div>
        {state.message && (
          <p className={state.status === "error" ? styles.errorMessage : styles.successMessage} role={state.status === "error" ? "alert" : "status"}>
            {state.message}
          </p>
        )}
        <button type="submit" className={styles.primaryButton} disabled={pending}>{pending ? "저장 중…" : "프로필 저장"}</button>
      </fieldset>
    </form>
  );
}

export function RetryProfileButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button type="button" className={styles.secondaryButton} disabled={pending} onClick={() => startTransition(() => router.refresh())}>
      {pending ? "불러오는 중…" : "다시 불러오기"}
    </button>
  );
}

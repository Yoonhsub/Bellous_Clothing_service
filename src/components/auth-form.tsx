"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { login, signup } from "@/app/(auth)/actions";
import type { AuthState } from "@/lib/auth/types";
import styles from "./auth.module.css";

const initialState: AuthState = { status: "idle" };

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const [state, formAction, pending] = useActionState(isSignup ? signup : login, initialState);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const errors = state.fieldErrors;

  if (isSignup && state.status === "success") {
    return (
      <section className={styles.confirmation} aria-live="polite">
        <span className={styles.confirmationMark} aria-hidden="true">✓</span>
        <h2>이메일을 확인해 주세요</h2>
        <p>{state.message ?? "가입 안내 메일을 확인해 주세요. 이미 가입한 이메일이라면 로그인할 수 있어요."}</p>
        <p className={styles.hint}>가입을 진행한 같은 브라우저에서 이메일의 확인 링크를 열어 주세요.</p>
        <Link href="/login" className={styles.primaryLink}>로그인으로 이동</Link>
      </section>
    );
  }

  return (
    <>
      <h2 className={styles.formTitle}>{isSignup ? "이메일로 시작하기" : "이메일로 로그인"}</h2>
      <form action={formAction} noValidate aria-busy={pending} className={styles.form}>
        <fieldset disabled={pending} className={styles.fieldset}>
          <legend className={styles.srOnly}>{isSignup ? "회원가입 정보" : "로그인 정보"}</legend>
          {isSignup && (
            <div className={styles.field}>
              <label htmlFor="signup-display-name">닉네임</label>
              <input
                id="signup-display-name"
                name="displayName"
                autoComplete="nickname"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                maxLength={50}
                required
                aria-invalid={Boolean(errors?.displayName)}
                aria-describedby={errors?.displayName ? "display-name-error" : undefined}
              />
              {errors?.displayName && <p id="display-name-error" className={styles.fieldError}>{errors.displayName}</p>}
            </div>
          )}
          <div className={styles.field}>
            <label htmlFor={`${mode}-email`}>이메일</label>
            <input
              id={`${mode}-email`}
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              inputMode="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={254}
              required
              aria-invalid={Boolean(errors?.email)}
              aria-describedby={errors?.email ? "email-error" : undefined}
            />
            {errors?.email && <p id="email-error" className={styles.fieldError}>{errors.email}</p>}
          </div>
          <div className={styles.field}>
            <label htmlFor={`${mode}-password`}>비밀번호</label>
            <input
              id={`${mode}-password`}
              name="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              minLength={isSignup ? 8 : undefined}
              maxLength={isSignup ? 72 : undefined}
              required
              aria-invalid={Boolean(errors?.password)}
              aria-describedby={[isSignup ? "password-hint" : "", errors?.password ? "password-error" : ""].filter(Boolean).join(" ") || undefined}
            />
            {isSignup && <p id="password-hint" className={styles.hint}>8자 이상 입력해 주세요.</p>}
            {errors?.password && <p id="password-error" className={styles.fieldError}>{errors.password}</p>}
          </div>
          {isSignup && (
            <div className={styles.field}>
              <label htmlFor="signup-password-confirm">비밀번호 확인</label>
              <input
                id="signup-password-confirm"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                maxLength={72}
                required
                aria-invalid={Boolean(errors?.confirmPassword)}
                aria-describedby={errors?.confirmPassword ? "confirm-password-error" : undefined}
              />
              {errors?.confirmPassword && <p id="confirm-password-error" className={styles.fieldError}>{errors.confirmPassword}</p>}
            </div>
          )}
          {state.status === "error" && state.message && <p className={styles.errorMessage} role="alert">{state.message}</p>}
          <button className={styles.primaryButton} type="submit" disabled={pending}>
            {pending ? (isSignup ? "가입 중…" : "로그인 중…") : (isSignup ? "회원가입" : "로그인")}
          </button>
        </fieldset>
      </form>
      <p className={styles.switchLink}>
        {isSignup ? "이미 계정이 있나요? " : "Bellous가 처음인가요? "}
        <Link href={isSignup ? "/login" : "/signup"}>{isSignup ? "로그인" : "회원가입"}</Link>
      </p>
    </>
  );
}

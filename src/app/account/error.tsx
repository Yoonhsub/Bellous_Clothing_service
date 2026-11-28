"use client";

import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { LogoutButton } from "@/components/logout-button";
import styles from "@/components/auth.module.css";

export default function AccountError({ reset }: { reset: () => void }) {
  return (
    <AuthShell title="잠시 연결이 어려워요." description="계정 화면을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.">
      <div className={styles.errorActions}>
        <button type="button" className={styles.secondaryButton} onClick={reset}>다시 시도</button>
        <LogoutButton />
        <Link href="/" className={styles.textLink}>홈으로 이동</Link>
      </div>
    </AuthShell>
  );
}

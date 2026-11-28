"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import styles from "@/components/wardrobe.module.css";

export default function WardrobeError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <section className={styles.errorPage}><p className={styles.eyebrow}>MY WARDROBE</p><h1>옷장을 불러오지 못했어요</h1><p>잠시 연결이 원활하지 않을 수 있어요. 다시 불러오거나 내 계정에서 로그인 상태를 확인해 주세요.</p><div className={styles.actions}><button type="button" className={styles.primaryButton} disabled={pending} onClick={() => startTransition(() => { router.refresh(); reset(); })}>{pending ? "불러오는 중…" : "다시 불러오기"}</button><Link href="/account" className={styles.secondaryLink}>내 계정</Link></div></section>;
}

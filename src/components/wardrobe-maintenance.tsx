"use client";

import { useActionState } from "react";
import { retryWardrobeCleanup } from "@/app/wardrobe/actions";
import type { WardrobeState } from "@/lib/wardrobe/types";
import styles from "./wardrobe.module.css";

const initialState: WardrobeState = { status: "idle" };

export function WardrobeMaintenance({ pendingImages, cleanupImages }: { pendingImages: number; cleanupImages: number }) {
  const [state, action, pending] = useActionState(retryWardrobeCleanup, initialState);
  if (!pendingImages && !cleanupImages && !state.message) return null;
  return <aside className={styles.maintenance} aria-label="사진 저장 안내">
    {cleanupImages > 0 && <form action={action} className={styles.notice} aria-busy={pending}><p>정리를 마치지 못한 사진이 {cleanupImages}장 있어요. 다시 시도해 주세요.</p><button className={styles.secondaryButton} type="submit" disabled={pending}>{pending ? "정리 중…" : "사진 정리 다시 시도"}</button></form>}
    {pendingImages > 0 && <p className={styles.notice}>완료되지 않은 사진 업로드가 있어요. 해당 옷에서 등록을 이어가거나 사진을 다시 선택해 주세요.</p>}
    {state.message && <p role={state.status === "error" ? "alert" : "status"} className={state.status === "error" ? styles.errorMessage : styles.successMessage}>{state.message}</p>}
  </aside>;
}

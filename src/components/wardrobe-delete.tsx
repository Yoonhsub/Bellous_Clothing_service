"use client";

import { useActionState, useState } from "react";
import { deleteWardrobeItem } from "@/app/wardrobe/actions";
import type { WardrobeState } from "@/lib/wardrobe/types";
import styles from "./wardrobe.module.css";

const initialState: WardrobeState = { status: "idle" };

export function WardrobeDelete({ id, name, deleting }: { id: string; name: string; deleting: boolean }) {
  const [confirmed, setConfirmed] = useState(deleting);
  const [state, action, pending] = useActionState(deleteWardrobeItem, initialState);
  return <section className={styles.deleteSection} aria-label="옷 삭제">
    {!confirmed ? <button type="button" className={styles.textButton} onClick={() => setConfirmed(true)}>이 옷 삭제하기</button> : <div className={styles.deletePanel}>
      <h2>{deleting ? "삭제를 마무리해 주세요" : "이 옷을 삭제할까요?"}</h2>
      <p>{deleting ? "사진과 옷 정보를 정리하는 도중 작업이 멈췄어요. 다시 시도하면 남은 삭제를 이어갑니다." : `‘${name}’의 사진과 등록 정보가 함께 삭제됩니다. 삭제한 옷은 되돌릴 수 없어요.`}</p>
      <form action={action} aria-busy={pending}><input type="hidden" name="id" value={id} /><div className={styles.actions}><button type="submit" className={styles.dangerButton} disabled={pending}>{pending ? "삭제 중…" : deleting ? "삭제 다시 시도" : "사진과 함께 삭제"}</button>{!deleting && <button type="button" className={styles.secondaryButton} disabled={pending} onClick={() => setConfirmed(false)}>취소</button>}</div></form>
    </div>}
    {state.message && <p role={state.status === "error" ? "alert" : "status"} className={state.status === "error" ? styles.errorMessage : styles.successMessage}>{state.message}</p>}
  </section>;
}

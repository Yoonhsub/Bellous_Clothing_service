import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { WardrobeForm } from "@/components/wardrobe-form";
import styles from "@/components/wardrobe.module.css";

export const metadata: Metadata = { title: "옷 등록 | Bellous" };

export default function NewWardrobeItemPage() {
  return <div className={styles.formWrap}><nav className={styles.breadcrumbs} aria-label="현재 위치"><Link href="/wardrobe">내 옷장</Link><span aria-hidden="true">/</span><span>옷 등록</span></nav><div className={styles.formIntro}><p className={styles.eyebrow}>ONE PIECE AT A TIME</p><h1 className={styles.heading}>내 옷 한 벌 더하기</h1><p className={styles.lead}>사진 한 장과 옷의 특징을 남겨 주세요.<br />등록한 정보는 언제든 수정할 수 있어요.</p></div><WardrobeForm id={randomUUID()} /></div>;
}

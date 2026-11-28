import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { WardrobeForm } from "@/components/wardrobe-form";
import { getWardrobeItem } from "@/lib/wardrobe/queries";
import styles from "@/components/wardrobe.module.css";

export const metadata: Metadata = { title: "옷 정보 수정 | Bellous" };

export default async function EditWardrobeItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = await getWardrobeItem(id);
  if (!item) notFound();
  if (item.deleting) redirect(`/wardrobe/${id}`);
  return <div className={styles.formWrap}><nav className={styles.breadcrumbs} aria-label="현재 위치"><Link href="/wardrobe">내 옷장</Link><span aria-hidden="true">/</span><Link href={`/wardrobe/${id}`}>옷 상세</Link><span aria-hidden="true">/</span><span>수정</span></nav><div className={styles.formIntro}><p className={styles.eyebrow}>MY WARDROBE</p><h1 className={styles.heading}>{item.image_id ? "옷 정보 다듬기" : "사진 등록 이어하기"}</h1><p className={styles.lead}>사진이나 옷의 특징을 바꾸고 저장해 주세요.</p></div><WardrobeForm id={id} item={item} /></div>;
}

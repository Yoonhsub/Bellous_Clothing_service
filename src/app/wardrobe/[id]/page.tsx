import Link from "next/link";
import { notFound } from "next/navigation";
import { WardrobeImage } from "@/components/wardrobe-image";
import { WardrobeDelete } from "@/components/wardrobe-delete";
import { CATEGORIES, COLORS, SEASONS, STYLES } from "@/lib/wardrobe/options";
import { getWardrobeItem } from "@/lib/wardrobe/queries";
import styles from "@/components/wardrobe.module.css";

const labelFor = (options: readonly { value: string; label: string }[], value: string) => options.find(option => option.value === value)?.label ?? value;

export default async function WardrobeItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const [item, query] = await Promise.all([getWardrobeItem(id), searchParams]);
  if (!item) notFound();
  return <>
    <nav className={styles.breadcrumbs} aria-label="현재 위치"><Link href="/wardrobe">내 옷장</Link><span aria-hidden="true">/</span><span>옷 상세</span></nav>
    <div className={styles.detail}>
      <div className={styles.detailImage}><WardrobeImage id={item.id} imageId={item.deleting ? null : item.image_id} name={item.name} emptyMessage={item.deleting ? "사진을 정리하고 있어요" : undefined} retry /></div>
      <div className={styles.detailInfo}>
        <div><p className={styles.eyebrow}>{labelFor(CATEGORIES, item.category)}</p><h1 className={styles.heading}>{item.name}</h1></div>
        {query.notice === "saved" && <p className={styles.successMessage} role="status">옷을 저장했어요.</p>}
        {query.notice === "cleanup" && <p className={styles.notice} role="status">옷은 저장했어요. 이전 사진 정리는 내 옷장에서 다시 시도할 수 있어요.</p>}
        {!item.deleting && !item.image_id && <p className={styles.notice}>사진 등록이 아직 끝나지 않았어요. 사진을 선택해 등록을 마무리해 주세요.</p>}
        <dl className={styles.attributes}><div><dt>종류</dt><dd>{labelFor(CATEGORIES, item.category)}</dd></div><div><dt>주색</dt><dd>{labelFor(COLORS, item.color)}</dd></div><div><dt>계절</dt><dd>{labelFor(SEASONS, item.season)}</dd></div><div><dt>스타일</dt><dd>{labelFor(STYLES, item.style)}</dd></div></dl>
        {item.notes && <section className={styles.notes}><h2>나의 메모</h2><p>{item.notes}</p></section>}
        {!item.deleting && <Link className={styles.primaryLink} href={`/wardrobe/${id}/edit`}>{item.image_id ? "사진 · 옷 정보 수정" : "사진 등록 이어하기"}</Link>}
        <WardrobeDelete id={item.id} name={item.name} deleting={item.deleting} />
      </div>
    </div>
  </>;
}

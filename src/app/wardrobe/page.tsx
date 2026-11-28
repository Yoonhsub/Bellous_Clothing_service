import Link from "next/link";
import { WardrobeHanger, WardrobeImage } from "@/components/wardrobe-image";
import { WardrobeMaintenance } from "@/components/wardrobe-maintenance";
import { CATEGORIES, COLORS, SEASONS, STYLES } from "@/lib/wardrobe/options";
import { getWardrobeItems, getWardrobeMaintenance } from "@/lib/wardrobe/queries";
import styles from "@/components/wardrobe.module.css";

const filterFields = [
  { name: "category", label: "종류", options: CATEGORIES },
  { name: "color", label: "색상", options: COLORS },
  { name: "season", label: "계절", options: SEASONS },
  { name: "style", label: "스타일", options: STYLES },
] as const;
const labelFor = (options: readonly { value: string; label: string }[], value: string) => options.find(option => option.value === value)?.label ?? value;

export default async function WardrobePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const filters = Object.fromEntries(filterFields.map(field => {
    const raw = query[field.name];
    return [field.name, typeof raw === "string" && field.options.some(option => option.value === raw) ? raw : ""];
  })) as Record<"category" | "color" | "season" | "style", string>;
  const rawPage = typeof query.page === "string" ? Number(query.page) : 1;
  const requestedPage = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const [result, maintenance] = await Promise.all([getWardrobeItems({ ...filters, page: requestedPage }), getWardrobeMaintenance()]);
  const pageCount = Math.max(1, Math.ceil(result.total / result.pageSize));
  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    filterFields.forEach(field => { if (filters[field.name]) params.set(field.name, filters[field.name]); });
    params.set("page", String(page));
    return `/wardrobe?${params}`;
  };

  return <>
    <section className={styles.pageIntro} aria-labelledby="wardrobe-heading"><div><p className={styles.eyebrow}>MY WARDROBE</p><h1 className={styles.heading} id="wardrobe-heading">내 옷장</h1><p className={styles.lead}>좋아하는 옷부터 한 벌씩, 나다운 옷장을 만들어 보세요.</p></div><div className={styles.introAction}><Link href="/wardrobe/new" className={styles.primaryLink}><span aria-hidden="true">＋</span> 옷 등록하기</Link></div></section>
    <WardrobeMaintenance {...maintenance} />
    {query.notice === "deleted" && <p className={styles.successMessage} role="status">옷과 사진을 삭제했어요.</p>}
    <form key={JSON.stringify(filters)} action="/wardrobe" method="get" className={styles.filters} aria-label="옷장 필터">
      {filterFields.map(field => <div key={field.name} className={styles.field}><label htmlFor={`filter-${field.name}`}>{field.label}</label><select id={`filter-${field.name}`} name={field.name} defaultValue={filters[field.name]}><option value="">전체</option>{field.options.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}</select></div>)}
      <div className={styles.filterActions}><Link href="/wardrobe" className={styles.resetLink}>초기화</Link><button type="submit" className={styles.secondaryButton}>필터 적용</button></div>
    </form>
    <div className={styles.resultsLine}><p>{result.hasFilters ? "검색 결과" : "나의 옷"} <strong>{result.total}</strong>개</p><p>최근 등록순</p></div>
    {result.items.length > 0 ? <ul className={styles.grid}>{result.items.map(item => <li key={item.id}><article className={styles.itemCard}><Link href={`/wardrobe/${item.id}`} className={styles.cardLink}><div className={styles.cardImage}><WardrobeImage id={item.id} imageId={item.deleting ? null : item.image_id} name={item.name} emptyMessage={item.deleting ? "사진을 정리하고 있어요" : undefined} />{(item.deleting || !item.image_id) && <span className={styles.badge}>{item.deleting ? "삭제 확인 필요" : "등록 이어하기"}</span>}</div><div className={styles.cardBody}><p className={styles.cardCategory}>{labelFor(CATEGORIES, item.category)}</p><h2 className={styles.cardName}>{item.name}</h2><ul className={styles.cardTags}><li>{labelFor(COLORS, item.color)}</li><li>{labelFor(SEASONS, item.season)}</li><li>{labelFor(STYLES, item.style)}</li></ul></div></Link></article></li>)}</ul> : <section className={styles.empty}><WardrobeHanger /><h2>{result.hasFilters ? "조건에 맞는 옷이 아직 없어요" : requestedPage > 1 ? "이 페이지에는 옷이 없어요" : "첫 번째 옷을 기다리고 있어요"}</h2><p>{result.hasFilters ? "필터를 바꾸거나 전체 옷장을 확인해 보세요." : requestedPage > 1 ? "첫 페이지로 돌아가 등록한 옷을 확인해 보세요." : "자주 입는 옷 5~8개부터 시작해 보세요. 한 벌만 등록해도 괜찮고, 원하는 만큼 추가할 수 있어요."}</p>{result.hasFilters || requestedPage > 1 ? <Link href="/wardrobe" className={styles.secondaryLink}>전체 옷장 보기</Link> : <Link href="/wardrobe/new" className={styles.primaryLink}>첫 옷 등록하기</Link>}</section>}
    {pageCount > 1 && <nav className={styles.pagination} aria-label="옷장 페이지">{result.page > 1 && <Link href={pageHref(result.page - 1)} rel="prev">← 이전</Link>}<span aria-current="page">{result.page} / {pageCount}</span>{result.page < pageCount && <Link href={pageHref(result.page + 1)} rel="next">다음 →</Link>}</nav>}
  </>;
}

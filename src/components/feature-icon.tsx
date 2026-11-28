import type { StylingMode } from "@/lib/styling-features";

const paths: Record<StylingMode, string> = {
  anchor: "M9 6a3 3 0 1 1 5 2.2L12 10v2L3 18v2h18v-2l-9-6",
  refresh: "M20 7v5h-5M4 17v-5h5M20 12a8 8 0 0 0-14-5M4 12a8 8 0 0 0 14 5",
  purchase: "M5 7h14l1 14H4L5 7ZM9 7V5a3 3 0 0 1 6 0v2M9 14l2 2 4-4",
  reference: "M4 4h16v16H4V4ZM4 16l5-5 4 4 3-3 4 4M14 8h.01",
};

export function FeatureIcon({ kind }: { kind: StylingMode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={paths[kind]} />
    </svg>
  );
}

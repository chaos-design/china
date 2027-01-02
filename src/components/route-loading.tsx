import { useEffect } from "react";

import { LOADING_TITLE, setDocumentTitle } from "../lib/page-title";

export function RouteLoading() {
  // 懒加载占位期间把标签标题读作「加载中」，而不是让它停在切路由前或 404 的标题上；
  // chunk 落地后由路由内的 AssertRouteTitle 恢复该页真实标题（见 routes.tsx）。
  useEffect(() => {
    setDocumentTitle(LOADING_TITLE);
  }, []);

  return (
    <div
      aria-label="页面加载中"
      aria-live="polite"
      className="flex min-h-full w-full items-center justify-center px-6 py-20 text-center"
      role="status"
    >
      <div className="soft-card flex flex-col items-center gap-4 px-8 py-7">
        <span className="h-9 w-9 animate-spin rounded-full border-2 border-border border-t-vermillion" />
        <div className="flex flex-col gap-1">
          <span className="font-display text-xl font-bold text-ink">正在铺展卷轴</span>
          <span className="font-mono-tech text-muted-foreground text-xs uppercase tracking-[0.24em]">
            Loading
          </span>
        </div>
      </div>
    </div>
  );
}

export function RouteLoading() {
  return (
    <div
      aria-label="页面加载中"
      aria-live="polite"
      className="flex min-h-full w-full items-center justify-center px-6 py-20 text-center"
      role="status"
    >
      <div className="soft-card flex w-full max-w-4xl flex-col items-center gap-5 px-6 py-7 sm:px-10">
        {/* 青绿山水横卷：画芯铺开一次，朱砂光带扫过表示仍在加载。 */}
        <div
          aria-hidden="true"
          className="route-landscape relative h-28 w-full overflow-hidden rounded-sm border border-ink/25 bg-cover bg-center shadow-[0_18px_40px_hsl(var(--ink)/0.2),inset_0_0_60px_hsl(var(--ochre)/0.28)] sm:h-44"
          data-testid="route-loading-landscape"
          style={{ backgroundImage: 'url("/loading-qianli-jiangshan.jpg")' }}
        >
          <div className="absolute inset-0 bg-[linear-gradient(180deg,hsl(var(--ink)/0.08),transparent_28%,transparent_72%,hsl(var(--ink)/0.12))]" />
          <span className="route-landscape-sweep absolute inset-y-0 -left-1/3 w-1/3 bg-[linear-gradient(90deg,transparent,hsl(var(--vermillion)/0.42),transparent)]" />
          <span className="route-landscape-roll route-landscape-roll--left absolute inset-y-0 left-0 w-3 rounded-full bg-[linear-gradient(90deg,hsl(var(--scroll-wood)/0.9),hsl(var(--scroll-bronze)/0.6),hsl(var(--scroll-wood)))]" />
          <span className="route-landscape-roll route-landscape-roll--right absolute inset-y-0 right-0 w-3 rounded-full bg-[linear-gradient(270deg,hsl(var(--scroll-wood)/0.9),hsl(var(--scroll-bronze)/0.6),hsl(var(--scroll-wood)))]" />
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-brush text-xl text-ink">正在铺展卷轴</span>
          <span className="font-kai text-muted-foreground text-xs">墨迹未干，请稍候片刻</span>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { cn } from "../../../lib/utils";
import { CHRONICLE_PERIODS } from "./registry";

interface FullmapLightboxProps {
  /** 当前显示的全图在 CHRONICLE_PERIODS 中的位置。 */
  index: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

/**
 * 全疆域图灯箱：右栏朝代旁「打开大图」触发。按朝代期序翻看各朝历史地图
 * 全图（谭其骧口径的示意范围，非实测边界）；图片 2000px 长边压缩版，
 * 仅在灯箱打开时按需加载。Esc / 点背景 / 右上关闭按钮关闭。
 */
export function FullmapLightbox({ index, onPrev, onNext, onClose }: FullmapLightboxProps) {
  const periods = CHRONICLE_PERIODS;
  const period = periods[Math.min(index, periods.length - 1)];
  const label = period.display ?? period.name;
  const closeRef = useRef<HTMLButtonElement>(null);
  const src = `/territory-chronicle/${period.id}.jpg`;
  // 以已加载的 src 判定状态：翻朝换图自动回到加载态，无需额外 effect 重置。
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const loaded = loadedSrc === src;

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="tch-fullmap-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${label}全疆域图`}
      onClick={(event) => {
        // 点遮罩空白处关闭；点图框内（图片 / 翻页 / 关闭按钮）不关闭。
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div className="tch-fullmap-frame">
        <header className="tch-fullmap-head">
          <strong>{label}</strong>
          <span className="tch-fullmap-count">
            {index + 1} / {periods.length} · 全疆域图
          </span>
          <button
            ref={closeRef}
            type="button"
            className="tch-fullmap-close"
            aria-label="关闭全图"
            onClick={onClose}
          >
            ×
          </button>
        </header>
        <div className="tch-fullmap-stage">
          {!loaded ? (
            <div className="tch-fullmap-loading" role="status" aria-live="polite">
              <span className="tch-fullmap-spinner" aria-hidden="true" />
              正在加载{label}全疆域图…
            </div>
          ) : null}
          <img
            className={cn("tch-fullmap-img", !loaded && "is-loading")}
            src={src}
            alt={`${label}全疆域图（示意）`}
            onLoad={() => setLoadedSrc(src)}
            onError={() => setLoadedSrc(src)}
          />
        </div>
        <footer className="tch-fullmap-foot">
          <button
            type="button"
            className="tch-fullmap-nav"
            aria-label="上一朝"
            onClick={onPrev}
            disabled={index === 0}
          >
            ← 上一朝
          </button>
          <p className="tch-fullmap-note">
            边界为谭其骧《中国历史地图集》口径的示意范围，非实测边界。
          </p>
          <button
            type="button"
            className="tch-fullmap-nav"
            aria-label="下一朝"
            onClick={onNext}
            disabled={index === periods.length - 1}
          >
            下一朝 →
          </button>
        </footer>
      </div>
    </div>
  );
}

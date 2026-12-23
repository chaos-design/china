import { cn } from "../../../lib/utils";

/**
 * 阶段轨道：竖向时间线，一个阶段一个节点。
 *
 * 用于三处叙事：起义进程（起事 → 扩散 → 整军 → 建号 → 转折 → 败亡）、
 * 战争推进（逐月 / 逐年节点）、朝代更替（民变 → 成军 → 立政 → 代立）。
 * 当前阶段高亮，未来阶段降透明度，已过阶段保留时间与结果，便于对照。
 */
export interface StageItem {
  id: string;
  /** 时间标签（如「前 209 年七月」）。 */
  dateLabel: string;
  /** 阶段名（起事 / 整军 / 建号…）。 */
  phaseLabel: string;
  /** 行为主体。 */
  actor: string;
  /** 该阶段的事件与结果。 */
  note: string;
  /** 阶段色（由 phase 映射而来）。 */
  color: string;
  /** 史载兵力 / 规模（可缺省）。 */
  strength?: string;
  /** 来源（可缺省）。 */
  source?: string;
  /** 当前月所处阶段。 */
  current?: boolean;
  /** 尚未发生。 */
  future?: boolean;
}

interface StageTrackProps {
  /** 无障碍名称（如「陈胜吴广起义进程」）。 */
  label: string;
  items: readonly StageItem[];
  /** 紧凑模式：用于列表内嵌，减少留白。 */
  compact?: boolean;
}

export function StageTrack({ label, items, compact }: StageTrackProps) {
  if (items.length === 0) return null;
  return (
    <ol className={cn("tch-stage-track", compact && "is-compact")} aria-label={label}>
      {items.map((item) => (
        <li
          key={item.id}
          className={cn("tch-stage", item.current && "is-current", item.future && "is-future")}
          style={{ ["--stage-color" as string]: item.color }}
        >
          <span className="tch-stage-dot" aria-hidden="true" />
          <div className="tch-stage-head">
            <span className="tch-stage-date">{item.dateLabel}</span>
            <span className="tch-stage-phase">{item.phaseLabel}</span>
            {item.current ? <span className="tch-stage-now">此刻</span> : null}
          </div>
          <p className="tch-stage-note">
            <strong>{item.actor}</strong>
            {item.note}
          </p>
          {item.strength ? <p className="tch-stage-meta">兵力：{item.strength}</p> : null}
          {item.source ? <p className="tch-stage-meta">{item.source}</p> : null}
        </li>
      ))}
    </ol>
  );
}

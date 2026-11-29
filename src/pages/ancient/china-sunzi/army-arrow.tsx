import type { UnitBranch } from "./types";

/**
 * 降级视图里的令箭：三角箭头指向进攻方向，箭身用淡墨，
 * 兵种只体现在箭羽的小符号上，不再画拟人军士。
 */
export function ArmyArrowGlyph({ branch }: { branch: UnitBranch }) {
  return (
    <g transform="translate(16 16) scale(1.5) translate(-16 -16)">
      <path
        d="M16 4 L26 15 L20 15 L20 28 L12 28 L12 15 L6 15 Z"
        fill="currentColor"
        opacity="0.92"
      />
      <path d="M16 8 L21.5 14 L10.5 14 Z" fill="hsl(var(--paper))" opacity="0.72" />
      <g fill="none" stroke="hsl(var(--ink) / 0.72)" strokeLinecap="round" strokeWidth="1.3">
        {branch === "infantry" ? <path d="M11 21 L21 25 M21 21 L11 25" /> : null}
        {branch === "crossbow" ? <circle cx="16" cy="23" r="3.2" /> : null}
        {branch === "cavalry" ? <path d="M11 25 L21 21" /> : null}
        {branch === "chariot" ? <path d="M13 20 L13 26 M19 20 L19 26" /> : null}
        {branch === "navy" ? <path d="M11 22 Q16 28 21 22" /> : null}
      </g>
    </g>
  );
}

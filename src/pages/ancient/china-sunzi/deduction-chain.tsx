import type { MapScene } from "./types";

export interface DeductionChainProps {
  scene: MapScene;
  currentStep: number;
  onSelectStep: (index: number) => void;
}

/** 环节之间的因果连接词：把「布势→示形→决胜→收局」串成一条链，不是一段段断章。 */
const CAUSAL_LINKS = ["因而", "进而", "最终"] as const;

/**
 * 完整推演链：把整场计谋从起点到终点按一条因果链展开——
 * 每一幕是链上的一环（态势 → 决策 → 结果），环与环之间用因果词衔接，
 * 首环标「起点」、末环标「结果」，当前环随播放高亮。不拆成孤立的碎片。
 */
export function DeductionChain({ scene, currentStep, onSelectStep }: DeductionChainProps) {
  const steps = scene.steps;

  return (
    <ol className="sunzi-chain" data-testid="sunzi-deduction-chain">
      {steps.map((step, index) => {
        const isCurrent = index === currentStep;
        const isFirst = index === 0;
        const isLast = index === steps.length - 1;
        const role = isLast ? "终点结果" : isFirst ? "起点态势" : "关键节点";
        const linkBefore = index > 0 ? CAUSAL_LINKS[(index - 1) % CAUSAL_LINKS.length] : null;

        return (
          <li className="sunzi-chain__item" data-current={isCurrent} key={step.id}>
            {linkBefore ? (
              <span aria-hidden="true" className="sunzi-chain__link">
                <span className="sunzi-chain__link-glyph" />
                <em className="sunzi-chain__link-word">{linkBefore}</em>
              </span>
            ) : null}
            <button
              aria-current={isCurrent ? "step" : undefined}
              className="sunzi-chain__node"
              onClick={() => onSelectStep(index)}
              type="button"
            >
              <span className="sunzi-chain__marker">
                <span className="sunzi-chain__num">{index + 1}</span>
                <span className="sunzi-chain__role">{role}</span>
              </span>
              <span className="sunzi-chain__head">
                <strong className="sunzi-chain__title">{step.title}</strong>
                <span className="sunzi-chain__sit">{step.situation}</span>
              </span>
              <span className="sunzi-chain__reason">
                <span className="sunzi-chain__tag">决策</span>
                <span className="sunzi-chain__text">{step.decision}</span>
              </span>
              <span className="sunzi-chain__result">
                <span className="sunzi-chain__tag">结果</span>
                <span className="sunzi-chain__text">{step.outcome}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

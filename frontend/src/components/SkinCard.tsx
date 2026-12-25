import type { CSSProperties } from "react";
import type { SkinOffer } from "../types";

interface SkinCardProps {
  offer: SkinOffer;
  /** night：夜市卡（原价划线 + 折后价 + 折扣角标） */
  variant?: "daily" | "night" | "bundle";
  discountPercent?: number | null;
  originalVp?: number | null;
  finalVp?: number | null;
  /** 是否已在心愿列表里 */
  wished?: boolean;
  /** 祈愿开关（只有每日商店卡会传） */
  onToggleWish?: (offer: SkinOffer) => void;
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="13"
      height="13"
      aria-hidden="true"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M12 2.6l2.95 6.02 6.55.92-4.75 4.6 1.13 6.56L12 17.6l-5.88 3.1 1.13-6.56-4.75-4.6 6.55-.92z" />
    </svg>
  );
}

/**
 * 皮肤卡：切角矩形 + 贯穿左侧的品质色竖条。
 * 品质色经 --tier 注入，同时驱动竖条、品质圆点、媒体区底部光晕与悬停扫光。
 */
export default function SkinCard({
  offer,
  variant = "daily",
  discountPercent,
  originalVp,
  finalVp,
  wished = false,
  onToggleWish,
}: SkinCardProps) {
  const isNight = variant === "night";
  const price = (isNight ? finalVp ?? offer.price_vp : offer.price_vp) ?? null;
  const showWas =
    isNight && typeof originalVp === "number" && typeof price === "number" && originalVp > price;

  const style = offer.tier_color
    ? ({ "--tier": offer.tier_color } as CSSProperties)
    : undefined;

  return (
    <article className={`skin-card${wished ? " skin-card--wished" : ""}`} style={style}>
      <span className="skin-card__tier" aria-hidden="true" />

      <div className="skin-card__media">
        {offer.icon ? (
          <img src={offer.icon} alt={offer.name} loading="lazy" />
        ) : (
          <span className="skin-card__nopix">No Art</span>
        )}
        {isNight && discountPercent ? (
          <span className="skin-card__off">-{discountPercent}%</span>
        ) : null}
      </div>

      <div className="skin-card__body">
        <h3 className="skin-card__name" title={offer.name}>
          {offer.name}
        </h3>

        <span className="skin-card__meta">
          {offer.tier_name ? (
            <>
              <i aria-hidden="true" />
              {offer.tier_name}
            </>
          ) : (
            <span aria-hidden="true">—</span>
          )}
        </span>

        <div className="skin-card__price">
          {showWas ? <s className="price-was num">{originalVp}</s> : null}
          <b className={showWas ? "price-now" : undefined}>{price ?? "—"}</b>
          <span className="skin-card__unit">VP</span>

          {!isNight && onToggleWish ? (
            <button
              type="button"
              className={`wish-btn${wished ? " wish-btn--on" : ""}`}
              aria-pressed={wished}
              title={wished ? "从心愿里移除" : "加入心愿，出现在每日商店时提醒我"}
              onClick={() => onToggleWish(offer)}
            >
              <StarIcon filled={wished} />
              {wished ? "已许愿" : "许愿"}
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

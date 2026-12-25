import type { View } from "../types";

interface NavProps {
  current: View;
  onNavigate: (view: View) => void;
  /** 心愿数量，显示为角标 */
  wishCount?: number;
}

const ITEMS: { id: View; label: string; sub: string }[] = [
  { id: "store", label: "每日商店", sub: "Store" },
  { id: "history", label: "记录", sub: "History" },
  { id: "wishlist", label: "心愿", sub: "Wishlist" },
  { id: "settings", label: "设置", sub: "Config" },
];

/** 主导航：切角 tab，激活态用唯一强调色。 */
export default function Nav({ current, onNavigate, wishCount = 0 }: NavProps) {
  return (
    <nav className="nav" aria-label="主导航">
      {ITEMS.map((item) => {
        const on = item.id === current;
        return (
          <button
            key={item.id}
            type="button"
            className={`nav__tab${on ? " nav__tab--on" : ""}`}
            aria-current={on ? "page" : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <span className="nav__label">{item.label}</span>
            <span className="nav__sub" aria-hidden="true">
              {item.sub}
            </span>
            {item.id === "wishlist" && wishCount > 0 ? (
              <span className="nav__badge num">{wishCount}</span>
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}

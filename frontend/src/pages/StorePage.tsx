import type { CSSProperties, ReactNode } from "react";
import Countdown from "../components/Countdown";
import SkinCard from "../components/SkinCard";
import type { Account, SkinOffer, StoreView } from "../types";

interface StorePageProps {
  store: StoreView | null;
  accounts: Account[];
  activeId: string | null;
  busy: boolean;
  error: string | null;
  /** 已许愿的父皮肤 UUID 集合 */
  wishUuids: Set<string>;
  autoRefreshHour: number;
  onRefresh: () => void;
  onActivate: (id: string) => void;
  onRetry: () => void;
  onToggleWish: (offer: SkinOffer) => void;
}

export default function StorePage({
  store,
  accounts,
  activeId,
  busy,
  error,
  wishUuids,
  autoRefreshHour,
  onRefresh,
  onActivate,
  onRetry,
  onToggleWish,
}: StorePageProps) {
  const activeAccount = accounts.find((a) => a.id === activeId) || null;
  const bundle = store?.featured_bundle ?? null;
  const nightOffers = store?.night_market?.offers ?? [];
  const hasNight = nightOffers.length > 0;

  /* 区块编号按实际出现的分区顺排，避免没有夜市时出现 01 → 03 的跳号 */
  const idxBundle = hasNight ? "03" : "02";

  /* 跑马灯：装饰性行情条，关键信息仍在正文 */
  const tickerItems: ReactNode[] = [
    "Valorant Daily Store",
    "北京时间 08:00 轮换",
    `每日 ${String(autoRefreshHour).padStart(2, "0")}:00 自动刷新`,
    activeAccount
      ? `账号 ${activeAccount.masked_username} · ${activeAccount.region.toUpperCase()}`
      : "云端凭证已就绪",
    store?.wallet.vp != null ? `VP ${store.wallet.vp.toLocaleString()}` : "VP —",
    store?.wallet.rp != null ? `RP ${store.wallet.rp.toLocaleString()}` : "RP —",
    wishUuids.size > 0 ? `心愿 ${wishUuids.size} 款待命中` : "还没有心愿皮肤",
    "数据源自 Riot 官方接口",
  ];

  return (
    <>
      {/* --------------------------- 倾斜行情条 --------------------------- */}
      <div className="ticker" aria-hidden="true">
        <div className="ticker__track">
          {[0, 1].map((dup) => (
            <div className="ticker__seq" key={dup}>
              {tickerItems.map((item, index) => (
                <span className="ticker__item" key={index}>
                  {item}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* --------------------------- 多账号切换 --------------------------- */}
      {accounts.length > 1 ? (
        <nav className="account-row">
          <span className="account-row__label">账号</span>
          {accounts.map((account) => (
            <button
              key={account.id}
              className={`chip${account.id === activeId ? " chip--on" : ""}`}
              onClick={() => onActivate(account.id)}
              disabled={busy}
            >
              {account.id === activeId ? <span className="chip__dot" /> : null}
              {account.masked_username} · {account.region.toUpperCase()}
            </button>
          ))}
        </nav>
      ) : null}

      {/* ------------------------------ 错误 ------------------------------ */}
      {error ? (
        <div className="banner banner--error" role="alert">
          <span className="banner__text">{error}</span>
          <button className="btn btn--sm" onClick={onRetry} disabled={busy}>
            重试
          </button>
        </div>
      ) : null}

      {/* ------------------------------ 主体 ------------------------------ */}
      {!store ? (
        <div className="empty">
          <span className="empty__mark" aria-hidden="true">
            No Data
          </span>
          <p>暂无商店数据，点击右上角「刷新商店」获取今天的库存。</p>
        </div>
      ) : (
        <main className="view">
          {/* 01 · 每日商店 */}
          <section className="block">
            <div className="block__head">
              <span className="block__idx" aria-hidden="true">
                01
              </span>
              <h2 className="block__title">每日商店</h2>
              <span className="block__meta">
                {store.daily_offers.length} items · reset 08:00 CST
              </span>
            </div>
            <div className="skin-grid">
              {store.daily_offers.map((offer) => {
                const wished =
                  Boolean(offer.skin_uuid) && wishUuids.has(offer.skin_uuid as string);
                return (
                  <SkinCard
                    key={offer.item_id}
                    offer={offer}
                    wished={wished}
                    onToggleWish={onToggleWish}
                  />
                );
              })}
            </div>
          </section>

          {/* 夜市（有数据才出现） */}
          {hasNight ? (
            <section className="block">
              <div className="block__head">
                <span className="block__idx" aria-hidden="true">
                  02
                </span>
                <h2 className="block__title">夜市</h2>
                <span className="block__meta">
                  {nightOffers.length} items · limited discount
                </span>
              </div>
              <div className="skin-grid">
                {nightOffers.map((offer) => (
                  <SkinCard
                    key={offer.item_id}
                    offer={offer}
                    variant="night"
                    discountPercent={offer.discount_percent}
                    originalVp={offer.original_vp}
                    finalVp={offer.final_vp}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {/* 精选捆绑包（非对称：左信息 / 右物品网格） */}
          {bundle ? (
            <section className="block">
              <div className="block__head">
                <span className="block__idx" aria-hidden="true">
                  {idxBundle}
                </span>
                <h2 className="block__title">精选捆绑包</h2>
                <span className="block__meta">
                  {bundle.items.length} items
                  {bundle.remaining_seconds != null ? " · limited time" : ""}
                </span>
              </div>

              <div className="bundle">
                <div className="bundle__info">
                  <span className="tagline">Featured Bundle</span>
                  <h3 className="bundle__name">{bundle.name}</h3>

                  {typeof bundle.final_vp === "number" ? (
                    <div className="bundle__price">
                      {typeof bundle.original_vp === "number" &&
                      bundle.original_vp > bundle.final_vp ? (
                        <s className="price-was num">{bundle.original_vp}</s>
                      ) : null}
                      <b>{bundle.final_vp}</b>
                      <span className="skin-card__unit">VP</span>
                      {bundle.discount_percent ? (
                        <span className="bundle__off">-{bundle.discount_percent}%</span>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <div className="bundle__grid">
                  {bundle.items.map((offer) => (
                    <div
                      className="bundle__cell"
                      key={offer.item_id}
                      style={
                        offer.tier_color
                          ? ({ "--tier": offer.tier_color } as CSSProperties)
                          : undefined
                      }
                    >
                      <i aria-hidden="true" />
                      {offer.icon ? (
                        <img src={offer.icon} alt={offer.name} loading="lazy" />
                      ) : (
                        <span className="bundle__noart">No Art</span>
                      )}
                      <p>{offer.name}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          ) : null}
        </main>
      )}

      {/* ------------------------------ 页脚 ------------------------------ */}
      {store ? (
        <footer className="foot">
          <span>
            数据拉取{" "}
            <b>{new Date(store.generated_at).toLocaleString("zh-CN", { hour12: false })}</b>
          </span>
          {activeAccount ? (
            <span>
              当前账号 <b>{activeAccount.masked_username}</b> · {activeAccount.region.toUpperCase()}
            </span>
          ) : null}
          <span>
            距下次轮换 <Countdown targetIso={store.next_reset_at} className="num" />
          </span>
        </footer>
      ) : null}
    </>
  );
}

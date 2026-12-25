import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiClientError, api } from "../api";
import type { CSSProperties } from "react";
import type { CatalogSkin, WishItem } from "../types";

interface WishlistPageProps {
  dataVersion: number;
  /** 心愿增删后通知外层重新取列表（用于刷新导航角标） */
  onChanged: () => void;
  onGoSettings: () => void;
}

const MAX_RESULTS = 24;

export default function WishlistPage({
  dataVersion,
  onChanged,
  onGoSettings,
}: WishlistPageProps) {
  const [items, setItems] = useState<WishItem[]>([]);
  const [catalog, setCatalog] = useState<CatalogSkin[] | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);

  const loadWishlist = useCallback(async () => {
    try {
      const data = await api.getWishlist();
      setItems(data.items);
      onChanged();
    } catch (exc) {
      setError((exc as ApiClientError).message);
    }
  }, [onChanged]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist, dataVersion]);

  // 皮肤库比较慢，只在进入本页时拉一次
  useEffect(() => {
    let alive = true;
    api
      .getSkins()
      .then((data) => {
        if (alive) setCatalog(data.items);
      })
      .catch((exc: ApiClientError) => {
        if (alive) setCatalogError(exc.message);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    api
      .getSettings()
      .then((data) => setServerConfigured(data.serverchan.configured))
      .catch(() => setServerConfigured(null));
  }, [dataVersion]);

  const wished = useMemo(
    () => new Set(items.map((item) => item.skin_uuid)),
    [items],
  );

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle || !catalog) return [];
    return catalog
      .filter((skin) => skin.name.toLowerCase().includes(needle))
      .slice(0, MAX_RESULTS);
  }, [catalog, query]);

  const totalMatches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle || !catalog) return 0;
    return catalog.filter((skin) => skin.name.toLowerCase().includes(needle)).length;
  }, [catalog, query]);

  const add = async (skinUuid: string) => {
    setPendingId(skinUuid);
    setError(null);
    try {
      await api.addWish(skinUuid);
      await loadWishlist();
    } catch (exc) {
      setError((exc as ApiClientError).message);
    } finally {
      setPendingId(null);
    }
  };

  const remove = async (skinUuid: string) => {
    setPendingId(skinUuid);
    setError(null);
    try {
      await api.removeWish(skinUuid);
      await loadWishlist();
    } catch (exc) {
      setError((exc as ApiClientError).message);
    } finally {
      setPendingId(null);
    }
  };

  return (
    <main className="view">
      {/* ---------------------------- 提醒状态 ---------------------------- */}
      {serverConfigured === false ? (
        <div className="banner banner--warn" role="status">
          <span className="banner__text">
            还没有配置 Server 酱：心愿皮肤出现时不会推送提醒。
          </span>
          <button className="btn btn--sm btn--accent" onClick={onGoSettings}>
            去配置
          </button>
        </div>
      ) : null}

      {/* ---------------------------- 添加心愿 ---------------------------- */}
      <section className="block">
        <div className="block__head">
          <span className="block__idx" aria-hidden="true">
            01
          </span>
          <h2 className="block__title">添加心愿</h2>
          <span className="block__meta">
            {catalog ? `${catalog.length} skins in catalog` : "loading catalog"}
          </span>
        </div>

        <div className="toolbar">
          <label className="search">
            <span className="search__icon" aria-hidden="true">
              ⌕
            </span>
            <input
              className="input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="输入皮肤名搜索，例如：定海神珍 / 魄月玄兔"
              spellCheck={false}
            />
          </label>
        </div>

        {catalogError ? (
          <p className="fineprint">皮肤库加载失败：{catalogError}（稍后重新进入本页会再试）</p>
        ) : null}

        {query.trim() ? (
          results.length > 0 ? (
            <>
              <ul className="pick-list">
                {results.map((skin) => {
                  const already = wished.has(skin.skin_uuid);
                  return (
                    <li
                      key={skin.skin_uuid}
                      className="pick"
                      style={
                        skin.tier_color
                          ? ({ "--tier": skin.tier_color } as CSSProperties)
                          : undefined
                      }
                    >
                      <span className="pick__bar" aria-hidden="true" />
                      <div className="pick__thumb">
                        {skin.icon ? <img src={skin.icon} alt="" loading="lazy" /> : null}
                      </div>
                      <div className="pick__main">
                        <span className="pick__name">{skin.name}</span>
                        <span className="pick__meta">
                          {skin.tier_name ? (
                            <>
                              <i aria-hidden="true" />
                              {skin.tier_name}
                            </>
                          ) : (
                            "品质未知"
                          )}
                        </span>
                      </div>
                      <button
                        className={`btn btn--sm${already ? " btn--ghost" : " btn--accent"}`}
                        disabled={already || pendingId === skin.skin_uuid}
                        onClick={() => add(skin.skin_uuid)}
                      >
                        {already ? "已许愿" : "许愿"}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {totalMatches > results.length ? (
                <p className="fineprint">
                  共 {totalMatches} 个匹配，只显示前 {results.length} 个 —— 再输入几个字缩小范围。
                </p>
              ) : null}
            </>
          ) : (
            <div className="empty">
              <span className="empty__mark" aria-hidden="true">
                No Match
              </span>
              <p>没有找到叫「{query.trim()}」的皮肤，换个关键词试试。</p>
            </div>
          )
        ) : (
          <p className="fineprint">
            从全量皮肤库里挑你想等的款。设为心愿后，它出现在每日商店时会在自动刷新后推送提醒。
          </p>
        )}
      </section>

      {/* ---------------------------- 我的心愿 ---------------------------- */}
      <section className="block">
        <div className="block__head">
          <span className="block__idx" aria-hidden="true">
            02
          </span>
          <h2 className="block__title">我的心愿</h2>
          <span className="block__meta">{items.length} skins</span>
        </div>

        {error ? (
          <div className="banner banner--error" role="alert">
            <span className="banner__text">{error}</span>
            <button className="btn btn--sm" onClick={loadWishlist}>
              重试
            </button>
          </div>
        ) : null}

        {items.length === 0 ? (
          <div className="empty">
            <span className="empty__mark" aria-hidden="true">
              Empty
            </span>
            <p>还没有心愿皮肤。在上面搜索并许愿，或者直接在商店页点卡片上的「许愿」。</p>
          </div>
        ) : (
          <ul className="wish-list">
            {items.map((item) => (
              <li
                key={item.skin_uuid}
                className="wish"
                style={
                  item.tier_color ? ({ "--tier": item.tier_color } as CSSProperties) : undefined
                }
              >
                <span className="wish__bar" aria-hidden="true" />
                <div className="wish__thumb">
                  {item.icon ? <img src={item.icon} alt="" loading="lazy" /> : null}
                </div>

                <div className="wish__main">
                  <span className="wish__name">{item.name}</span>
                  <span className="wish__meta">
                    {item.tier_name ? (
                      <>
                        <i aria-hidden="true" />
                        {item.tier_name}
                      </>
                    ) : (
                      "品质未知"
                    )}
                  </span>
                </div>

                <div className="wish__seen">
                  {item.last_seen ? (
                    <>
                      <span className="wish__seen-label">最近出现</span>
                      <span className="wish__seen-date num">{item.last_seen}</span>
                    </>
                  ) : (
                    <span className="wish__seen-none">还没刷到过</span>
                  )}
                </div>

                <button
                  className="btn btn--sm btn--danger"
                  disabled={pendingId === item.skin_uuid}
                  onClick={() => remove(item.skin_uuid)}
                >
                  移除
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="fineprint">
        提醒规则：每日商店刷出心愿皮肤后，同一天只推一次，不会因为反复刷新而重复打扰。
        推送由 Server 酱发出，SendKey 经 AES-256-GCM 加密保存在你自己的 Cloudflare KV 中。
      </p>
    </main>
  );
}

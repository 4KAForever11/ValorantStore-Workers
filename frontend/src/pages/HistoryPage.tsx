import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiClientError, api } from "../api";
import type { CSSProperties } from "react";
import type { Account, HistoryStats } from "../types";

type Row = HistoryStats["skins"][number];

interface HistoryPageProps {
  accounts: Account[];
  activeId: string | null;
  /** 每次商店刷新后 +1，用于触发本页重新拉取 */
  dataVersion: number;
  busy: boolean;
}

export default function HistoryPage({ accounts, activeId, dataVersion, busy }: HistoryPageProps) {
  const [stats, setStats] = useState<HistoryStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const activeAccount = accounts.find((a) => a.id === activeId) || null;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getHistory(activeId ?? undefined);
      setStats(data.stats);
    } catch (exc) {
      setError((exc as ApiClientError).message);
    } finally {
      setLoading(false);
    }
  }, [activeId]);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const rows = useMemo(() => {
    const all: Row[] = stats?.skins ?? [];
    const needle = query.trim().toLowerCase();
    if (!needle) return all;
    return all.filter((row) => row.name.toLowerCase().includes(needle));
  }, [stats, query]);

  const handleClear = async () => {
    if (
      !window.confirm(
        activeAccount
          ? `确定清空「${activeAccount.masked_username}」的商店记录？此操作不可撤销。`
          : "确定清空全部商店记录？此操作不可撤销。",
      )
    ) {
      return;
    }
    try {
      await api.clearHistory(activeId ?? undefined);
      await load();
    } catch (exc) {
      setError((exc as ApiClientError).message);
    }
  };

  const maxCount = stats?.skins[0]?.count ?? 0;

  return (
    <main className="view">
      <section className="block">
        <div className="block__head">
          <span className="block__idx" aria-hidden="true">
            01
          </span>
          <h2 className="block__title">统计概览</h2>
          <span className="block__meta">
            {activeAccount ? `${activeAccount.masked_username} · ` : "全部账号 · "}
            {stats?.rotation_count ?? 0} rotations
          </span>
        </div>

        <div className="stat-grid">
          <div className="stat">
            <span className="stat__key">记录到的轮换</span>
            <span className="stat__val num">{stats?.rotation_count ?? 0}</span>
            <span className="stat__hint">天</span>
          </div>
          <div className="stat">
            <span className="stat__key">刷到过的皮肤</span>
            <span className="stat__val num">{stats?.unique_skins ?? 0}</span>
            <span className="stat__hint">款不重复</span>
          </div>
          <div className="stat">
            <span className="stat__key">累计出现次数</span>
            <span className="stat__val num">{stats?.total_appearances ?? 0}</span>
            <span className="stat__hint">次</span>
          </div>
          <div className="stat stat--wide">
            <span className="stat__key">覆盖日期</span>
            <span className="stat__range num">
              {stats?.first_date ?? "—"} → {stats?.last_date ?? "—"}
            </span>
            <span className="stat__hint">按商店轮换日（UTC）</span>
          </div>
        </div>
      </section>

      <section className="block">
        <div className="block__head">
          <span className="block__idx" aria-hidden="true">
            02
          </span>
          <h2 className="block__title">出现次数排行</h2>
          <span className="block__meta">{rows.length} skins</span>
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
              placeholder="按名称筛选皮肤…"
              spellCheck={false}
            />
          </label>
          <button
            className="btn btn--danger btn--sm"
            onClick={handleClear}
            disabled={busy || !stats || stats.rotation_count === 0}
          >
            清空记录
          </button>
        </div>

        {error ? (
          <div className="banner banner--error" role="alert">
            <span className="banner__text">{error}</span>
            <button className="btn btn--sm" onClick={load}>
              重试
            </button>
          </div>
        ) : null}

        {loading && !stats ? (
          <div className="pending">
            <span className="pending__label">Loading history</span>
            <div className="pending__bar" />
          </div>
        ) : rows.length === 0 ? (
          <div className="empty">
            <span className="empty__mark" aria-hidden="true">
              No Records
            </span>
            <p>
              {stats && stats.rotation_count > 0
                ? "没有匹配的皮肤，换个关键词试试。"
                : "还没有记录。每天刷新（或自动刷新）商店后，这里会攒下每轮刷到的皮肤。"}
            </p>
          </div>
        ) : (
          <ul className="rec-list">
            {rows.map((row) => (
              <li
                key={row.key}
                className="rec"
                style={
                  row.tier_color ? ({ "--tier": row.tier_color } as CSSProperties) : undefined
                }
              >
                <span className="rec__bar" aria-hidden="true" />
                <div className="rec__thumb">
                  {row.icon ? <img src={row.icon} alt="" loading="lazy" /> : null}
                </div>

                <div className="rec__main">
                  <span className="rec__name" title={row.name}>
                    {row.name}
                  </span>
                  <span className="rec__meta">
                    {row.tier_name ? (
                      <>
                        <i aria-hidden="true" />
                        {row.tier_name}
                      </>
                    ) : (
                      "品质未知"
                    )}
                    {row.last_price_vp != null ? ` · ${row.last_price_vp} VP` : ""}
                  </span>
                </div>

                <div className="rec__dates">
                  {row.dates.slice(0, 8).map((date) => (
                    <span className="rec__date num" key={date}>
                      {date.slice(5)}
                    </span>
                  ))}
                  {row.dates.length > 8 ? (
                    <span className="rec__date rec__date--more num">
                      +{row.dates.length - 8}
                    </span>
                  ) : null}
                </div>

                <div className="rec__count">
                  <b className="num">{row.count}</b>
                  <span>次</span>
                  {maxCount > 0 ? (
                    <i
                      className="rec__meter"
                      style={{ "--fill": `${(row.count / maxCount) * 100}%` } as CSSProperties}
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="fineprint">
        记录口径：商店在 00:00 UTC 轮换（即北京时间 08:00），所以「轮换日」就是 UTC 日期；
        同一天内反复刷新只算一次，不会把次数刷上去。
      </p>
    </main>
  );
}

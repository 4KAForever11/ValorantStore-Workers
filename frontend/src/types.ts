export interface Region {
  id: string;
  label: string;
}

export interface Account {
  id: string;
  masked_username: string;
  region: string;
  shard: string;
  created_at: string;
}

export interface SkinOffer {
  item_id: string;
  /** 父皮肤 UUID：心愿匹配、历史统计都按它算（可能为 null，索引未建立时） */
  skin_uuid: string | null;
  name: string;
  icon: string | null;
  tier_name: string | null;
  tier_color: string | null;
  price_vp: number | null;
}

export interface NightMarketOffer extends SkinOffer {
  original_vp: number | null;
  final_vp: number | null;
  discount_percent: number | null;
}

export interface StoreView {
  generated_at: string;
  next_reset_at: string;
  daily_offers: SkinOffer[];
  daily_remaining_seconds: number | null;
  night_market: {
    remaining_seconds: number | null;
    offers: NightMarketOffer[];
  } | null;
  featured_bundle: {
    name: string;
    remaining_seconds: number | null;
    original_vp: number | null;
    final_vp: number | null;
    discount_percent: number | null;
    items: SkinOffer[];
  } | null;
  wallet: {
    vp: number | null;
    rp: number | null;
  };
}

/* ------------------------------ 自动刷新 ------------------------------ */
export interface AutoRefreshStatus {
  /** 每日自动刷新时刻（北京时间整点） */
  hour_local: number;
  enabled: boolean;
  catch_up: boolean;
  last_date: string | null;
  last_at: string | null;
  last_error: string | null;
  today: string;
}

export interface Meta {
  regions: Region[];
  reset_hour_utc: number;
  vault_backend: string;
  auto_refresh_hour_local: number;
  auto_refresh: AutoRefreshStatus | null;
  auth_username?: string | null;
  has_encryption_key?: boolean;
}

/* ------------------------------ 历史统计 ------------------------------ */
export interface HistorySkin {
  key: string;
  skin_uuid: string | null;
  item_id: string | null;
  name: string;
  icon: string | null;
  tier_name: string | null;
  tier_color: string | null;
  count: number;
  /** 出现过的轮换日，倒序 */
  dates: string[];
  last_date: string | null;
  last_price_vp: number | null;
}

export interface HistoryStats {
  rotation_count: number;
  first_date: string | null;
  last_date: string | null;
  total_appearances: number;
  unique_skins: number;
  skins: HistorySkin[];
}

/* ------------------------------ 心愿皮肤 ------------------------------ */
export interface WishItem {
  skin_uuid: string;
  name: string;
  icon: string | null;
  tier_name: string | null;
  tier_color: string | null;
  added_at: string;
  last_seen?: string | null;
}

export interface CatalogSkin {
  skin_uuid: string;
  name: string;
  icon: string | null;
  tier_name: string | null;
  tier_color: string | null;
}

/* ------------------------------ 设置 ------------------------------ */
export interface ServerChanSettings {
  configured: boolean;
  masked_key: string | null;
}

export interface AppSettings {
  serverchan: ServerChanSettings;
  auto_refresh: AutoRefreshStatus | null;
  vault_backend: string;
  auth_username?: string | null;
  has_encryption_key?: boolean;
}

/* ------------------------------ 刷新结果 ------------------------------ */
export interface RefreshResult {
  account_id: string;
  ok: boolean;
  error?: string;
  store?: StoreView;
  wish_hits?: WishHit[];
  notify?: { configured: boolean; sent: boolean; reason: string };
}

export interface WishHit {
  skin_uuid: string;
  name: string;
  tier_name: string | null;
  tier_color: string | null;
  icon: string | null;
  price_vp: number | null;
}

/* ------------------------------ 公网账号密码鉴权 ------------------------------ */
export interface WebAuthSession {
  authenticated: boolean;
  configured: boolean;
  kv_bound: boolean;
  username: string | null;
  has_encryption_key: boolean;
}

export type View = "store" | "history" | "wishlist" | "settings";

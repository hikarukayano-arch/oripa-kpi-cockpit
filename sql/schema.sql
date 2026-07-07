-- =====================================================================
-- オリパを再構成 — 「作業中の構成」を保存するためのテーブル定義
-- =====================================================================
-- 設計方針:
--   - 「1つの構成 : n個の賞行 / n個の指名カード / n個の調整ルール」
--     をそのまま親子テーブルにする（正規化）。
--   - マスタ（過去ロット履歴 models, プリセット presets, ラベル）は
--     コード側 (src/lib/oripa-generator.ts) に置き、DBには入れない。
--     理由: 「AIが常に読める紙」にしておきたい仕様なため。
--   - 初期リリースでは 1レコードのみ（id='default'）で運用。
--     複数構成の切り替えは、name カラムをキーに後から拡張できる。
-- =====================================================================

create table if not exists oripa_configurations (
  id                       text primary key,
  name                     text not null default '無題の構成',

  -- Parameters
  unit_price_yen           integer,           -- NULL = 未入力
  total_seats              integer,
  loser_coinback           integer,
  target_return_rate       real not null default 97,
  tolerance_coin_percent   real not null default 5,

  -- ToleranceWindow
  tolerance_lower_offset   real not null default 0,
  tolerance_upper_offset   real not null default 0.5,

  updated_at               timestamptz not null default now()
);

create table if not exists oripa_adjustment_rules (
  id            text primary key,
  config_id     text not null references oripa_configurations(id) on delete cascade,
  sort_order    integer not null,
  enabled       boolean not null default true,
  label         text not null,
  min_qty       integer,             -- NULL = 未入力
  max_qty       integer              -- NULL = 上限なし（infinity）
);

create index if not exists oripa_adjustment_rules_config_id_idx
  on oripa_adjustment_rules(config_id);

create table if not exists oripa_base_rows (
  id              text primary key,
  config_id       text not null references oripa_configurations(id) on delete cascade,
  grade           smallint not null,        -- 1 / 2 / 3 / 99
  product_id      integer not null,
  count           integer not null,
  locked          boolean not null default false,
  price_variance  smallint not null default 0,  -- 0 / 5 / 10 / 20 (%)
  note            text
);

create index if not exists oripa_base_rows_config_id_idx
  on oripa_base_rows(config_id);

create table if not exists oripa_pinned_cards (
  id          text primary key,
  config_id   text not null references oripa_configurations(id) on delete cascade,
  grade       smallint not null,
  product_id  integer,          -- NULL = 未入力
  count       integer,          -- NULL = 未入力
  note        text
);

create index if not exists oripa_pinned_cards_config_id_idx
  on oripa_pinned_cards(config_id);

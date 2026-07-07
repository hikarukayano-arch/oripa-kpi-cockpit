import "server-only";
import { getSql } from "./db";
import type {
  AdjustmentRule,
  BaseRow,
  GradeLevel,
  Parameters,
  PinnedCard,
  PriceVariance,
  ToleranceWindow,
} from "./oripa-generator";

// =====================================================================
// 「作業中の構成」1つ分をひとまとめにしたスナップショット。
// クライアント側の状態とほぼ 1:1 に対応する。
// =====================================================================
export type ConfigSnapshot = {
  id: string;
  name: string;
  params: Parameters;
  tolerance: ToleranceWindow;
  rules: AdjustmentRule[];
  baseRows: BaseRow[];
  pinnedCards: PinnedCard[];
  updatedAt: string;
};

export const DEFAULT_CONFIG_ID = "default";

// ---------- 読み出し ----------
export async function loadConfig(
  id: string = DEFAULT_CONFIG_ID
): Promise<ConfigSnapshot | null> {
  const sql = getSql();

  const configRows = (await sql`
    select id, name,
           unit_price_yen, total_seats, loser_coinback,
           target_return_rate, tolerance_coin_percent,
           tolerance_lower_offset, tolerance_upper_offset,
           updated_at
    from oripa_configurations
    where id = ${id}
    limit 1
  `) as Array<{
    id: string;
    name: string;
    unit_price_yen: number | null;
    total_seats: number | null;
    loser_coinback: number | null;
    target_return_rate: number;
    tolerance_coin_percent: number;
    tolerance_lower_offset: number;
    tolerance_upper_offset: number;
    updated_at: string;
  }>;

  if (configRows.length === 0) return null;
  const c = configRows[0];

  const [rulesRowsRaw, baseRowsRowsRaw, pinnedRowsRaw] = await Promise.all([
    sql`select id, sort_order, enabled, label, min_qty, max_qty
        from oripa_adjustment_rules
        where config_id = ${id}
        order by sort_order asc`,
    sql`select id, grade, product_id, count, locked, price_variance, note
        from oripa_base_rows
        where config_id = ${id}
        order by grade asc, id asc`,
    sql`select id, grade, product_id, count, note
        from oripa_pinned_cards
        where config_id = ${id}`,
  ]);

  const rulesRows = rulesRowsRaw as Array<{
    id: string;
    sort_order: number;
    enabled: boolean;
    label: string;
    min_qty: number | null;
    max_qty: number | null;
  }>;
  const baseRowsRows = baseRowsRowsRaw as Array<{
    id: string;
    grade: number;
    product_id: number;
    count: number;
    locked: boolean;
    price_variance: number;
    note: string | null;
  }>;
  const pinnedRows = pinnedRowsRaw as Array<{
    id: string;
    grade: number;
    product_id: number | null;
    count: number | null;
    note: string | null;
  }>;

  return {
    id: c.id,
    name: c.name,
    params: {
      unitPriceYen: c.unit_price_yen ?? "",
      totalSeats: c.total_seats ?? "",
      loserCoinback: c.loser_coinback ?? "",
      targetReturnRate: c.target_return_rate,
      toleranceCoinPercent: c.tolerance_coin_percent,
    },
    tolerance: {
      lowerOffset: c.tolerance_lower_offset,
      upperOffset: c.tolerance_upper_offset,
    },
    rules: rulesRows.map((r) => ({
      id: r.id,
      order: r.sort_order,
      enabled: r.enabled,
      label: r.label,
      minQty: r.min_qty ?? "",
      maxQty: r.max_qty === null ? "infinity" : r.max_qty,
    })),
    baseRows: baseRowsRows.map((b) => ({
      id: b.id,
      grade: b.grade as GradeLevel,
      productId: b.product_id,
      count: b.count,
      locked: b.locked,
      priceVariance: b.price_variance as PriceVariance,
      note: b.note ?? undefined,
    })),
    pinnedCards: pinnedRows.map((p) => ({
      id: p.id,
      grade: p.grade as GradeLevel,
      productId: p.product_id ?? "",
      count: p.count ?? "",
      note: p.note ?? undefined,
    })),
    updatedAt: c.updated_at,
  };
}

// ---------- 保存（親をUPSERT + 子は全置換） ----------
export async function saveConfig(
  snapshot: Omit<ConfigSnapshot, "updatedAt">
): Promise<void> {
  const sql = getSql();

  const params = snapshot.params;
  const tol = snapshot.tolerance;

  await sql`
    insert into oripa_configurations (
      id, name,
      unit_price_yen, total_seats, loser_coinback,
      target_return_rate, tolerance_coin_percent,
      tolerance_lower_offset, tolerance_upper_offset,
      updated_at
    ) values (
      ${snapshot.id},
      ${snapshot.name},
      ${params.unitPriceYen === "" ? null : params.unitPriceYen},
      ${params.totalSeats === "" ? null : params.totalSeats},
      ${params.loserCoinback === "" ? null : params.loserCoinback},
      ${params.targetReturnRate === "" ? 97 : params.targetReturnRate},
      ${params.toleranceCoinPercent === "" ? 5 : params.toleranceCoinPercent},
      ${tol.lowerOffset === "" ? 0 : tol.lowerOffset},
      ${tol.upperOffset === "" ? 0 : tol.upperOffset},
      now()
    )
    on conflict (id) do update set
      name                   = excluded.name,
      unit_price_yen         = excluded.unit_price_yen,
      total_seats            = excluded.total_seats,
      loser_coinback         = excluded.loser_coinback,
      target_return_rate     = excluded.target_return_rate,
      tolerance_coin_percent = excluded.tolerance_coin_percent,
      tolerance_lower_offset = excluded.tolerance_lower_offset,
      tolerance_upper_offset = excluded.tolerance_upper_offset,
      updated_at             = now()
  `;

  // 子テーブルは delete + insert で「全置換」する。
  // MVPとしてはこれで十分（レコードは高々数十件）。
  await sql`delete from oripa_adjustment_rules where config_id = ${snapshot.id}`;
  await sql`delete from oripa_base_rows       where config_id = ${snapshot.id}`;
  await sql`delete from oripa_pinned_cards    where config_id = ${snapshot.id}`;

  for (const r of snapshot.rules) {
    await sql`
      insert into oripa_adjustment_rules
        (id, config_id, sort_order, enabled, label, min_qty, max_qty)
      values (
        ${r.id}, ${snapshot.id}, ${r.order}, ${r.enabled}, ${r.label},
        ${r.minQty === "" ? null : r.minQty},
        ${r.maxQty === "infinity" || r.maxQty === "" ? null : r.maxQty}
      )
    `;
  }
  for (const b of snapshot.baseRows) {
    await sql`
      insert into oripa_base_rows
        (id, config_id, grade, product_id, count, locked, price_variance, note)
      values (
        ${b.id}, ${snapshot.id}, ${b.grade}, ${b.productId}, ${b.count},
        ${b.locked}, ${b.priceVariance}, ${b.note ?? null}
      )
    `;
  }
  for (const p of snapshot.pinnedCards) {
    await sql`
      insert into oripa_pinned_cards
        (id, config_id, grade, product_id, count, note)
      values (
        ${p.id}, ${snapshot.id}, ${p.grade},
        ${p.productId === "" ? null : p.productId},
        ${p.count === "" ? null : p.count},
        ${p.note ?? null}
      )
    `;
  }
}

// スキーマ初期化用（開発時のみ利用想定）。
// 本番はマイグレーションツールを使う想定だが、MVPでは schema.sql を Neon で
// 直接実行するオペレーションで代替する。

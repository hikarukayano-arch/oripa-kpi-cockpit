export type OripaScale = "megakujira" | "iruka" | "ebi";

export type ModelStatus = "hot" | "steady" | "cooling";

export type OripaModel = {
  id: string;
  name: string;
  unitPriceYen: number;
  totalSeats: number;
  scale: OripaScale;
  lastReturnRate: number;
  lastShippingPtRate: number;
  daysSinceLastUse: number;
  status: ModelStatus;
  tagline: string;
};

export const statusLabels: Record<ModelStatus, string> = {
  hot: "売れ行き◎",
  steady: "安定",
  cooling: "鮮度低下",
};

export const statusStyles: Record<ModelStatus, string> = {
  hot: "bg-rose-500/10 text-rose-600 border-rose-500/20",
  steady: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20",
  cooling: "bg-amber-500/10 text-amber-700 border-amber-500/20",
};

export const scaleLabels: Record<OripaScale, string> = {
  megakujira: "メガクジラ",
  iruka: "イルカ",
  ebi: "エビ",
};

export const scaleEmojis: Record<OripaScale, string> = {
  megakujira: "🐳",
  iruka: "🐬",
  ebi: "🦐",
};

export const scaleStyles: Record<OripaScale, string> = {
  megakujira:
    "bg-violet-100 text-violet-800 border-violet-200 hover:bg-violet-100",
  iruka: "bg-sky-100 text-sky-800 border-sky-200 hover:bg-sky-100",
  ebi: "bg-rose-100 text-rose-800 border-rose-200 hover:bg-rose-100",
};

export const scales: OripaScale[] = ["megakujira", "iruka", "ebi"];

export const models: OripaModel[] = [
  {
    id: "model-enryu",
    name: "炎龍争奪戦",
    unitPriceYen: 130,
    totalSeats: 1_300_000,
    scale: "iruka",
    lastReturnRate: 0.972,
    lastShippingPtRate: 0.61,
    daysSinceLastUse: 4,
    status: "hot",
    tagline: "前回ロット完売、SNS反響◎",
  },
  {
    id: "model-gokuraku",
    name: "極楽狂",
    unitPriceYen: 100,
    totalSeats: 332_728,
    scale: "megakujira",
    lastReturnRate: 0.964,
    lastShippingPtRate: 0.66,
    daysSinceLastUse: 12,
    status: "steady",
    tagline: "発送pt率が安定、量産ベースに最適",
  },
  {
    id: "model-37000-500",
    name: "高単価ロット A",
    unitPriceYen: 37_000,
    totalSeats: 500,
    scale: "ebi",
    lastReturnRate: 0.948,
    lastShippingPtRate: 0.71,
    daysSinceLastUse: 21,
    status: "cooling",
    tagline: "鮮度落ち気味、相場確認のうえベース化",
  },
  {
    id: "model-7500-400",
    name: "高単価ロット B",
    unitPriceYen: 7_500,
    totalSeats: 400,
    scale: "ebi",
    lastReturnRate: 0.961,
    lastShippingPtRate: 0.55,
    daysSinceLastUse: 9,
    status: "steady",
    tagline: "アド率高め、上位帯の在庫を要確認",
  },
  {
    id: "model-6000-300",
    name: "高単価ロット C",
    unitPriceYen: 6_000,
    totalSeats: 300,
    scale: "ebi",
    lastReturnRate: 0.985,
    lastShippingPtRate: 0.41,
    daysSinceLastUse: 31,
    status: "cooling",
    tagline: "前回ハズレ多め、ハズレ口数調整必須",
  },
];

export type Preset = {
  id: string;
  emoji: string;
  label: string;
  description: string;
  values: Pick<
    Parameters,
    | "unitPriceYen"
    | "totalSeats"
    | "loserCoinback"
    | "targetReturnRate"
    | "toleranceCoinPercent"
  >;
};

export const presets: Preset[] = [
  {
    id: "preset-high-value",
    emoji: "💎",
    label: "高単価型",
    description: "高単価×小規模。看板カードで強く擦る",
    values: {
      unitPriceYen: 7_500,
      totalSeats: 400,
      loserCoinback: 5,
      targetReturnRate: 95,
      toleranceCoinPercent: 3,
    },
  },
  {
    id: "preset-volume",
    emoji: "🎯",
    label: "量産型",
    description: "低単価×大規模。安定運用を優先",
    values: {
      unitPriceYen: 130,
      totalSeats: 100_000,
      loserCoinback: 2,
      targetReturnRate: 97,
      toleranceCoinPercent: 5,
    },
  },
  {
    id: "preset-experiment",
    emoji: "⚡",
    label: "実験型",
    description: "中単価×中規模。新パターンの検証",
    values: {
      unitPriceYen: 1_000,
      totalSeats: 5_000,
      loserCoinback: 5,
      targetReturnRate: 96,
      toleranceCoinPercent: 7,
    },
  },
];

export type Parameters = {
  unitPriceYen: number | "";
  totalSeats: number | "";
  loserCoinback: number | "";
  targetReturnRate: number | "";
  toleranceCoinPercent: number | "";
};

export const defaultParameters: Parameters = {
  unitPriceYen: "",
  totalSeats: "",
  loserCoinback: "",
  targetReturnRate: 97,
  toleranceCoinPercent: 5,
};

export type ToleranceWindow = {
  lowerOffset: number | "";
  upperOffset: number | "";
};

export const defaultTolerance: ToleranceWindow = {
  lowerOffset: 0,
  upperOffset: 0.5,
};

export type AdjustmentRule = {
  id: string;
  order: number;
  enabled: boolean;
  label: string;
  minQty: number | "";
  maxQty: number | "" | "infinity";
};

export const defaultRules: AdjustmentRule[] = [
  {
    id: "rule-1",
    order: 1,
    enabled: true,
    label: "1等の枚数を変更して調整する",
    minQty: 1,
    maxQty: "infinity",
  },
  {
    id: "rule-2",
    order: 2,
    enabled: true,
    label: "2等の枚数を変更して調整する",
    minQty: 1,
    maxQty: "infinity",
  },
  {
    id: "rule-3",
    order: 3,
    enabled: true,
    label: "3等の枚数を変更して調整する",
    minQty: 1,
    maxQty: "infinity",
  },
  {
    id: "rule-4",
    order: 4,
    enabled: false,
    label: "4等の枚数を変更して調整する",
    minQty: 1,
    maxQty: "infinity",
  },
];

export type SourceMode = "model" | "csv";

export type GradeLevel = 1 | 2 | 3 | 99;

export const gradeLabels: Record<GradeLevel, string> = {
  1: "1等",
  2: "2等",
  3: "3等",
  99: "ハズレ",
};

export const gradeAccent: Record<GradeLevel, string> = {
  1: "border-amber-200 bg-amber-50",
  2: "border-sky-200 bg-sky-50",
  3: "border-emerald-200 bg-emerald-50",
  99: "border-zinc-200 bg-zinc-50",
};

export const gradeBadge: Record<GradeLevel, string> = {
  1: "bg-amber-100 text-amber-800",
  2: "bg-sky-100 text-sky-800",
  3: "bg-emerald-100 text-emerald-800",
  99: "bg-zinc-200 text-zinc-700",
};

export type PriceVariance = 0 | 5 | 10 | 20;
export const priceVariances: PriceVariance[] = [0, 5, 10, 20];

export type BaseRow = {
  id: string;
  grade: GradeLevel;
  productId: number;
  count: number;
  locked: boolean;
  priceVariance: PriceVariance;
  note?: string;
};

function newBaseRowId(): string {
  return `base-${crypto.randomUUID()}`;
}

export const defaultBaseRows: BaseRow[] = [
  {
    id: newBaseRowId(),
    grade: 1,
    productId: 1_733_000,
    count: 3,
    locked: true,
    priceVariance: 0,
    note: "目玉カード（看板）。差替不可。",
  },
  {
    id: newBaseRowId(),
    grade: 1,
    productId: 274_000,
    count: 1,
    locked: false,
    priceVariance: 10,
  },
  {
    id: newBaseRowId(),
    grade: 1,
    productId: 84_400,
    count: 37,
    locked: false,
    priceVariance: 10,
  },
  {
    id: newBaseRowId(),
    grade: 2,
    productId: 46_900,
    count: 5,
    locked: false,
    priceVariance: 10,
  },
  {
    id: newBaseRowId(),
    grade: 2,
    productId: 21_300,
    count: 50,
    locked: false,
    priceVariance: 20,
  },
  {
    id: newBaseRowId(),
    grade: 3,
    productId: 8_500,
    count: 1230,
    locked: false,
    priceVariance: 20,
  },
];

export type PinnedCard = {
  id: string;
  grade: GradeLevel;
  productId: number | "";
  count: number | "";
  note?: string;
};

function newPinId(): string {
  return `pin-${crypto.randomUUID()}`;
}

export function emptyPin(grade: GradeLevel = 1): PinnedCard {
  return { id: newPinId(), grade, productId: "", count: "", note: "" };
}

export const defaultPinnedCards: PinnedCard[] = [
  {
    id: newPinId(),
    grade: 1,
    productId: 274_000,
    count: 1,
    note: "今ロットで継続的に擦りたい",
  },
];

export type MarketMode = "today" | "specific";

export function formatYen(value: number): string {
  return `¥${value.toLocaleString("ja-JP")}`;
}

export function formatSeats(value: number): string {
  return `${value.toLocaleString("ja-JP")}口`;
}

export function clientEstimateReturnRate(p: Parameters): number | null {
  if (p.unitPriceYen === "" || p.totalSeats === "" || p.loserCoinback === "")
    return null;
  if (p.unitPriceYen <= 0) return null;
  return p.loserCoinback / p.unitPriceYen;
}

export function groupBaseRowsByGrade(rows: BaseRow[]): {
  grade: GradeLevel;
  rows: BaseRow[];
}[] {
  const byGrade = new Map<GradeLevel, BaseRow[]>();
  for (const row of rows) {
    if (!byGrade.has(row.grade)) byGrade.set(row.grade, []);
    byGrade.get(row.grade)!.push(row);
  }
  const order: GradeLevel[] = [1, 2, 3, 99];
  return order
    .filter((grade) => byGrade.has(grade))
    .map((grade) => ({ grade, rows: byGrade.get(grade)! }));
}

export function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

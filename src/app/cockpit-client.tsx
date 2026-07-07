"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudCheck,
  CloudOff,
  FileCheck2,
  Flame,
  History,
  Info,
  LoaderCircle,
  Lock,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Snowflake,
  Trash2,
  Unlock,
  Upload,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

import { saveConfigAction } from "./actions";
import type { ConfigSnapshot } from "@/lib/config-repo";
import {
  type AdjustmentRule,
  type BaseRow,
  type GradeLevel,
  type MarketMode,
  type OripaModel,
  type OripaScale,
  type Parameters,
  type PinnedCard,
  type Preset,
  type SourceMode,
  type ToleranceWindow,
  clientEstimateReturnRate,
  emptyPin,
  formatSeats,
  formatYen,
  gradeAccent,
  gradeBadge,
  gradeLabels,
  groupBaseRowsByGrade,
  models,
  presets,
  priceVariances,
  scaleEmojis,
  scaleLabels,
  scaleStyles,
  scales,
  statusLabels,
  statusStyles,
  todayIsoDate,
} from "@/lib/oripa-generator";

type ScaleFilter = OripaScale | "all";
type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved"; at: string }
  | { kind: "error"; message: string };

const AUTOSAVE_DEBOUNCE_MS = 700;

export function CockpitClient({ initial }: { initial: ConfigSnapshot }) {
  // ---- UIだけの一時状態（DBに保存しない） ----
  const [sourceMode, setSourceMode] = useState<SourceMode>("model");
  const [selectedModelId, setSelectedModelId] = useState<string | null>(
    models[0].id
  );
  const [scaleFilter, setScaleFilter] = useState<ScaleFilter>("all");
  const [priceMin, setPriceMin] = useState<number | "">("");
  const [priceMax, setPriceMax] = useState<number | "">("");
  const [nameQuery, setNameQuery] = useState<string>("");
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [marketMode, setMarketMode] = useState<MarketMode>("today");
  const [marketDate, setMarketDate] = useState<string>(todayIsoDate());

  // ---- DBに保存する状態（初期値はサーバーから受け取る） ----
  const [params, setParams] = useState<Parameters>(initial.params);
  const [tolerance, setTolerance] = useState<ToleranceWindow>(initial.tolerance);
  const [rules, setRules] = useState<AdjustmentRule[]>(initial.rules);
  const [baseRows, setBaseRows] = useState<BaseRow[]>(initial.baseRows);
  const [pinnedCards, setPinnedCards] = useState<PinnedCard[]>(
    initial.pinnedCards
  );

  const [generated, setGenerated] = useState<null | {
    sourceLabel: string;
    summary: string;
    swapPlan: { grade: GradeLevel; locked: number; swappable: number }[];
    pinnedCount: number;
  }>(null);

  // ---- 自動保存（デバウンス付き） ----
  const [saveState, setSaveState] = useState<SaveState>({ kind: "idle" });
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setSaveState({ kind: "saving" });
    const timeoutId = window.setTimeout(async () => {
      const result = await saveConfigAction({
        id: initial.id,
        name: initial.name,
        params,
        tolerance,
        rules,
        baseRows,
        pinnedCards,
      });
      if (result.ok) {
        setSaveState({ kind: "saved", at: result.savedAt });
      } else {
        setSaveState({ kind: "error", message: result.error });
      }
    }, AUTOSAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [
    initial.id,
    initial.name,
    params,
    tolerance,
    rules,
    baseRows,
    pinnedCards,
  ]);

  const filteredModels = useMemo(() => {
    return models.filter((model) => {
      if (scaleFilter !== "all" && model.scale !== scaleFilter) return false;
      if (priceMin !== "" && model.unitPriceYen < priceMin) return false;
      if (priceMax !== "" && model.unitPriceYen > priceMax) return false;
      if (
        nameQuery.trim() !== "" &&
        !model.name.toLowerCase().includes(nameQuery.toLowerCase())
      )
        return false;
      return true;
    });
  }, [scaleFilter, priceMin, priceMax, nameQuery]);

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) ?? null,
    [selectedModelId]
  );

  const estimate = useMemo(() => clientEstimateReturnRate(params), [params]);

  const canGenerate = useMemo(() => {
    if (sourceMode === "model" && !selectedModel) return false;
    if (sourceMode === "csv" && !csvFileName) return false;
    if (
      params.unitPriceYen === "" ||
      params.totalSeats === "" ||
      params.loserCoinback === ""
    )
      return false;
    return true;
  }, [sourceMode, selectedModel, csvFileName, params]);

  const handleGenerate = () => {
    if (!canGenerate) return;
    const sourceLabel =
      sourceMode === "model" && selectedModel
        ? `ベース: ${selectedModel.name}`
        : `ベースCSV: ${csvFileName}`;
    const enabled = rules.filter((r) => r.enabled).map((r) => `${r.order}等`);
    const marketLabel =
      marketMode === "today" ? "本日の相場" : `${marketDate} の相場`;
    const summary = `単価 ${formatYen(Number(params.unitPriceYen))} / 口数 ${Number(
      params.totalSeats
    ).toLocaleString(
      "ja-JP"
    )} / 下枠 ${params.loserCoinback}コイン / 目標 ${params.targetReturnRate}% / 許容誤差 ${
      params.toleranceCoinPercent
    }% / 調整: ${enabled.join("・") || "なし"} / ${marketLabel}`;
    const grouped = groupBaseRowsByGrade(baseRows);
    const swapPlan = grouped.map(({ grade, rows }) => ({
      grade,
      locked: rows.filter((r) => r.locked).length,
      swappable: rows.filter((r) => !r.locked).length,
    }));
    const pinnedCount = pinnedCards.filter(
      (p) => p.productId !== "" && p.count !== ""
    ).length;
    setGenerated({ sourceLabel, summary, swapPlan, pinnedCount });
  };

  const baseDone = sourceMode === "model" ? !!selectedModel : !!csvFileName;
  const paramsDone =
    params.unitPriceYen !== "" &&
    params.totalSeats !== "" &&
    params.loserCoinback !== "";
  const lockedRows = baseRows.filter((r) => r.locked).length;
  const pinnedFilled = pinnedCards.filter(
    (p) => p.productId !== "" && p.count !== ""
  ).length;

  const stepStatus = {
    base: baseDone,
    params: paramsDone,
    rate: true,
    policy: true,
    pinned: true,
  };

  return (
    <div className="flex min-h-screen bg-zinc-50 text-zinc-900">
      <Sidebar
        stepStatus={stepStatus}
        canGenerate={canGenerate}
        onGenerate={handleGenerate}
        saveState={saveState}
      />

      <div className="flex-1 overflow-x-hidden">
        <main className="mx-auto max-w-[1200px] space-y-6 px-6 py-6 lg:px-8 lg:py-8">
          <Hero
            stepStatus={stepStatus}
            lockedRows={lockedRows}
            pinnedFilled={pinnedFilled}
          />

          <SectionCard
            id="step-1"
            step={1}
            title="ベースを選ぶ"
            subtitle="過去の売れた構成 or CSV"
          >
            <BaseSourcePicker
              sourceMode={sourceMode}
              setSourceMode={setSourceMode}
              scaleFilter={scaleFilter}
              setScaleFilter={setScaleFilter}
              priceMin={priceMin}
              setPriceMin={setPriceMin}
              priceMax={priceMax}
              setPriceMax={setPriceMax}
              nameQuery={nameQuery}
              setNameQuery={setNameQuery}
              filteredModels={filteredModels}
              selectedModelId={selectedModelId}
              setSelectedModelId={(id) => {
                setSelectedModelId(id);
                setSourceMode("model");
              }}
              totalCount={models.length}
              csvFileName={csvFileName}
              setCsvFileName={setCsvFileName}
            />
          </SectionCard>

          <SectionCard
            id="step-2"
            step={2}
            title="パラメータ"
            subtitle="単価・口数・下枠・目標還元率と相場参照日"
          >
            <ParametersForm
              params={params}
              setParams={setParams}
              marketMode={marketMode}
              setMarketMode={setMarketMode}
              marketDate={marketDate}
              setMarketDate={setMarketDate}
            />
          </SectionCard>

          <SectionCard
            id="step-3"
            step={3}
            title="還元率調整"
            subtitle="許容幅と各等の調整ルール"
          >
            <AdjustmentForm
              tolerance={tolerance}
              setTolerance={setTolerance}
              rules={rules}
              setRules={setRules}
              estimate={estimate}
            />
          </SectionCard>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SectionCard
              id="step-4"
              step={4}
              title="賞行ポリシー"
              subtitle="変えないところ／変えていいところ"
            >
              <BaseRowPolicy baseRows={baseRows} setBaseRows={setBaseRows} />
            </SectionCard>
            <SectionCard
              id="step-5"
              step={5}
              title="指名カード"
              subtitle="差替可の枠でも必ず採用するカード"
            >
              <PinnedCardsEditor
                pinnedCards={pinnedCards}
                setPinnedCards={setPinnedCards}
              />
            </SectionCard>
          </div>

          {generated && (
            <ResultPreview
              sourceLabel={generated.sourceLabel}
              summary={generated.summary}
              swapPlan={generated.swapPlan}
              pinnedCount={generated.pinnedCount}
              onClose={() => setGenerated(null)}
            />
          )}

          <p className="pt-2 text-[11px] text-zinc-500">
            画面の見た目に「記憶」を持たせ、Neon(Postgres) に自動保存しています。
            マスタ（過去ロット履歴 / プリセット）はコード側に残しました。
          </p>
        </main>
      </div>
    </div>
  );
}

function SectionCard(props: {
  id?: string;
  step: number | string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={props.id}
      className="scroll-mt-6 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <header className="flex items-center justify-between gap-3 border-b border-zinc-100 bg-gradient-to-r from-zinc-50 to-white px-5 py-3.5">
        <div className="flex items-center gap-3">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-violet-100 text-sm font-bold text-violet-700 ring-1 ring-inset ring-violet-200">
            {props.step}
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-zinc-900">
              {props.title}
            </h2>
            {props.subtitle && (
              <p className="text-[11px] text-zinc-500">{props.subtitle}</p>
            )}
          </div>
        </div>
      </header>
      <div className="p-5">{props.children}</div>
    </section>
  );
}

const stepDefinitions = [
  { id: "step-1", label: "ベースを選ぶ", key: "base" as const },
  { id: "step-2", label: "パラメータ", key: "params" as const },
  { id: "step-3", label: "還元率調整", key: "rate" as const },
  { id: "step-4", label: "賞行ポリシー", key: "policy" as const },
  { id: "step-5", label: "指名カード", key: "pinned" as const },
];

type StepStatus = {
  base: boolean;
  params: boolean;
  rate: boolean;
  policy: boolean;
  pinned: boolean;
};

function Sidebar(props: {
  stepStatus: StepStatus;
  canGenerate: boolean;
  onGenerate: () => void;
  saveState: SaveState;
}) {
  const { stepStatus, canGenerate, onGenerate, saveState } = props;

  const handleJump = (id: string) => {
    if (typeof window === "undefined") return;
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-zinc-800 bg-zinc-950 text-zinc-100 lg:flex">
      <div className="border-b border-zinc-800 px-5 py-5">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 text-white">
            <RefreshCw className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight">
              オリパを再構成
            </div>
            <div className="text-[10px] text-zinc-400">
              在庫 × 相場 リフレッシュ
            </div>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          ステップ
        </div>
        {stepDefinitions.map((step, index) => {
          const done = stepStatus[step.key];
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => handleJump(step.id)}
              className="group flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm text-zinc-300 transition hover:bg-zinc-900 hover:text-white"
            >
              <span
                className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-semibold transition ${
                  done
                    ? "bg-violet-500 text-white"
                    : "bg-zinc-800 text-zinc-400 group-hover:bg-zinc-700 group-hover:text-zinc-200"
                }`}
              >
                {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <span className="flex-1">{step.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-zinc-800 px-3 py-3 space-y-2">
        <SaveIndicator state={saveState} />
        <Button
          onClick={onGenerate}
          disabled={!canGenerate}
          className="w-full gap-2 bg-violet-500 text-white hover:bg-violet-400 disabled:bg-zinc-800 disabled:text-zinc-500"
        >
          <RefreshCw className="h-4 w-4" />
          再構成する
        </Button>
        <p className="text-center text-[10px] leading-snug text-zinc-500">
          {canGenerate
            ? "必須項目が揃いました。実行できます。"
            : "ベース と 必須項目 (*) を入力してください"}
        </p>
      </div>
    </aside>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const base =
    "flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium";
  if (state.kind === "saving") {
    return (
      <div className={`${base} bg-zinc-900 text-zinc-300`}>
        <LoaderCircle className="h-3 w-3 animate-spin" />
        保存中…
      </div>
    );
  }
  if (state.kind === "saved") {
    const time = new Date(state.at).toLocaleTimeString("ja-JP", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    return (
      <div className={`${base} bg-emerald-500/15 text-emerald-300`}>
        <CloudCheck className="h-3 w-3" />
        保存済み（{time}）
      </div>
    );
  }
  if (state.kind === "error") {
    return (
      <div
        className={`${base} bg-red-500/15 text-red-300`}
        title={state.message}
      >
        <CloudOff className="h-3 w-3" />
        保存に失敗
      </div>
    );
  }
  return (
    <div className={`${base} bg-zinc-900 text-zinc-500`}>
      <CloudCheck className="h-3 w-3" />
      変更を待機中
    </div>
  );
}

function Hero(props: {
  stepStatus: StepStatus;
  lockedRows: number;
  pinnedFilled: number;
}) {
  const { stepStatus, lockedRows, pinnedFilled } = props;
  return (
    <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 via-indigo-600 to-zinc-900 p-6 text-white shadow-md">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-violet-100">
            <RefreshCw className="h-3 w-3" />
            Oripa Refresher
          </div>
          <h1 className="mt-3 text-2xl font-semibold leading-tight tracking-tight">
            在庫枯渇 × 相場変動 をワンクリックで反映する
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-violet-100">
            売れている構成を <b className="text-white">ベース</b> にして、
            <b className="text-white">固定したい賞行</b> と{" "}
            <b className="text-white">必ず使うカード</b>{" "}
            だけを残し、残りを在庫から自動で差し替えます。
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
          <HeroChip
            done={stepStatus.base}
            label="ベース選択"
            value={stepStatus.base ? "完了" : "未"}
          />
          <HeroChip
            done={stepStatus.params}
            label="必須パラメータ"
            value={stepStatus.params ? "完了" : "未入力"}
          />
          <HeroChip done label="🔒 固定行" value={`${lockedRows} 行`} />
          <HeroChip done label="📌 指名カード" value={`${pinnedFilled} 件`} />
        </div>
      </div>
    </section>
  );
}

function HeroChip(props: { done: boolean; label: string; value: string }) {
  return (
    <div
      className={`rounded-lg border border-white/10 bg-white/5 px-3 py-2 backdrop-blur-sm ${
        props.done ? "" : "opacity-80"
      }`}
    >
      <div className="text-[10px] uppercase tracking-wider text-violet-100">
        {props.label}
      </div>
      <div className="text-sm font-semibold text-white">{props.value}</div>
    </div>
  );
}

function BaseSourcePicker(props: {
  sourceMode: SourceMode;
  setSourceMode: (mode: SourceMode) => void;
  scaleFilter: ScaleFilter;
  setScaleFilter: (value: ScaleFilter) => void;
  priceMin: number | "";
  setPriceMin: (value: number | "") => void;
  priceMax: number | "";
  setPriceMax: (value: number | "") => void;
  nameQuery: string;
  setNameQuery: (value: string) => void;
  filteredModels: OripaModel[];
  selectedModelId: string | null;
  setSelectedModelId: (id: string) => void;
  totalCount: number;
  csvFileName: string | null;
  setCsvFileName: (name: string | null) => void;
}) {
  const {
    sourceMode,
    setSourceMode,
    scaleFilter,
    setScaleFilter,
    priceMin,
    setPriceMin,
    priceMax,
    setPriceMax,
    nameQuery,
    setNameQuery,
    filteredModels,
    selectedModelId,
    setSelectedModelId,
    totalCount,
    csvFileName,
    setCsvFileName,
  } = props;

  return (
    <Tabs value={sourceMode} onValueChange={(v) => setSourceMode(v as SourceMode)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList className="bg-zinc-100">
          <TabsTrigger value="model" className="gap-2 data-[state=active]:bg-white">
            <History className="h-3.5 w-3.5" />
            過去のロット履歴
          </TabsTrigger>
          <TabsTrigger value="csv" className="gap-2 data-[state=active]:bg-white">
            <Upload className="h-3.5 w-3.5" />
            CSV を取り込む
          </TabsTrigger>
        </TabsList>
        {sourceMode === "model" && (
          <span className="text-xs text-zinc-500">
            {filteredModels.length} / {totalCount} 件のロット
          </span>
        )}
      </div>

      <TabsContent value="model" className="mt-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider text-zinc-500">
            ターゲット
          </span>
          <ScaleChip
            active={scaleFilter === "all"}
            onClick={() => setScaleFilter("all")}
            label="すべて"
          />
          {scales.map((scale) => (
            <ScaleChip
              key={scale}
              active={scaleFilter === scale}
              onClick={() => setScaleFilter(scale)}
              label={`${scaleEmojis[scale]} ${scaleLabels[scale]}`}
              tone={scale}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-zinc-500">単価</span>
            <Input
              inputMode="numeric"
              value={priceMin === "" ? "" : String(priceMin)}
              onChange={(event) => {
                const raw = event.target.value.replace(/[,\s]/g, "");
                if (raw === "") setPriceMin("");
                else if (/^\d+$/.test(raw)) setPriceMin(Number(raw));
              }}
              placeholder="下限"
              className="h-8 w-24 tabular-nums"
            />
            <span className="text-[11px] text-zinc-400">〜</span>
            <Input
              inputMode="numeric"
              value={priceMax === "" ? "" : String(priceMax)}
              onChange={(event) => {
                const raw = event.target.value.replace(/[,\s]/g, "");
                if (raw === "") setPriceMax("");
                else if (/^\d+$/.test(raw)) setPriceMax(Number(raw));
              }}
              placeholder="上限"
              className="h-8 w-24 tabular-nums"
            />
          </div>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <Input
              value={nameQuery}
              onChange={(event) => setNameQuery(event.target.value)}
              placeholder="ロット名で検索"
              className="h-8 pl-8"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredModels.map((model) => (
            <LotHistoryCard
              key={model.id}
              model={model}
              selected={sourceMode === "model" && model.id === selectedModelId}
              onPick={() => setSelectedModelId(model.id)}
            />
          ))}
          {filteredModels.length === 0 && (
            <div className="col-span-full rounded-lg border border-dashed border-zinc-300 px-3 py-8 text-center text-xs text-zinc-500">
              条件に合うロットがありません。
            </div>
          )}
        </div>
      </TabsContent>

      <TabsContent value="csv" className="mt-4">
        <CsvDropZone
          csvFileName={csvFileName}
          setCsvFileName={(name) => {
            setCsvFileName(name);
            if (name) setSourceMode("csv");
          }}
        />
      </TabsContent>
    </Tabs>
  );
}

function LotHistoryCard(props: {
  model: OripaModel;
  selected: boolean;
  onPick: () => void;
}) {
  const { model, selected, onPick } = props;
  return (
    <button
      type="button"
      onClick={onPick}
      className={`group relative flex flex-col gap-3 overflow-hidden rounded-xl border p-4 text-left transition ${
        selected
          ? "border-violet-400 bg-gradient-to-br from-violet-50 to-white ring-2 ring-violet-200"
          : "border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-sm"
      }`}
    >
      {selected && (
        <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-violet-500 text-white">
          <CheckCircle2 className="h-3.5 w-3.5" />
        </span>
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-zinc-900">
            {model.name}
          </div>
          <div className="mt-0.5 text-[11px] text-zinc-500">
            {formatYen(model.unitPriceYen)} ・ {formatSeats(model.totalSeats)}
          </div>
        </div>
        <Badge
          variant="secondary"
          className={`shrink-0 border text-[11px] ${scaleStyles[model.scale]}`}
        >
          {scaleEmojis[model.scale]} {scaleLabels[model.scale]}
        </Badge>
      </div>

      <p className="line-clamp-2 text-[11px] leading-relaxed text-zinc-600">
        {model.tagline}
      </p>

      <div className="grid grid-cols-3 gap-2 border-t border-zinc-100 pt-3 text-[11px]">
        <Stat label="前回還元率" value={`${(model.lastReturnRate * 100).toFixed(1)}%`} />
        <Stat
          label="発送pt率"
          value={`${(model.lastShippingPtRate * 100).toFixed(0)}%`}
        />
        <Stat label="経過" value={`${model.daysSinceLastUse}日`} />
      </div>

      <div className="flex items-center gap-1.5 pt-1">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] ${statusStyles[model.status]}`}
        >
          {model.status === "hot" && <Flame className="h-3 w-3" />}
          {model.status === "steady" && <Activity className="h-3 w-3" />}
          {model.status === "cooling" && <Snowflake className="h-3 w-3" />}
          {statusLabels[model.status]}
        </span>
      </div>
    </button>
  );
}

function Stat(props: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] text-zinc-500">{props.label}</div>
      <div className="font-semibold tabular-nums text-zinc-900">
        {props.value}
      </div>
    </div>
  );
}

function ScaleChip(props: {
  active: boolean;
  onClick: () => void;
  label: string;
  tone?: OripaScale;
}) {
  const baseTone = props.tone ? scaleStyles[props.tone] : "";
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={`rounded-full border px-3 py-1 text-xs transition ${
        props.active
          ? props.tone
            ? `${baseTone} ring-2 ring-offset-1 ring-offset-white ring-slate-300`
            : "bg-slate-900 text-white border-slate-900"
          : props.tone
            ? `${baseTone} opacity-70 hover:opacity-100`
            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
      }`}
    >
      {props.label}
    </button>
  );
}

function CsvDropZone(props: {
  csvFileName: string | null;
  setCsvFileName: (name: string | null) => void;
}) {
  const { csvFileName, setCsvFileName } = props;
  const inputRef = useRef<HTMLInputElement>(null);

  const onPick = () => inputRef.current?.click();

  const onFile = (file: File | null | undefined) => {
    if (!file) return;
    setCsvFileName(file.name);
  };

  if (csvFileName) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500/10 text-emerald-700">
            <FileCheck2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-emerald-700">
              ベース CSV
            </div>
            <div className="truncate text-sm font-medium text-zinc-900">
              {csvFileName}
            </div>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setCsvFileName(null)}
          className="gap-1"
        >
          <X className="h-3.5 w-3.5" />
          解除
        </Button>
      </div>
    );
  }

  return (
    <div
      onClick={onPick}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        onFile(event.dataTransfer.files?.[0]);
      }}
      className="group relative flex cursor-pointer items-center gap-4 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50/40 p-5 transition hover:border-violet-300 hover:bg-white"
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(event) => onFile(event.target.files?.[0])}
      />
      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-sm transition group-hover:scale-105">
        <Upload className="h-5 w-5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-zinc-900">
          ベースCSV をドロップ or クリック
        </div>
        <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
          必須列: grade_level / exchange_point / masta_product_id / quality / shipping_exchange_mode / count（category 不要）
        </p>
      </div>
      <kbd className="hidden rounded-md border border-zinc-200 bg-white px-2 py-1 text-[10px] text-zinc-500 sm:inline-flex">
        Drop here
      </kbd>
    </div>
  );
}

function ParametersForm(props: {
  params: Parameters;
  setParams: (next: Parameters) => void;
  marketMode: MarketMode;
  setMarketMode: (mode: MarketMode) => void;
  marketDate: string;
  setMarketDate: (value: string) => void;
}) {
  const {
    params,
    setParams,
    marketMode,
    setMarketMode,
    marketDate,
    setMarketDate,
  } = props;
  const setKey = <K extends keyof Parameters>(key: K, value: Parameters[K]) =>
    setParams({ ...params, [key]: value });

  const matchedPresetId = useMemo(() => {
    return presets.find(
      (preset) =>
        preset.values.unitPriceYen === params.unitPriceYen &&
        preset.values.totalSeats === params.totalSeats &&
        preset.values.loserCoinback === params.loserCoinback &&
        preset.values.targetReturnRate === params.targetReturnRate &&
        preset.values.toleranceCoinPercent === params.toleranceCoinPercent
    )?.id;
  }, [params]);

  const applyPreset = (preset: Preset) =>
    setParams({
      ...params,
      ...preset.values,
    });

  return (
    <div className="space-y-5">
      <div>
        <Label className="mb-2 block text-[11px] uppercase tracking-wider text-zinc-500">
          プリセット
        </Label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {presets.map((preset) => {
            const active = matchedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`group flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                  active
                    ? "border-violet-400 bg-gradient-to-br from-violet-50 to-white shadow-sm ring-1 ring-violet-200"
                    : "border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-sm"
                }`}
              >
                <span className="text-2xl leading-none">{preset.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-900">
                      {preset.label}
                    </span>
                    {active && (
                      <Badge className="bg-violet-500 text-white hover:bg-violet-500">
                        適用中
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-zinc-500">
                    {preset.description}
                  </p>
                  <div className="mt-1.5 text-[10px] tabular-nums text-zinc-400">
                    {formatYen(preset.values.unitPriceYen as number)} ・{" "}
                    {(preset.values.totalSeats as number).toLocaleString("ja-JP")}口 ・{" "}
                    {preset.values.targetReturnRate}%
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-zinc-50/40 p-4">
        <div className="mb-3 text-[11px] uppercase tracking-wider text-zinc-500">
          数値パラメータ
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <NumField
            label="単価（円）"
            required
            value={params.unitPriceYen}
            onChange={(value) => setKey("unitPriceYen", value)}
          />
          <NumField
            label="口数"
            required
            value={params.totalSeats}
            onChange={(value) => setKey("totalSeats", value)}
          />
          <NumField
            label="下枠設定コイン数"
            required
            highlight
            value={params.loserCoinback}
            onChange={(value) => setKey("loserCoinback", value)}
          />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <SliderField
            label="目標還元率"
            value={
              typeof params.targetReturnRate === "number"
                ? params.targetReturnRate
                : 97
            }
            onChange={(value) => setKey("targetReturnRate", value)}
            min={80}
            max={100}
            step={0.5}
            suffix="%"
            tone="violet"
          />
          <SliderField
            label="設定コイン数の許容誤差"
            value={
              typeof params.toleranceCoinPercent === "number"
                ? params.toleranceCoinPercent
                : 5
            }
            onChange={(value) => setKey("toleranceCoinPercent", value)}
            min={0}
            max={20}
            step={0.5}
            suffix="%"
            tone="amber"
            helperText="広げるほど差替候補が多くなります"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-violet-200 bg-violet-50/50 p-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex shrink-0 items-center gap-2">
          <div className="grid h-7 w-7 place-items-center rounded-md bg-violet-500/10 text-violet-700">
            <Calendar className="h-3.5 w-3.5" />
          </div>
          <div>
            <div className="text-xs font-medium text-violet-900">
              相場参照日
            </div>
            <div className="text-[10px] text-violet-700/80">
              差替候補の価格をいつの時点で見るか
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <button
            type="button"
            onClick={() => setMarketMode("today")}
            className={`rounded-full border px-3 py-1 text-xs transition ${
              marketMode === "today"
                ? "border-violet-500 bg-violet-500 text-white"
                : "border-violet-200 bg-white text-violet-800 hover:bg-violet-100"
            }`}
          >
            本日
          </button>
          <button
            type="button"
            onClick={() => setMarketMode("specific")}
            className={`rounded-full border px-3 py-1 text-xs transition ${
              marketMode === "specific"
                ? "border-violet-500 bg-violet-500 text-white"
                : "border-violet-200 bg-white text-violet-800 hover:bg-violet-100"
            }`}
          >
            日付指定
          </button>
          <Input
            type="date"
            value={marketDate}
            onChange={(event) => {
              setMarketDate(event.target.value);
              setMarketMode("specific");
            }}
            className="h-8 w-[160px] border-violet-200 tabular-nums"
          />
        </div>
      </div>
    </div>
  );
}

function SliderField(props: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  tone?: "violet" | "amber";
  helperText?: string;
}) {
  const tone = props.tone ?? "violet";
  const valueColor =
    tone === "violet"
      ? "text-violet-700 bg-violet-100 ring-violet-200"
      : "text-amber-700 bg-amber-100 ring-amber-200";
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <Label className="text-xs text-zinc-700">{props.label}</Label>
        <span
          className={`rounded-md px-2 py-0.5 text-sm font-semibold tabular-nums ring-1 ring-inset ${valueColor}`}
        >
          {props.value.toFixed(1)}
          {props.suffix}
        </span>
      </div>
      <Slider
        value={[props.value]}
        onValueChange={(values) => props.onChange(values[0])}
        min={props.min}
        max={props.max}
        step={props.step}
        className="mt-3"
      />
      <div className="mt-1 flex justify-between text-[10px] tabular-nums text-zinc-400">
        <span>
          {props.min}
          {props.suffix}
        </span>
        <span>
          {props.max}
          {props.suffix}
        </span>
      </div>
      {props.helperText && (
        <p className="mt-1 text-[10px] leading-snug text-zinc-500">
          {props.helperText}
        </p>
      )}
    </div>
  );
}

function NumField(props: {
  label: string;
  value: number | "";
  onChange: (value: number | "") => void;
  required?: boolean;
  highlight?: boolean;
  suffix?: string;
  allowDecimal?: boolean;
  helperText?: string;
}) {
  const validRe = props.allowDecimal ? /^\d*\.?\d*$/ : /^\d+$/;
  return (
    <div>
      <Label className="text-xs text-slate-600">
        {props.label}
        {props.required && <span className="ml-1 text-red-500">*</span>}
      </Label>
      <div className="relative mt-1.5">
        <Input
          inputMode={props.allowDecimal ? "decimal" : "numeric"}
          value={props.value === "" ? "" : String(props.value)}
          onChange={(event) => {
            const raw = event.target.value.replace(/[,\s]/g, "");
            if (raw === "") props.onChange("");
            else if (validRe.test(raw)) props.onChange(Number(raw));
          }}
          className={`tabular-nums ${
            props.highlight && props.value === ""
              ? "border-red-300 focus-visible:ring-red-200"
              : ""
          } ${props.suffix ? "pr-7" : ""}`}
        />
        {props.suffix && (
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
            {props.suffix}
          </span>
        )}
      </div>
      {props.helperText && (
        <p className="mt-1 text-[11px] leading-snug text-slate-500">
          {props.helperText}
        </p>
      )}
    </div>
  );
}

function AdjustmentForm(props: {
  tolerance: ToleranceWindow;
  setTolerance: (next: ToleranceWindow) => void;
  rules: AdjustmentRule[];
  setRules: (next: AdjustmentRule[]) => void;
  estimate: number | null;
}) {
  const { tolerance, setTolerance, rules, setRules, estimate } = props;

  const setLower = (value: number | "") =>
    setTolerance({ ...tolerance, lowerOffset: value });
  const setUpper = (value: number | "") =>
    setTolerance({ ...tolerance, upperOffset: value });

  const updateRule = (id: string, partial: Partial<AdjustmentRule>) =>
    setRules(
      rules.map((rule) => (rule.id === id ? { ...rule, ...partial } : rule))
    );

  const moveRule = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rules.length) return;
    const next = [...rules];
    [next[index], next[target]] = [next[target], next[index]];
    setRules(next.map((rule, i) => ({ ...rule, order: i + 1 })));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
        ※ 在庫の使用度ルールの範囲内で調整されます。
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700">
        <span>許容幅（目標±オフセット）:</span>
        <span className="text-slate-500">下限</span>
        <span className="text-slate-400">+</span>
        <Input
          inputMode="decimal"
          value={tolerance.lowerOffset === "" ? "" : String(tolerance.lowerOffset)}
          onChange={(event) => {
            const raw = event.target.value.replace(/[,\s]/g, "");
            if (raw === "") setLower("");
            else if (/^\d*\.?\d*$/.test(raw)) setLower(Number(raw));
          }}
          className="h-8 w-20 tabular-nums"
        />
        <span className="text-slate-500">%</span>
        <span className="text-slate-500">上限</span>
        <span className="text-slate-400">+</span>
        <Input
          inputMode="decimal"
          value={tolerance.upperOffset === "" ? "" : String(tolerance.upperOffset)}
          onChange={(event) => {
            const raw = event.target.value.replace(/[,\s]/g, "");
            if (raw === "") setUpper("");
            else if (/^\d*\.?\d*$/.test(raw)) setUpper(Number(raw));
          }}
          className="h-8 w-20 tabular-nums"
        />
        <span className="text-slate-500">%</span>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs text-slate-700">
          <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
          調整ルール（上から優先。各等は枚数下限〜上限の範囲で増減）
        </div>
        <ul className="space-y-2">
          {rules.map((rule, index) => (
            <li
              key={rule.id}
              className={`flex flex-col gap-2 rounded-md border px-3 py-2.5 sm:flex-row sm:items-center ${
                rule.enabled
                  ? "border-slate-200 bg-white"
                  : "border-slate-200 bg-slate-50/70 text-slate-500"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-slate-100 text-[11px] font-semibold text-slate-600">
                  {rule.order}
                </span>
                <span className="text-sm">{rule.label}</span>
              </div>

              <div className="ml-auto flex items-center gap-3">
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <span>枚数</span>
                  <Input
                    inputMode="numeric"
                    value={rule.minQty === "" ? "" : String(rule.minQty)}
                    onChange={(event) => {
                      const raw = event.target.value.replace(/[,\s]/g, "");
                      if (raw === "") updateRule(rule.id, { minQty: "" });
                      else if (/^\d+$/.test(raw))
                        updateRule(rule.id, { minQty: Number(raw) });
                    }}
                    className="h-7 w-16 tabular-nums"
                  />
                  <span className="text-slate-400">〜</span>
                  <Input
                    value={
                      rule.maxQty === "infinity"
                        ? "∞"
                        : rule.maxQty === ""
                          ? ""
                          : String(rule.maxQty)
                    }
                    onChange={(event) => {
                      const raw = event.target.value.replace(/[,\s]/g, "");
                      if (raw === "" || raw === "∞")
                        updateRule(rule.id, { maxQty: "infinity" });
                      else if (/^\d+$/.test(raw))
                        updateRule(rule.id, { maxQty: Number(raw) });
                    }}
                    className="h-7 w-16 tabular-nums"
                  />
                </div>

                <div className="flex flex-col">
                  <button
                    type="button"
                    aria-label="優先度を上げる"
                    onClick={() => moveRule(index, -1)}
                    className="grid h-4 w-5 place-items-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    disabled={index === 0}
                  >
                    <ChevronUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="優先度を下げる"
                    onClick={() => moveRule(index, 1)}
                    className="grid h-4 w-5 place-items-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    disabled={index === rules.length - 1}
                  >
                    <ChevronDown className="h-3 w-3" />
                  </button>
                </div>

                <Checkbox
                  checked={rule.enabled}
                  onCheckedChange={(value) =>
                    updateRule(rule.id, { enabled: Boolean(value) })
                  }
                  aria-label="このルールを有効にする"
                />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-baseline gap-2 pt-2 text-sm">
        <span className="text-slate-700">調整前還元率（クライアント試算）:</span>
        <span className="font-mono text-slate-900">
          {estimate === null ? "—" : `${(estimate * 100).toFixed(2)}%`}
        </span>
        <span className="text-xs text-slate-500">
          {estimate === null
            ? "（単価・口数・下枠を入力）"
            : "（調整後は「生成」で確定）"}
        </span>
      </div>
    </div>
  );
}

function ResultPreview(props: {
  sourceLabel: string;
  summary: string;
  swapPlan: { grade: GradeLevel; locked: number; swappable: number }[];
  pinnedCount: number;
  onClose: () => void;
}) {
  return (
    <Card className="border-emerald-200 bg-emerald-50/40">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          再構成プラン（プレビュー）
        </CardTitle>
        <Button size="icon" variant="ghost" onClick={props.onClose} aria-label="閉じる">
          <X className="h-4 w-4" />
        </Button>
      </CardHeader>
      <Separator />
      <CardContent className="space-y-3 pt-4 text-sm text-slate-800">
        <div>
          <div className="text-[11px] text-slate-500">入力</div>
          <div className="font-medium">{props.sourceLabel}</div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">パラメータ</div>
          <div>{props.summary}</div>
        </div>

        <div>
          <div className="mb-2 text-[11px] text-slate-500">
            賞別の再構成プラン（固定 / 差替可）
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {props.swapPlan.map(({ grade, locked, swappable }) => (
              <div
                key={grade}
                className={`rounded-md border px-3 py-2 text-xs ${gradeAccent[grade]}`}
              >
                <div className="font-medium text-slate-800">
                  {gradeLabels[grade]}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-slate-700">
                  <Lock className="h-3 w-3 text-slate-500" />
                  固定 {locked}
                  <span className="text-slate-400">/</span>
                  <Unlock className="h-3 w-3 text-slate-500" />
                  差替可 {swappable}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            指名カード: <b>{props.pinnedCount} 件</b>{" "}
            は差替可枠の中で必ず採用されます。
          </p>
        </div>

        <div className="rounded-md border border-emerald-200 bg-white p-3 text-xs text-slate-600">
          <div className="mb-1 font-medium text-slate-800">
            この先で生成される予定のもの
          </div>
          <ul className="list-disc space-y-0.5 pl-4">
            <li>差替可枠の在庫からの再選定（相場参照日の価格で評価）</li>
            <li>指名カードを必ず含めた賞行（重複なし）</li>
            <li>調整後の還元率と各等の枚数（許容誤差の範囲内）</li>
            <li>V5入稿用の CSV（grade_level / exchange_point / masta_product_id / quality / shipping_exchange_mode / count）</li>
          </ul>
          <div className="mt-2 text-[11px] text-slate-500">
            在庫接続・相場API・差替ロジックは次の段階（5ヶ月目以降）で実装します。
          </div>
        </div>
        <div className="flex justify-end">
          <Button size="sm" variant="outline" disabled className="gap-2">
            <ArrowDownToLine className="h-4 w-4" />
            CSV をダウンロード（差替ロジック未実装）
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function BaseRowPolicy(props: {
  baseRows: BaseRow[];
  setBaseRows: (next: BaseRow[]) => void;
}) {
  const { baseRows, setBaseRows } = props;
  const groups = groupBaseRowsByGrade(baseRows);

  const updateRow = (id: string, partial: Partial<BaseRow>) =>
    setBaseRows(
      baseRows.map((row) => (row.id === id ? { ...row, ...partial } : row))
    );

  const lockedCount = baseRows.filter((row) => row.locked).length;
  const swappableCount = baseRows.length - lockedCount;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-md border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-slate-700">
        <div className="flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-slate-500" />
          <span>固定 {lockedCount} 行</span>
        </div>
        <span className="text-slate-300">/</span>
        <div className="flex items-center gap-1.5">
          <Unlock className="h-3.5 w-3.5 text-slate-500" />
          <span>差替可 {swappableCount} 行</span>
        </div>
        <span className="ml-auto text-[11px] text-slate-500">
          🔒 にした行は再構成しても変わりません。価格振れ幅は差替可枠で許容する相場の動き幅。
        </span>
      </div>

      <div className="space-y-3">
        {groups.map(({ grade, rows }) => (
          <div
            key={grade}
            className={`rounded-md border ${gradeAccent[grade]}`}
          >
            <div className="flex items-center justify-between px-3 py-2">
              <div className="flex items-center gap-2">
                <Badge className={gradeBadge[grade]}>{gradeLabels[grade]}</Badge>
                <span className="text-xs text-slate-600">{rows.length} 行</span>
              </div>
              <div className="text-[11px] text-slate-500">
                固定 {rows.filter((r) => r.locked).length} / 差替可 {rows.filter((r) => !r.locked).length}
              </div>
            </div>
            <div className="border-t border-slate-200 bg-white">
              <ul className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <li
                    key={row.id}
                    className="grid grid-cols-12 items-center gap-2 px-3 py-2.5"
                  >
                    <div className="col-span-12 sm:col-span-3">
                      <div className="text-[11px] text-slate-500">
                        PT / マスタID
                      </div>
                      <div className="font-mono text-sm text-slate-800">
                        {row.productId.toLocaleString("ja-JP")}
                      </div>
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <div className="text-[11px] text-slate-500">枚数</div>
                      <div className="text-sm tabular-nums text-slate-800">
                        {row.count.toLocaleString("ja-JP")}
                      </div>
                    </div>
                    <div className="col-span-8 sm:col-span-3">
                      <Label className="text-[11px] text-slate-500">
                        価格振れ幅（差替可枠）
                      </Label>
                      <div className="mt-1 flex items-center gap-1">
                        {priceVariances.map((value) => {
                          const active = row.priceVariance === value;
                          const disabled = row.locked;
                          return (
                            <button
                              key={value}
                              type="button"
                              disabled={disabled}
                              onClick={() =>
                                updateRow(row.id, { priceVariance: value })
                              }
                              className={`rounded border px-2 py-0.5 text-[11px] transition ${
                                disabled
                                  ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
                                  : active
                                    ? "border-slate-900 bg-slate-900 text-white"
                                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              ±{value}%
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="col-span-12 sm:col-span-3">
                      <Label className="text-[11px] text-slate-500">
                        メモ
                      </Label>
                      <Input
                        value={row.note ?? ""}
                        onChange={(event) =>
                          updateRow(row.id, { note: event.target.value })
                        }
                        placeholder="例: 看板カード / 高アド率枠"
                        className="mt-1 h-8 text-xs"
                      />
                    </div>
                    <div className="col-span-12 flex justify-end sm:col-span-1 sm:justify-center">
                      <button
                        type="button"
                        onClick={() => updateRow(row.id, { locked: !row.locked })}
                        className={`flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] transition ${
                          row.locked
                            ? "border-amber-300 bg-amber-100 text-amber-900"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                        aria-pressed={row.locked}
                        title={row.locked ? "固定（差替不可）" : "差替可"}
                      >
                        {row.locked ? (
                          <>
                            <Lock className="h-3.5 w-3.5" />
                            固定
                          </>
                        ) : (
                          <>
                            <Unlock className="h-3.5 w-3.5" />
                            差替可
                          </>
                        )}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PinnedCardsEditor(props: {
  pinnedCards: PinnedCard[];
  setPinnedCards: (next: PinnedCard[]) => void;
}) {
  const { pinnedCards, setPinnedCards } = props;

  const updatePin = (id: string, partial: Partial<PinnedCard>) =>
    setPinnedCards(
      pinnedCards.map((pin) => (pin.id === id ? { ...pin, ...partial } : pin))
    );

  const addPin = (grade: GradeLevel) =>
    setPinnedCards([...pinnedCards, emptyPin(grade)]);

  const removePin = (id: string) =>
    setPinnedCards(pinnedCards.filter((pin) => pin.id !== id));

  const grades: GradeLevel[] = [1, 2, 3, 99];

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-md border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-900">
        <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-600" />
        <div>
          差替可枠の中で <b>必ず採用</b> したいカードを登録します。重複はチェックされ、ベース行と同じIDは自動でマージされます。
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {grades.map((grade) => (
          <Button
            key={grade}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => addPin(grade)}
            className="gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            {gradeLabels[grade]} に追加
          </Button>
        ))}
      </div>

      <ul className="space-y-2">
        {pinnedCards.map((pin) => (
          <li
            key={pin.id}
            className="grid grid-cols-12 items-end gap-2 rounded-md border border-slate-200 bg-white px-3 py-2.5"
          >
            <div className="col-span-3 sm:col-span-2">
              <Label className="text-[11px] text-slate-500">等</Label>
              <select
                value={pin.grade}
                onChange={(event) =>
                  updatePin(pin.id, {
                    grade: Number(event.target.value) as GradeLevel,
                  })
                }
                className="mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs"
              >
                {grades.map((g) => (
                  <option key={g} value={g}>
                    {gradeLabels[g]}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-9 sm:col-span-3">
              <Label className="text-[11px] text-slate-500">
                PT / マスタID
              </Label>
              <Input
                value={pin.productId === "" ? "" : String(pin.productId)}
                onChange={(event) => {
                  const raw = event.target.value.replace(/[,\s]/g, "");
                  if (raw === "") updatePin(pin.id, { productId: "" });
                  else if (/^\d+$/.test(raw))
                    updatePin(pin.id, { productId: Number(raw) });
                }}
                placeholder="例: 274000"
                className="mt-1 h-8 tabular-nums"
              />
            </div>
            <div className="col-span-4 sm:col-span-2">
              <Label className="text-[11px] text-slate-500">枚数</Label>
              <Input
                value={pin.count === "" ? "" : String(pin.count)}
                onChange={(event) => {
                  const raw = event.target.value.replace(/[,\s]/g, "");
                  if (raw === "") updatePin(pin.id, { count: "" });
                  else if (/^\d+$/.test(raw))
                    updatePin(pin.id, { count: Number(raw) });
                }}
                placeholder="例: 1"
                className="mt-1 h-8 text-right tabular-nums"
              />
            </div>
            <div className="col-span-7 sm:col-span-4">
              <Label className="text-[11px] text-slate-500">メモ</Label>
              <Input
                value={pin.note ?? ""}
                onChange={(event) =>
                  updatePin(pin.id, { note: event.target.value })
                }
                placeholder="例: 看板 / SNS反応が良かった"
                className="mt-1 h-8 text-xs"
              />
            </div>
            <div className="col-span-1 flex justify-end">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => removePin(pin.id)}
                aria-label="削除"
                className="h-8 w-8 text-red-600 hover:text-red-700"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </li>
        ))}
        {pinnedCards.length === 0 && (
          <li className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-6 text-center text-xs text-slate-500">
            指名カードはまだありません。上の「○等 に追加」から登録できます。
          </li>
        )}
      </ul>
    </div>
  );
}

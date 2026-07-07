"use server";

import { saveConfig, type ConfigSnapshot } from "@/lib/config-repo";

// クライアントから呼ばれる保存アクション。
// 現状は「認証なし・全員が同じ 'default' レコードを書き換える」MVP実装。
// 実運用ではここで session 取得と権限チェックを行う。
export async function saveConfigAction(
  snapshot: Omit<ConfigSnapshot, "updatedAt">
): Promise<{ ok: true; savedAt: string } | { ok: false; error: string }> {
  try {
    await saveConfig(snapshot);
    return { ok: true, savedAt: new Date().toISOString() };
  } catch (e) {
    console.error("[saveConfigAction] failed", e);
    return {
      ok: false,
      error: e instanceof Error ? e.message : "保存に失敗しました",
    };
  }
}

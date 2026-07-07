import { CockpitClient } from "./cockpit-client";
import {
  loadConfig,
  DEFAULT_CONFIG_ID,
  type ConfigSnapshot,
} from "@/lib/config-repo";
import {
  defaultBaseRows,
  defaultParameters,
  defaultPinnedCards,
  defaultRules,
  defaultTolerance,
} from "@/lib/oripa-generator";

export const dynamic = "force-dynamic";

export default async function Page() {
  const stored = await loadConfig();

  const initial: ConfigSnapshot = stored ?? {
    id: DEFAULT_CONFIG_ID,
    name: "無題の構成",
    params: defaultParameters,
    tolerance: defaultTolerance,
    rules: defaultRules,
    baseRows: defaultBaseRows,
    pinnedCards: defaultPinnedCards,
    updatedAt: new Date().toISOString(),
  };

  return <CockpitClient initial={initial} />;
}

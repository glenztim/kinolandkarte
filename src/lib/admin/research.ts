import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { VERIFY_FIELD_KEYS, type ResearchKey } from "./verifyFields";

/**
 * Loads the output of the cinema-research pipeline (scripts/cinema-research)
 * so the review screen can show WHY the database says what it says.
 *
 * Two local files are read (both are produced by scripts, neither is
 * touched here):
 *   - data/cinema-research/runs/<run>/sanitized.json
 *       what the pipeline found per cinema: a value, a confidence, and the
 *       text snippets / URLs it was based on.
 *   - data/import/cinema_research_import_plan.json
 *       what the Sep-2026 import actually changed in the database
 *       (field, old value -> new value).
 *
 * Change RESEARCH_RUN_ID in .env to look at a different run.
 */
const RUN_ID = process.env.RESEARCH_RUN_ID ?? "full-2026-09-21";
const SANITIZED_PATH = join(process.cwd(), "data", "cinema-research", "runs", RUN_ID, "sanitized.json");
const IMPORT_PLAN_PATH = join(process.cwd(), "data", "import", "cinema_research_import_plan.json");

const MAX_EVIDENCE_PER_FEATURE = 3;

export interface ResearchEvidence {
  sourceUrl: string;
  snippet: string;
}

export interface ResearchFeature {
  /** true = pipeline found it, false = pipeline found an explicit "no". Unknown is never stored. */
  value: boolean;
  confidence: number;
  /** "chain_or_domain" = evidence came from a page shared by several cinemas. */
  scope: "cinema" | "chain_or_domain" | null;
  evidence: ResearchEvidence[];
}

/** What the import changed. Booleans for flags; for `has_3d` the enum value or null. */
export type ImportValue = boolean | string | null;
export interface ImportChange {
  from: ImportValue;
  to: ImportValue;
}

export interface ResearchInfo {
  features: Partial<Record<ResearchKey, ResearchFeature>>;
  importChanges: Partial<Record<ResearchKey, ImportChange>>;
}

// Shapes of the raw JSON files (only the parts we read).
interface RawSanitizedCinema {
  cinemaId: string;
  features?: Record<
    string,
    {
      value: boolean | null;
      confidence: number;
      scope: "cinema" | "chain_or_domain" | null;
      evidence?: ResearchEvidence[];
    }
  >;
}
interface RawPlanEntry {
  cinemaId: string;
  fieldUpdates?: { field: string; from: unknown; to: unknown }[];
}

const RESEARCH_KEYS: string[] = [...VERIFY_FIELD_KEYS, "has_3d"];
const isResearchKey = (key: string): key is ResearchKey => RESEARCH_KEYS.includes(key);

/**
 * The pipeline calls it `has_hfr`; the database column is `HFR`. The import
 * plan already uses the database name, the sanitized feature list does not.
 */
const toDbKey = (pipelineKey: string): string => (pipelineKey === "has_hfr" ? "HFR" : pipelineKey);

function readJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf-8")) as T;
}

function loadIndex(): Map<string, ResearchInfo> | null {
  const sanitized = readJson<RawSanitizedCinema[]>(SANITIZED_PATH);
  if (!sanitized) return null; // pipeline output not on this machine

  const index = new Map<string, ResearchInfo>();
  const infoFor = (id: string): ResearchInfo => {
    let info = index.get(id);
    if (!info) index.set(id, (info = { features: {}, importChanges: {} }));
    return info;
  };

  for (const cinema of sanitized) {
    for (const [pipelineKey, feature] of Object.entries(cinema.features ?? {})) {
      const key = toDbKey(pipelineKey);
      if (!isResearchKey(key) || feature.value === null) continue; // null = unknown, nothing to show
      infoFor(cinema.cinemaId).features[key] = {
        value: feature.value,
        confidence: feature.confidence,
        scope: feature.scope,
        evidence: (feature.evidence ?? []).slice(0, MAX_EVIDENCE_PER_FEATURE),
      };
    }
  }

  // The plan file is optional: without it we just can't say what the import changed.
  for (const entry of readJson<RawPlanEntry[]>(IMPORT_PLAN_PATH) ?? []) {
    for (const update of entry.fieldUpdates ?? []) {
      if (!isResearchKey(update.field)) continue;
      const isValue = (v: unknown): v is ImportValue =>
        v === null || typeof v === "boolean" || typeof v === "string";
      if (!isValue(update.from) || !isValue(update.to)) continue;
      infoFor(entry.cinemaId).importChanges[update.field] = { from: update.from, to: update.to };
    }
  }
  return index;
}

// Read the files once per server process (~7 MB of JSON); restart `next dev` to reload.
let cached: Map<string, ResearchInfo> | null | undefined;

/** cinema id -> research info, or null when the pipeline output isn't available locally. */
export function getResearchIndex(): Map<string, ResearchInfo> | null {
  if (cached === undefined) cached = loadIndex();
  return cached;
}

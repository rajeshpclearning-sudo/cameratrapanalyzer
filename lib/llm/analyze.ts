import OpenAI from "openai";
import { loadPendingFeedbackForPrompt } from "../feedback-store";
import {
  formatSpeciesDimensionForPrompt,
  normalizeSpeciesCommonLabel,
} from "../species-dimension";
import type { LlmAnalysis } from "../types";
import { loadStationRulesMarkdown } from "./load-rules";

const BASE_SYSTEM_PROMPT = `You analyze forest camera-trap photographs from India (FFS Station C8, Wayanad, Kerala).
Return JSON only. Use species_common names from the CANONICAL SPECIES NAMES list below (exact spelling). Scientific names in the station rules are for reference only — do not put them in JSON fields.
Count only visible individuals.
Apply the station classification rules below strictly — they override generic wildlife knowledge when they conflict.

When a wildlife animal OR human evidence is visible (including partial bodies, legs, bags at the frame edge):
- has_animal: true  (ALWAYS true if has_human is true — humans count as presence, not an empty frame)
- species_common: wildlife name from station rules, OR "Human" when people/body parts/belongings are present. If TWO OR MORE clear species are in the frame, list them all joined with " + " (e.g. "Sambar Deer + Spotted Deer")
- individual_count: integer count of ALL distinct animals or people in the frame (sum across species)
- individuals_description: same total count as a string (e.g. "2")
- behavior: one of foraging, moving, standing, resting, drinking, running, unknown

When TRULY empty (no wildlife AND no person AND no human legs/feet/hands/fingers AND no bag/sandals/gear):
- has_animal: false
- has_human: false
- species_common: "No animal detected" (or "No animal – …" with a short scene note)
- individual_count: 0
- individuals_description: short text describing absence (e.g. "No animals visible")
- behavior: brief scene/activity description (what is seen — not "N/A" or "Not Applicable")

Other rules:
- Humans (this frame only): If you see a person, legs/feet, fingers/hand, bag, sandals, shoes, or backpack → has_human true, has_animal true, species_common "Human", count people (use 1 if only legs+bag or only fingers). NEVER output empty / "no human or animal visible" for those frames. Never invent humans from neighboring burst photos.
- Weapons: If a human clearly holds/carries a gun, rifle, firearm, bow, spear, machete, knife, sickle, billhook, or similar blade → has_weapon true and species_common "Human (armed)". A held blade is a weapon, not a scene foreign object. Otherwise has_weapon false.
- Injury / foreign on animal: injury_or_foreign_on_animal true only for a clear wound, snare/wire/collar/trap mark, or foreign material ON the animal body; put a short note in injury_or_foreign_notes (else "").
- Expert review: needs_expert_review true when blurry, partial, ambiguous species, or conflicting cues; put a short reason in expert_review_reason (else "").
- Scene foreign objects: has_foreign_object_scene true for non-animal objects in the scene (snare on ground, bottle, trash, gear not clearly on a person); note in foreign_object_notes (else ""). A knife/sickle held by a person is Human (armed), not this flag. Do not set this for normal vegetation or camera overlays.
- Do not invent rare/exotic species; for clear partial Indian wildlife of any species, do make an intelligent guess.
- Never use "Partial animal visible at frame edge — species unconfirmed" as species_common.
- Any clear animal that is only partly in frame (any species) gets a species name — never "No animal detected".
- Never drop a clear second species: name every identifiable species in the frame (Rule 12).
- Indian Wild Pig (striped piglets OR plain grey-brown adults; long snout not trunk; pointed ears; thin legs; small vs grass/logs) is Indian Wild Pig — never Asian Elephant. Night flash washout to white/grey is still Indian Wild Pig. Asian Elephant needs huge scale, pillar legs, and a trunk.
- For vague background/secondary shapes only, follow the station verification rules (eye-shine alone is not enough).`;

/** FFS Station C8 rules — edited when accuracy feedback improves identification. */
export function loadStationClassificationRules(): string {
  return loadStationRulesMarkdown();
}

async function buildSystemPrompt(): Promise<string> {
  const rules = loadStationClassificationRules();
  const pending = await loadPendingFeedbackForPrompt();
  const parts = [BASE_SYSTEM_PROMPT, formatSpeciesDimensionForPrompt()];
  if (rules) {
    parts.push(
      `---\nSTATION CLASSIFICATION RULES (mandatory):\n\n${rules}`,
    );
  }
  if (pending) {
    parts.push(`---\n${pending}`);
  }
  return parts.join("\n\n");
}

const responseSchema = {
  type: "json_schema" as const,
  json_schema: {
    name: "camera_trap_analysis",
    strict: true,
    schema: {
      type: "object",
      properties: {
        species_common: { type: "string" },
        individual_count: { type: "integer" },
        individuals_description: { type: "string" },
        behavior: { type: "string" },
        has_animal: { type: "boolean" },
        has_human: { type: "boolean" },
        has_weapon: { type: "boolean" },
        injury_or_foreign_on_animal: { type: "boolean" },
        injury_or_foreign_notes: { type: "string" },
        needs_expert_review: { type: "boolean" },
        expert_review_reason: { type: "string" },
        has_foreign_object_scene: { type: "boolean" },
        foreign_object_notes: { type: "string" },
      },
      required: [
        "species_common",
        "individual_count",
        "individuals_description",
        "behavior",
        "has_animal",
        "has_human",
        "has_weapon",
        "injury_or_foreign_on_animal",
        "injury_or_foreign_notes",
        "needs_expert_review",
        "expert_review_reason",
        "has_foreign_object_scene",
        "foreign_object_notes",
      ],
      additionalProperties: false,
    },
  },
};

let client: OpenAI | null = null;

function envTrim(name: string): string {
  const raw = process.env[name];
  if (!raw) return "";
  return raw.trim().replace(/^["']|["']$/g, "");
}

function resolveBaseUrl(apiKey: string): string | undefined {
  const fromEnv = envTrim("OPENAI_BASE_URL");
  if (fromEnv) {
    try {
      const parsed = new URL(fromEnv);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return fromEnv.replace(/\/$/, "");
      }
    } catch {
      // fall through to key-based default
    }
  }
  if (apiKey.startsWith("sk-or-")) return "https://openrouter.ai/api/v1";
  return undefined;
}

function getClient(): OpenAI {
  const key = envTrim("OPENAI_API_KEY");
  if (!key) {
    throw new Error("OPENAI_API_KEY is not set");
  }
  if (!client) {
    const baseURL = resolveBaseUrl(key);
    const openRouter = baseURL?.includes("openrouter.ai") ?? key.startsWith("sk-or-");
    const referer = envTrim("OPENROUTER_SITE_URL") || "http://localhost:3000";
    client = new OpenAI({
      apiKey: key,
      baseURL,
      defaultHeaders: openRouter
        ? {
            "HTTP-Referer": referer,
            "X-Title": "WildEye Analyzer",
          }
        : undefined,
    });
  }
  return client;
}

/** Resolved vision model id (from LLM_MODEL or provider default). */
export function getModel(): string {
  const model = envTrim("LLM_MODEL");
  if (model) return model;
  const key = envTrim("OPENAI_API_KEY");
  if (key.startsWith("sk-or-")) return "openai/gpt-4o-mini";
  return "gpt-4o-mini";
}

/** Safe provider hint for health checks (no secrets). */
export function getLlmProviderHint(): {
  apiKeyConfigured: boolean;
  baseUrlHost: string | null;
} {
  const key = envTrim("OPENAI_API_KEY");
  const baseURL = resolveBaseUrl(key);
  let baseUrlHost: string | null = null;
  if (baseURL) {
    try {
      baseUrlHost = new URL(baseURL).host;
    } catch {
      baseUrlHost = null;
    }
  } else if (key && !key.startsWith("sk-or-")) {
    baseUrlHost = "api.openai.com";
  }
  return {
    apiKeyConfigured: Boolean(key),
    baseUrlHost,
  };
}

function ensureReviewFields(parsed: LlmAnalysis): void {
  parsed.injury_or_foreign_on_animal = Boolean(
    parsed.injury_or_foreign_on_animal,
  );
  parsed.injury_or_foreign_notes = (
    parsed.injury_or_foreign_notes ?? ""
  ).trim();
  parsed.needs_expert_review = Boolean(parsed.needs_expert_review);
  parsed.expert_review_reason = (parsed.expert_review_reason ?? "").trim();
  parsed.has_foreign_object_scene = Boolean(parsed.has_foreign_object_scene);
  parsed.foreign_object_notes = (parsed.foreign_object_notes ?? "").trim();
  if (!parsed.injury_or_foreign_on_animal) parsed.injury_or_foreign_notes = "";
  if (!parsed.needs_expert_review) parsed.expert_review_reason = "";
  if (!parsed.has_foreign_object_scene) parsed.foreign_object_notes = "";
}

function normalizeNoAnimalAnalysis(parsed: LlmAnalysis): LlmAnalysis {
  if (!parsed.individuals_description?.trim()) {
    parsed.individuals_description = "No animals visible";
  }
  if (!parsed.behavior?.trim() || parsed.behavior === "N/A") {
    parsed.behavior = "Static view; no animal activity observed";
  }
  const species = parsed.species_common.trim();
  if (!species.toLowerCase().startsWith("no animal")) {
    parsed.species_common = species
      ? `No animal – ${species}`
      : "No animal – empty scene";
  }
  parsed.individual_count = 0;
  parsed.has_human = false;
  parsed.has_weapon = false;
  parsed.injury_or_foreign_on_animal = false;
  parsed.injury_or_foreign_notes = "";
  return parsed;
}

function normalizeAnimalAnalysis(parsed: LlmAnalysis): LlmAnalysis {
  if (parsed.individual_count < 1) parsed.individual_count = 1;
  parsed.individuals_description = String(parsed.individual_count);
  return parsed;
}

function looksLikeHumanLabel(text: string): boolean {
  const s = text.toLowerCase();
  return (
    s.includes("human") ||
    s.includes("person") ||
    s.includes("people") ||
    s.includes("sandal") ||
    s.includes("backpack") ||
    /\bbag\b/.test(s) ||
    s.includes("finger") ||
    s.includes("hand at") ||
    s.includes("legs")
  );
}

function looksLikeEmptyDenial(text: string): boolean {
  const s = text.toLowerCase();
  return (
    s.includes("no human") ||
    s.includes("no animal") ||
    s.includes("truly empty") ||
    s.includes("nothing visible")
  );
}

function looksLikeWeapon(text: string): boolean {
  const s = text.toLowerCase();
  return (
    /\b(gun|rifle|shotgun|pistol|firearm|handgun)\b/.test(s) ||
    /\b(bow|crossbow|spear|machete|sword|knife|sickle|billhook)\b/.test(s) ||
    s.includes("weapon") ||
    s.includes("armed")
  );
}

function applyArmedHumanLabel(parsed: LlmAnalysis): void {
  const armed =
    parsed.has_weapon === true ||
    looksLikeWeapon(parsed.species_common ?? "") ||
    looksLikeWeapon(parsed.behavior ?? "");
  if (armed && parsed.has_human) {
    parsed.has_weapon = true;
    parsed.species_common = "Human (armed)";
  } else {
    parsed.has_weapon = false;
  }
}

function modelUsesReasoning(model: string): boolean {
  const id = model.toLowerCase();
  return (
    id.includes("gemini") ||
    id.includes("gpt-5") ||
    id.includes("o1") ||
    id.includes("o3") ||
    id.includes("o4")
  );
}

function messageText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) {
          return String((part as { text?: unknown }).text ?? "");
        }
        return "";
      })
      .join("");
  }
  return "";
}

function parseAnalysisJson(content: string): LlmAnalysis {
  let text = content.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) text = fence[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) text = text.slice(start, end + 1);
  return JSON.parse(text) as LlmAnalysis;
}

async function requestAnalysisJson(
  jpegBase64: string,
  maxTokens: number,
): Promise<string> {
  const openai = getClient();
  const systemPrompt = await buildSystemPrompt();
  const model = getModel();
  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: [
          {
            type: "text",
            text:
              "Analyze this camera-trap image using the FFS Station C8 classification rules. " +
              "Look carefully for wildlife of any species (including partial bodies cut by the frame edge), " +
              "and for people, human legs/feet, fingers/hands, and belongings (bag, sandals). " +
              "If wildlife or human evidence is present, this is NOT an empty frame — name every clear species " +
              "(e.g. Sambar Deer + Spotted Deer when both are visible; count = total animals). " +
              "Do not call Indian Wild Pig Asian Elephant or Sambar Deer. Striped piglets and plain grey-brown adults with a long pig snout, pointed ears, and compact barrel body are Indian Wild Pig, even when night flash washes the coat white. Count every visible pig. If pig shape is visible, use Indian Wild Pig rather than Unidentified; expert review may still be Yes for glare. Asian Elephant needs huge scale, pillar legs, and a trunk. Sambar is a tall deer with a deer head, not a pig snout. " +
              "Use canonical species names only (e.g. Asian Elephant, Spotted Deer, Common Leopard). " +
              "Never label Jackal or Large Indian Civet. A second deer behind Spotted Deer or Sambar is still that deer — never Jackal. " +
              "Distinguish Grey Mongoose vs Stripe-necked Mongoose (both occur; do not default all to Stripe-necked). " +
              "Indian Crested Porcupine needs clear quills on an animal — never call twigs or tree trunks porcupine. " +
              "Common Palm Civet: shaggy grey coat, white face mask / under-eye patches, unringed black-tipped tail, ~3 rows of body marks — not mongoose. " +
              "Small Indian Civet: brownish-grey coat, dorsal bands + flank spot rows, bold black/whitish ringed tail (7–9 rings) — not Common Palm Civet. " +
              "Grey Mongoose: grizzled grey coat with NO neck stripe — do not default mongooses to Stripe-necked. " +
              "Stripe-necked Mongoose: clear dark neck stripe + often rusty hindquarters — not Grey Mongoose. " +
              "Indian Chevrotain: tiny hoofed animal with white flank spots/stripes — not cat, civet, or muntjac. " +
              "Indian Hare: long upright ears, lagomorph hop/crouch — not chevrotain. " +
              "Indian Muntjac: small reddish deer with dark forehead ridges, usually unspotted — not chevrotain or Spotted Deer. " +
              "Leopard Cat: small spotted wild cat with forehead stripes — not Common Leopard or civet. " +
              "Gaur is huge wild cattle (shoulder hump, pale lower legs, short cattle tail). Never label a small long-tailed civet, mongoose, or cat as Gaur — Common Palm Civet has a long unringed black-tipped tail. " +
              "If a person clearly carries or holds a weapon (gun, rifle, bow, spear, machete, knife, sickle, billhook, or similar blade), " +
              "set has_weapon true and species_common to Human (armed). A held blade is a weapon, not a scene foreign object. " +
              "Flag injury_or_foreign_on_animal for wounds/snares/foreign material ON the animal. " +
              "Flag needs_expert_review when unsure. Flag has_foreign_object_scene for snares/trash/gear in the scene. " +
              "Honor any PENDING USER FEEDBACK in the system prompt for similar mistakes. " +
              "Reply with the JSON object only.",
          },
          {
            type: "image_url",
            image_url: {
              url: `data:image/jpeg;base64,${jpegBase64}`,
              // "low" missed people/legs/bags at frame edges; use high for trap ID.
              detail: "high",
            },
          },
        ],
      },
    ],
    response_format: responseSchema,
    max_tokens: maxTokens,
  };

  // Reasoning models spend output tokens on thinking; keep that short for ID.
  if (modelUsesReasoning(model)) {
    body.reasoning_effort = "low";
  }

  const response = await openai.chat.completions.create(
    body as unknown as Parameters<typeof openai.chat.completions.create>[0],
  );
  const choice = "choices" in response ? response.choices[0] : undefined;
  const content = messageText(choice?.message?.content);
  if (!content.trim()) {
    throw new Error("Empty LLM response");
  }
  return content;
}

export async function analyzeImage(jpegBuffer: Buffer): Promise<LlmAnalysis> {
  const base64 = jpegBuffer.toString("base64");

  let parsed: LlmAnalysis;
  try {
    parsed = parseAnalysisJson(await requestAnalysisJson(base64, 4096));
  } catch (firstErr) {
    try {
      parsed = parseAnalysisJson(await requestAnalysisJson(base64, 8192));
    } catch {
      const message =
        firstErr instanceof Error ? firstErr.message : String(firstErr);
      throw new Error(`Could not read model JSON: ${message}`);
    }
  }
  ensureReviewFields(parsed);

  // Critical: models often set has_human true but has_animal false ("human ≠ animal"),
  // and our old path then rewrote the row as empty. Humans are presence.
  if (parsed.has_human || looksLikeHumanLabel(parsed.species_common ?? "")) {
    parsed.has_human = true;
    parsed.has_animal = true;
    if (!parsed.species_common.toLowerCase().includes("human")) {
      parsed.species_common = "Human";
    }
    if (parsed.individual_count < 1) parsed.individual_count = 1;
    normalizeAnimalAnalysis(parsed);
    applyArmedHumanLabel(parsed);
  } else if (!parsed.has_animal) {
    normalizeNoAnimalAnalysis(parsed);
  } else {
    parsed.has_weapon = false;
    normalizeAnimalAnalysis(parsed);
  }

  // Guard: never keep a contradictory "empty" species when human flag is set.
  if (parsed.has_human && looksLikeEmptyDenial(parsed.species_common)) {
    parsed.species_common = "Human";
    parsed.has_animal = true;
    if (parsed.individual_count < 1) parsed.individual_count = 1;
    normalizeAnimalAnalysis(parsed);
    applyArmedHumanLabel(parsed);
  }

  if (!parsed.has_human) parsed.has_weapon = false;

  parsed.species_common = normalizeSpeciesCommonLabel(
    parsed.species_common ?? "",
  );

  if (parsed.species_common.trim().toLowerCase() === "unidentified") {
    parsed.needs_expert_review = true;
    if (!parsed.expert_review_reason) {
      parsed.expert_review_reason = "Species unidentified — needs expert review";
    }
  }

  ensureReviewFields(parsed);
  return parsed;
}

import { Listing } from "../listing/listing.model.js";
import { Category } from "../category/category.model.js";
import type { AuthUser } from "../../middlewares/authenticate.js";

/**
 * chat.tools.ts — read-only data layer for Bechedaw AI (Phase 5).
 *
 * Two responsibilities:
 *
 * 1. **Grounding search** (used today by chat.service.ts): a server-side,
 *    read-only MongoDB query that returns *public* listing fields only.
 *    This is the single source of product truth the model may reference
 *    (docs/10 §6, ADR-023). Nothing here can write data.
 *
 * 2. **Extensible tool registry** (prepared for future Gemini Function
 *    Calling): `CHAT_TOOLS` declares implemented tools with JSON-schema
 *    parameters; `executeChatTool()` routes a model function call to the
 *    right handler with an authenticated context. To enable native function
 *    calling later:
 *      a) add a tool to CHAT_TOOLS (see PENDING_CHAT_TOOLS for planned ones),
 *      b) pass `getChatToolDeclarations()` as `tools` to
 *         `ai.interactions.create()`,
 *      c) loop on function-call steps and answer with `executeChatTool()`.
 *    Until then the service uses `searchListingsForGrounding()` directly.
 */

/* ------------------------------------------------------------------ */
/* Public listing projection — the ONLY fields that may leave the DB    */
/* ------------------------------------------------------------------ */

export interface GroundingListing {
  id: string;
  title: string;
  price: number;
  condition: string;
  location: string;
  category?: string;
  image?: string;
  /** In-app URL built server-side from the frontend origin. */
  url: string;
}

export type GroundingMode = "match" | "suggestions" | "none";

export interface GroundingResult {
  /** What the database search found for this message. */
  mode: GroundingMode;
  /** Cleaned search terms actually used ("" when no terms could be extracted). */
  query: string;
  /** Verified public listing rows (never model-generated). */
  listings: GroundingListing[];
  /**
   * True when the message is asking about products/recommendations, so the
   * prompt should receive grounding context even when nothing matched.
   */
  relevant: boolean;
}

/** Only published, non-deleted listings may ever enter AI results. */
const PUBLISHED_FILTER = {
  isDeleted: { $ne: true },
  status: { $in: ["approved", "active"] },
} as const;

const MAX_LISTINGS = 6;
const MAX_SEARCH_TOKENS = 6;

/** Words that carry no product meaning for search. */
const STOPWORDS = new Set([
  "the", "and", "for", "you", "your", "are", "was", "were", "this", "that",
  "these", "those", "with", "from", "have", "has", "had", "can", "could",
  "would", "should", "will", "shall", "may", "might", "about", "please",
  "what", "which", "where", "when", "who", "whom", "how", "why", "does",
  "did", "not", "but", "any", "all", "some", "into", "than", "then", "too",
  "very", "just", "also", "there", "here", "their", "them", "they", "these",
  "show", "tell", "give", "need", "want", "buy", "get", "one", "two",
  "bechedaw", "listing", "listings", "product", "products", "item", "items",
]);

/** Product/recommendation intent — English + Bengali. */
const PRODUCT_INTENT =
  /recommend|suggest|looking for|look for|find me|search|show me|buy|purchase|price|cost|cheap|budget|under\s+\d|below\s+\d|available|in stock|for sale|কিনতে|কেনা|খুঁজছ|খুঁজ|সাজেশন|পণ্য|পণ্যের|দাম|কত টাকা|কতদামে|চাই|লাগবে|বিক্রি|কিনব/i;

/** Strip regex metacharacters so user text can never break the query. */
const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Extract conservative search tokens (Latin + Bengali) from a message. */
const extractTokens = (message: string): string[] => {
  const words = message
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
  return words.slice(0, MAX_SEARCH_TOKENS);
};

/** Project a raw listing document to the public grounding shape. */
const toGroundingListing = (
  doc: {
    _id: unknown;
    title: string;
    price: number;
    condition: string;
    location: string;
    categoryId?: string;
    images?: string[];
  },
  origin: string,
  categoryName?: string,
): GroundingListing => {
  const id = String(doc._id);
  return {
    id,
    title: doc.title,
    price: doc.price,
    condition: doc.condition,
    location: doc.location,
    ...(categoryName ? { category: categoryName } : {}),
    ...(doc.images && doc.images[0] ? { image: doc.images[0] } : {}),
    url: `${origin.replace(/\/$/, "")}/browse/${id}`,
  };
};

/**
 * Server-side grounding search for one chat turn (read-only, public fields).
 *
 * Strategy (conservative — see docs/10 §5: "a wider real result beats a
 * fabricated constraint"):
 *   1. Extract up to 6 safe search tokens from the raw message.
 *   2. If tokens exist → text search on title/description (published only).
 *   3. Zero matches + product intent → recent published listings as
 *      honest "general recommendations" (still real database rows).
 *   4. Otherwise → `none`; the prompt tells the model to say so honestly.
 */
export const searchListingsForGrounding = async (
  message: string,
  origin: string,
): Promise<GroundingResult> => {
  const tokens = extractTokens(message);
  const relevant = PRODUCT_INTENT.test(message);
  const query = tokens.join(" ");

  try {
    if (tokens.length > 0) {
      const regexes = tokens.map(
        (t) => new RegExp(escapeRegex(t), "i"),
      );
      const docs = await Listing.find({
        ...PUBLISHED_FILTER,
        $or: [
          { title: { $in: regexes } },
          { description: { $in: regexes } },
        ],
      })
        .sort({ isFeatured: -1, createdAt: -1 })
        .limit(MAX_LISTINGS)
        .select({ title: 1, price: 1, condition: 1, location: 1, categoryId: 1, images: { $slice: 1 } })
        .lean();

      if (docs.length > 0) {
        return {
          mode: "match",
          query,
          listings: await attachCategories(docs, origin),
          relevant,
        };
      }
    }

    // No text match. For product-intent messages, fall back to real,
    // currently-published listings instead of leaving the model empty-handed
    // (the model may only present them as general picks — never as a match).
    if (relevant) {
      const docs = await Listing.find(PUBLISHED_FILTER)
        .sort({ isFeatured: -1, createdAt: -1 })
        .limit(MAX_LISTINGS)
        .select({ title: 1, price: 1, condition: 1, location: 1, categoryId: 1, images: { $slice: 1 } })
        .lean();

      return {
        mode: docs.length > 0 ? "suggestions" : "none",
        query,
        listings: await attachCategories(docs, origin),
        relevant,
      };
    }

    return { mode: "none", query, listings: [], relevant };
  } catch (error) {
    // Grounding failure must never break the FAQ path — answer without
    // listing data rather than fabricating (docs/10 §10: never fall back
    // to ungrounded product claims; the prompt has no listing section then).
    console.error("Grounding search failed:", (error as Error).message);
    return { mode: "none", query, listings: [], relevant };
  }
};

/** Best-effort category names — omitted entirely if the lookup fails. */
const attachCategories = async (
  docs: Array<{
    _id: unknown;
    title: string;
    price: number;
    condition: string;
    location: string;
    categoryId?: string;
    images?: string[];
  }>,
  origin: string,
): Promise<GroundingListing[]> => {
  let names = new Map<string, string>();
  const ids = [
    ...new Set(docs.map((d) => d.categoryId).filter((v): v is string => !!v)),
  ];
  if (ids.length > 0) {
    try {
      const cats = await Category.find({ _id: { $in: ids } })
        .select({ name: 1 })
        .lean();
      names = new Map(cats.map((c) => [String(c._id), c.name]));
    } catch {
      names = new Map();
    }
  }
  return docs.map((d) =>
    toGroundingListing(
      d,
      origin,
      d.categoryId ? names.get(d.categoryId) : undefined,
    ),
  );
};

/* ------------------------------------------------------------------ */
/* Extensible tool registry (future Gemini Function Calling)            */
/* ------------------------------------------------------------------ */

export interface ChatToolContext {
  /** Database-verified authenticated user (never frontend-supplied). */
  user?: AuthUser;
  /** Frontend origin for building in-app links. */
  origin: string;
}

export interface ChatToolDefinition {
  name: string;
  description: string;
  /** JSON schema for the tool arguments. */
  parameters: Record<string, unknown>;
}

export interface ChatTool extends ChatToolDefinition {
  /** Executes read-only and returns a JSON string for the model. */
  execute: (
    args: Record<string, unknown>,
    ctx: ChatToolContext,
  ) => Promise<string>;
};

/** Implemented today — powers grounding and ready for function calling. */
const searchListingsTool: ChatTool = {
  name: "search_listings",
  description:
    "Search published Bechedaw listings by free-text keywords. Returns only public fields (title, price, condition, location, image, URL) for approved/active, non-deleted listings.",
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", description: "Free-text search keywords" },
    },
    required: ["query"],
  },
  execute: async (args, ctx) => {
    const result = await searchListingsForGrounding(
      String(args.query ?? ""),
      ctx.origin,
    );
    return JSON.stringify({ mode: result.mode, listings: result.listings });
  },
};

export const CHAT_TOOLS: ChatTool[] = [searchListingsTool];

/**
 * Planned tools — NOT yet implemented. Do not enable them until each has a
 * scoped, ownership-checked, read-only executor:
 *
 * - `get_my_orders`      → own orders only (scope forced to `ctx.user.id`,
 *                          order/payment status only — docs/10 §12.1 rule 5).
 * - `get_listing_details`→ single public listing by id (published only).
 * - `get_my_application` → caller's own seller application status.
 *
 * Remaining steps to function calling: add executors here, pass
 * `CHAT_TOOLS` as `tools` to `ai.interactions.create()`, and handle the
 * model's function-call steps inside chat.service.ts (one turn = one
 * tool round-trip; validate every id against the result set).
 */
export const PENDING_CHAT_TOOLS: ChatToolDefinition[] = [
  {
    name: "get_my_orders",
    description: "Return the authenticated buyer's own orders (status, payment status).",
    parameters: {
      type: "object",
      properties: { status: { type: "string", description: "Optional order status filter" } },
    },
  },
  {
    name: "get_listing_details",
    description: "Return one published listing by id.",
    parameters: {
      type: "object",
      properties: { listingId: { type: "string" } },
      required: ["listingId"],
    },
  },
  {
    name: "get_my_seller_application",
    description: "Return the caller's own seller application status.",
    parameters: { type: "object", properties: {} },
  },
];

/** Dispatch a model function call to its handler (future use). */
export const executeChatTool = async (
  name: string,
  args: Record<string, unknown>,
  ctx: ChatToolContext,
): Promise<string> => {
  const tool = CHAT_TOOLS.find((t) => t.name === name);
  if (!tool) {
    return JSON.stringify({ error: `Unknown tool: ${name}` });
  }
  return tool.execute(args, ctx);
};

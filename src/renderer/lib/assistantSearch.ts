export interface AssistantFlow {
  id: string;
  title: string;
  module: string;
  route: string;
  aliases: string[];
  keywords: string[];
  body: string;
  searchTokens: Set<string>;
}

export interface SearchResult {
  mode: 'answer' | 'disambiguate' | 'fallback';
  primary?: AssistantFlow;
  candidates: AssistantFlow[];
  related: AssistantFlow[];
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'to', 'how', 'do', 'i', 'can', 'we', 'you', 'is', 'are',
  'in', 'on', 'at', 'of', 'for', 'with', 'from', 'by', 'or', 'and', 'my',
  'me', 'what', 'where', 'when', 'why', 'which', 'want', 'need', 'please',
  'tell', 'show', 'give', 'steps', 'step', 'way', 'does', 'it', 'this',
  'that', 'there', 'here', 'into', 'onto', 'up', 'out', 'about', 'using',
  // Common Hinglish filler words
  'kaise', 'kare', 'karen', 'karna', 'kya', 'kahan', 'kaha', 'kab', 'kyun',
  'hai', 'hain', 'ho', 'raha', 'rahi', 'chahiye', 'batao', 'dikhao',
  'mein', 'pe', 'par', 'se', 'ka', 'ki', 'ke', 'ko', 'ek', 'aur', 'wala', 'wali',
]);

// Domain synonyms & common POS / Hinglish phrasing mapped to canonical tokens
const SYNONYM_MAP: Record<string, string[]> = {
  parcel: ['takeaway', 'pack'],
  takeaway: ['parcel'],
  packing: ['takeaway', 'parcel'],
  swiggy: ['parcel', 'takeaway'],
  zomato: ['parcel', 'takeaway'],
  receipt: ['bill', 'print'],
  invoice: ['bill', 'print'],
  reprint: ['print', 'bill', 'kot'],
  printer: ['print', 'thermal', 'escpos'],
  printing: ['print', 'printer'],
  remove: ['cancel', 'void', 'delete'],
  delete: ['cancel', 'void', 'remove'],
  void: ['cancel', 'remove'],
  refund: ['cancel', 'void'],
  udhar: ['customers', 'loyalty', 'coins'],
  credit: ['customers', 'loyalty', 'coins'],
  khata: ['customers', 'loyalty', 'coins'],
  shift: ['transfer', 'move', 'handover', 'logout'],
  move: ['transfer', 'drag', 'table'],
  combine: ['merge', 'table'],
  divide: ['split', 'bill'],
  separate: ['split', 'bill'],
  kds: ['kitchen', 'kot'],
  chef: ['kitchen', 'note', 'cooking'],
  instruction: ['note', 'cooking'],
  instructions: ['note', 'cooking'],
  spicy: ['note', 'cooking'],
  jain: ['note', 'cooking'],
  gst: ['tax', 'cgst', 'sgst'],
  vat: ['tax'],
  iva: ['tax'],
  tva: ['tax'],
  promo: ['offer', 'discount'],
  coupon: ['discount', 'offer'],
  stock: ['inventory', 'low'],
  ingredient: ['recipe', 'inventory'],
  ingredients: ['recipe', 'inventory'],
  spoil: ['wastage', 'expired'],
  spoiled: ['wastage'],
  damage: ['wastage'],
  vendor: ['supplier', 'purchase'],
  restock: ['purchase', 'po', 'adjustment'],
  eod: ['close', 'day', 'session'],
  register: ['day', 'session', 'cash'],
  drawer: ['day', 'session', 'cash'],
  tally: ['day', 'session', 'cash'],
  waiter: ['take-order', 'network', 'tablet'],
  phone: ['customer', 'mobile', 'waiter', 'qr'],
  tablet: ['waiter', 'kitchen', 'network'],
  mobile: ['app', 'cloud', 'waiter', 'qr'],
  hotkey: ['shortcuts', 'keys'],
  hotkeys: ['shortcuts', 'keys'],
  shortcut: ['shortcuts', 'keys'],
  key: ['license', 'shortcuts'],
  renew: ['license', 'activate'],
  expired: ['license', 'wastage'],
  dark: ['theme', 'appearance'],
  black: ['theme', 'appearance'],
  oled: ['theme', 'appearance'],
  slow: ['animations', 'reduced', 'appearance'],
  lag: ['animations', 'reduced', 'appearance'],
  excel: ['csv', 'export', 'reports'],
  password: ['pin', 'delete', 'cancel', 'security'],
  cashier: ['staff', 'pin', 'role'],
  manager: ['staff', 'role', 'permissions'],
  bell: ['heads', 'daily', 'alerts'],
  notification: ['heads', 'daily', 'alerts'],
  tour: ['quick', 'guide'],
  // Hinglish POS terms
  nahi: ['not', 'error', 'setup'],
  jode: ['add', 'create'],
  jodna: ['add', 'create'],
  hataye: ['remove', 'delete', 'cancel'],
  hatana: ['remove', 'delete', 'cancel'],
  badle: ['edit', 'change', 'update'],
  badalna: ['edit', 'change', 'update'],
  banao: ['create', 'add'],
  band: ['close', 'disable', 'off'],
  chalu: ['open', 'enable', 'on', 'start'],
  naya: ['new', 'add'],
  nayi: ['new', 'add'],
  parchi: ['kot', 'bill', 'receipt'],
  grahak: ['customer', 'customers'],
  barbad: ['wastage', 'expired'],
  hisab: ['reports', 'cash', 'tally'],
  galla: ['cash', 'drawer', 'day', 'session'],
  bikri: ['sales', 'revenue', 'reports'],
  chhoot: ['discount', 'offer'],
  kam: ['low', 'less'],
  khali: ['free', 'empty'],
  bhari: ['occupied'],
};

const kbModules = import.meta.glob('../data/assistant-kb/*.md', {
  query: '?raw',
  import: 'default',
});

const kbHindiModules = import.meta.glob('../data/assistant-kb-hi/*.md', {
  query: '?raw',
  import: 'default',
});

let cachedFlows: AssistantFlow[] | null = null;
let loadPromise: Promise<AssistantFlow[]> | null = null;
let cachedHindiMap: Map<string, AssistantFlow> | null = null;
let loadHindiPromise: Promise<Map<string, AssistantFlow>> | null = null;

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/['"`]/g, '')
    .replace(/[^a-z0-9+/\-\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(text: string, expandSynonyms = false): string[] {
  const norm = normalizeText(text);
  if (!norm) return [];
  const rawTokens = norm.split(/\s+/);
  const tokens: string[] = [];

  for (const raw of rawTokens) {
    const clean = raw.replace(/^[-+/]+|[-+/]+$/g, '');
    if (!clean || STOP_WORDS.has(clean)) continue;
    tokens.push(clean);

    // Basic singularization so "tables" -> "table", "printers" -> "printer"
    if (clean.length > 4 && clean.endsWith('ies')) {
      tokens.push(clean.slice(0, -3) + 'y');
    } else if (clean.length > 3 && clean.endsWith('s') && !clean.endsWith('ss')) {
      tokens.push(clean.slice(0, -1));
    }

    if (expandSynonyms && SYNONYM_MAP[clean]) {
      for (const syn of SYNONYM_MAP[clean]) {
        tokens.push(syn);
      }
    }
  }

  return Array.from(new Set(tokens));
}

function levenshtein(a: string, b: string, maxDist: number): number {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  // Damerau-Levenshtein (optimal string alignment) so adjacent typos like "disocunt" count as distance 1
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i++) dp[i][0] = i;
  for (let j = 0; j < cols; j++) dp[0][j] = j;

  for (let i = 1; i < rows; i++) {
    let rowMin = dp[i][0];
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[a.length][b.length];
}

function parseFrontmatter(raw: string): { meta: Record<string, string>; content: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, content: raw };

  const meta: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx > 0) {
      meta[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
    }
  }
  return { meta, content: match[2] };
}

export function parseMarkdownKB(raw: string): AssistantFlow[] {
  const { meta, content } = parseFrontmatter(raw);
  const defaultModule = meta.module || 'General';
  const defaultRoute = meta.route || '/billing';

  const sections = content.split(/^##\s+/m).filter((s) => s.trim().length > 0);
  const flows: AssistantFlow[] = [];

  for (const section of sections) {
    const lines = section.split(/\r?\n/);
    const title = (lines[0] || '').trim();
    if (!title) continue;

    let id = '';
    let route = defaultRoute;
    let aliases: string[] = [];
    let keywords: string[] = [];
    const bodyLines: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (bodyLines.length === 0) {
        if (!trimmed) continue;
        const metaMatch = trimmed.match(/^(id|route|aliases|keywords):\s*(.+)$/i);
        if (metaMatch) {
          const key = metaMatch[1].toLowerCase();
          const val = metaMatch[2].trim();
          if (key === 'id') id = val;
          else if (key === 'route') route = val;
          else if (key === 'aliases') aliases = val.split(',').map((s) => s.trim()).filter(Boolean);
          else if (key === 'keywords') keywords = val.split(',').map((s) => s.trim()).filter(Boolean);
          continue;
        }
      }
      bodyLines.push(line);
    }

    const body = bodyLines.join('\n').trim();
    if (!body) continue;

    const flowId = id || normalizeText(title).replace(/\s+/g, '-');
    const searchTokens = new Set<string>([
      ...tokenize(title),
      ...tokenize(defaultModule),
      ...aliases.flatMap((a) => tokenize(a)),
      ...keywords.flatMap((k) => tokenize(k)),
      ...tokenize(body),
    ]);

    flows.push({
      id: flowId,
      title,
      module: defaultModule,
      route,
      aliases,
      keywords,
      body,
      searchTokens,
    });
  }

  return flows;
}

export async function loadAssistantKB(): Promise<AssistantFlow[]> {
  if (cachedFlows) return cachedFlows;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const entries = Object.entries(kbModules).sort(([a], [b]) => a.localeCompare(b));
    const loaded: AssistantFlow[] = [];
    for (const [, loader] of entries) {
      const raw = (await loader()) as string;
      loaded.push(...parseMarkdownKB(raw));
    }
    cachedFlows = loaded;
    return loaded;
  })();

  return loadPromise;
}

export async function loadAssistantHindiKB(): Promise<Map<string, AssistantFlow>> {
  if (cachedHindiMap) return cachedHindiMap;
  if (loadHindiPromise) return loadHindiPromise;

  loadHindiPromise = (async () => {
    const entries = Object.entries(kbHindiModules).sort(([a], [b]) => a.localeCompare(b));
    const map = new Map<string, AssistantFlow>();
    for (const [, loader] of entries) {
      const raw = (await loader()) as string;
      for (const flow of parseMarkdownKB(raw)) {
        map.set(flow.id, flow);
      }
    }
    cachedHindiMap = map;
    return map;
  })();

  return loadHindiPromise;
}

export async function getHindiFlowById(id: string): Promise<AssistantFlow | undefined> {
  const map = await loadAssistantHindiKB();
  return map.get(id);
}

export function getLoadedHindiFlowById(id: string): AssistantFlow | undefined {
  return cachedHindiMap?.get(id);
}

export function getLoadedFlowById(id: string): AssistantFlow | undefined {
  return cachedFlows?.find((f) => f.id === id);
}

function scoreFlow(
  flow: AssistantFlow,
  rawQuery: string,
  directTokens: string[],
  expandedTokens: string[],
  currentPath?: string
): number {
  let score = 0;
  const normQuery = normalizeText(rawQuery);
  const normTitle = normalizeText(flow.title);
  const normAliases = flow.aliases.map(normalizeText);
  const normKeywords = flow.keywords.map(normalizeText);
  const normBody = normalizeText(flow.body);

  // 1. Exact / substring phrase boosts
  if (normQuery.length >= 3) {
    if (normTitle === normQuery || normAliases.includes(normQuery)) {
      score += 22;
    } else if (normTitle.includes(normQuery)) {
      score += 14;
    } else if (normAliases.some((a) => a.includes(normQuery))) {
      score += 12;
    } else if (normKeywords.some((k) => k.includes(normQuery))) {
      score += 9;
    } else if (normBody.includes(normQuery)) {
      score += 4;
    }
  }

  const directSet = new Set(directTokens);

  // Token-set alias match: handles reordered or Hinglish queries like "bill kaise split kare" -> "split bill"
  if (directSet.size >= 2) {
    for (const alias of flow.aliases) {
      const aliasTokens = tokenize(alias, false);
      if (aliasTokens.length >= 2 && aliasTokens.every((t) => directSet.has(t))) {
        score += 10;
        break;
      }
    }
  }

  const titleSet = new Set(tokenize(flow.title));
  const aliasSet = new Set(flow.aliases.flatMap((a) => tokenize(a)));
  const keywordSet = new Set(flow.keywords.flatMap((k) => tokenize(k)));
  const moduleSet = new Set(tokenize(flow.module));

  let matchedDirectCount = 0;

  for (const token of expandedTokens) {
    const weightMultiplier = directSet.has(token) ? 1 : 0.65;
    let tokenBest = 0;

    if (titleSet.has(token)) tokenBest = Math.max(tokenBest, 6);
    if (aliasSet.has(token)) tokenBest = Math.max(tokenBest, 5);
    if (keywordSet.has(token)) tokenBest = Math.max(tokenBest, 4);
    if (moduleSet.has(token)) tokenBest = Math.max(tokenBest, 3);
    if (flow.searchTokens.has(token)) tokenBest = Math.max(tokenBest, 1.5);

    // Prefix or bounded typo match if no exact match
    if (tokenBest === 0 && token.length >= 4) {
      const maxDist = token.length >= 7 ? 2 : 1;
      for (const candidate of flow.searchTokens) {
        if (candidate.startsWith(token) || token.startsWith(candidate)) {
          tokenBest = Math.max(tokenBest, titleSet.has(candidate) || aliasSet.has(candidate) ? 4 : 2);
        } else {
          const dist = levenshtein(token, candidate, maxDist);
          if (dist <= maxDist) {
            const isHeaderMatch = titleSet.has(candidate) || aliasSet.has(candidate);
            tokenBest = Math.max(
              tokenBest,
              isHeaderMatch ? (dist === 1 ? 5 : 3.5) : 1.5
            );
          }
        }
      }
    }

    if (tokenBest > 0) {
      score += tokenBest * weightMultiplier;
      if (directSet.has(token)) matchedDirectCount++;
    }
  }

  // Coverage bonus when most of the user's words matched
  if (directTokens.length > 1 && matchedDirectCount === directTokens.length) {
    score += 4;
  }

  // Context boost based on active route
  if (currentPath) {
    const baseRoute = flow.route.split('?')[0];
    if (currentPath === baseRoute) {
      score += 2.5;
    }
  }

  return score;
}

export function searchFlowsSync(
  flows: AssistantFlow[],
  query: string,
  currentPath?: string
): SearchResult {
  const directTokens = tokenize(query, false);
  const expandedTokens = tokenize(query, true);

  if (directTokens.length === 0 && normalizeText(query).length < 2) {
    const suggestions = getContextualSuggestionsSync(flows, currentPath);
    return { mode: 'fallback', candidates: suggestions, related: [] };
  }

  const scored = flows
    .map((flow) => ({
      flow,
      score: scoreFlow(flow, query, directTokens, expandedTokens, currentPath),
    }))
    .filter((entry) => entry.score >= 3.5)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    const suggestions = getContextualSuggestionsSync(flows, currentPath);
    return { mode: 'fallback', candidates: suggestions, related: [] };
  }

  const top = scored[0];
  const second = scored[1];

  // If the user typed a single broad word (e.g. "print", "table", "tax") and multiple flows tie closely,
  // offer disambiguation chips right away; otherwise show the best answer + related guides.
  const isBroadSingleWord = directTokens.length === 1 && second && second.score >= top.score * 0.85;
  if (isBroadSingleWord && scored.length >= 2) {
    return {
      mode: 'disambiguate',
      candidates: scored.slice(0, 4).map((s) => s.flow),
      related: [],
    };
  }

  const related = scored
    .slice(1, 4)
    .filter((s) => s.score >= Math.max(4, top.score * 0.4))
    .map((s) => s.flow);

  // Fill related from the same module if fewer than 2 matched
  if (related.length < 2) {
    for (const f of flows) {
      if (f.id !== top.flow.id && f.module === top.flow.module && !related.some((r) => r.id === f.id)) {
        related.push(f);
        if (related.length >= 3) break;
      }
    }
  }

  return {
    mode: 'answer',
    primary: top.flow,
    candidates: [top.flow, ...related],
    related,
  };
}

export function getContextualSuggestionsSync(
  flows: AssistantFlow[],
  currentPath?: string
): AssistantFlow[] {
  if (!flows.length) return [];

  const routeMatches = currentPath
    ? flows.filter((f) => f.route.split('?')[0] === currentPath)
    : [];

  if (routeMatches.length >= 4) {
    return routeMatches.slice(0, 4);
  }

  const popularIds = [
    'billing-create-dinein',
    'billing-create-takeaway',
    'payments-settle-bill',
    'tables-transfer-merge',
    'settings-printer-setup',
    'day-session-open-close',
  ];

  const picked: AssistantFlow[] = [...routeMatches];
  for (const id of popularIds) {
    const match = flows.find((f) => f.id === id);
    if (match && !picked.some((p) => p.id === match.id)) {
      picked.push(match);
    }
    if (picked.length >= 5) break;
  }

  return picked;
}

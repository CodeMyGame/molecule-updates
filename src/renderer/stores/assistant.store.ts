import { create } from 'zustand';
import type { AssistantFlow } from '../lib/assistantSearch';
import type { AgentActionSpec } from '../lib/assistantAgent';

type AssistantSearchMod = typeof import('../lib/assistantSearch');
type AssistantAgentMod = typeof import('../lib/assistantAgent');

let searchModCache: AssistantSearchMod | null = null;
let agentModCache: AssistantAgentMod | null = null;

async function getSearchMod(): Promise<AssistantSearchMod> {
  if (!searchModCache) {
    searchModCache = await import('../lib/assistantSearch');
  }
  return searchModCache;
}

async function getAgentMod(): Promise<AssistantAgentMod> {
  if (!agentModCache) {
    agentModCache = await import('../lib/assistantAgent');
  }
  return agentModCache;
}

export type AssistantLang = 'en' | 'hi';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text?: string;
  hiText?: string;
  flow?: AssistantFlow;
  hindiFlow?: AssistantFlow;
  lang?: AssistantLang;
  suggestions?: AssistantFlow[];
  quickQueries?: { labelEn: string; labelHi: string; query: string }[];
  pendingAction?: AgentActionSpec;
  actionStatus?: 'pending' | 'executing' | 'done' | 'cancelled';
  navigateTo?: string;
  isFallback?: boolean;
  timestamp: number;
}

interface AssistantState {
  isOpen: boolean;
  isLoadingKb: boolean;
  isThinking: boolean;
  typingMessageId: string | null;
  pendingNavigate: string | null;
  preferredLang: AssistantLang;
  hindiLoaded: boolean;
  flows: AssistantFlow[];
  messages: AssistantMessage[];
  openAssistant: (currentPath?: string) => Promise<void>;
  closeAssistant: () => void;
  toggleAssistant: (currentPath?: string) => Promise<void>;
  setPreferredLang: (lang: AssistantLang) => Promise<void>;
  toggleMessageLang: (messageId: string) => Promise<void>;
  finishTyping: (messageId: string) => void;
  consumePendingNavigate: () => void;
  askQuestion: (query: string, currentPath?: string) => Promise<void>;
  selectFlow: (flowId: string) => Promise<void>;
  confirmPendingAction: (messageId: string) => Promise<void>;
  cancelPendingAction: (messageId: string) => void;
  clearHistory: (currentPath?: string) => void;
}

const MAX_MESSAGES = 24;
const THINKING_DELAY_MS = 1150;
const LANG_STORAGE_KEY = 'molecule_assistant_lang';

function readStoredLang(): AssistantLang {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY) === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

let msgSeq = 0;
function nextId(prefix: string): string {
  msgSeq += 1;
  return `${prefix}-${Date.now()}-${msgSeq}`;
}

function appendCapped(list: AssistantMessage[], ...items: AssistantMessage[]): AssistantMessage[] {
  const next = [...list, ...items];
  return next.length > MAX_MESSAGES ? next.slice(next.length - MAX_MESSAGES) : next;
}

let pendingThinkTimer: number | null = null;
let activeQueryToken = 0;

function cancelPendingThink(): void {
  activeQueryToken += 1;
  if (pendingThinkTimer !== null) {
    window.clearTimeout(pendingThinkTimer);
    pendingThinkTimer = null;
  }
}

const WELCOME_EN =
  'Hi! Ask me for live store stats (revenue, out-of-stock items, free tables, cash in drawer), run actions, or ask how any POS feature works.';
const WELCOME_HI =
  'नमस्ते! मुझसे लाइव जानकारी पूछें (आज की बिक्री, Out-of-stock आइटम, खाली टेबल, गल्ले में कैश), काम करवाएं, या किसी भी फ़ीचर का तरीका पूछें।';

const DEFAULT_QUICK_QUERIES = [
  { labelEn: "Today's revenue?", labelHi: 'आज की बिक्री?', query: "What is today's revenue?" },
  { labelEn: 'Out of stock items?', labelHi: 'Out of stock आइटम?', query: 'Total out of stock items?' },
  { labelEn: 'Free tables?', labelHi: 'खाली टेबल्स?', query: 'Which tables are free?' },
  { labelEn: 'Cash in drawer?', labelHi: 'गल्ले में कैश?', query: 'Cash in drawer?' },
];

export const useAssistantStore = create<AssistantState>((set, get) => ({
  isOpen: false,
  isLoadingKb: false,
  isThinking: false,
  typingMessageId: null,
  pendingNavigate: null,
  preferredLang: readStoredLang(),
  hindiLoaded: false,
  flows: [],
  messages: [],

  openAssistant: async (currentPath) => {
    set({ isOpen: true });
    const wantHindi = get().preferredLang === 'hi';

    if (get().flows.length === 0 && !get().isLoadingKb) {
      set({ isLoadingKb: true });
      try {
        const searchMod = await getSearchMod();
        const flows = await searchMod.loadAssistantKB();
        if (wantHindi) {
          await searchMod.loadAssistantHindiKB();
        }
        const suggestions = searchMod.getContextualSuggestionsSync(flows, currentPath).slice(0, 3);
        set((state) => ({
          flows,
          hindiLoaded: wantHindi || state.hindiLoaded,
          isLoadingKb: false,
          messages:
            state.messages.length === 0
              ? [
                  {
                    id: nextId('welcome'),
                    role: 'assistant',
                    text: WELCOME_EN,
                    hiText: WELCOME_HI,
                    lang: state.preferredLang,
                    quickQueries: DEFAULT_QUICK_QUERIES,
                    suggestions,
                    timestamp: Date.now(),
                  },
                ]
              : state.messages,
        }));
      } catch {
        set({ isLoadingKb: false });
      }
    } else {
      if (wantHindi && !get().hindiLoaded) {
        const searchMod = await getSearchMod();
        await searchMod.loadAssistantHindiKB();
        set({ hindiLoaded: true });
      }
      if (get().messages.length === 0) {
        const searchMod = await getSearchMod();
        const suggestions = searchMod.getContextualSuggestionsSync(get().flows, currentPath).slice(0, 3);
        set((state) => ({
          messages: [
            {
              id: nextId('welcome'),
              role: 'assistant',
              text: WELCOME_EN,
              hiText: WELCOME_HI,
              lang: state.preferredLang,
              quickQueries: DEFAULT_QUICK_QUERIES,
              suggestions,
              timestamp: Date.now(),
            },
          ],
        }));
      }
    }
  },

  closeAssistant: () => {
    cancelPendingThink();
    set({ isOpen: false, isThinking: false, typingMessageId: null });
  },

  toggleAssistant: async (currentPath) => {
    if (get().isOpen) {
      get().closeAssistant();
    } else {
      await get().openAssistant(currentPath);
    }
  },

  setPreferredLang: async (lang) => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
    if (lang === 'hi' && !get().hindiLoaded) {
      const searchMod = await getSearchMod();
      await searchMod.loadAssistantHindiKB();
      set({ hindiLoaded: true });
    }

    const searchMod = lang === 'hi' ? await getSearchMod() : searchModCache;
    const currentMsgs = get().messages;
    const updatedMsgs = await Promise.all(
      currentMsgs.map(async (m) => {
        if (m.role !== 'assistant') return m;
        if (lang === 'hi' && m.flow && !m.hindiFlow && searchMod) {
          const hindiFlow = await searchMod.getHindiFlowById(m.flow.id);
          return { ...m, lang, hindiFlow: hindiFlow ?? m.hindiFlow };
        }
        return { ...m, lang };
      })
    );

    set({ preferredLang: lang, messages: updatedMsgs });
  },

  toggleMessageLang: async (messageId) => {
    const msg = get().messages.find((m) => m.id === messageId);
    if (!msg) return;

    const currentLang = msg.lang ?? get().preferredLang;
    const nextLang: AssistantLang = currentLang === 'en' ? 'hi' : 'en';

    let hindiFlow = msg.hindiFlow;
    if (nextLang === 'hi' && msg.flow && !hindiFlow) {
      const searchMod = await getSearchMod();
      hindiFlow = await searchMod.getHindiFlowById(msg.flow.id);
      if (!get().hindiLoaded) {
        set({ hindiLoaded: true });
      }
    }

    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === messageId
          ? { ...m, lang: nextLang, hindiFlow: hindiFlow ?? m.hindiFlow }
          : m
      ),
    }));
  },

  finishTyping: (messageId) => {
    if (get().typingMessageId === messageId) {
      set({ typingMessageId: null });
    }
  },

  consumePendingNavigate: () => set({ pendingNavigate: null }),

  askQuestion: async (query, currentPath) => {
    const trimmed = query.trim();
    if (!trimmed) return;

    cancelPendingThink();
    const token = activeQueryToken;

    const userMsg: AssistantMessage = {
      id: nextId('user'),
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };

    set((state) => ({
      messages: appendCapped(state.messages, userMsg),
      isThinking: true,
      typingMessageId: null,
    }));

    const searchMod = await getSearchMod();
    let flows = get().flows;
    if (flows.length === 0) {
      set({ isLoadingKb: true });
      flows = await searchMod.loadAssistantKB();
      if (token !== activeQueryToken) return;
      set({ flows, isLoadingKb: false });
    }

    const lang = get().preferredLang;
    if (lang === 'hi' && !get().hindiLoaded) {
      await searchMod.loadAssistantHindiKB();
      if (token !== activeQueryToken) return;
      set({ hindiLoaded: true });
    }

    // 1. Try live Agentic Query / Action first
    const agentMod = await getAgentMod();
    if (token !== activeQueryToken) return;
    let agentResult: Awaited<ReturnType<AssistantAgentMod['tryRunAgenticQuery']>> = { handled: false };
    try {
      agentResult = await agentMod.tryRunAgenticQuery(trimmed);
    } catch (err: any) {
      agentResult = {
        handled: true,
        moduleEn: 'Assistant Error',
        moduleHi: 'त्रुटि',
        titleEn: 'Could Not Fetch Live Data',
        titleHi: 'लाइव डेटा लोड नहीं हो सका',
        bodyEn: `1. ${err?.message || 'An unexpected error occurred while running that task.'}`,
        bodyHi: `1. ${err?.message || 'यह जानकारी लोड करते समय त्रुटि आई।'}`,
      };
    }

    if (token !== activeQueryToken) return;

    let replyMsg: AssistantMessage;
    let navAfter: string | null = null;

    if (agentResult.handled) {
      const enFlow: AssistantFlow = {
        id: `agent-${Date.now()}`,
        title: agentResult.titleEn || 'Result',
        module: agentResult.moduleEn || 'Live Assistant',
        route: agentResult.route || '/billing',
        aliases: [],
        keywords: [],
        body: agentResult.bodyEn || '',
        searchTokens: new Set(),
      };
      const hiFlow: AssistantFlow = {
        ...enFlow,
        title: agentResult.titleHi || enFlow.title,
        module: agentResult.moduleHi || enFlow.module,
        body: agentResult.bodyHi || enFlow.body,
      };
      replyMsg = {
        id: nextId('bot'),
        role: 'assistant',
        flow: enFlow,
        hindiFlow: hiFlow,
        lang,
        pendingAction: agentResult.pendingAction,
        actionStatus: agentResult.pendingAction ? 'pending' : undefined,
        timestamp: Date.now(),
      };
      if (agentResult.navigateImmediate) {
        navAfter = agentResult.navigateImmediate;
      }
    } else {
      // 2. Fall back to structured .md Knowledge Base
      const result = searchMod.searchFlowsSync(flows, trimmed, currentPath);

      if (result.mode === 'answer' && result.primary) {
        const hindiFlow = lang === 'hi' ? await searchMod.getHindiFlowById(result.primary.id) : undefined;
        if (token !== activeQueryToken) return;
        replyMsg = {
          id: nextId('bot'),
          role: 'assistant',
          flow: result.primary,
          hindiFlow,
          lang,
          suggestions: result.related,
          timestamp: Date.now(),
        };
      } else if (result.mode === 'disambiguate') {
        replyMsg = {
          id: nextId('bot'),
          role: 'assistant',
          text: `I found a few guides matching "${trimmed}". Pick one below:`,
          hiText: `"${trimmed}" से जुड़े कुछ गाइड मिले हैं। नीचे से चुनें:`,
          lang,
          suggestions: result.candidates,
          timestamp: Date.now(),
        };
      } else {
        replyMsg = {
          id: nextId('bot'),
          role: 'assistant',
          text: `I couldn't find an exact match for "${trimmed}". Try a live question (e.g. "today's revenue", "out of stock items") or pick a guide below:`,
          hiText: `"${trimmed}" के लिए सटीक जवाब नहीं मिला। आप लाइव सवाल पूछें (जैसे "today's revenue", "out of stock items") या नीचे से गाइड चुनें:`,
          lang,
          quickQueries: DEFAULT_QUICK_QUERIES,
          suggestions: result.candidates,
          isFallback: true,
          timestamp: Date.now(),
        };
      }
    }

    pendingThinkTimer = window.setTimeout(() => {
      pendingThinkTimer = null;
      if (token !== activeQueryToken) return;
      set((state) => ({
        isThinking: false,
        typingMessageId: replyMsg.id,
        pendingNavigate: navAfter,
        messages: appendCapped(state.messages, replyMsg),
      }));
    }, THINKING_DELAY_MS);
  },

  selectFlow: async (flowId) => {
    cancelPendingThink();
    const token = activeQueryToken;

    const searchMod = await getSearchMod();
    let flows = get().flows;
    if (flows.length === 0) {
      flows = await searchMod.loadAssistantKB();
      if (token !== activeQueryToken) return;
      set({ flows });
    }

    const flow = searchMod.getLoadedFlowById(flowId) || flows.find((f) => f.id === flowId);
    if (!flow) return;

    const lang = get().preferredLang;
    const hindiFlow = lang === 'hi' ? await searchMod.getHindiFlowById(flow.id) : undefined;
    if (token !== activeQueryToken) return;
    if (lang === 'hi' && !get().hindiLoaded) {
      set({ hindiLoaded: true });
    }

    const userMsg: AssistantMessage = {
      id: nextId('user'),
      role: 'user',
      text: lang === 'hi' && hindiFlow ? hindiFlow.title : flow.title,
      timestamp: Date.now(),
    };

    set((state) => ({
      messages: appendCapped(state.messages, userMsg),
      isThinking: true,
      typingMessageId: null,
    }));

    const related = flows
      .filter((f) => f.id !== flow.id && f.module === flow.module)
      .slice(0, 3);

    const botMsg: AssistantMessage = {
      id: nextId('bot'),
      role: 'assistant',
      flow,
      hindiFlow,
      lang,
      suggestions: related,
      timestamp: Date.now(),
    };

    pendingThinkTimer = window.setTimeout(() => {
      pendingThinkTimer = null;
      if (token !== activeQueryToken) return;
      set((state) => ({
        isThinking: false,
        typingMessageId: botMsg.id,
        messages: appendCapped(state.messages, botMsg),
      }));
    }, THINKING_DELAY_MS);
  },

  confirmPendingAction: async (messageId) => {
    const msg = get().messages.find((m) => m.id === messageId);
    if (!msg?.pendingAction || msg.actionStatus !== 'pending') return;

    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === messageId ? { ...m, actionStatus: 'executing' } : m
      ),
    }));

    try {
      const agentMod = await getAgentMod();
      const result = await agentMod.executeConfirmedAgentAction(msg.pendingAction);
      const lang = msg.lang ?? get().preferredLang;
      const doneFlow: AssistantFlow = {
        id: `agent-done-${Date.now()}`,
        title: result.titleEn,
        module: 'Action Completed',
        route: result.route || msg.flow?.route || '/billing',
        aliases: [],
        keywords: [],
        body: result.bodyEn,
        searchTokens: new Set(),
      };
      const doneHiFlow: AssistantFlow = {
        ...doneFlow,
        title: result.titleHi,
        module: 'कार्रवाई पूरी हुई',
        body: result.bodyHi,
      };

      const doneMsg: AssistantMessage = {
        id: nextId('bot'),
        role: 'assistant',
        flow: doneFlow,
        hindiFlow: doneHiFlow,
        lang,
        timestamp: Date.now(),
      };

      set((state) => ({
        messages: appendCapped(
          state.messages.map((m) =>
            m.id === messageId ? { ...m, actionStatus: 'done' } : m
          ),
          doneMsg
        ),
      }));
    } catch (err: any) {
      const lang = msg.lang ?? get().preferredLang;
      const errMsg: AssistantMessage = {
        id: nextId('bot'),
        role: 'assistant',
        text: `Action failed: ${err?.message || 'Unknown error'}`,
        hiText: `कार्रवाई विफल रही: ${err?.message || 'अज्ञात त्रुटि'}`,
        lang,
        timestamp: Date.now(),
      };
      set((state) => ({
        messages: appendCapped(
          state.messages.map((m) =>
            m.id === messageId ? { ...m, actionStatus: 'cancelled' } : m
          ),
          errMsg
        ),
      }));
    }
  },

  cancelPendingAction: (messageId) => {
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === messageId ? { ...m, actionStatus: 'cancelled' } : m
      ),
    }));
  },

  clearHistory: (currentPath) => {
    cancelPendingThink();
    const suggestions = searchModCache
      ? searchModCache.getContextualSuggestionsSync(get().flows, currentPath).slice(0, 3)
      : [];
    const lang = get().preferredLang;
    set({
      isThinking: false,
      typingMessageId: null,
      pendingNavigate: null,
      messages: [
        {
          id: nextId('welcome'),
          role: 'assistant',
          text: 'Chat cleared. Ask for live store stats, run actions, or pick a guide below:',
          hiText: 'चैट साफ़ हो गई है। लाइव रिपोर्ट पूछें, काम करवाएं, या नीचे से गाइड चुनें:',
          lang,
          quickQueries: DEFAULT_QUICK_QUERIES,
          suggestions,
          timestamp: Date.now(),
        },
      ],
    });
  },
}));

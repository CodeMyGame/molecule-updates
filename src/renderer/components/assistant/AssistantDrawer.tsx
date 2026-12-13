import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  Check,
  ChevronRight,
  Copy,
  Languages,
  MessageSquare,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAssistantStore } from '../../stores/assistant.store';
import { useTourStore } from '../../stores/tour.store';
import { getLoadedHindiFlowById, type AssistantFlow } from '../../lib/assistantSearch';

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-gray-900 dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="px-1 py-0.5 rounded bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 font-mono text-[11px] text-purple-700 dark:text-purple-300"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

const LightweightMarkdown: React.FC<{ content: string; showCursor?: boolean }> = ({
  content,
  showCursor = false,
}) => {
  const lines = content.split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let key = 0;

  const nonEmptyIndexes: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim()) nonEmptyIndexes.push(i);
  }
  const lastNonEmpty = nonEmptyIndexes[nonEmptyIndexes.length - 1];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed) continue;

    const isLast = showCursor && i === lastNonEmpty;
    const cursorEl = isLast ? (
      <span className="inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-purple-500 animate-pulse rounded-[1px]" />
    ) : null;

    if (trimmed.startsWith('>')) {
      const text = trimmed.replace(/^>\s*/, '');
      nodes.push(
        <div
          key={key++}
          className="mt-2 px-2.5 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed"
        >
          {renderInlineMarkdown(text)}
          {cursorEl}
        </div>
      );
      continue;
    }

    const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (numMatch) {
      nodes.push(
        <div key={key++} className="flex items-start gap-2 text-xs text-gray-700 dark:text-gray-200 leading-relaxed">
          <span className="w-4 h-4 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
            {numMatch[1]}
          </span>
          <span className="flex-1 min-w-0">
            {renderInlineMarkdown(numMatch[2])}
            {cursorEl}
          </span>
        </div>
      );
      continue;
    }

    const bulletMatch = raw.match(/^(\s*)-\s+(.*)$/);
    if (bulletMatch) {
      const isIndented = bulletMatch[1].length >= 2;
      nodes.push(
        <div
          key={key++}
          className={`flex items-start gap-1.5 text-xs text-gray-600 dark:text-gray-300 leading-relaxed ${
            isIndented ? 'pl-6' : 'pl-1'
          }`}
        >
          <span className="text-purple-500 mt-1 text-[10px] shrink-0">•</span>
          <span className="flex-1 min-w-0">
            {renderInlineMarkdown(bulletMatch[2])}
            {cursorEl}
          </span>
        </div>
      );
      continue;
    }

    nodes.push(
      <p key={key++} className="text-xs text-gray-700 dark:text-gray-200 leading-relaxed">
        {renderInlineMarkdown(trimmed)}
        {cursorEl}
      </p>
    );
  }

  return <div className="space-y-1.5">{nodes}</div>;
};

const AssistantDrawer: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const openTour = useTourStore((s) => s.openTour);
  const {
    isOpen,
    isLoadingKb,
    isThinking,
    typingMessageId,
    pendingNavigate,
    preferredLang,
    hindiLoaded,
    flows,
    messages,
    closeAssistant,
    toggleAssistant,
    setPreferredLang,
    toggleMessageLang,
    finishTyping,
    consumePendingNavigate,
    askQuestion,
    selectFlow,
    confirmPendingAction,
    cancelPendingAction,
    clearHistory,
  } = useAssistantStore();

  const [input, setInput] = useState('');
  const [viewMode, setViewMode] = useState<'chat' | 'browse'>('chat');
  const [browseFilter, setBrowseFilter] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revealedChars, setRevealedChars] = useState<number>(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const userScrolledUpRef = useRef(false);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        void toggleAssistant(location.pathname);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [toggleAssistant, location.pathname]);

  useEffect(() => {
    if (pendingNavigate) {
      navigate(pendingNavigate);
      consumePendingNavigate();
    }
  }, [pendingNavigate, navigate, consumePendingNavigate]);

  useEffect(() => {
    const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)')?.matches;
    if (isOpen && viewMode === 'chat' && !isCoarsePointer) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(t);
    }
  }, [isOpen, viewMode]);

  // Reset manual scroll lock whenever a new thinking/typing turn starts
  useEffect(() => {
    if (isThinking || typingMessageId) {
      userScrolledUpRef.current = false;
    }
  }, [isThinking, typingMessageId]);

  // Progressive "AI writing" stream for the newest assistant message
  useEffect(() => {
    if (!typingMessageId) return;
    const msg = messages.find((m) => m.id === typingMessageId);
    if (!msg) {
      finishTyping(typingMessageId);
      return;
    }

    const msgLang = msg.lang ?? preferredLang;
    const isHindi = msgLang === 'hi';
    const fullFlow = isHindi && msg.hindiFlow ? msg.hindiFlow : msg.flow;
    const fullText = fullFlow
      ? fullFlow.body
      : (isHindi && msg.hiText ? msg.hiText : msg.text) || '';

    if (!fullText) {
      finishTyping(typingMessageId);
      return;
    }

    setRevealedChars(0);
    const total = fullText.length;
    const stepSize = Math.max(2, Math.ceil(total / 120));

    const timer = window.setInterval(() => {
      setRevealedChars((prev) => {
        const next = prev + stepSize;
        if (next >= total) {
          window.clearInterval(timer);
          finishTyping(typingMessageId);
          return total;
        }
        return next;
      });
    }, 38);

    return () => window.clearInterval(timer);
  }, [typingMessageId, messages, preferredLang, finishTyping]);

  useEffect(() => {
    if (scrollRef.current && viewMode === 'chat' && !userScrolledUpRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isThinking, revealedChars, viewMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAssistant();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeAssistant]);

  const groupedFlows = useMemo(() => {
    const q = browseFilter.trim().toLowerCase();
    const useHindi = preferredLang === 'hi' && hindiLoaded;

    const filtered = q
      ? flows.filter((f) => {
          const hi = useHindi ? getLoadedHindiFlowById(f.id) : undefined;
          return (
            f.title.toLowerCase().includes(q) ||
            f.module.toLowerCase().includes(q) ||
            f.aliases.some((a) => a.toLowerCase().includes(q)) ||
            f.keywords.some((k) => k.toLowerCase().includes(q)) ||
            (hi ? hi.title.toLowerCase().includes(q) || hi.module.toLowerCase().includes(q) : false)
          );
        })
      : flows;

    const map = new Map<string, { flow: AssistantFlow; displayTitle: string }[]>();
    for (const flow of filtered) {
      const hi = useHindi ? getLoadedHindiFlowById(flow.id) : undefined;
      const groupName = hi ? hi.module : flow.module;
      const displayTitle = hi ? hi.title : flow.title;
      const list = map.get(groupName) ?? [];
      list.push({ flow, displayTitle });
      map.set(groupName, list);
    }
    return Array.from(map.entries());
  }, [flows, browseFilter, preferredLang, hindiLoaded]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isThinking || typingMessageId) return;
    const q = input.trim();
    if (!q) return;
    setInput('');
    setViewMode('chat');
    await askQuestion(q, location.pathname);
  };

  const handleCopyContent = async (keyId: string, rawText: string) => {
    const cleanText = rawText.replace(/\*\*/g, '').replace(/`/g, '');
    try {
      await navigator.clipboard.writeText(cleanText);
      setCopiedId(keyId);
      toast.success(preferredLang === 'hi' ? 'कॉपी हो गया' : 'Copied to clipboard');
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  const handleNavigate = (route: string) => {
    closeAssistant();
    navigate(route);
  };

  const getSuggestionLabel = (sug: AssistantFlow, msgLang: 'en' | 'hi'): string => {
    if (msgLang === 'hi' && hindiLoaded) {
      return getLoadedHindiFlowById(sug.id)?.title ?? sug.title;
    }
    return sug.title;
  };

  return (
    <div
      className="fixed bottom-3 right-3 z-[99980] w-[420px] max-w-[calc(100vw-24px)] h-[550px] max-h-[calc(100vh-64px)] bg-white dark:bg-slate-900 border border-purple-200/80 dark:border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      role="dialog"
      aria-label="Molecule POS AI Assistant"
    >
      {/* AI Gradient Header */}
      <div className="px-3.5 py-2.5 bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 text-white flex items-center justify-between shrink-0 gap-2 shadow-sm">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-white/20 border border-white/25 flex items-center justify-center shrink-0">
            <Sparkles size={15} className="text-amber-200" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="text-xs font-bold tracking-tight truncate">Molecule AI</h3>
              <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[9px] font-semibold">
                Assistant
              </span>
            </div>
            <p className="text-[10px] text-purple-100 truncate">
              {preferredLang === 'hi'
                ? `सभी ${flows.length || ''} POS गाइड्स हिंदी व इंग्लिश में`
                : `Answers across all ${flows.length || ''} POS guides`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void setPreferredLang(preferredLang === 'en' ? 'hi' : 'en')}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors ${
              preferredLang === 'hi'
                ? 'bg-amber-300 text-slate-900'
                : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            title={preferredLang === 'en' ? 'Switch all responses to Hindi' : 'Switch all responses to English'}
          >
            <Languages size={12} />
            <span>{preferredLang === 'en' ? 'हिंदी' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode((v) => (v === 'chat' ? 'browse' : 'chat'))}
            className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors ${
              viewMode === 'browse'
                ? 'bg-white text-purple-700'
                : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            title={viewMode === 'chat' ? 'Browse all topics' : 'Back to chat'}
          >
            {viewMode === 'chat' ? (
              <>
                <BookOpen size={12} />
                <span>{preferredLang === 'hi' ? 'विषय' : 'Topics'}</span>
              </>
            ) : (
              <>
                <MessageSquare size={12} />
                <span>{preferredLang === 'hi' ? 'चैट' : 'Chat'}</span>
              </>
            )}
          </button>

          {viewMode === 'chat' && (
            <button
              type="button"
              onClick={() => clearHistory(location.pathname)}
              className="p-1.5 rounded-lg hover:bg-white/20 text-white/90 transition-colors"
              title="Clear chat"
              aria-label="Clear chat"
            >
              <RotateCcw size={13} />
            </button>
          )}

          <button
            type="button"
            onClick={closeAssistant}
            className="p-1.5 rounded-lg hover:bg-white/20 text-white transition-colors"
            title="Close (Esc)"
            aria-label="Close assistant"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Body */}
      {viewMode === 'browse' ? (
        <div className="flex-1 flex flex-col min-h-0 bg-gray-50 dark:bg-slate-950">
          <div className="p-2.5 border-b border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={browseFilter}
                onChange={(e) => setBrowseFilter(e.target.value)}
                placeholder={
                  preferredLang === 'hi'
                    ? 'गाइड खोजें (जैसे KOT, printer, GST, split)...'
                    : 'Filter guides (e.g. KOT, printer, GST, split)...'
                }
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
              {browseFilter && (
                <button
                  type="button"
                  onClick={() => setBrowseFilter('')}
                  aria-label="Clear filter"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
            {groupedFlows.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-8">No guides match "{browseFilter}".</p>
            ) : (
              groupedFlows.map(([moduleName, items]) => (
                <div key={moduleName} className="space-y-1">
                  <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-slate-400">
                    {moduleName}
                  </div>
                  <div className="space-y-1">
                    {items.map(({ flow, displayTitle }) => (
                      <button
                        key={flow.id}
                        type="button"
                        onClick={async () => {
                          setViewMode('chat');
                          await selectFlow(flow.id);
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800 hover:border-purple-300 dark:hover:border-purple-700 hover:bg-purple-50/50 dark:hover:bg-slate-800 transition flex items-center justify-between gap-2"
                      >
                        <span className="text-xs font-medium text-gray-800 dark:text-gray-100 leading-snug">
                          {displayTitle}
                        </span>
                        <ChevronRight size={13} className="text-gray-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
            userScrolledUpRef.current = !nearBottom;
          }}
          className="flex-1 overflow-y-auto p-3 space-y-3 bg-gray-50 dark:bg-slate-950"
        >
          {isLoadingKb && messages.length === 0 ? (
            <div className="space-y-3 py-4">
              <div className="shimmer h-14 rounded-2xl w-4/5" />
              <div className="shimmer h-20 rounded-2xl w-full" />
              <div className="shimmer h-10 rounded-2xl w-2/3" />
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] px-3 py-2 rounded-2xl rounded-br-sm bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-medium shadow-xs">
                      {msg.text}
                    </div>
                  </div>
                );
              }

              const msgLang = msg.lang ?? preferredLang;
              const isHindi = msgLang === 'hi';
              const isCurrentlyTyping = typingMessageId === msg.id;
              const rawText = isHindi && msg.hiText ? msg.hiText : msg.text;
              const displayFlow = isHindi && msg.hindiFlow ? msg.hindiFlow : msg.flow;

              const streamedText =
                isCurrentlyTyping && rawText && !displayFlow
                  ? rawText.slice(0, revealedChars)
                  : rawText;

              const streamedBody =
                isCurrentlyTyping && displayFlow
                  ? displayFlow.body.slice(0, revealedChars)
                  : displayFlow?.body;

              return (
                <div key={msg.id} className="space-y-2">
                  {streamedText !== undefined && rawText && (
                    <div className="px-3 py-2.5 rounded-2xl rounded-bl-sm bg-white dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800 text-xs text-gray-700 dark:text-gray-200 leading-relaxed shadow-xs space-y-1.5">
                      <p>
                        {streamedText}
                        {isCurrentlyTyping && !displayFlow && (
                          <span className="inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-purple-500 animate-pulse rounded-[1px]" />
                        )}
                      </p>
                      {isCurrentlyTyping && !displayFlow ? (
                        <button
                          type="button"
                          onClick={() => finishTyping(msg.id)}
                          className="text-[10px] font-semibold text-purple-600 dark:text-purple-400 hover:underline"
                        >
                          {isHindi ? 'पूरा दिखाएँ ⏭' : 'Show Full Answer ⏭'}
                        </button>
                      ) : !isCurrentlyTyping ? (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {!msg.flow && msg.hiText && (
                            <button
                              type="button"
                              onClick={() => void toggleMessageLang(msg.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-[10px] font-semibold transition-colors"
                            >
                              <Languages size={11} />
                              <span>{isHindi ? 'View in English' : 'हिंदी में देखें'}</span>
                            </button>
                          )}
                          {!msg.flow && rawText && (
                            <button
                              type="button"
                              onClick={() => handleCopyContent(msg.id, rawText)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check size={11} className="text-emerald-600" />
                                  <span>{isHindi ? 'कॉपी हुआ' : 'Copied'}</span>
                                </>
                              ) : (
                                <>
                                  <Copy size={11} />
                                  <span>{isHindi ? 'कॉपी' : 'Copy'}</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      ) : null}
                    </div>
                  )}

                  {msg.flow && displayFlow && (
                    <div className="rounded-2xl rounded-bl-sm bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 shadow-xs overflow-hidden">
                      <div className="px-3 py-2 bg-gradient-to-r from-indigo-50/80 via-purple-50/70 to-fuchsia-50/60 dark:from-slate-800 dark:to-slate-800/80 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 block">
                            {displayFlow.module}
                          </span>
                          <h4 className="text-xs font-bold text-gray-900 dark:text-white leading-snug">
                            {displayFlow.title}
                          </h4>
                        </div>
                      </div>

                      <div className="p-3">
                        <LightweightMarkdown
                          content={streamedBody || ''}
                          showCursor={isCurrentlyTyping}
                        />

                        {!isCurrentlyTyping && msg.pendingAction && (
                          <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                            {msg.actionStatus === 'pending' ? (
                              <>
                                <span className="text-[11px] font-semibold text-gray-700 dark:text-gray-200">
                                  {isHindi ? msg.pendingAction.labelHi : msg.pendingAction.labelEn}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => cancelPendingAction(msg.id)}
                                    className="px-2.5 py-1 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-gray-100 text-[11px] font-semibold text-gray-700 dark:text-gray-200 transition-colors"
                                  >
                                    {isHindi ? 'रद्द करें' : 'Cancel'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void confirmPendingAction(msg.id)}
                                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 transition-colors shadow-xs"
                                  >
                                    <Check size={12} />
                                    <span>{isHindi ? 'पुष्टि करें (Confirm)' : 'Confirm'}</span>
                                  </button>
                                </div>
                              </>
                            ) : msg.actionStatus === 'executing' ? (
                              <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                                {isHindi ? 'कार्रवाई की जा रही है...' : 'Running action...'}
                              </span>
                            ) : msg.actionStatus === 'done' ? (
                              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                <Check size={12} />
                                {isHindi ? 'पूरा हुआ' : 'Confirmed'}
                              </span>
                            ) : (
                              <span className="text-[11px] font-medium text-gray-400">
                                {isHindi ? 'रद्द किया गया' : 'Cancelled'}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {isCurrentlyTyping ? (
                        <div className="px-3 py-2 bg-gray-50/80 dark:bg-slate-900 border-t border-gray-100 dark:border-slate-800 flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => finishTyping(msg.id)}
                            className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-[11px] font-semibold hover:bg-purple-100 transition-colors"
                          >
                            {isHindi ? 'पूरा दिखाएँ ⏭' : 'Skip Typing ⏭'}
                          </button>
                        </div>
                      ) : (
                        <div className="px-3 py-2 bg-gray-50/80 dark:bg-slate-900 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between gap-1.5 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleNavigate(msg.flow!.route)}
                              className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-[11px] font-semibold flex items-center gap-1 transition-all"
                            >
                              <span>
                                {isHindi ? 'खोलें' : 'Open'} {msg.flow.module.split('&')[0].trim()}
                              </span>
                              <ArrowUpRight size={12} />
                            </button>

                            <button
                              type="button"
                              onClick={() => void toggleMessageLang(msg.id)}
                              className={`px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                                isHindi
                                  ? 'bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-slate-700 hover:bg-gray-200'
                                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60 hover:bg-amber-100'
                              }`}
                              title={isHindi ? 'Switch this response to English' : 'इस जवाब को हिंदी में बदलें'}
                            >
                              <Languages size={11} />
                              <span>{isHindi ? 'English' : 'हिंदी में देखें'}</span>
                            </button>

                            {msg.flow.id === 'system-update-tour-whatsnew' && (
                              <button
                                type="button"
                                onClick={() => {
                                  closeAssistant();
                                  navigate('/billing');
                                  openTour(0);
                                }}
                                className="px-2 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                              >
                                <Sparkles size={11} />
                                <span>{isHindi ? 'टूर शुरू करें' : 'Start Tour'}</span>
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleCopyContent(msg.id, `${displayFlow.title}\n\n${displayFlow.body}`)}
                            className="px-2 py-1 rounded-lg text-[11px] font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-slate-800 flex items-center gap-1 transition-colors"
                            title="Copy steps"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check size={11} className="text-emerald-600" />
                                <span>{isHindi ? 'कॉपी हुआ' : 'Copied'}</span>
                              </>
                            ) : (
                              <>
                                <Copy size={11} />
                                <span>{isHindi ? 'कॉपी' : 'Copy'}</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {!isCurrentlyTyping &&
                    ((msg.quickQueries && msg.quickQueries.length > 0) ||
                      (msg.suggestions && msg.suggestions.length > 0)) && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {msg.quickQueries?.map((qq) => (
                          <button
                            key={qq.query}
                            type="button"
                            onClick={() => void askQuestion(qq.query, location.pathname)}
                            className="text-left px-2.5 py-1 rounded-full bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-950/60 dark:to-purple-950/60 border border-indigo-200 dark:border-indigo-700 hover:from-indigo-100 hover:to-purple-100 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 transition-colors"
                          >
                            ⚡ {isHindi ? qq.labelHi : qq.labelEn}
                          </button>
                        ))}
                        {msg.suggestions?.map((sug) => (
                          <button
                            key={sug.id}
                            type="button"
                            onClick={() => void selectFlow(sug.id)}
                            className="text-left px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-purple-200 dark:border-slate-700 hover:bg-purple-50 dark:hover:bg-slate-800 text-[11px] font-medium text-purple-700 dark:text-purple-300 transition-colors"
                          >
                            {getSuggestionLabel(sug, msgLang)}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              );
            })
          )}

          {/* Waving 3-dots thinking indicator */}
          {isThinking && (
            <div className="flex items-start gap-2">
              <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-white dark:bg-slate-900 border border-purple-200/80 dark:border-slate-800 shadow-xs inline-flex items-center gap-2">
                <Bot size={13} className="text-purple-600 dark:text-purple-400 shrink-0" />
                <div className="flex items-center gap-1 py-0.5" aria-label="AI is writing">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-indigo-500 ai-dot-wave"
                    style={{ animationDelay: '0ms' }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-purple-500 ai-dot-wave"
                    style={{ animationDelay: '160ms' }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-fuchsia-500 ai-dot-wave"
                    style={{ animationDelay: '320ms' }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Input Bar (Chat view only) */}
      {viewMode === 'chat' && (
      <form
        onSubmit={handleSubmit}
        className="p-2.5 bg-white dark:bg-slate-900 border-t border-gray-200 dark:border-slate-800 flex items-center gap-2 shrink-0"
      >
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            preferredLang === 'hi'
              ? 'कुछ भी पूछें (जैसे split bill, KOT, printer)...'
              : 'Ask anything (e.g. split bill, KOT, printer)...'
          }
          className="flex-1 min-w-0 px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
        <button
          type="submit"
          disabled={!input.trim() || isThinking || Boolean(typingMessageId)}
          className="p-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 hover:from-indigo-700 hover:via-purple-700 hover:to-fuchsia-700 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-all shrink-0"
          aria-label="Send question"
        >
          <Send size={14} />
        </button>
      </form>
      )}
    </div>
  );
};

export default AssistantDrawer;

import React, { useRef, useState } from 'react';
import { useCity } from '../context/CityContext';
import { AnimatePresence, motion } from 'motion/react';
import { Send, Sparkles, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

interface SupplyCopilotDrawerProps {
  open: boolean;
  onClose: () => void;
  onAsk: (question: string, history: ChatMessage[]) => Promise<string>;
}

const starterPrompts = (city: string, zone: string) => [
  `Which ${city} facilities are exposed if our IV fluid & ORS supplier delays shipments until Friday, and what is our cheapest mitigation plan?`,
  `How are we preventing near-expiry Ceftriaxone waste across ${city} hospitals?`,
  `Check stockout risk for Dolo 650, Pan-D, and incomplete clinic logs in ${zone}.`,
];

export const SupplyCopilotDrawer: React.FC<SupplyCopilotDrawerProps> = ({
  open,
  onClose,
  onAsk,
}) => {
  const city = useCity();
  const homeZone = (city.areas.find((a) => a.id === city.defaultAreaId) ?? city.areas[0])?.zone ?? city.name;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);

  useFocusTrap(drawerRef, open, onClose);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const nextHistory: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const answer = await onAsk(trimmed, messages);
      setMessages([...nextHistory, { role: 'model', text: answer }]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="copilot-drawer-title"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <button
            type="button"
            aria-label="Close assistant drawer"
            tabIndex={-1}
            onClick={onClose}
            className="fixed inset-0 bg-teal-950/35 dark:bg-black/60 cursor-default"
          />
          <motion.aside
            ref={drawerRef}
            tabIndex={-1}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-lg bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-white/15 h-full flex flex-col text-teal-950 dark:text-slate-100"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-800 dark:text-teal-300" />
                <div>
                  <h3
                    id="copilot-drawer-title"
                    className="text-sm font-semibold text-teal-950 dark:text-white"
                  >
                    Supply Assistant
                  </h3>
                  <p className="text-xs text-teal-900/80 dark:text-slate-400">
                    Ask plain-English questions about live stock, delays, and transfers
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close assistant"
                className="p-2 text-teal-900/80 dark:text-slate-400 hover:text-teal-950 dark:hover:text-white rounded-full hover:bg-teal-950/5 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              role="log"
              aria-live="polite"
              aria-relevant="additions"
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              {messages.length === 0 && (
                <div className="space-y-3">
                  <p className="text-xs text-teal-900/80 dark:text-slate-300 leading-relaxed">
                    Try asking a question below—answers use live {city.name} hospital stock levels, ₹ costs, and safety rules.
                  </p>
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold text-teal-900/80 dark:text-slate-400">
                      Quick Questions
                    </div>
                    {starterPrompts(city.name, homeZone).map((q, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => sendPrompt(q)}
                        className="w-full text-left p-3.5 text-xs text-teal-950 dark:text-slate-200 bg-white dark:bg-black/25 border border-slate-200 dark:border-white/10 rounded-lg hover:bg-white dark:hover:bg-white/10 transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${
                    m.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-lg px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-teal-700 dark:bg-teal-700 text-white'
                        : 'bg-white dark:bg-black/25 border border-slate-200 dark:border-white/10 text-teal-950 dark:text-slate-200'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="text-xs text-teal-900/80 dark:text-slate-400">
                  Checking {city.name} facility inventory and transport routes...
                </div>
              )}

              {error && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg text-xs text-rose-700 dark:text-rose-200">
                  {error}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendPrompt(input);
              }}
              className="p-4 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-black/25 flex gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                aria-label="Ask the supply assistant a question"
                data-autofocus
                placeholder="Ask about stockouts, delays, or cheapest transfer plans..."
                className="flex-1 min-w-0 px-4 py-2.5 text-xs bg-white dark:bg-black/30 border border-white/90 dark:border-white/15 rounded-lg text-teal-950 dark:text-white placeholder:text-teal-900/80 dark:placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:focus:border-teal-400"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="px-4 py-2.5 bg-teal-700 dark:bg-teal-700 text-white text-xs font-medium rounded-lg hover:bg-teal-800 dark:hover:bg-teal-800 disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Ask
              </button>
            </form>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

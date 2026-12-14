import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Send, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppUrl } from '../lib/whatsapp';
import { OfficialInstagramIcon, OfficialWhatsAppIcon } from './FloatingSocialButtons';
import type { AppRoute, Product } from '../types/store';

const MAYA_PORTRAIT_URL = '/src/assets/images/assistant_maya_portrait_1797285889822.jpg';

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  suggestInstagram?: boolean;
  suggestWhatsApp?: boolean;
  suggestedRoute?: AppRoute | '';
  suggestedProducts?: Product[];
  isError?: boolean;
}

const ROUTE_LABELS: Record<string, string> = {
  catalogo: 'Ver Coleção Completa',
  novidades: 'Explorar Novidades',
  'mais-vendidos': 'Ver Mais Vendidos',
  promocoes: 'Conferir Promoções',
  contato: 'Lojas & Horários',
};

const QUICK_PROMPTS = [
  'Quais são as novidades?',
  'Como funcionam tamanhos e medidas?',
  'Endereços das lojas físicas',
  'Redes sociais da loja',
];

function formatPrice(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function VirtualAssistantWidget() {
  const { settings, products, route, navigate, setSelectedProduct } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'maya-welcome',
      role: 'assistant',
      text: 'Olá! Eu sou a Maya, consultora de estilo da FREESTYLE BRANDS. Posso te ajudar a escolher vestidos, kaftans, tamanhos, entregas ou te conectar ao nosso Instagram e WhatsApp!',
      suggestInstagram: true,
      suggestWhatsApp: true,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, open]);

  if (route === 'admin' || route === 'admin-setup') return null;

  const instagramUrl = settings.instagramUrl || 'https://www.instagram.com/freestylebrands/';
  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    'Olá! Estava falando com a Maya no site da FREESTYLE BRANDS e gostaria de atendimento.'
  );

  const sendMessage = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || sending) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: clean,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: nextHistory.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          storeContext: {
            storeName: settings.storeName,
            concept: settings.concept,
            tagline: settings.tagline,
            instagramUrl,
            whatsappNumber: settings.whatsappNumber,
            locations: settings.locations,
            products: products.slice(0, 24).map((p) => ({
              id: p.id,
              name: p.name,
              categoryName: p.categoryName,
              price: p.price,
              promoPrice: p.promoPrice,
              sizes: p.sizes,
              colors: p.colors,
              stock: p.stock,
            })),
          },
        }),
      });

      const data = (await response.json()) as {
        reply?: string;
        suggestInstagram?: boolean;
        suggestWhatsApp?: boolean;
        suggestedRoute?: AppRoute | '';
        suggestedProductIds?: string[];
        error?: string;
      };

      if (!response.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `maya-err-${Date.now()}`,
            role: 'assistant',
            text:
              data.error ||
              'Não consegui processar sua pergunta agora. Fale com nossa equipe pelo WhatsApp ou acompanhe nossos looks no Instagram!',
            suggestInstagram: true,
            suggestWhatsApp: true,
            isError: true,
          },
        ]);
        return;
      }

      const matchedProducts = Array.isArray(data.suggestedProductIds)
        ? data.suggestedProductIds
            .map((id) => products.find((p) => p.id === id))
            .filter((p): p is Product => Boolean(p))
        : [];

      setMessages((prev) => [
        ...prev,
        {
          id: `maya-${Date.now()}`,
          role: 'assistant',
          text: data.reply!,
          suggestInstagram: Boolean(data.suggestInstagram),
          suggestWhatsApp: Boolean(data.suggestWhatsApp),
          suggestedRoute: data.suggestedRoute || '',
          suggestedProducts: matchedProducts,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `maya-net-${Date.now()}`,
          role: 'assistant',
          text: 'Estou com uma instabilidade de conexão no momento. Você pode falar diretamente com nossa equipe no WhatsApp ou nos seguir no Instagram!',
          suggestInstagram: true,
          suggestWhatsApp: true,
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 sm:bottom-5 left-4 sm:left-5 z-40">
      <AnimatePresence mode="wait">
        {!open ? (
          <motion.button
            key="maya-launcher"
            type="button"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setOpen(true)}
            aria-label="Abrir atendimento com Maya, assistente virtual da FREESTYLE BRANDS"
            className="flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full bg-white text-[#1A2A4A] border border-[#C5A15A] shadow-lg hover:shadow-xl transition-shadow cursor-pointer max-w-[215px] sm:max-w-xs"
          >
            <span className="relative shrink-0">
              <img
                src={MAYA_PORTRAIT_URL}
                alt="Maya, Consultora FREESTYLE BRANDS"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover border border-[#C5A15A]/60"
              />
              <span
                className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white"
                aria-hidden="true"
              />
            </span>
            <span className="text-left min-w-0">
              <span className="flex items-center gap-1 text-xs font-semibold text-[#1A2A4A] leading-tight truncate">
                <span>Maya</span>
                <Sparkles className="w-3 h-3 text-[#C5A15A] shrink-0" />
              </span>
              <span className="block text-[10px] text-[#9C7935] truncate">
                Consultora de Estilo
              </span>
            </span>
          </motion.button>
        ) : (
          <motion.section
            key="maya-panel"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Chat com Maya, Consultora Virtual FREESTYLE BRANDS"
            className="w-[calc(100vw-2rem)] sm:w-[376px] h-[min(540px,78vh)] bg-white rounded-2xl border border-[#EDE8E2] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header com foto humanizada */}
            <header className="bg-[#1A2A4A] text-white px-4 py-3 flex items-center justify-between gap-3 border-b border-[#C5A15A]/40">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative shrink-0">
                  <img
                    src={MAYA_PORTRAIT_URL}
                    alt="Foto de Maya, Consultora da FREESTYLE BRANDS"
                    className="w-11 h-11 rounded-full object-cover border-2 border-[#C5A15A]"
                  />
                  <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#1A2A4A]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight truncate">
                    Maya · Consultora
                  </p>
                  <p className="text-[11px] text-[#F5E9DD]/85 truncate">
                    Online agora · Cultura Indiana
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar conversa com Maya"
                className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            {/* Mensagens */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-[#FBF7F2]"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <img
                      src={MAYA_PORTRAIT_URL}
                      alt=""
                      className="w-7 h-7 rounded-full object-cover border border-[#C5A15A]/50 shrink-0 mt-0.5"
                    />
                  )}

                  <div className={`max-w-[84%] space-y-2 ${msg.role === 'user' ? 'items-end' : ''}`}>
                    <div
                      className={`px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-xs ${
                        msg.role === 'user'
                          ? 'bg-[#1A2A4A] text-white rounded-br-sm'
                          : msg.isError
                            ? 'bg-amber-50 text-[#2C2B29] border border-amber-200 rounded-bl-sm'
                            : 'bg-white text-[#2C2B29] border border-[#EDE8E2] rounded-bl-sm'
                      }`}
                    >
                      {msg.text}
                    </div>

                    {/* Produtos sugeridos clicáveis */}
                    {msg.suggestedProducts && msg.suggestedProducts.length > 0 && (
                      <div className="space-y-1.5">
                        {msg.suggestedProducts.map((prod) => {
                          const price =
                            prod.promoPrice && prod.promoPrice > 0 ? prod.promoPrice : prod.price;
                          return (
                            <button
                              key={prod.id}
                              type="button"
                              onClick={() => setSelectedProduct(prod)}
                              className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-white border border-[#EDE8E2] hover:border-[#C5A15A] text-left transition-colors cursor-pointer"
                            >
                              {prod.images[0] && (
                                <img
                                  src={prod.images[0]}
                                  alt={prod.name}
                                  className="w-10 h-12 rounded-lg object-cover shrink-0"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-semibold text-[#1A2A4A] truncate">
                                  {prod.name}
                                </p>
                                <p className="text-[11px] text-[#9C7935] font-medium">
                                  {formatPrice(price)}
                                </p>
                              </div>
                              <ArrowUpRight className="w-3.5 h-3.5 text-[#9C7935] shrink-0" />
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Atalho de navegação + Redes Sociais */}
                    {(msg.suggestedRoute || msg.suggestInstagram || msg.suggestWhatsApp) && (
                      <div className="flex flex-wrap gap-1.5">
                        {msg.suggestedRoute && ROUTE_LABELS[msg.suggestedRoute] && (
                          <button
                            type="button"
                            onClick={() => navigate(msg.suggestedRoute as AppRoute)}
                            className="btn-fs-chip inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F5E9DD] text-[#1A2A4A] hover:bg-[#C5A15A] hover:text-white text-[10px] font-semibold cursor-pointer"
                          >
                            <span>{ROUTE_LABELS[msg.suggestedRoute]}</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        )}
                        {msg.suggestInstagram && (
                          <a
                            href={instagramUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-fs-chip inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#EDE8E2] hover:border-[#d6249f] text-[#1A2A4A] text-[10px] font-semibold"
                          >
                            <OfficialInstagramIcon className="w-3 h-3 text-[#d6249f]" />
                            <span>Instagram @freestylebrands</span>
                          </a>
                        )}
                        {msg.suggestWhatsApp && (
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-fs-chip inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#EDE8E2] hover:border-[#25D366] text-[#1A2A4A] text-[10px] font-semibold"
                          >
                            <OfficialWhatsAppIcon className="w-3 h-3 text-[#25D366]" />
                            <span>Chamar no WhatsApp</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Perguntas rápidas iniciais */}
              {messages.length === 1 && !sending && (
                <div className="pt-1 flex flex-wrap gap-1.5 pl-9">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      className="btn-fs-chip px-3 py-1.5 rounded-full bg-white border border-[#EDE8E2] hover:border-[#C5A15A] text-[11px] text-[#1A2A4A] cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {sending && (
                <div className="flex items-center gap-2">
                  <img
                    src={MAYA_PORTRAIT_URL}
                    alt=""
                    className="w-7 h-7 rounded-full object-cover border border-[#C5A15A]/50 shrink-0"
                  />
                  <div className="px-3.5 py-2 rounded-2xl bg-white border border-[#EDE8E2] text-[11px] text-[#9C7935]">
                    Maya está digitando...
                  </div>
                </div>
              )}
            </div>

            {/* Faixa fixa de Redes Sociais */}
            <div className="px-3 py-2 bg-[#F5E9DD]/60 border-t border-[#EDE8E2] flex items-center justify-between gap-2 text-[10px]">
              <span className="font-medium text-[#2C2B29]/75 truncate">
                Siga e fale com a marca:
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#1A2A4A] hover:text-[#9C7935]"
                >
                  <OfficialInstagramIcon className="w-3.5 h-3.5 text-[#d6249f]" />
                  <span>Instagram</span>
                </a>
                <span className="text-[#EDE8E2]">|</span>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#1A2A4A] hover:text-[#9C7935]"
                >
                  <OfficialWhatsAppIcon className="w-3.5 h-3.5 text-[#25D366]" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            {/* Campo de mensagem */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="p-2.5 bg-white border-t border-[#EDE8E2] flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Pergunte sobre peças, tamanhos ou lojas..."
                maxLength={500}
                className="flex-1 bg-[#FBF7F2] border border-[#EDE8E2] focus:border-[#C5A15A] rounded-full px-4 py-2 text-xs text-[#2C2B29] outline-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Enviar mensagem para Maya"
                className="btn-fs-icon w-9 h-9 rounded-full bg-[#1A2A4A] hover:bg-[#C5A15A] hover:text-[#1A2A4A] disabled:opacity-45 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

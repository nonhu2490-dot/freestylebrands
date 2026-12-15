import { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Compass, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../context/StoreContext';

export function HeroBanner() {
  const { banners, navigate, settings } = useStore();
  const [index, setIndex] = useState(0);

  const activeBanners = banners.length > 0 ? banners : [];
  const current = activeBanners[index % Math.max(1, activeBanners.length)];

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % activeBanners.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [activeBanners.length]);

  if (!current) return null;

  const handleCta = () => {
    if (current.ctaLink === '#novidades') {
      navigate('novidades');
    } else if (current.ctaLink === '#promocoes') {
      navigate('promocoes');
    } else {
      navigate('catalogo');
    }
  };

  return (
    <section className="relative bg-[#F5E9DD]/60 border-b border-[#EDE8E2] w-full max-w-full overflow-hidden">
      <div className="max-w-7xl mx-auto px-3 sm:px-8 pt-4 sm:pt-10 pb-6 sm:pb-8 min-w-0">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch bg-white border border-[#EDE8E2] rounded-2xl overflow-hidden shadow-sm">
          {/* Editorial copy left */}
          <div className="lg:col-span-5 p-8 sm:p-12 lg:p-14 flex flex-col justify-between bg-[#FBF7F2]">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
                <p className="text-xs font-medium tracking-[0.2em] uppercase text-[#9C7935]">
                  {settings.concept} · Moda Feminina
                </p>
                <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.6rem] leading-[1.04] font-semibold text-[#1A2A4A] [text-wrap:balance]">
                  {current.title}
                </h1>
                <p className="text-[15px] text-[#2C2B29]/80 leading-relaxed max-w-md">
                  {current.subtitle}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="pt-8 space-y-6">
              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={handleCta}
                  className="btn-fs-primary group inline-flex items-center gap-3 px-7 py-3.5 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] cursor-pointer"
                >
                  <span>{current.ctaText}</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('novidades')}
                  className="btn-fs-secondary px-6 py-3.5 text-sm font-medium text-[#1A2A4A] border border-[#EDE8E2] bg-white rounded-full hover:border-[#C5A15A] cursor-pointer"
                >
                  Ver Novidades
                </button>
              </div>

              <div className="pt-5 border-t border-[#EDE8E2] flex items-center justify-between text-xs text-[#2C2B29]/65">
                <span>Teresina Shopping · Rio Anil Shopping</span>
                {activeBanners.length > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setIndex((prev) => (prev - 1 + activeBanners.length) % activeBanners.length)
                      }
                      className="btn-fs-icon p-2 rounded-full border border-[#EDE8E2] bg-white hover:border-[#C5A15A] cursor-pointer"
                      aria-label="Banner anterior"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="tabular-nums font-mono">
                      {index + 1}/{activeBanners.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIndex((prev) => (prev + 1) % activeBanners.length)}
                      className="btn-fs-icon p-2 rounded-full border border-[#EDE8E2] bg-white hover:border-[#C5A15A] cursor-pointer"
                      aria-label="Próximo banner"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 16:9 Campaign visual right */}
          <div className="lg:col-span-7 relative min-h-[360px] sm:min-h-[460px] lg:min-h-[560px] bg-[#F5E9DD] overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.img
                key={current.imageUrl}
                src={current.imageUrl}
                alt={current.title}
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                initial={{ opacity: 0.4, scale: 1.02 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.4 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="w-full h-full object-cover object-center"
              />
            </AnimatePresence>
            <div className="absolute inset-0 bg-gradient-to-t from-[#1A2A4A]/50 via-transparent to-transparent pointer-events-none" />
            <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between text-white pointer-events-none">
              <p className="font-display italic text-xl sm:text-2xl drop-shadow">
                “{settings.tagline}”
              </p>
            </div>
          </div>
        </div>

        {/* 4-column Architectural Brand Pillars Strip */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            { icon: Sparkles, title: 'Cultura Indiana', desc: 'Algodão nobre & estampas block-print' },
            { icon: Truck, title: 'Envio para Todo Brasil', desc: 'Correios PAC e SEDEX com cálculo no CEP' },
            { icon: Compass, title: 'Lojas Físicas', desc: 'Teresina Shopping e Rio Anil' },
            { icon: ShieldCheck, title: 'Compra Assistida', desc: 'Atendimento dedicado via WhatsApp' },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="bg-white/90 border border-[#EDE8E2] rounded-xl px-4 py-3.5 flex items-center gap-3"
              >
                <Icon className="w-4 h-4 text-[#C5A15A] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1A2A4A] truncate">{pillar.title}</p>
                  <p className="text-[11px] text-[#2C2B29]/65 truncate">{pillar.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

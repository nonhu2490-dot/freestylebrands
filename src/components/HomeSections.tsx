import { ArrowRight, Instagram, MapPin } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { HeroBanner } from './HeroBanner';
import { ProductCard } from './ProductCard';

export function HomeSections() {
  const { products, settings, navigate } = useStore();

  const bestsellers = products.filter((p) => p.bestseller).slice(0, 3);
  const newArrivals = products.filter((p) => p.isNew).slice(0, 3);
  const promos = products.filter((p) => p.promoPrice && p.promoPrice < p.price).slice(0, 3);

  const featuredShowcase = bestsellers.length > 0 ? bestsellers : products.slice(0, 3);
  const editorialHighlight = newArrivals.length > 0 ? newArrivals : promos;

  return (
    <div>
      <HeroBanner />

      {/* Section 1: Featured Bestsellers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-14 sm:py-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EDE8E2] pb-6">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#9C7935] mb-1.5">
              Destaques da Loja · Cultura Indiana
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1A2A4A]">
              Mais Vendidos & Ícones da Casa
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('mais-vendidos')}
            className="btn-fs-secondary group inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-[#EDE8E2] rounded-full text-xs sm:text-sm font-medium text-[#1A2A4A] hover:border-[#C5A15A] cursor-pointer"
          >
            <span>Explorar mais vendidos</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {featuredShowcase.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Section 2: New Arrivals & Editorial Lookbook */}
      {editorialHighlight.length > 0 && (
        <section className="bg-[#F5E9DD]/45 border-y border-[#EDE8E2]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-14 sm:py-20 space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EDE8E2] pb-6">
              <div>
                <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#9C7935] mb-1.5">
                  Lançamentos & Edição Especial
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1A2A4A]">
                  Novidades da Temporada
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('novidades')}
                  className="btn-fs-secondary px-5 py-2.5 bg-white border border-[#EDE8E2] rounded-full text-xs sm:text-sm font-medium text-[#1A2A4A] hover:border-[#C5A15A] cursor-pointer"
                >
                  Ver Novidades
                </button>
                <button
                  type="button"
                  onClick={() => navigate('promocoes')}
                  className="btn-fs-gold px-5 py-2.5 bg-[#C5A15A] text-[#1A2A4A] rounded-full text-xs sm:text-sm font-semibold hover:bg-[#9C7935] hover:text-white cursor-pointer"
                >
                  Ofertas Especiais
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
              {editorialHighlight.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Section 3: Brand Philosophy, Physical Boutiques & Instagram */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 bg-white border border-[#EDE8E2] rounded-2xl p-8 sm:p-12 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#9C7935]">
                Nossa História · {settings.concept}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1A2A4A] [text-wrap:balance]">
                {settings.tagline}
              </h2>
              <p className="text-base text-[#2C2B29]/80 leading-relaxed max-w-2xl">
                {settings.storyText}
              </p>
            </div>

            <div className="pt-6 border-t border-[#EDE8E2] grid grid-cols-1 sm:grid-cols-2 gap-6">
              {settings.locations.map((loc) => (
                <div key={loc.name} className="space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1A2A4A]">
                    <MapPin className="w-4 h-4 text-[#C5A15A] shrink-0" />
                    <span>{loc.name}</span>
                  </p>
                  <p className="text-xs text-[#2C2B29]/75 leading-relaxed">{loc.address}</p>
                  <p className="text-xs text-[#9C7935]">{loc.hours}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#1A2A4A] text-white rounded-2xl p-8 sm:p-10 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C5A15A]">
                Looks &amp; Provadores
              </p>
              <h3 className="font-display text-3xl font-semibold leading-snug">
                @freestylebrands no Instagram
              </h3>
              <p className="text-sm text-white/80 leading-relaxed">
                Acompanhe diariamente nossos provadores em Teresina e São Luís, detalhes dos tecidos naturais e lançamentos exclusivos.
              </p>
            </div>

            {/* Editorial Lookbook Thumbnail Strip */}
            <div className="grid grid-cols-3 gap-2.5">
              {products.slice(0, 3).map((p) => (
                <button
                  key={`ig-${p.id}`}
                  type="button"
                  onClick={() => navigate('catalogo')}
                  className="aspect-[3/4] rounded-lg overflow-hidden border border-white/15 hover:border-[#C5A15A] transition-colors cursor-pointer"
                >
                  <img
                    src={p.images[0]}
                    alt={p.name}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>

            <div className="space-y-3">
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-fs-gold w-full py-3.5 px-6 bg-[#C5A15A] text-[#1A2A4A] font-semibold text-sm rounded-full hover:bg-white inline-flex items-center justify-center gap-2"
              >
                <Instagram className="w-4 h-4" />
                <span>Seguir @freestylebrands</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

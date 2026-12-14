import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from './ProductCard';

interface CatalogSectionProps {
  mode?: 'all' | 'novidades' | 'mais-vendidos' | 'promocoes';
  title?: string;
  subtitle?: string;
}

export function CatalogSection({
  mode = 'all',
  title = 'Catálogo Freestyle Brands',
  subtitle = 'Peças fluidas inspiradas na Cultura Indiana',
}: CatalogSectionProps) {
  const {
    products,
    categories,
    searchQuery,
    setSearchQuery,
    selectedCategoryFilter,
    setSelectedCategoryFilter,
  } = useStore();
  const [selectedSize, setSelectedSize] = useState<string>('all');
  const [selectedColor, setSelectedColor] = useState<string>('all');
  const [maxPrice, setMaxPrice] = useState<number>(1500);
  const [sortBy, setSortBy] = useState<'relevance' | 'price-asc' | 'price-desc' | 'newest'>('relevance');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.sizes.forEach((s) => set.add(s)));
    return Array.from(set);
  }, [products]);

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.colors.forEach((c) => set.add(c)));
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = products.filter((p) => {
      if (mode === 'novidades' && !p.isNew) return false;
      if (mode === 'mais-vendidos' && !p.bestseller) return false;
      if (mode === 'promocoes' && !(p.promoPrice && p.promoPrice < p.price)) return false;

      if (selectedCategoryFilter !== 'all' && p.categoryId !== selectedCategoryFilter) return false;
      if (selectedSize !== 'all' && !p.sizes.includes(selectedSize)) return false;
      if (selectedColor !== 'all' && !p.colors.includes(selectedColor)) return false;

      const effectivePrice = p.promoPrice && p.promoPrice < p.price ? p.promoPrice : p.price;
      if (effectivePrice > maxPrice) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const match =
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });

    if (sortBy === 'price-asc') {
      list = [...list].sort(
        (a, b) => (a.promoPrice ?? a.price) - (b.promoPrice ?? b.price)
      );
    } else if (sortBy === 'price-desc') {
      list = [...list].sort(
        (a, b) => (b.promoPrice ?? b.price) - (a.promoPrice ?? a.price)
      );
    } else if (sortBy === 'newest') {
      list = [...list].sort((a, b) => Number(b.isNew) - Number(a.isNew));
    }

    return list;
  }, [products, mode, selectedCategoryFilter, selectedSize, selectedColor, maxPrice, searchQuery, sortBy]);

  const resetFilters = () => {
    setSelectedCategoryFilter('all');
    setSelectedSize('all');
    setSelectedColor('all');
    setMaxPrice(1500);
    setSortBy('relevance');
    setSearchQuery('');
  };

  return (
    <section id="catalogo" className="max-w-7xl mx-auto px-4 sm:px-8 py-12 sm:py-16 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#EDE8E2] pb-6">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#9C7935] mb-1.5">
            {subtitle}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1A2A4A]">
            {title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#2C2B29]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar peça ou SKU..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#EDE8E2] rounded-lg text-sm text-[#2C2B29] placeholder:text-[#2C2B29]/45 focus:outline-none focus:border-[#C5A15A]"
            />
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className="btn-fs-secondary inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-[#EDE8E2] rounded-full text-sm font-medium text-[#1A2A4A] hover:border-[#C5A15A] cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#9C7935]" />
            <span>Filtros</span>
          </button>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Ordenar produtos"
            className="px-4 py-2.5 bg-white border border-[#EDE8E2] rounded-full text-sm text-[#1A2A4A] focus:outline-none focus:border-[#C5A15A]"
          >
            <option value="relevance">Mais relevantes</option>
            <option value="newest">Novidades</option>
            <option value="price-asc">Menor preço</option>
            <option value="price-desc">Maior preço</option>
          </select>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedCategoryFilter('all')}
          className={`btn-fs-chip px-5 py-2 text-xs font-medium rounded-full whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCategoryFilter === 'all'
              ? 'bg-[#1A2A4A] text-white shadow-sm'
              : 'bg-white border border-[#EDE8E2] text-[#2C2B29] hover:border-[#C5A15A]'
          }`}
        >
          Todas as categorias
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategoryFilter(cat.id)}
            className={`btn-fs-chip px-5 py-2 text-xs font-medium rounded-full whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategoryFilter === cat.id
                ? 'bg-[#1A2A4A] text-white shadow-sm'
                : 'bg-white border border-[#EDE8E2] text-[#2C2B29] hover:border-[#C5A15A]'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Expandable filters drawer */}
      {filtersOpen && (
        <div className="bg-white border border-[#EDE8E2] rounded-xl p-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <label className="block text-xs font-medium text-[#1A2A4A] mb-2">Tamanho</label>
            <select
              value={selectedSize}
              onChange={(e) => setSelectedSize(e.target.value)}
              className="w-full px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm"
            >
              <option value="all">Todos os tamanhos</option>
              {availableSizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1A2A4A] mb-2">Cor / Estampa</label>
            <select
              value={selectedColor}
              onChange={(e) => setSelectedColor(e.target.value)}
              className="w-full px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm"
            >
              <option value="all">Todas as cores</option>
              {availableColors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-medium text-[#1A2A4A] mb-2">
              <span>Preço máximo</span>
              <span className="tabular-nums font-mono text-[#9C7935]">R$ {maxPrice}</span>
            </div>
            <input
              type="range"
              min={150}
              max={1500}
              step={50}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#1A2A4A]"
            />
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 inline-flex items-center gap-1 text-xs text-[#9C7935] hover:underline cursor-pointer"
            >
              <X className="w-3 h-3" /> Limpar filtros
            </button>
          </div>
        </div>
      )}

      {filteredProducts.length === 0 ? (
        <div className="bg-white border border-[#EDE8E2] rounded-xl p-12 text-center space-y-3">
          <p className="font-display text-2xl text-[#1A2A4A]">Nenhuma peça encontrada</p>
          <p className="text-sm text-[#2C2B29]/70">
            Ajuste os filtros ou limpe a busca para visualizar toda a coleção.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="btn-fs-primary px-6 py-2.5 bg-[#1A2A4A] text-white text-xs font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] cursor-pointer"
          >
            Mostrar todas as peças
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}

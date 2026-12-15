import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  FolderCog,
  Menu,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBRL } from '../lib/validation';
import { BrandLogo } from './BrandLogo';
import { MenuCategoryModal } from './MenuCategoryModal';
import type { AppRoute, Category } from '../types/store';

const NAV_LINKS: Array<{ label: string; route: AppRoute }> = [
  { label: 'Início', route: 'home' },
  { label: 'Coleção', route: 'catalogo' },
  { label: 'Novidades', route: 'novidades' },
  { label: 'Mais Vendidos', route: 'mais-vendidos' },
  { label: 'Ofertas', route: 'promocoes' },
];

export function Navbar() {
  const {
    route,
    navigate,
    cartCount,
    setCartOpen,
    isCustomerLoggedIn,
    isAdmin,
    products,
    categories,
    allCategoriesAdmin,
    selectedCategoryFilter,
    setSelectedCategoryFilter,
    saveCategory,
    deleteCategory,
    setSelectedProduct,
    setSearchQuery,
    notify,
  } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOverlayOpen, setSearchOverlayOpen] = useState(false);
  const [categoriesMenuOpen, setCategoriesMenuOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingMenuCategory, setEditingMenuCategory] = useState<Category | null>(null);
  const [quickCategoryName, setQuickCategoryName] = useState('');
  const [addingQuickCategory, setAddingQuickCategory] = useState(false);
  const [instantQuery, setInstantQuery] = useState('');

  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCategoriesMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCategoriesMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleNav = (target: AppRoute) => {
    if (target === 'catalogo') {
      setSelectedCategoryFilter('all');
    }
    navigate(target);
    setMobileMenuOpen(false);
    setSearchOverlayOpen(false);
    setCategoriesMenuOpen(false);
  };

  const handleCategorySelect = (categoryId: string) => {
    setSelectedCategoryFilter(categoryId);
    navigate('catalogo');
    setCategoriesMenuOpen(false);
    setMobileMenuOpen(false);
    setSearchOverlayOpen(false);
  };

  const handleQuickAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickCategoryName.trim()) return;
    setAddingQuickCategory(true);
    try {
      await saveCategory({ name: quickCategoryName });
      setQuickCategoryName('');
      notify('Categoria adicionada ao menu!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao adicionar categoria.', 'error');
    } finally {
      setAddingQuickCategory(false);
    }
  };

  const handleQuickDeleteCategory = async (cat: Category) => {
    try {
      await deleteCategory(cat);
      notify(`Categoria "${cat.name}" removida.`, 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao remover categoria.', 'error');
    }
  };

  const visibleMenuCategories = isAdmin ? allCategoriesAdmin : categories;

  const quickResults = useMemo(() => {
    const q = instantQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 4);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [instantQuery, products]);

  return (
    <header className="sticky top-0 z-40 bg-[#FBF7F2]/95 backdrop-blur-md border-b border-[#EDE8E2] w-full max-w-full overflow-x-hidden">
      <div className="max-w-7xl mx-auto px-3 sm:px-8 h-16 sm:h-[76px] flex items-center justify-between gap-3 sm:gap-6 min-w-0">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="text-left focus-visible:outline-2 focus-visible:outline-[#C5A15A] rounded-md cursor-pointer"
          aria-label="Ir para a página inicial Freestyle Brands"
        >
          <BrandLogo size="sm" />
        </button>

        {/* Zone 2: Navigation Links + Dynamic Categories Dropdown */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Navegação principal">
          {NAV_LINKS.slice(0, 2).map((item) => {
            const active =
              route === item.route && (item.route !== 'catalogo' || selectedCategoryFilter === 'all');
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`text-[13px] tracking-[0.03em] font-medium whitespace-nowrap shrink-0 pb-1 border-b transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'text-[#1A2A4A] border-[#C5A15A]'
                    : 'text-[#2C2B29]/75 border-transparent hover:text-[#1A2A4A] hover:border-[#C5A15A]/60'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          {/* Dynamic Categories Menu Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setCategoriesMenuOpen((v) => !v)}
              aria-expanded={categoriesMenuOpen}
              className={`btn-fs-chip inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] tracking-[0.02em] font-medium rounded-full whitespace-nowrap shrink-0 border cursor-pointer ${
                categoriesMenuOpen || (route === 'catalogo' && selectedCategoryFilter !== 'all')
                  ? 'bg-[#1A2A4A] text-white border-[#1A2A4A]'
                  : 'bg-white/85 text-[#1A2A4A] border-[#EDE8E2] hover:border-[#C5A15A]'
              }`}
            >
              <span>Categorias</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  categoriesMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {categoriesMenuOpen && (
              <div className="absolute left-0 mt-2.5 w-80 bg-white border border-[#EDE8E2] rounded-2xl shadow-xl p-3 space-y-2 z-50">
                <div className="flex items-center justify-between px-2.5 pt-1 pb-1.5 border-b border-[#EDE8E2]">
                  <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#9C7935]">
                    Categorias do Site
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCategorySelect('all')}
                    className="text-[11px] font-medium text-[#1A2A4A] hover:text-[#9C7935] cursor-pointer"
                  >
                    Ver Todas
                  </button>
                </div>

                <div className="max-h-64 overflow-y-auto space-y-1 pr-0.5">
                  {visibleMenuCategories.length === 0 ? (
                    <p className="text-xs text-[#2C2B29]/60 px-2.5 py-3 text-center">
                      Nenhuma categoria cadastrada.
                    </p>
                  ) : (
                    visibleMenuCategories.map((cat) => {
                      const isSelected = route === 'catalogo' && selectedCategoryFilter === cat.id;
                      const isHidden = cat.active === false;
                      return (
                        <div
                          key={cat.id}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-full transition-colors ${
                            isSelected ? 'bg-[#F5E9DD]' : 'hover:bg-[#FBF7F2]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleCategorySelect(cat.id)}
                            className="flex-1 text-left text-xs font-medium text-[#1A2A4A] truncate cursor-pointer flex items-center gap-1.5"
                          >
                            <span className="truncate">{cat.name}</span>
                            {isHidden && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-stone-100 text-stone-600 shrink-0">
                                Oculta
                              </span>
                            )}
                          </button>

                          {isAdmin && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMenuCategory(cat);
                                  setCategoryModalOpen(true);
                                  setCategoriesMenuOpen(false);
                                }}
                                className="btn-fs-icon p-1.5 text-[#1A2A4A] hover:bg-[#F5E9DD] hover:text-[#9C7935] rounded-full cursor-pointer"
                                aria-label={`Editar categoria ${cat.name}`}
                                title="Editar categoria"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleQuickDeleteCategory(cat)}
                                className="btn-fs-icon p-1.5 text-red-600 hover:bg-red-50 rounded-full cursor-pointer"
                                aria-label={`Remover categoria ${cat.name}`}
                                title="Remover categoria"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {isAdmin && (
                  <div className="pt-2 border-t border-[#EDE8E2] space-y-2">
                    <form onSubmit={handleQuickAddCategory} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={quickCategoryName}
                        onChange={(e) => setQuickCategoryName(e.target.value)}
                        placeholder="Nova categoria rápida..."
                        className="flex-1 min-w-0 px-3 py-1.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-full text-xs text-[#1A2A4A] focus:outline-none focus:border-[#C5A15A]"
                      />
                      <button
                        type="submit"
                        disabled={addingQuickCategory}
                        className="btn-fs-primary p-2 bg-[#1A2A4A] text-white rounded-full hover:bg-[#C5A15A] disabled:opacity-60 cursor-pointer shrink-0"
                        aria-label="Adicionar categoria"
                        title="Adicionar categoria"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </form>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingMenuCategory(null);
                        setCategoryModalOpen(true);
                        setCategoriesMenuOpen(false);
                      }}
                      className="btn-fs-secondary w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-[#EDE8E2] bg-[#FBF7F2] text-xs font-medium text-[#1A2A4A] rounded-full hover:border-[#C5A15A] cursor-pointer"
                    >
                      <FolderCog className="w-3.5 h-3.5 text-[#9C7935]" />
                      <span>Editar &amp; Gerenciar Categorias</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {NAV_LINKS.slice(2).map((item) => {
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`text-[13px] tracking-[0.03em] font-medium whitespace-nowrap shrink-0 pb-1 border-b transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'text-[#1A2A4A] border-[#C5A15A]'
                    : 'text-[#2C2B29]/75 border-transparent hover:text-[#1A2A4A] hover:border-[#C5A15A]/60'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Action cluster */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOverlayOpen((v) => !v)}
            className="btn-fs-icon p-2.5 text-[#1A2A4A] hover:text-[#9C7935] rounded-full hover:bg-[#F5E9DD]/75 cursor-pointer"
            aria-label="Buscar peças"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => handleNav('minha-conta')}
            className="btn-fs-secondary hidden sm:inline-flex items-center gap-1.5 text-[13px] font-medium text-[#1A2A4A] border border-transparent hover:border-[#C5A15A]/60 hover:bg-white px-3.5 py-2 rounded-full whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserIcon className="w-4 h-4 text-[#9C7935]" />
            <span>{isCustomerLoggedIn ? 'Conta' : 'Entrar'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('admin')}
            className="btn-fs-secondary hidden md:inline-flex items-center text-xs font-medium text-[#1A2A4A] border border-[#EDE8E2] bg-white px-4 py-2 rounded-full hover:border-[#C5A15A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAdmin ? 'Admin' : 'Painel'}
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="btn-fs-primary inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 bg-[#1A2A4A] text-white text-xs sm:text-sm font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Abrir sacola de compras"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">Sacola</span>
            <span className="tabular-nums font-mono text-xs bg-white/20 px-2 py-0.5 rounded-full">
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="btn-fs-icon lg:hidden p-2 text-[#1A2A4A] rounded-full hover:bg-[#F5E9DD] cursor-pointer"
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Instant Live Search Bar */}
      {searchOverlayOpen && (
        <div className="border-t border-[#EDE8E2] bg-white shadow-lg">
          <div className="max-w-5xl mx-auto px-4 sm:px-8 py-5 space-y-4">
            <div className="flex items-center gap-3">
              <Search className="w-4 h-4 text-[#9C7935] shrink-0" />
              <input
                type="search"
                autoFocus
                value={instantQuery}
                onChange={(e) => setInstantQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSearchQuery(instantQuery);
                    handleNav('catalogo');
                  }
                }}
                placeholder="Buscar vestido, kaftan, conjunto ou código SKU..."
                className="flex-1 text-sm bg-transparent text-[#1A2A4A] placeholder:text-[#2C2B29]/45 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOverlayOpen(false)}
                className="btn-fs-icon p-1.5 text-[#2C2B29]/60 hover:text-[#1A2A4A] rounded-full cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#EDE8E2]">
              {quickResults.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedProduct(p);
                    setSearchOverlayOpen(false);
                  }}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-[#FBF7F2] text-left transition-colors cursor-pointer"
                >
                  <img
                    src={p.images[0]}
                    alt={p.name}
                    className="w-11 h-14 object-cover rounded bg-[#F5E9DD] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#1A2A4A] truncate">{p.name}</p>
                    <p className="text-[11px] text-[#9C7935] tabular-nums">
                      {formatBRL(p.promoPrice ?? p.price)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#EDE8E2] bg-[#FBF7F2] px-6 py-5 space-y-4 max-h-[82vh] overflow-y-auto">
          <div className="space-y-1.5">
            {NAV_LINKS.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`block w-full text-left py-2 text-base font-medium cursor-pointer ${
                  route === item.route ? 'text-[#1A2A4A]' : 'text-[#2C2B29]/80'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-[#EDE8E2] space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9C7935]">
                Categorias
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMenuCategory(null);
                    setCategoryModalOpen(true);
                    setMobileMenuOpen(false);
                  }}
                  className="btn-fs-secondary inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-[#EDE8E2] text-[11px] font-medium text-[#1A2A4A] rounded-full hover:border-[#C5A15A] cursor-pointer"
                >
                  <FolderCog className="w-3 h-3 text-[#9C7935]" />
                  <span>Editar Categorias</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleCategorySelect('all')}
                className={`btn-fs-chip px-3.5 py-1.5 text-xs font-medium rounded-full cursor-pointer ${
                  route === 'catalogo' && selectedCategoryFilter === 'all'
                    ? 'bg-[#1A2A4A] text-white'
                    : 'bg-white border border-[#EDE8E2] text-[#1A2A4A]'
                }`}
              >
                Todas
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategorySelect(cat.id)}
                  className={`btn-fs-chip px-3.5 py-1.5 text-xs font-medium rounded-full cursor-pointer ${
                    route === 'catalogo' && selectedCategoryFilter === cat.id
                      ? 'bg-[#1A2A4A] text-white'
                      : 'bg-white border border-[#EDE8E2] text-[#1A2A4A]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#EDE8E2] flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => handleNav('minha-conta')}
              className="btn-fs-secondary px-5 py-2.5 text-sm font-medium border border-[#EDE8E2] bg-white rounded-full text-[#1A2A4A] cursor-pointer"
            >
              Minha Conta
            </button>
            <button
              type="button"
              onClick={() => handleNav('contato')}
              className="btn-fs-secondary px-5 py-2.5 text-sm font-medium border border-[#EDE8E2] bg-white rounded-full text-[#1A2A4A] cursor-pointer"
            >
              Lojas & Contato
            </button>
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className="btn-fs-primary px-5 py-2.5 text-sm font-medium bg-[#1A2A4A] text-white rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] cursor-pointer"
            >
              Painel Admin
            </button>
          </div>
        </div>
      )}

      <MenuCategoryModal
        open={categoryModalOpen}
        initialEditCategory={editingMenuCategory}
        onClose={() => {
          setCategoryModalOpen(false);
          setEditingMenuCategory(null);
        }}
      />
    </header>
  );
}

import { useState } from 'react';
import { X } from 'lucide-react';
import { motion } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreProvider, useStore } from './context/StoreContext';
import { Navbar } from './components/Navbar';
import { HomeSections } from './components/HomeSections';
import { CatalogSection } from './components/CatalogSection';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { CustomerAccountView } from './components/CustomerAccountView';
import { ContactView } from './components/ContactView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AdminSetupView } from './components/AdminSetupView';
import { StoreFooter } from './components/StoreFooter';
import { FloatingSocialButtons } from './components/FloatingSocialButtons';
import { VirtualAssistantWidget } from './components/VirtualAssistantWidget';

function ToastStack() {
  const { toasts } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-20 right-4 z-50 space-y-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`px-4 py-3 rounded-xl text-xs font-medium shadow-lg border ${
            t.tone === 'error'
              ? 'bg-red-50 text-red-800 border-red-200'
              : t.tone === 'success'
                ? 'bg-[#1A2A4A] text-white border-[#C5A15A]'
                : 'bg-white text-[#1A2A4A] border-[#EDE8E2]'
          }`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

function StoreShell() {
  const { route, settings } = useStore();
  const [bannerVisible, setBannerVisible] = useState(true);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col bg-[#FBF7F2] text-[#2C2B29]">
      {bannerVisible && route !== 'admin' && route !== 'admin-setup' && (
        <div className="bg-[#1A2A4A] text-white text-[11px] sm:text-xs h-9 px-3 sm:px-4 flex items-center justify-center relative min-w-0">
          <p className="truncate pr-6 tracking-wide text-center min-w-0">
            {settings.concept} · {settings.tagline} · Cupom{' '}
            <span className="font-mono text-[#C5A15A]">CULTURA10</span>
          </p>
          <button
            type="button"
            onClick={() => setBannerVisible(false)}
            className="absolute right-3 p-1 text-white/70 hover:text-white cursor-pointer"
            aria-label="Fechar aviso"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <Navbar />
      <ToastStack />

      <main className="flex-1">
        <motion.div
          key={route}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          {route === 'home' && (
            <>
              <HomeSections />
              <CatalogSection
                mode="all"
                title="Coleção Completa"
                subtitle="Cultura Indiana · Edição Atual"
              />
            </>
          )}
          {route === 'catalogo' && (
            <CatalogSection
              mode="all"
              title="Todos os Produtos"
              subtitle="Cultura Indiana · FREESTYLE BRANDS"
            />
          )}
          {route === 'novidades' && (
            <CatalogSection
              mode="novidades"
              title="Novidades"
              subtitle="Lançamentos da Temporada"
            />
          )}
          {route === 'mais-vendidos' && (
            <CatalogSection
              mode="mais-vendidos"
              title="Mais Vendidos"
              subtitle="Favoritos das Nossas Clientes"
            />
          )}
          {route === 'promocoes' && (
            <CatalogSection
              mode="promocoes"
              title="Ofertas Especiais"
              subtitle="Condições Selecionadas"
            />
          )}
          {route === 'checkout' && <CheckoutView />}
          {route === 'minha-conta' && <CustomerAccountView />}
          {route === 'contato' && <ContactView />}
          {route === 'admin' && <AdminDashboardView />}
          {route === 'admin-setup' && <AdminSetupView />}
        </motion.div>
      </main>

      <StoreFooter />
      <ProductDetailModal />
      <CartDrawer />
      <VirtualAssistantWidget />
      <FloatingSocialButtons />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <StoreShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  CheckCircle2,
  Image as ImageIcon,
  MessageCircle,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  Upload,
  Users,
} from 'lucide-react';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { auth, db } from '../lib/firebase';
import { formatBRL, normalizeWhatsapp, sanitizeId } from '../lib/validation';
import { buildWhatsAppUrl } from '../lib/whatsapp';
import { OrderStatus, type Banner, type Category, type Coupon, type Order, type Product, type StoreSettings } from '../types/store';
import { AdminBatchImporter } from './AdminBatchImporter';
import { AdminProductModal } from './AdminProductModal';
import { MenuCategoryModal } from './MenuCategoryModal';

type AdminTab = 'dashboard' | 'produtos' | 'importacao' | 'pedidos' | 'banners-cupons' | 'clientes' | 'configuracoes';

export function AdminDashboardView() {
  const {
    user,
    isAdmin,
    firebaseAdminVerified,
    adminBearerToken,
    adminSessionEmail,
    adminAuthConfigured,
    setupInitialized,
    hasPendingServerOverrides,
    refreshServerStoreState,
    signInWithGoogle,
    loginAdminWithCredentials,
    bootstrapAdminCredentials,
    logoutAdminSession,
    navigate,
    notify,
    allProductsAdmin,
    allCategoriesAdmin,
    allBannersAdmin,
    ordersAdmin,
    couponsAdmin,
    customersAdmin,
    settings,
    saveCategory,
    deleteCategory: removeCategory,
    updateOrderStatus,
    refreshAdminOrders,
  } = useStore();

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Category quick form
  const [newCategoryName, setNewCategoryName] = useState('');

  // Banner quick form
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerCta, setBannerCta] = useState('Explorar Coleção');
  const [bannerImage, setBannerImage] = useState('');
  const [uploadingBanner, setUploadingBanner] = useState(false);

  // Coupon quick form
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percentage' | 'fixed'>('percentage');
  const [couponValue, setCouponValue] = useState('10');
  const [couponMin, setCouponMin] = useState('0');

  // Store Settings state
  const [settingsForm, setSettingsForm] = useState<StoreSettings>(settings);
  const [correiosContrato, setCorreiosContrato] = useState('');
  const [melhorEnvioClientId, setMelhorEnvioClientId] = useState('');
  const [jadlogConta, setJadlogConta] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const [syncingCloud, setSyncingCloud] = useState(false);

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  useEffect(() => {
    if (firebaseAdminVerified) {
      void getDoc(doc(db, 'adminSecrets', 'shipping'))
        .then((snap) => {
          if (snap.exists()) {
            const data = snap.data() as {
              correiosContrato?: string;
              melhorEnvioClientId?: string;
              jadlogConta?: string;
            };
            setCorreiosContrato(data.correiosContrato || '');
            setMelhorEnvioClientId(data.melhorEnvioClientId || '');
            setJadlogConta(data.jadlogConta || '');
          }
        })
        .catch(() => {
          // Optional secret doc
        });
    } else if (adminBearerToken) {
      void fetch('/api/admin/store/secrets', {
        headers: { Authorization: `Bearer ${adminBearerToken}` },
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { shippingSecrets?: { correiosContrato?: string; melhorEnvioClientId?: string; jadlogConta?: string } } | null) => {
          if (data?.shippingSecrets) {
            setCorreiosContrato(data.shippingSecrets.correiosContrato || '');
            setMelhorEnvioClientId(data.shippingSecrets.melhorEnvioClientId || '');
            setJadlogConta(data.shippingSecrets.jadlogConta || '');
          }
        })
        .catch(() => {});
    }
  }, [firebaseAdminVerified, adminBearerToken]);

  const effectiveProducts = allProductsAdmin;
  const effectiveCategories = allCategoriesAdmin;
  const effectiveBanners = allBannersAdmin;

  const metrics = useMemo(() => {
    const validOrders = ordersAdmin.filter((o) => o.status !== 'cancelado');
    const revenue = validOrders.reduce((acc, o) => acc + (o.total || 0), 0);
    const pendingCount = ordersAdmin.filter((o) => o.status === 'pendente').length;
    const completedCount = ordersAdmin.filter((o) => o.status === 'entregue' || o.status === 'pago').length;
    const lowStock = effectiveProducts.filter((p) => p.stock <= 5);

    const statusCounts = [
      { label: 'Pendentes', value: ordersAdmin.filter((o) => o.status === 'pendente').length },
      { label: 'Pagos', value: ordersAdmin.filter((o) => o.status === 'pago').length },
      { label: 'Enviados', value: ordersAdmin.filter((o) => o.status === 'enviado').length },
      { label: 'Entregues', value: ordersAdmin.filter((o) => o.status === 'entregue').length },
    ];

    return {
      revenue,
      totalOrders: ordersAdmin.length,
      pendingCount,
      completedCount,
      totalProducts: effectiveProducts.length,
      lowStock,
      statusCounts,
    };
  }, [ordersAdmin, effectiveProducts]);

  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginSubmitting(true);
    try {
      const result =
        adminAuthConfigured === false
          ? await bootstrapAdminCredentials(loginEmail, loginPassword)
          : await loginAdminWithCredentials(loginEmail, loginPassword);

      if (!result.ok) {
        setLoginError(result.message || 'Credenciais inválidas.');
      }
    } finally {
      setLoginSubmitting(false);
    }
  };

  if (!isAdmin) {
    return (
      <section className="max-w-md mx-auto px-4 sm:px-8 py-14 sm:py-20">
        <div className="bg-white border border-[#EDE8E2] rounded-2xl p-8 space-y-6 shadow-sm">
          <div className="text-center space-y-1.5">
            <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#9C7935]">
              FREESTYLE BRANDS
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1A2A4A]">
              {adminAuthConfigured === false
                ? 'Configurar Acesso Admin'
                : 'Acesso Administrativo'}
            </h1>
            <p className="text-xs text-[#2C2B29]/70">
              {adminAuthConfigured === false
                ? 'Primeiro acesso: defina o e-mail e a senha do administrador para proteger o painel.'
                : 'Entre com seu e-mail e senha administrativos para gerenciar a loja.'}
            </p>
          </div>

          {loginError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
              {loginError}
            </div>
          )}

          <form onSubmit={handleCredentialSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1.5">
                E-mail (Login)
              </label>
              <input
                type="email"
                required
                autoComplete="username"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="seu-email@dominio.com"
                className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1.5">
                Senha
              </label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete={adminAuthConfigured === false ? 'new-password' : 'current-password'}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••"
                className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
              />
            </div>

            <button
              type="submit"
              disabled={loginSubmitting}
              className="btn-fs-primary w-full py-3.5 px-6 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] disabled:opacity-60 cursor-pointer"
            >
              {loginSubmitting
                ? 'Validando...'
                : adminAuthConfigured === false
                  ? 'Definir Acesso e Abrir Painel'
                  : 'Entrar no Painel'}
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#EDE8E2]" />
            <span className="shrink mx-3 text-[11px] text-[#2C2B29]/50 uppercase">ou</span>
            <div className="flex-grow border-t border-[#EDE8E2]" />
          </div>

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="btn-fs-secondary w-full py-3 px-5 border border-[#EDE8E2] bg-white text-[#1A2A4A] text-xs font-medium rounded-full hover:border-[#C5A15A] cursor-pointer"
          >
            Entrar com Conta Google
          </button>

          {user && !firebaseAdminVerified && (
            <p className="text-[11px] text-center text-[#9C7935]">
              Conta Google conectada ({user.email}) sem vínculo administrativo no Firestore.
            </p>
          )}
        </div>
      </section>
    );
  }

  const serverStoreRequest = async (endpoint: string, method: 'POST' | 'PUT', payload?: unknown) => {
    if (!adminBearerToken) {
      throw new Error('Sessão expirada. Entre novamente no painel.');
    }
    const res = await fetch(endpoint, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminBearerToken}`,
      },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || 'Falha ao salvar alterações no servidor.');
    }
    await refreshServerStoreState();
  };

  const handleSyncToFirestore = async () => {
    if (!firebaseAdminVerified) return;
    setSyncingCloud(true);
    try {
      const stateRes = await fetch('/api/store/state');
      if (!stateRes.ok) throw new Error('Falha ao ler dados pendentes.');
      const state = (await stateRes.json()) as {
        settings?: Partial<StoreSettings> | null;
        products?: Product[];
        deletedProductIds?: string[];
        categories?: Category[];
        deletedCategoryIds?: string[];
        banners?: Banner[];
        deletedBannerIds?: string[];
        coupons?: Coupon[];
        deletedCouponIds?: string[];
      };

      const batch = writeBatch(db);
      const now = serverTimestamp();

      if (state.settings) {
        batch.set(doc(db, 'settings', 'store'), {
          ...settings,
          ...state.settings,
          updatedAt: now,
        });
      }
      for (const p of state.products || []) {
        const { id, createdAt, updatedAt, ...rest } = p;
        batch.set(doc(db, 'products', id), {
          ...rest,
          createdAt: createdAt || now,
          updatedAt: now,
        });
      }
      for (const id of state.deletedProductIds || []) {
        batch.delete(doc(db, 'products', id));
      }
      for (const c of state.categories || []) {
        const { id, createdAt, updatedAt, ...rest } = c;
        batch.set(doc(db, 'categories', id), {
          ...rest,
          createdAt: createdAt || now,
          updatedAt: now,
        });
      }
      for (const id of state.deletedCategoryIds || []) {
        batch.delete(doc(db, 'categories', id));
      }
      for (const b of state.banners || []) {
        const { id, createdAt, updatedAt, ...rest } = b;
        batch.set(doc(db, 'banners', id), {
          ...rest,
          createdAt: createdAt || now,
          updatedAt: now,
        });
      }
      for (const id of state.deletedBannerIds || []) {
        batch.delete(doc(db, 'banners', id));
      }
      for (const cp of state.coupons || []) {
        const { id, createdAt, updatedAt, ...rest } = cp;
        batch.set(doc(db, 'coupons', id), {
          ...rest,
          createdAt: createdAt || now,
          updatedAt: now,
        });
      }
      for (const id of state.deletedCouponIds || []) {
        batch.delete(doc(db, 'coupons', id));
      }

      await batch.commit();
      const token = (await auth.currentUser?.getIdToken()) || adminBearerToken;
      if (token) {
        await fetch('/api/admin/store/clear-overrides', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      }
      await refreshServerStoreState();
      notify('Todas as alterações foram sincronizadas com o Firebase Firestore!', 'success');
    } catch {
      notify('Não foi possível sincronizar todas as alterações com o Firestore.', 'error');
    } finally {
      setSyncingCloud(false);
    }
  };

  const handleToggleProductActive = async (prod: Product) => {
    try {
      if (firebaseAdminVerified) {
        await updateDoc(doc(db, 'products', prod.id), {
          active: !prod.active,
          updatedAt: serverTimestamp(),
        });
      } else {
        await serverStoreRequest('/api/admin/store/upsert', 'POST', {
          kind: 'products',
          items: [{ ...prod, active: !prod.active }],
        });
      }
      notify(`Produto ${!prod.active ? 'ativado' : 'pausado'}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao atualizar produto.', 'error');
    }
  };

  const handleDeleteProduct = async (prod: Product) => {
    try {
      if (firebaseAdminVerified) {
        await deleteDoc(doc(db, 'products', prod.id));
      } else {
        await serverStoreRequest('/api/admin/store/delete', 'POST', {
          kind: 'products',
          id: prod.id,
        });
      }
      notify(`Produto "${prod.name}" removido.`, 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao excluir produto.', 'error');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await saveCategory({ name: newCategoryName });
      setNewCategoryName('');
      notify('Categoria adicionada.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao criar categoria.', 'error');
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    try {
      await removeCategory(cat);
      notify('Categoria removida.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao remover categoria.', 'error');
    }
  };

  const handleOrderStatusChange = async (order: Order, nextStatus: string) => {
    try {
      await updateOrderStatus(order, nextStatus as OrderStatus);
      if (selectedOrder?.id === order.id) {
        setSelectedOrder({ ...order, status: nextStatus as OrderStatus });
      }
      notify(`Pedido ${order.orderNumber} atualizado para ${nextStatus.toUpperCase()}. Cliente notificada em tempo real!`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao atualizar pedido.', 'error');
    }
  };

  const handleBannerImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBanner(true);
    try {
      const token = (await auth.currentUser?.getIdToken()) || adminBearerToken;
      if (!token) throw new Error('Token inválido');
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Erro na leitura'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
          base64Data,
        }),
      });
      const data = (await res.json()) as { url?: string };
      if (data.url) setBannerImage(data.url);
    } catch {
      notify('Falha no upload da imagem do banner.', 'error');
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerTitle.trim() || !bannerImage.trim()) return;
    const id = sanitizeId(`banner-${Date.now().toString(36)}`);
    const bannerPayload = {
      title: bannerTitle.trim().slice(0, 120),
      subtitle: bannerSubtitle.trim().slice(0, 240),
      ctaText: bannerCta.trim().slice(0, 60) || 'Explorar Coleção',
      ctaLink: '#catalogo',
      imageUrl: bannerImage.trim().slice(0, 600),
      active: true,
      order: allBannersAdmin.length + 1,
    };
    try {
      if (firebaseAdminVerified) {
        await setDoc(doc(db, 'banners', id), {
          ...bannerPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await serverStoreRequest('/api/admin/store/upsert', 'POST', {
          kind: 'banners',
          items: [{ id, ...bannerPayload }],
        });
      }
      setBannerTitle('');
      setBannerSubtitle('');
      setBannerImage('');
      notify('Banner publicado na loja!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao publicar banner.', 'error');
    }
  };

  const handleToggleBanner = async (b: Banner) => {
    try {
      if (firebaseAdminVerified) {
        await updateDoc(doc(db, 'banners', b.id), {
          active: !b.active,
          updatedAt: serverTimestamp(),
        });
      } else {
        await serverStoreRequest('/api/admin/store/upsert', 'POST', {
          kind: 'banners',
          items: [{ ...b, active: !b.active }],
        });
      }
      notify(`Banner ${!b.active ? 'ativado' : 'ocultado'}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao atualizar banner.', 'error');
    }
  };

  const handleDeleteBanner = async (b: Banner) => {
    try {
      if (firebaseAdminVerified) {
        await deleteDoc(doc(db, 'banners', b.id));
      } else {
        await serverStoreRequest('/api/admin/store/delete', 'POST', {
          kind: 'banners',
          id: b.id,
        });
      }
      notify('Banner excluído.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao excluir banner.', 'error');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = couponCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 2) {
      notify('Informe um código válido (letras/números).', 'error');
      return;
    }
    const couponPayload = {
      code: cleanCode,
      discountType: couponType,
      discountValue: Math.max(1, Number(couponValue) || 10),
      minOrderValue: Math.max(0, Number(couponMin) || 0),
      active: true,
      expiresAt: '2028-12-31',
    };
    try {
      if (firebaseAdminVerified) {
        await setDoc(doc(db, 'coupons', cleanCode), {
          ...couponPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await serverStoreRequest('/api/admin/store/upsert', 'POST', {
          kind: 'coupons',
          items: [{ id: cleanCode, ...couponPayload }],
        });
      }
      setCouponCode('');
      notify(`Cupom ${cleanCode} criado!`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao criar cupom.', 'error');
    }
  };

  const handleDeleteCoupon = async (c: Coupon) => {
    try {
      if (firebaseAdminVerified) {
        await deleteDoc(doc(db, 'coupons', c.id));
      } else {
        await serverStoreRequest('/api/admin/store/delete', 'POST', {
          kind: 'coupons',
          id: c.id,
        });
      }
      notify('Cupom removido.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao remover cupom.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const normalizedWa = normalizeWhatsapp(settingsForm.whatsappNumber) || '5586999990000';
      const cleanSettings = {
        storeName: settingsForm.storeName.trim() || 'FREESTYLE BRANDS',
        tagline: settingsForm.tagline.trim() || 'Liberdade que transcende sua essência!',
        concept: settingsForm.concept.trim() || 'Cultura Indiana',
        storyText: settingsForm.storyText.trim(),
        whatsappNumber: normalizedWa,
        instagramUrl: settingsForm.instagramUrl.trim(),
        contactEmail: settingsForm.contactEmail.trim(),
        locations: settingsForm.locations,
        shippingOriginCep: settingsForm.shippingOriginCep.trim(),
        shippingEnabledServices: settingsForm.shippingEnabledServices,
        freeShippingThreshold: 0,
        defaultFlatShipping: Number(settingsForm.defaultFlatShipping) || 0,
        correiosConfigured: true,
        melhorenvioConfigured: Boolean(melhorEnvioClientId.trim()),
        jadlogConfigured: Boolean(jadlogConta.trim()),
        seoTitle: settingsForm.seoTitle || settingsForm.storeName,
        seoDescription: settingsForm.seoDescription || settingsForm.storyText.slice(0, 160),
      };

      const shippingSecrets = {
        correiosContrato: correiosContrato.trim().slice(0, 120),
        melhorEnvioClientId: melhorEnvioClientId.trim().slice(0, 120),
        jadlogConta: jadlogConta.trim().slice(0, 120),
      };

      if (firebaseAdminVerified) {
        await setDoc(doc(db, 'settings', 'store'), {
          ...cleanSettings,
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'adminSecrets', 'shipping'), {
          ...shippingSecrets,
          updatedAt: serverTimestamp(),
        });
      } else {
        await serverStoreRequest('/api/admin/store/settings', 'PUT', {
          settings: cleanSettings,
          shippingSecrets,
        });
      }

      notify('Configurações da loja e frete atualizadas com sucesso!', 'success');
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar as configurações.',
        'error'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleService = (serviceKey: string) => {
    setSettingsForm((prev) => {
      const exists = prev.shippingEnabledServices.includes(serviceKey);
      return {
        ...prev,
        shippingEnabledServices: exists
          ? prev.shippingEnabledServices.filter((s) => s !== serviceKey)
          : [...prev.shippingEnabledServices, serviceKey],
      };
    });
  };

  const maxStatusCount = Math.max(1, ...metrics.statusCounts.map((s) => s.value));

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#EDE8E2] pb-6">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#9C7935]">
            Painel Administrativo · {user?.email || adminSessionEmail}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1A2A4A]">
            Gestão FREESTYLE BRANDS
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          {setupInitialized === false && firebaseAdminVerified && (
            <button
              type="button"
              onClick={() => navigate('admin-setup')}
              className="btn-fs-gold px-5 py-2.5 bg-[#C5A15A] text-white text-xs font-medium rounded-full hover:bg-[#9C7935] cursor-pointer"
            >
              Inicializar Catálogo no Banco
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setProductModalOpen(true);
            }}
            className="btn-fs-primary inline-flex items-center gap-2 px-5 py-2.5 bg-[#1A2A4A] text-white text-xs font-medium rounded-full hover:bg-[#C5A15A] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Produto</span>
          </button>
          {adminBearerToken && (
            <button
              type="button"
              onClick={logoutAdminSession}
              className="btn-fs-secondary px-5 py-2.5 border border-[#EDE8E2] bg-white text-[#1A2A4A] text-xs font-medium rounded-full hover:border-[#C5A15A] cursor-pointer"
            >
              Sair
            </button>
          )}
        </div>
      </div>

      {!firebaseAdminVerified && (
        <div className="bg-[#F5E9DD] border border-[#C5A15A]/50 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#1A2A4A]">
          <span>
            Sessão administrativa ativa ({adminSessionEmail}): você já pode editar produtos, banners, cupons e configurações normalmente. Para gravar também direto na nuvem do Firebase Firestore, vincule sua conta Google ou ative Email/Senha no Firebase Console.
          </span>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="btn-fs-primary px-5 py-2 bg-[#1A2A4A] text-white font-medium rounded-full hover:bg-[#C5A15A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Vincular Firebase (Google)
          </button>
        </div>
      )}

      {firebaseAdminVerified && hasPendingServerOverrides && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-900">
          <span>
            Existem alterações feitas anteriormente no modo servidor prontas para envio definitivo ao Firebase Firestore.
          </span>
          <button
            type="button"
            disabled={syncingCloud}
            onClick={() => void handleSyncToFirestore()}
            className="btn-fs-primary px-5 py-2 bg-emerald-700 text-white font-medium rounded-full hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {syncingCloud ? 'Sincronizando...' : 'Sincronizar Alterações para o Firestore'}
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
            { id: 'produtos', label: 'Produtos & Estoque', icon: ShoppingBag },
            { id: 'importacao', label: 'Importar JSON/CSV', icon: Upload },
            { id: 'pedidos', label: 'Pedidos', icon: Package },
            { id: 'banners-cupons', label: 'Banners & Cupons', icon: ImageIcon },
            { id: 'clientes', label: 'Clientes', icon: Users },
            { id: 'configuracoes', label: 'Configurações & Frete', icon: Settings },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`btn-fs-chip inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-[#1A2A4A] text-white'
                  : 'bg-white border border-[#EDE8E2] text-[#2C2B29] hover:border-[#C5A15A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: DASHBOARD */}
      {tab === 'dashboard' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white border border-[#EDE8E2] rounded-xl p-6 space-y-1">
              <p className="text-xs text-[#9C7935] font-medium">Faturamento Total</p>
              <p className="font-display text-3xl font-semibold text-[#1A2A4A] tabular-nums">
                {formatBRL(metrics.revenue)}
              </p>
            </div>
            <div className="bg-white border border-[#EDE8E2] rounded-xl p-6 space-y-1">
              <p className="text-xs text-[#9C7935] font-medium">Pedidos Recebidos</p>
              <p className="font-display text-3xl font-semibold text-[#1A2A4A] tabular-nums">
                {metrics.totalOrders}
              </p>
              <p className="text-xs text-[#2C2B29]/65 tabular-nums">
                {metrics.pendingCount} pendentes · {metrics.completedCount} concluídos
              </p>
            </div>
            <div className="bg-white border border-[#EDE8E2] rounded-xl p-6 space-y-1">
              <p className="text-xs text-[#9C7935] font-medium">Produtos Cadastrados</p>
              <p className="font-display text-3xl font-semibold text-[#1A2A4A] tabular-nums">
                {metrics.totalProducts}
              </p>
            </div>
            <div className="bg-white border border-[#EDE8E2] rounded-xl p-6 space-y-1">
              <p className="text-xs text-[#9C7935] font-medium">Estoque Baixo (≤ 5)</p>
              <p className="font-display text-3xl font-semibold text-[#1A2A4A] tabular-nums">
                {metrics.lowStock.length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Sales Chart */}
            <div className="lg:col-span-6 bg-white border border-[#EDE8E2] rounded-2xl p-6 space-y-5">
              <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
                Distribuição de Pedidos
              </h2>
              <div className="space-y-4">
                {metrics.statusCounts.map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#1A2A4A]">{row.label}</span>
                      <span className="font-mono tabular-nums text-[#9C7935]">{row.value}</span>
                    </div>
                    <div className="h-2.5 bg-[#FBF7F2] rounded-full overflow-hidden border border-[#EDE8E2]">
                      <div
                        className="h-full bg-[#1A2A4A] rounded-full transition-all"
                        style={{ width: `${Math.max(4, (row.value / maxStatusCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Low Stock Alert */}
            <div className="lg:col-span-6 bg-white border border-[#EDE8E2] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
                  Alerta de Estoque Baixo
                </h2>
                <AlertTriangle className="w-4 h-4 text-[#C5A15A]" />
              </div>
              {metrics.lowStock.length === 0 ? (
                <p className="text-sm text-[#2C2B29]/65 py-4">
                  Todos os produtos cadastrados estão com estoque confortável.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-56 overflow-y-auto">
                  {metrics.lowStock.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between p-3 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-xs"
                    >
                      <span className="font-medium text-[#1A2A4A]">{p.name}</span>
                      <span className="font-mono tabular-nums text-red-700 font-semibold">
                        {p.stock} un.
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Orders */}
          <div className="bg-white border border-[#EDE8E2] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
              Últimos Pedidos
            </h2>
            {ordersAdmin.length === 0 ? (
              <p className="text-sm text-[#2C2B29]/65">Nenhum pedido recebido até o momento.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#EDE8E2] text-[#9C7935]">
                      <th className="py-3 pr-4">Pedido</th>
                      <th className="py-3 pr-4">Cliente</th>
                      <th className="py-3 pr-4">Cidade/UF</th>
                      <th className="py-3 pr-4">Total</th>
                      <th className="py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE8E2]">
                    {ordersAdmin.slice(0, 6).map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#FBF7F2]">
                        <td className="py-3 pr-4 font-mono font-medium text-[#1A2A4A]">{ord.orderNumber}</td>
                        <td className="py-3 pr-4">{ord.customerName}</td>
                        <td className="py-3 pr-4">{ord.city}/{ord.state}</td>
                        <td className="py-3 pr-4 font-semibold tabular-nums">{formatBRL(ord.total)}</td>
                        <td className="py-3 uppercase font-medium text-[#9C7935]">{ord.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: PRODUTOS & CATEGORIAS */}
      {tab === 'produtos' && (
        <div className="space-y-8">
          <div className="bg-white border border-[#EDE8E2] rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
                Catálogo ({effectiveProducts.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setProductModalOpen(true);
                }}
                className="btn-fs-primary inline-flex items-center gap-2 px-5 py-2.5 bg-[#1A2A4A] text-white text-xs font-medium rounded-full hover:bg-[#C5A15A] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Cadastrar Produto</span>
              </button>
            </div>

            {effectiveProducts.length === 0 ? (
              <p className="text-sm text-[#2C2B29]/70 py-6">
                Nenhum produto salvo no Firestore ainda. Cadastre um produto acima, importe em lote via JSON/CSV ou rode a configuração inicial em /admin/setup.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#EDE8E2] text-[#9C7935]">
                      <th className="py-3 pr-4">Peça</th>
                      <th className="py-3 pr-4">SKU</th>
                      <th className="py-3 pr-4">Categoria</th>
                      <th className="py-3 pr-4">Preço</th>
                      <th className="py-3 pr-4">Estoque</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE8E2]">
                    {effectiveProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-[#FBF7F2]">
                        <td className="py-3 pr-4 flex items-center gap-3">
                          <img
                            src={p.images[0]}
                            alt=""
                            className="w-10 h-12 object-cover rounded bg-[#F5E9DD]"
                          />
                          <span className="font-medium text-[#1A2A4A]">{p.name}</span>
                        </td>
                        <td className="py-3 pr-4 font-mono">{p.sku}</td>
                        <td className="py-3 pr-4">{p.categoryName}</td>
                        <td className="py-3 pr-4 tabular-nums">
                          {p.promoPrice ? (
                            <span>
                              <strong className="text-[#1A2A4A]">{formatBRL(p.promoPrice)}</strong>{' '}
                              <span className="line-through text-[#2C2B29]/45">{formatBRL(p.price)}</span>
                            </span>
                          ) : (
                            formatBRL(p.price)
                          )}
                        </td>
                        <td className="py-3 pr-4 tabular-nums font-mono">{p.stock}</td>
                        <td className="py-3 pr-4">
                          <button
                            type="button"
                            onClick={() => void handleToggleProductActive(p)}
                            className={`btn-fs-chip px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                              p.active
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-stone-100 text-stone-600'
                            }`}
                          >
                            {p.active ? 'Ativo' : 'Inativo'}
                          </button>
                        </td>
                        <td className="py-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(p);
                              setProductModalOpen(true);
                            }}
                            className="btn-fs-secondary px-3.5 py-1 border border-[#EDE8E2] rounded-full hover:border-[#C5A15A] text-[#1A2A4A] cursor-pointer"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteProduct(p)}
                            className="btn-fs-icon p-1.5 text-red-600 hover:bg-red-50 rounded-full cursor-pointer"
                            aria-label={`Excluir ${p.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Categories Manager */}
          <div className="bg-white border border-[#EDE8E2] rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Boxes className="w-4 h-4 text-[#C5A15A]" />
                <h3 className="font-display text-2xl font-semibold text-[#1A2A4A]">
                  Categorias do Menu &amp; Catálogo
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingCategory(null);
                  setCategoryModalOpen(true);
                }}
                className="btn-fs-secondary px-4 py-2 border border-[#EDE8E2] bg-[#FBF7F2] text-xs font-medium text-[#1A2A4A] rounded-full hover:border-[#C5A15A] cursor-pointer"
              >
                Editor Completo de Categorias
              </button>
            </div>
            <form onSubmit={handleCreateCategory} className="flex gap-3 max-w-md">
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Nome da nova categoria..."
                className="flex-1 px-4 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-full text-sm"
              />
              <button
                type="submit"
                className="btn-fs-primary px-5 py-2 bg-[#1A2A4A] text-white text-xs font-medium rounded-full hover:bg-[#C5A15A] cursor-pointer"
              >
                Adicionar
              </button>
            </form>
            <div className="flex flex-wrap gap-3">
              {effectiveCategories.map((cat) => (
                <div
                  key={cat.id}
                  className="inline-flex items-center gap-2.5 px-4 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-full text-xs"
                >
                  <span className="font-mono text-[10px] text-[#9C7935]">#{cat.order}</span>
                  <span className="font-medium text-[#1A2A4A]">{cat.name}</span>
                  {cat.active === false && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-200 text-stone-700">
                      Oculta
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(cat);
                      setCategoryModalOpen(true);
                    }}
                    className="btn-fs-icon p-1 text-[#1A2A4A] hover:text-[#9C7935] cursor-pointer"
                    aria-label={`Editar categoria ${cat.name}`}
                    title="Editar categoria"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCategory(cat)}
                    className="btn-fs-icon p-1 text-red-600 hover:bg-red-50 rounded-full cursor-pointer"
                    aria-label={`Excluir categoria ${cat.name}`}
                    title="Excluir categoria"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: IMPORTACAO JSON/CSV */}
      {tab === 'importacao' && (
        <AdminBatchImporter
          categories={allCategoriesAdmin}
          onImported={(count) => notify(`${count} produto(s) importados e publicados!`, 'success')}
        />
      )}

      {/* TAB: PEDIDOS */}
      {tab === 'pedidos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#EDE8E2] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
                Pedidos ({ordersAdmin.length})
              </h2>
              <button
                type="button"
                onClick={() => void refreshAdminOrders()}
                className="btn-fs-secondary inline-flex items-center gap-1.5 px-4 py-1.5 border border-[#EDE8E2] bg-[#FBF7F2] text-xs font-medium text-[#1A2A4A] rounded-full hover:border-[#C5A15A] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Atualizar</span>
              </button>
            </div>
            {ordersAdmin.length === 0 ? (
              <p className="text-sm text-[#2C2B29]/65">Nenhum pedido registrado.</p>
            ) : (
              <div className="space-y-3">
                {ordersAdmin.map((ord) => (
                  <div
                    key={ord.id}
                    onClick={() => setSelectedOrder(ord)}
                    className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                      selectedOrder?.id === ord.id
                        ? 'border-[#C5A15A] bg-[#FBF7F2]'
                        : 'border-[#EDE8E2] bg-white hover:border-[#C5A15A]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#1A2A4A]">
                        {ord.orderNumber}
                      </span>
                      <select
                        value={ord.status}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => void handleOrderStatusChange(ord, e.target.value)}
                        className="px-3 py-1 bg-[#F5E9DD] text-[#1A2A4A] text-xs font-medium rounded-full border border-[#EDE8E2]"
                      >
                        <option value="pendente">Pendente</option>
                        <option value="pago">Pago (Confirmado)</option>
                        <option value="enviado">Enviado</option>
                        <option value="entregue">Entregue</option>
                        <option value="cancelado">Cancelado</option>
                      </select>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-[#2C2B29]/75">
                      <span className="truncate">
                        {ord.customerName}
                        {ord.customerEmail ? ` (${ord.customerEmail})` : ''} · {ord.city}/{ord.state}
                      </span>
                      <span className="font-semibold text-[#1A2A4A] tabular-nums shrink-0 ml-2">
                        {formatBRL(ord.total)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-[#EDE8E2] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
              Detalhes do Pedido
            </h2>
            {!selectedOrder ? (
              <p className="text-sm text-[#2C2B29]/65">
                Selecione um pedido na lista para confirmar pagamento, atualizar o status ou chamar no WhatsApp.
              </p>
            ) : (
              (() => {
                const liveOrder = ordersAdmin.find((o) => o.id === selectedOrder.id) || selectedOrder;
                return (
                  <div className="space-y-4 text-xs">
                    <div className="p-4 bg-[#FBF7F2] border border-[#EDE8E2] rounded-xl space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-[#1A2A4A] text-sm">{liveOrder.customerName}</p>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F5E9DD] text-[#9C7935] text-[10px] font-semibold uppercase">
                          {liveOrder.status}
                        </span>
                      </div>
                      {liveOrder.customerEmail && (
                        <p className="text-[#1A2A4A]/80">E-mail: {liveOrder.customerEmail}</p>
                      )}
                      <p>WhatsApp: {liveOrder.customerWhatsapp}</p>
                      <p>
                        {liveOrder.street}, {liveOrder.number}{' '}
                        {liveOrder.complement ? `(${liveOrder.complement})` : ''}
                      </p>
                      <p>
                        {liveOrder.neighborhood} · {liveOrder.city}/{liveOrder.state} · CEP{' '}
                        {liveOrder.cep}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <p className="font-semibold text-[#1A2A4A]">Atualizar Status (Sincroniza com a Cliente)</p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleOrderStatusChange(liveOrder, 'pago')}
                          disabled={liveOrder.status === 'pago'}
                          className={`btn-fs-chip inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-medium cursor-pointer ${
                            liveOrder.status === 'pago'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-600 hover:text-white'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Confirmar (Pago)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOrderStatusChange(liveOrder, 'enviado')}
                          disabled={liveOrder.status === 'enviado'}
                          className={`btn-fs-chip inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-medium cursor-pointer ${
                            liveOrder.status === 'enviado'
                              ? 'bg-sky-600 text-white'
                              : 'bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-600 hover:text-white'
                          }`}
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Marcar Enviado</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOrderStatusChange(liveOrder, 'entregue')}
                          disabled={liveOrder.status === 'entregue'}
                          className={`btn-fs-chip inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-medium cursor-pointer ${
                            liveOrder.status === 'entregue'
                              ? 'bg-[#1A2A4A] text-white'
                              : 'bg-[#FBF7F2] text-[#1A2A4A] border border-[#EDE8E2] hover:bg-[#1A2A4A] hover:text-white'
                          }`}
                        >
                          <Package className="w-3.5 h-3.5" />
                          <span>Entregue</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOrderStatusChange(liveOrder, 'cancelado')}
                          disabled={liveOrder.status === 'cancelado'}
                          className="btn-fs-chip px-3.5 py-2 rounded-full font-medium bg-red-50 text-red-700 border border-red-200 hover:bg-red-600 hover:text-white cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="font-semibold text-[#1A2A4A]">Peças Compradas</p>
                      {liveOrder.items.map((it, idx) => (
                        <div
                          key={`${it.sku}-${idx}`}
                          className="flex justify-between py-1.5 border-b border-[#EDE8E2]"
                        >
                          <span>
                            {it.quantity}x {it.name} ({it.size} · {it.color})
                          </span>
                          <span className="tabular-nums font-medium">
                            {formatBRL(it.unitPrice * it.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1 pt-2">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span className="tabular-nums">{formatBRL(liveOrder.subtotal)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Frete ({liveOrder.shippingService})</span>
                        <span className="tabular-nums">{formatBRL(liveOrder.shippingCost)}</span>
                      </div>
                      {liveOrder.discount > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span>Desconto</span>
                          <span className="tabular-nums">-{formatBRL(liveOrder.discount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm font-semibold text-[#1A2A4A] pt-2 border-t border-[#EDE8E2]">
                        <span>Total</span>
                        <span className="tabular-nums">{formatBRL(liveOrder.total)}</span>
                      </div>
                    </div>

                    <a
                      href={buildWhatsAppUrl(
                        liveOrder.customerWhatsapp,
                        `Olá ${liveOrder.customerName}! Sobre seu pedido ${liveOrder.orderNumber} na FREESTYLE BRANDS:`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-fs-primary w-full py-3 px-5 bg-[#1A2A4A] text-white rounded-full font-medium inline-flex items-center justify-center gap-2 hover:bg-[#C5A15A]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Chamar Cliente no WhatsApp</span>
                    </a>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}

      {/* TAB: BANNERS & CUPONS */}
      {tab === 'banners-cupons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Banners */}
          <div className="lg:col-span-6 bg-white border border-[#EDE8E2] rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
              Banners da Loja
            </h2>
            <form onSubmit={handleCreateBanner} className="space-y-3 p-4 bg-[#FBF7F2] border border-[#EDE8E2] rounded-xl">
              <input
                type="text"
                required
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                placeholder="Título do banner"
                className="w-full px-3 py-2 bg-white border border-[#EDE8E2] rounded-lg text-xs"
              />
              <input
                type="text"
                value={bannerSubtitle}
                onChange={(e) => setBannerSubtitle(e.target.value)}
                placeholder="Subtítulo"
                className="w-full px-3 py-2 bg-white border border-[#EDE8E2] rounded-lg text-xs"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={bannerCta}
                  onChange={(e) => setBannerCta(e.target.value)}
                  placeholder="Texto do botão"
                  className="w-40 px-3 py-2 bg-white border border-[#EDE8E2] rounded-lg text-xs"
                />
                <input
                  type="text"
                  required
                  value={bannerImage}
                  onChange={(e) => setBannerImage(e.target.value)}
                  placeholder="URL da imagem ou faça upload"
                  className="flex-1 px-3 py-2 bg-white border border-[#EDE8E2] rounded-lg text-xs"
                />
                <label className="btn-fs-secondary px-4 py-2 bg-[#1A2A4A] text-white text-xs rounded-full cursor-pointer shrink-0 hover:bg-[#C5A15A]">
                  {uploadingBanner ? '...' : 'Upload'}
                  <input type="file" accept="image/*" onChange={handleBannerImageUpload} className="hidden" />
                </label>
              </div>
              <button
                type="submit"
                className="btn-fs-primary px-5 py-2.5 bg-[#1A2A4A] text-white text-xs font-medium rounded-full hover:bg-[#C5A15A] cursor-pointer"
              >
                Adicionar Banner
              </button>
            </form>

            <div className="space-y-3">
              {effectiveBanners.map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-3 p-3 border border-[#EDE8E2] rounded-xl">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={b.imageUrl} alt="" className="w-16 h-10 object-cover rounded" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#1A2A4A] truncate">{b.title}</p>
                      <p className="text-[11px] text-[#2C2B29]/65 truncate">{b.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleBanner(b)}
                      className={`btn-fs-chip px-3 py-1 rounded-full text-[11px] cursor-pointer ${
                        b.active ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {b.active ? 'Ativo' : 'Oculto'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteBanner(b)}
                      className="btn-fs-icon p-1.5 text-red-600 hover:bg-red-50 rounded-full cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Coupons */}
          <div className="lg:col-span-6 bg-white border border-[#EDE8E2] rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-[#C5A15A]" />
              <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
                Cupons de Desconto
              </h2>
            </div>

            <form onSubmit={handleCreateCoupon} className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-[#FBF7F2] border border-[#EDE8E2] rounded-xl">
              <input
                type="text"
                required
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="EX: CULTURA15"
                className="col-span-2 px-3 py-2 bg-white border border-[#EDE8E2] rounded-lg text-xs uppercase font-mono"
              />
              <select
                value={couponType}
                onChange={(e) => setCouponType(e.target.value as 'percentage' | 'fixed')}
                className="px-2.5 py-2 bg-white border border-[#EDE8E2] rounded-lg text-xs"
              >
                <option value="percentage">% Desconto</option>
                <option value="fixed">R$ Fixo</option>
              </select>
              <input
                type="number"
                min="1"
                value={couponValue}
                onChange={(e) => setCouponValue(e.target.value)}
                placeholder="Valor"
                className="px-3 py-2 bg-white border border-[#EDE8E2] rounded-lg text-xs tabular-nums"
              />
              <input
                type="number"
                min="0"
                value={couponMin}
                onChange={(e) => setCouponMin(e.target.value)}
                placeholder="Pedido mín. (R$)"
                className="col-span-2 px-3 py-2 bg-white border border-[#EDE8E2] rounded-lg text-xs tabular-nums"
              />
              <button
                type="submit"
                className="btn-fs-primary col-span-2 px-5 py-2.5 bg-[#1A2A4A] text-white text-xs font-medium rounded-full hover:bg-[#C5A15A] cursor-pointer"
              >
                Criar Cupom
              </button>
            </form>

            <div className="space-y-2.5">
              {couponsAdmin.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between p-3 border border-[#EDE8E2] rounded-xl text-xs"
                >
                  <div>
                    <span className="font-mono font-semibold text-[#1A2A4A]">{c.code}</span>
                    <span className="mx-2 text-[#2C2B29]/45">·</span>
                    <span>
                      {c.discountType === 'percentage'
                        ? `${c.discountValue}% OFF`
                        : `${formatBRL(c.discountValue)} OFF`}
                    </span>
                    <span className="mx-2 text-[#2C2B29]/45">·</span>
                    <span className="text-[#2C2B29]/65">Mín: {formatBRL(c.minOrderValue)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCoupon(c)}
                    className="text-red-600 hover:underline cursor-pointer"
                  >
                    Excluir
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: CLIENTES */}
      {tab === 'clientes' && (
        <div className="bg-white border border-[#EDE8E2] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
            Clientes Cadastrados ({customersAdmin.length})
          </h2>
          {customersAdmin.length === 0 ? (
            <p className="text-sm text-[#2C2B29]/65">
              Nenhum cliente cadastrou dados na área Minha Conta ainda.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EDE8E2] text-[#9C7935]">
                    <th className="py-3 pr-4">Nome</th>
                    <th className="py-3 pr-4">E-mail</th>
                    <th className="py-3 pr-4">WhatsApp</th>
                    <th className="py-3">Cidade/UF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE8E2]">
                  {customersAdmin.map((cust) => (
                    <tr key={cust.uid}>
                      <td className="py-3 pr-4 font-medium text-[#1A2A4A]">{cust.fullName}</td>
                      <td className="py-3 pr-4">{cust.email}</td>
                      <td className="py-3 pr-4">{cust.whatsapp || '—'}</td>
                      <td className="py-3">
                        {cust.city ? `${cust.city}/${cust.state}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: CONFIGURACOES & FRETE */}
      {tab === 'configuracoes' && (
        <form onSubmit={handleSaveSettings} className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 bg-white border border-[#EDE8E2] rounded-2xl p-6 sm:p-8 space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
                Identidade, WhatsApp & Redes
              </h2>

              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1">
                  Número do WhatsApp da Loja (para Checkout e Botão Flutuante)
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.whatsappNumber}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })
                  }
                  placeholder="5586999990000"
                  className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm font-mono"
                />
                <p className="text-[11px] text-[#2C2B29]/60 mt-1">
                  Use formato internacional sem espaços: 55 + DDD + número (ex: 5586999990000).
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1">URL do Instagram</label>
                <input
                  type="url"
                  value={settingsForm.instagramUrl}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, instagramUrl: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1">E-mail de Contato</label>
                <input
                  type="email"
                  value={settingsForm.contactEmail}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, contactEmail: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Frase / Tagline</label>
                <input
                  type="text"
                  value={settingsForm.tagline}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, tagline: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Texto Institucional</label>
                <textarea
                  rows={3}
                  value={settingsForm.storyText}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, storyText: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-[#EDE8E2] rounded-2xl p-6 sm:p-8 space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
                Frete & Transportadoras
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1A2A4A] mb-1">CEP de Origem (Correios)</label>
                  <input
                    type="text"
                    value={settingsForm.shippingOriginCep}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, shippingOriginCep: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm font-mono"
                  />
                </div>
                <div className="flex items-end">
                  <div className="w-full px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
                    Cálculo Correios PAC &amp; SEDEX ativo automaticamente pelo CEP de origem/destino, sem necessidade de API externa.
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <span className="block text-xs font-medium text-[#1A2A4A]">Serviços Habilitados</span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { key: 'correios_pac', label: 'Correios PAC' },
                    { key: 'correios_sedex', label: 'Correios SEDEX' },
                    { key: 'melhor_envio', label: 'Melhor Envio' },
                    { key: 'jadlog', label: 'Jadlog' },
                  ].map((srv) => (
                    <label
                      key={srv.key}
                      className="flex items-center gap-2 p-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={settingsForm.shippingEnabledServices.includes(srv.key)}
                        onChange={() => toggleService(srv.key)}
                        className="accent-[#1A2A4A]"
                      />
                      <span>{srv.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-[#EDE8E2]">
                <p className="text-xs font-medium text-[#9C7935]">
                  Identificadores de Contrato (Tokens secretos ficam no servidor via .env)
                </p>
                <input
                  type="text"
                  value={correiosContrato}
                  onChange={(e) => setCorreiosContrato(e.target.value)}
                  placeholder="Código Contrato Correios (opcional)"
                  className="w-full px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-xs"
                />
                <input
                  type="text"
                  value={melhorEnvioClientId}
                  onChange={(e) => setMelhorEnvioClientId(e.target.value)}
                  placeholder="Client ID Melhor Envio (opcional)"
                  className="w-full px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-xs"
                />
                <input
                  type="text"
                  value={jadlogConta}
                  onChange={(e) => setJadlogConta(e.target.value)}
                  placeholder="Código Conta Jadlog (opcional)"
                  className="w-full px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="btn-fs-primary w-full py-3.5 px-6 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] disabled:opacity-60 cursor-pointer"
              >
                {savingSettings ? 'Salvando...' : 'Salvar Todas as Configurações'}
              </button>
            </div>
          </div>
        </form>
      )}

      <AdminProductModal
        open={productModalOpen}
        editingProduct={editingProduct}
        categories={allCategoriesAdmin}
        onClose={() => setProductModalOpen(false)}
        onSaved={(msg) => notify(msg, 'success')}
      />

      <MenuCategoryModal
        open={categoryModalOpen}
        initialEditCategory={editingCategory}
        onClose={() => {
          setCategoryModalOpen(false);
          setEditingCategory(null);
        }}
      />
    </section>
  );
}

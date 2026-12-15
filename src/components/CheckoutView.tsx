import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Truck,
  UserCheck,
} from 'lucide-react';
import { serverTimestamp } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { formatBRL, formatCep, normalizeWhatsapp } from '../lib/validation';
import { buildOrderWhatsAppMessage, buildWhatsAppUrl } from '../lib/whatsapp';
import type { Order, ShippingQuote } from '../types/store';

export function CheckoutView() {
  const {
    cart,
    cartCount,
    cartSubtotal,
    discountAmount,
    appliedCoupon,
    clearCart,
    user,
    isCustomerLoggedIn,
    customerSession,
    customerDisplayName,
    customerEmail,
    customerProfile,
    registerCustomerWithEmail,
    loginCustomerWithEmail,
    saveCustomerProfile,
    signInWithGoogle,
    logout,
    createOrder,
    settings,
    shippingCep,
    setShippingCep,
    selectedShippingQuote,
    setSelectedShippingQuote,
    navigate,
    notify,
  } = useStore();

  const [accountMode, setAccountMode] = useState<'register' | 'login' | 'guest'>('register');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authInlineError, setAuthInlineError] = useState('');

  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [cep, setCep] = useState('');
  const [stateUf, setStateUf] = useState('');
  const [city, setCity] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');

  const [cepLoading, setCepLoading] = useState(false);
  const [shippingQuotes, setShippingQuotes] = useState<ShippingQuote[]>([]);
  const [selectedQuoteId, setSelectedQuoteId] = useState<string>('');
  const [liveCarrierActive, setLiveCarrierActive] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<{
    order: Order;
    whatsappUrl: string;
  } | null>(null);

  const [shippingRouteInfo, setShippingRouteInfo] = useState('');

  useEffect(() => {
    if (customerProfile) {
      setFullName((v) => v || customerProfile.fullName || '');
      setWhatsapp((v) => v || customerProfile.whatsapp || '');
      setCep((v) => v || shippingCep || customerProfile.cep || '');
      setStateUf((v) => v || customerProfile.state || '');
      setCity((v) => v || customerProfile.city || '');
      setNeighborhood((v) => v || customerProfile.neighborhood || '');
      setStreet((v) => v || customerProfile.street || '');
      setNumber((v) => v || customerProfile.number || '');
      setComplement((v) => v || customerProfile.complement || '');
      if (customerProfile.email) {
        setAuthEmail((v) => v || customerProfile.email);
      }
    } else if (user?.displayName || customerDisplayName) {
      setFullName((v) => v || user?.displayName || customerDisplayName || '');
      if (shippingCep) {
        setCep((v) => v || shippingCep);
      }
    } else if (shippingCep) {
      setCep((v) => v || shippingCep);
    }
    if (customerEmail) {
      setAuthEmail((v) => v || customerEmail);
    }
  }, [customerProfile, customerDisplayName, customerEmail, shippingCep, user]);

  useEffect(() => {
    const clean = cep.replace(/\D/g, '');
    if (clean.length === 8 && shippingQuotes.length === 0 && !cepLoading) {
      void fetchCepAndShipping(cep);
    }
  }, [cep]);

  const fetchCepAndShipping = async (rawCep: string) => {
    const clean = rawCep.replace(/\D/g, '');
    if (clean.length !== 8) return;
    setShippingCep(formatCep(clean));
    setCepLoading(true);
    try {
      const cepRes = await fetch(`/api/cep/${clean}`);
      if (cepRes.ok) {
        const addr = (await cepRes.json()) as {
          street: string;
          neighborhood: string;
          city: string;
          state: string;
        };
        setStreet(addr.street || '');
        setNeighborhood(addr.neighborhood || '');
        setCity(addr.city || '');
        setStateUf(addr.state || '');
      }

      const shipRes = await fetch('/api/shipping/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destinationCep: clean,
          originCep: settings.shippingOriginCep,
          subtotal: cartSubtotal,
          itemCount: cartCount,
          enabledServices: settings.shippingEnabledServices,
        }),
      });
      if (shipRes.ok) {
        const shipData = (await shipRes.json()) as {
          liveCarrierActive: boolean;
          originCity?: string;
          originState?: string;
          destinationCity?: string;
          destinationState?: string;
          estimatedWeightKg?: number;
          quotes: ShippingQuote[];
        };
        setLiveCarrierActive(shipData.liveCarrierActive);
        setShippingQuotes(shipData.quotes);
        if (shipData.originCity && shipData.destinationCity) {
          setShippingRouteInfo(
            `Origem: ${shipData.originCity}/${shipData.originState} → Destino: ${shipData.destinationCity}/${shipData.destinationState} · Peso estimado: ${shipData.estimatedWeightKg || 0.42} kg`
          );
        }
        if (shipData.quotes.length > 0) {
          const carried = selectedShippingQuote
            ? shipData.quotes.find((q) => q.id === selectedShippingQuote.id)
            : undefined;
          const next = carried || shipData.quotes[0];
          setSelectedQuoteId(next.id);
          setSelectedShippingQuote(next);
        }
      }
    } catch {
      notify('Não foi possível consultar o CEP automaticamente. Preencha os campos manualmente.', 'info');
    } finally {
      setCepLoading(false);
    }
  };

  const selectedQuote =
    shippingQuotes.find((q) => q.id === selectedQuoteId) ||
    selectedShippingQuote || {
      id: 'correios-pending',
      name: 'Correios PAC / SEDEX (informe seu CEP acima)',
      carrier: 'Correios',
      price: 0,
      deadline: 'Informe o CEP para calcular',
      isLiveCarrier: false,
    };

  const finalTotal = Math.max(0, cartSubtotal - discountAmount + selectedQuote.price);

  const handleInstantAuthAction = async () => {
    setAuthInlineError('');
    if (!authEmail.includes('@')) {
      setAuthInlineError('Informe um e-mail válido.');
      return;
    }
    if (authPassword.length < 6) {
      setAuthInlineError('A senha deve ter no mínimo 6 dígitos.');
      return;
    }

    setAuthBusy(true);
    const res =
      accountMode === 'login'
        ? await loginCustomerWithEmail(authEmail.trim(), authPassword)
        : await registerCustomerWithEmail({
            email: authEmail.trim(),
            password: authPassword,
            fullName: fullName.trim() || undefined,
            whatsapp: whatsapp.trim() || undefined,
          });
    setAuthBusy(false);

    if (!res.ok) {
      setAuthInlineError(res.message || 'Não foi possível validar sua conta.');
      return;
    }
    setAuthPassword('');
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthInlineError('');
    if (cart.length === 0) {
      notify('Sua sacola está vazia.', 'error');
      return;
    }

    const cleanWhatsapp = normalizeWhatsapp(whatsapp);
    if (
      !fullName.trim() ||
      cleanWhatsapp.length < 10 ||
      cep.replace(/\D/g, '').length !== 8 ||
      !street.trim() ||
      !number.trim() ||
      !city.trim() ||
      !stateUf.trim()
    ) {
      notify('Preencha todos os campos obrigatórios de contato e endereço.', 'error');
      return;
    }

    let linkedUid = user?.uid || customerSession?.uid || 'guest';
    let linkedEmail = (customerEmail || authEmail || '').trim().toLowerCase();

    if (!isCustomerLoggedIn && accountMode !== 'guest') {
      if (!authEmail.includes('@')) {
        setAuthInlineError('Informe seu e-mail para acompanhar o pedido.');
        notify('Informe seu e-mail para criar ou entrar na sua conta.', 'error');
        return;
      }
      if (authPassword.length < 6) {
        setAuthInlineError('Crie ou digite uma senha com no mínimo 6 dígitos.');
        notify('A senha deve ter no mínimo 6 dígitos.', 'error');
        return;
      }

      setSubmitting(true);
      const authRes =
        accountMode === 'login'
          ? await loginCustomerWithEmail(authEmail.trim(), authPassword)
          : await registerCustomerWithEmail({
              email: authEmail.trim(),
              password: authPassword,
              fullName: fullName.trim(),
              whatsapp: cleanWhatsapp,
              cep: formatCep(cep),
              state: stateUf.trim().toUpperCase(),
              city: city.trim(),
              neighborhood: neighborhood.trim() || 'Centro',
              street: street.trim(),
              number: number.trim(),
              complement: complement.trim(),
            });

      if (!authRes.ok || !authRes.profile) {
        setSubmitting(false);
        const msg = authRes.message || 'Verifique seu e-mail e senha.';
        setAuthInlineError(msg);
        notify(msg, 'error');
        return;
      }
      linkedUid = authRes.profile.uid;
      linkedEmail = authRes.profile.email;
    }

    setSubmitting(true);
    try {
      if (isCustomerLoggedIn) {
        void saveCustomerProfile({
          fullName: fullName.trim(),
          whatsapp: cleanWhatsapp,
          cep: formatCep(cep),
          state: stateUf.trim().toUpperCase(),
          city: city.trim(),
          neighborhood: neighborhood.trim() || 'Centro',
          street: street.trim(),
          number: number.trim(),
          complement: complement.trim(),
        });
      }

      const nowDate = new Date();
      const dateTag = nowDate.toISOString().slice(0, 10).replace(/-/g, '');
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const orderNumber = `FS-${dateTag}-${randomSuffix}`;
      const orderId = orderNumber.toLowerCase();

      const orderPayload: Order = {
        id: orderId,
        orderNumber,
        userId: linkedUid,
        customerEmail: linkedEmail || undefined,
        customerName: fullName.trim().slice(0, 120),
        customerWhatsapp: cleanWhatsapp,
        cep: formatCep(cep),
        state: stateUf.trim().toUpperCase().slice(0, 40),
        city: city.trim().slice(0, 80),
        neighborhood: (neighborhood.trim() || 'Centro').slice(0, 80),
        street: street.trim().slice(0, 160),
        number: number.trim().slice(0, 24),
        complement: complement.trim().slice(0, 120),
        items: cart.slice(0, 30).map((item) => ({
          productId: item.productId,
          sku: item.sku,
          name: item.name,
          size: item.size,
          color: item.color,
          quantity: item.quantity,
          unitPrice: item.price,
        })),
        subtotal: Number(cartSubtotal.toFixed(2)),
        shippingCost: Number(selectedQuote.price.toFixed(2)),
        shippingService: selectedQuote.name.slice(0, 80),
        discount: Number(discountAmount.toFixed(2)),
        couponCode: appliedCoupon?.code || '',
        total: Number(finalTotal.toFixed(2)),
        status: 'pendente',
      };

      const firestoreDoc: Record<string, unknown> = {
        orderNumber: orderPayload.orderNumber,
        userId: orderPayload.userId,
        customerName: orderPayload.customerName,
        customerWhatsapp: orderPayload.customerWhatsapp,
        cep: orderPayload.cep,
        state: orderPayload.state,
        city: orderPayload.city,
        neighborhood: orderPayload.neighborhood,
        street: orderPayload.street,
        number: orderPayload.number,
        complement: orderPayload.complement || '',
        items: orderPayload.items,
        subtotal: orderPayload.subtotal,
        shippingCost: orderPayload.shippingCost,
        shippingService: orderPayload.shippingService,
        discount: orderPayload.discount,
        couponCode: orderPayload.couponCode || '',
        total: orderPayload.total,
        status: 'pendente',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await createOrder(orderPayload, firestoreDoc);

      const message = buildOrderWhatsAppMessage(orderPayload);
      const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber, message);

      clearCart();
      setCompletedOrder({ order: orderPayload, whatsappUrl });
      notify(`Pedido ${orderNumber} registrado com sucesso!`, 'success');

      // Open WhatsApp in a new tab while preserving the customer session in the app
      const anchor = document.createElement('a');
      anchor.href = whatsappUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.click();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Erro ao registrar pedido.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (completedOrder) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-8 py-14">
        <div className="bg-white border border-[#EDE8E2] rounded-2xl p-8 sm:p-12 space-y-6 shadow-sm">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 className="w-7 h-7 shrink-0" />
            <div>
              <p className="text-xs uppercase tracking-wider font-medium">Pedido Registrado</p>
              <h1 className="font-display text-3xl font-semibold text-[#1A2A4A]">
                Pedido {completedOrder.order.orderNumber}
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#2C2B29]/80 leading-relaxed">
            Seu pedido foi salvo com segurança no sistema e vinculado para acompanhamento em tempo real. Assim que o administrador confirmar ou atualizar o status, você verá a atualização automaticamente em Minha Conta.
          </p>

          <div className="bg-[#FBF7F2] border border-[#EDE8E2] rounded-xl p-5 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#2C2B29]/70">Cliente</span>
              <span className="font-medium text-[#1A2A4A]">{completedOrder.order.customerName}</span>
            </div>
            {completedOrder.order.customerEmail && (
              <div className="flex justify-between">
                <span className="text-[#2C2B29]/70">E-mail vinculado</span>
                <span className="font-medium text-[#1A2A4A]">{completedOrder.order.customerEmail}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#2C2B29]/70">Status atual</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F5E9DD] text-[#9C7935] text-xs font-semibold uppercase">
                Pendente de Confirmação
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#2C2B29]/70">Entrega</span>
              <span className="text-right text-[#1A2A4A]">
                {completedOrder.order.street}, {completedOrder.order.number} — {completedOrder.order.city}/{completedOrder.order.state}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#EDE8E2] font-semibold text-[#1A2A4A]">
              <span>Total</span>
              <span className="tabular-nums">{formatBRL(completedOrder.order.total)}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => navigate('minha-conta')}
              className="btn-fs-gold w-full sm:flex-1 py-3.5 px-6 bg-[#C5A15A] text-[#1A2A4A] text-sm font-semibold rounded-full hover:bg-[#9C7935] hover:text-white inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Package className="w-4 h-4 shrink-0" />
              <span>Acompanhar Meu Pedido</span>
            </button>
            <a
              href={completedOrder.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-fs-primary w-full sm:flex-1 py-3.5 px-6 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] inline-flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>Enviar no WhatsApp</span>
              <ExternalLink className="w-4 h-4 shrink-0" />
            </a>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="btn-fs-secondary w-full sm:w-auto px-6 py-3.5 border border-[#EDE8E2] bg-white text-[#1A2A4A] text-sm font-medium rounded-full hover:border-[#C5A15A] cursor-pointer"
            >
              Voltar à Loja
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (cart.length === 0) {
    return (
      <section className="max-w-2xl mx-auto px-4 sm:px-8 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl text-[#1A2A4A]">Sua sacola está vazia</h1>
        <p className="text-sm text-[#2C2B29]/70">
          Adicione peças ao carrinho antes de prosseguir para o checkout.
        </p>
        <button
          type="button"
          onClick={() => navigate('catalogo')}
          className="btn-fs-primary px-7 py-3 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] cursor-pointer"
        >
          Ver Catálogo
        </button>
      </section>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-14">
      <button
        type="button"
        onClick={() => navigate('catalogo')}
        className="btn-fs-secondary inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#EDE8E2] rounded-full text-xs sm:text-sm text-[#1A2A4A] hover:border-[#C5A15A] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Continuar comprando</span>
      </button>

      <h1 className="font-display text-4xl font-semibold text-[#1A2A4A] mb-8">
        Finalizar Pedido
      </h1>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Customer & Delivery Data */}
        <div className="lg:col-span-7 space-y-6">
          {/* Account recognition / instant signup card */}
          <div className="bg-white border border-[#EDE8E2] rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <UserCheck className="w-5 h-5 text-[#9C7935]" />
                <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
                  1. Sua Conta &amp; Acompanhamento
                </h2>
              </div>
              {isCustomerLoggedIn && (
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium">
                  Logada
                </span>
              )}
            </div>

            {isCustomerLoggedIn ? (
              <div className="bg-emerald-50/75 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-emerald-950">
                    Logada como {customerDisplayName || customerEmail}
                  </p>
                  <p className="text-xs text-emerald-800/85">
                    {customerEmail ? `${customerEmail} · ` : ''}
                    Este pedido ficará vinculado à sua conta com atualização em tempo real.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="btn-fs-secondary px-4 py-1.5 bg-white border border-emerald-300 text-emerald-900 text-xs font-medium rounded-full hover:border-[#C5A15A] shrink-0 cursor-pointer"
                >
                  Trocar conta
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMode('register');
                      setAuthInlineError('');
                    }}
                    className={`btn-fs-chip px-4 py-2 text-xs font-medium rounded-full border cursor-pointer ${
                      accountMode === 'register'
                        ? 'bg-[#1A2A4A] text-white border-[#1A2A4A]'
                        : 'bg-[#FBF7F2] text-[#1A2A4A] border-[#EDE8E2]'
                    }`}
                  >
                    Criar conta (E-mail + 6 dígitos)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMode('login');
                      setAuthInlineError('');
                    }}
                    className={`btn-fs-chip px-4 py-2 text-xs font-medium rounded-full border cursor-pointer ${
                      accountMode === 'login'
                        ? 'bg-[#1A2A4A] text-white border-[#1A2A4A]'
                        : 'bg-[#FBF7F2] text-[#1A2A4A] border-[#EDE8E2]'
                    }`}
                  >
                    Já tenho conta
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMode('guest');
                      setAuthInlineError('');
                    }}
                    className={`btn-fs-chip px-4 py-2 text-xs font-medium rounded-full border cursor-pointer ${
                      accountMode === 'guest'
                        ? 'bg-[#1A2A4A] text-white border-[#1A2A4A]'
                        : 'bg-[#FBF7F2] text-[#1A2A4A] border-[#EDE8E2]'
                    }`}
                  >
                    Comprar sem senha
                  </button>
                </div>

                {accountMode !== 'guest' && (
                  <div className="space-y-3 bg-[#FBF7F2] border border-[#EDE8E2] rounded-xl p-4">
                    <p className="text-xs text-[#2C2B29]/75">
                      {accountMode === 'register'
                        ? 'Crie sua senha (mínimo 6 dígitos) para acompanhar quando o administrador confirmar e enviar seu pedido.'
                        : 'Entre com seu e-mail e senha para preencher seus dados automaticamente.'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#1A2A4A] mb-1">
                          E-mail *
                        </label>
                        <div className="relative">
                          <Mail className="w-3.5 h-3.5 text-[#9C7935] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            required
                            value={authEmail}
                            onChange={(e) => setAuthEmail(e.target.value)}
                            placeholder="voce@email.com"
                            className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#1A2A4A] mb-1">
                          Senha (mínimo 6 dígitos) *
                        </label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 text-[#9C7935] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="password"
                            required
                            minLength={6}
                            value={authPassword}
                            onChange={(e) => setAuthPassword(e.target.value)}
                            placeholder="••••••"
                            className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                          />
                        </div>
                      </div>
                    </div>

                    {authInlineError && (
                      <p className="text-xs text-red-600">{authInlineError}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void handleInstantAuthAction()}
                        className="btn-fs-secondary px-4 py-2 bg-[#1A2A4A] text-white text-xs font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] disabled:opacity-60 cursor-pointer"
                      >
                        {authBusy
                          ? 'Validando...'
                          : accountMode === 'login'
                            ? 'Entrar Agora'
                            : 'Criar Conta Agora'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void signInWithGoogle()}
                        className="btn-fs-secondary px-4 py-2 bg-white border border-[#EDE8E2] text-[#1A2A4A] text-xs font-medium rounded-full hover:border-[#C5A15A] cursor-pointer"
                      >
                        Entrar com Google
                      </button>
                      <span className="text-[11px] text-[#2C2B29]/60">
                        Ou finalize direto abaixo — criamos na hora do pedido.
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#EDE8E2] rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
              2. Dados de Contato
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1.5">
                  Nome completo *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Maria Clara Silva"
                  className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1.5">
                  Número de WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="(86) 99999-0000"
                  className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#EDE8E2] rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
                3. Endereço de Entrega
              </h2>
              <MapPin className="w-4 h-4 text-[#C5A15A]" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1.5">CEP *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={cep}
                    onChange={(e) => {
                      const formatted = formatCep(e.target.value);
                      setCep(formatted);
                      if (formatted.replace(/\D/g, '').length === 8) {
                        void fetchCepAndShipping(formatted);
                      }
                    }}
                    placeholder="64000-000"
                    className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm font-mono focus:outline-none focus:border-[#C5A15A]"
                  />
                  <button
                    type="button"
                    onClick={() => void fetchCepAndShipping(cep)}
                    disabled={cepLoading}
                    className="btn-fs-secondary px-4 py-2 bg-[#F5E9DD] text-[#1A2A4A] text-xs font-medium rounded-full hover:bg-[#C5A15A] hover:text-white shrink-0 cursor-pointer"
                  >
                    {cepLoading ? '...' : 'Buscar'}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1.5">Estado (UF) *</label>
                <input
                  type="text"
                  required
                  value={stateUf}
                  onChange={(e) => setStateUf(e.target.value)}
                  placeholder="PI"
                  maxLength={2}
                  className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm uppercase focus:outline-none focus:border-[#C5A15A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1.5">Cidade *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Teresina"
                  className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1.5">Bairro *</label>
                <input
                  type="text"
                  required
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="Bairro dos Noivos"
                  className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1.5">Rua / Avenida *</label>
                <input
                  type="text"
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Av. Raul Lopes"
                  className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1.5">Número *</label>
                <input
                  type="text"
                  required
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  placeholder="1000"
                  className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2A4A] mb-1.5">Complemento</label>
                <input
                  type="text"
                  value={complement}
                  onChange={(e) => setComplement(e.target.value)}
                  placeholder="Apto, bloco, referência"
                  className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#EDE8E2] rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
                4. Opções de Entrega
              </h2>
              <Truck className="w-4 h-4 text-[#C5A15A]" />
            </div>

            {shippingQuotes.length === 0 ? (
              <p className="text-xs text-[#2C2B29]/70">
                Informe seu CEP acima para calcular automaticamente o frete Correios (PAC e SEDEX) ou retirada nas lojas físicas.
              </p>
            ) : (
              <div className="space-y-2.5">
                {shippingRouteInfo && (
                  <p className="text-xs text-[#9C7935] font-medium">
                    {shippingRouteInfo}
                  </p>
                )}
                {shippingQuotes.map((quote) => (
                  <label
                    key={quote.id}
                    className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-colors ${
                      selectedQuoteId === quote.id
                        ? 'border-[#C5A15A] bg-[#FBF7F2]'
                        : 'border-[#EDE8E2] bg-white hover:border-[#C5A15A]/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="shippingOption"
                        checked={selectedQuoteId === quote.id}
                        onChange={() => {
                          setSelectedQuoteId(quote.id);
                          setSelectedShippingQuote(quote);
                        }}
                        className="accent-[#1A2A4A]"
                      />
                      <div>
                        <p className="text-sm font-medium text-[#1A2A4A]">{quote.name}</p>
                        <p className="text-xs text-[#2C2B29]/65">{quote.deadline}</p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-[#1A2A4A] tabular-nums">
                      {quote.price === 0 ? 'Retirada (R$ 0,00)' : formatBRL(quote.price)}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Order Review right */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-[#EDE8E2] rounded-2xl p-6 sm:p-8 space-y-6 sticky top-24">
            <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
              Revisão do Pedido
            </h2>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div
                  key={`${item.productId}-${item.size}-${item.color}`}
                  className="flex items-center justify-between gap-3 py-2 border-b border-[#EDE8E2] last:border-0 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#1A2A4A] truncate">{item.name}</p>
                    <p className="text-xs text-[#2C2B29]/65">
                      {item.size} · {item.color} · {item.quantity}x {formatBRL(item.price)}
                    </p>
                  </div>
                  <span className="font-medium text-[#1A2A4A] tabular-nums shrink-0">
                    {formatBRL(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-3 border-t border-[#EDE8E2] text-sm">
              <div className="flex justify-between text-[#2C2B29]/75">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatBRL(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-[#2C2B29]/75">
                <span>Frete ({selectedQuote.name})</span>
                <span className="tabular-nums">
                  {shippingQuotes.length === 0
                    ? 'Informe o CEP'
                    : selectedQuote.price === 0
                      ? 'R$ 0,00 (Retirada)'
                      : formatBRL(selectedQuote.price)}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Desconto ({appliedCoupon?.code})</span>
                  <span className="tabular-nums">-{formatBRL(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-semibold text-[#1A2A4A] pt-3 border-t border-[#EDE8E2]">
                <span>Total da Compra</span>
                <span className="tabular-nums">{formatBRL(finalTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-fs-primary w-full py-4 px-6 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Registrando pedido...'
                  : 'Finalizar Pedido e Enviar no WhatsApp'}
              </span>
            </button>

            <p className="text-xs text-[#2C2B29]/60 text-center leading-relaxed">
              Ao finalizar, seu pedido é salvo com acompanhamento em tempo real e o resumo abre em uma nova aba para o WhatsApp oficial da Freestyle Brands.
            </p>
          </div>
        </div>
      </form>
    </section>
  );
}

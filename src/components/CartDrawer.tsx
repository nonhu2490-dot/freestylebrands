import { useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Mail,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBRL, formatCep } from '../lib/validation';
import type { ShippingQuote } from '../types/store';

export function CartDrawer() {
  const {
    cart,
    cartCount,
    cartOpen,
    setCartOpen,
    updateCartQuantity,
    removeFromCart,
    cartSubtotal,
    appliedCoupon,
    applyCouponCode,
    removeCoupon,
    discountAmount,
    navigate,
    settings,
    shippingCep,
    setShippingCep,
    selectedShippingQuote,
    setSelectedShippingQuote,
    isCustomerLoggedIn,
    customerDisplayName,
    customerEmail,
    registerCustomerWithEmail,
    loginCustomerWithEmail,
    signInWithGoogle,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  const [cepQuotes, setCepQuotes] = useState<ShippingQuote[]>([]);
  const [cepRouteSummary, setCepRouteSummary] = useState('');
  const [cepError, setCepError] = useState('');
  const [calculatingCep, setCalculatingCep] = useState(false);

  const [quickAuthOpen, setQuickAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'register' | 'login'>('register');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  if (!cartOpen) return null;

  const shippingPrice = selectedShippingQuote ? selectedShippingQuote.price : 0;
  const total = Math.max(0, cartSubtotal - discountAmount + shippingPrice);

  const handleCalculateShipping = async (rawCep?: string) => {
    const targetCep = (rawCep ?? shippingCep).replace(/\D/g, '');
    setCepError('');
    if (targetCep.length !== 8) {
      setCepError('Digite um CEP completo com 8 dígitos.');
      return;
    }
    setCalculatingCep(true);
    try {
      const res = await fetch('/api/shipping/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destinationCep: targetCep,
          originCep: settings.shippingOriginCep,
          subtotal: cartSubtotal,
          itemCount: cartCount,
          enabledServices: settings.shippingEnabledServices,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        originCity?: string;
        originState?: string;
        destinationCity?: string;
        destinationState?: string;
        estimatedWeightKg?: number;
        quotes?: ShippingQuote[];
      };
      if (!res.ok || !Array.isArray(data.quotes)) {
        setCepError(data.error || 'Não foi possível calcular o frete.');
        return;
      }
      setCepQuotes(data.quotes);
      if (data.originCity && data.destinationCity) {
        setCepRouteSummary(
          `${data.originCity}/${data.originState} → ${data.destinationCity}/${data.destinationState} (${data.estimatedWeightKg || 0.42} kg)`
        );
      }
      if (data.quotes.length > 0) {
        const currentMatch = selectedShippingQuote
          ? data.quotes.find((q) => q.id === selectedShippingQuote.id)
          : undefined;
        setSelectedShippingQuote(currentMatch || data.quotes[0]);
      }
    } catch {
      setCepError('Falha ao calcular frete dos Correios.');
    } finally {
      setCalculatingCep(false);
    }
  };

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckingCoupon(true);
    const res = await applyCouponCode(couponInput);
    setCouponFeedback(res);
    setCheckingCoupon(false);
  };

  const handleQuickAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!authEmail.includes('@')) {
      setAuthError('Informe um e-mail válido.');
      return;
    }
    if (authPassword.length < 6) {
      setAuthError('A senha deve ter no mínimo 6 dígitos.');
      return;
    }

    setAuthBusy(true);
    const res =
      authTab === 'register'
        ? await registerCustomerWithEmail({
            email: authEmail.trim(),
            password: authPassword,
            fullName: authName.trim() || undefined,
          })
        : await loginCustomerWithEmail(authEmail.trim(), authPassword);
    setAuthBusy(false);

    if (!res.ok) {
      setAuthError(res.message || 'Não foi possível concluir o acesso.');
      return;
    }

    setAuthPassword('');
    setQuickAuthOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1A2A4A]/45 backdrop-blur-xs">
      <div
        className="flex-1"
        onClick={() => setCartOpen(false)}
        aria-hidden="true"
      />
      <aside
        className="w-full max-w-md bg-[#FBF7F2] h-full flex flex-col border-l border-[#EDE8E2] shadow-2xl"
        aria-label="Sacola de compras"
      >
        <div className="px-6 py-5 bg-white border-b border-[#EDE8E2] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#1A2A4A]" />
            <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">Sua Sacola</h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="btn-fs-icon p-2 rounded-full text-[#2C2B29]/70 hover:text-[#1A2A4A] hover:bg-[#F5E9DD] cursor-pointer"
            aria-label="Fechar sacola"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-12">
              <ShoppingBag className="w-10 h-10 text-[#C5A15A]" />
              <div>
                <p className="font-display text-2xl text-[#1A2A4A]">Sua sacola está vazia</p>
                <p className="text-sm text-[#2C2B29]/65 mt-1">
                  Explore nossas peças exclusivas inspiradas na Cultura Indiana.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('catalogo');
                }}
                className="btn-fs-primary px-7 py-3 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] cursor-pointer"
              >
                Explorar Catálogo
              </button>
            </div>
          ) : (
            <>
              {cart.map((item) => (
                <div
                  key={`${item.productId}-${item.size}-${item.color}`}
                  className="bg-white border border-[#EDE8E2] rounded-xl p-4 flex gap-4"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-24 object-cover rounded-lg bg-[#F5E9DD]/40 shrink-0"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-lg font-semibold text-[#1A2A4A] truncate">
                          {item.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.sku, item.size, item.color)}
                          className="text-[#2C2B29]/45 hover:text-red-600 cursor-pointer"
                          aria-label={`Remover ${item.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-[#2C2B29]/65 mt-0.5">
                        Tam: {item.size} · Cor: {item.color}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <div className="inline-flex items-center border border-[#EDE8E2] rounded-full bg-[#FBF7F2] p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.sku, item.size, item.color, item.quantity - 1)
                          }
                          className="btn-fs-icon p-1.5 rounded-full text-[#1A2A4A] hover:bg-[#F5E9DD] cursor-pointer"
                          aria-label="Diminuir quantidade"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-mono tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.sku, item.size, item.color, item.quantity + 1)
                          }
                          className="btn-fs-icon p-1.5 rounded-full text-[#1A2A4A] hover:bg-[#F5E9DD] cursor-pointer"
                          aria-label="Aumentar quantidade"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <span className="text-sm font-semibold text-[#1A2A4A] tabular-nums">
                        {formatBRL(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              {/* Quick Customer Recognition / Fast 6-char Account in Cart */}
              {isCustomerLoggedIn ? (
                <div className="bg-emerald-50/90 border border-emerald-200 rounded-xl p-3.5 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-emerald-900 truncate">
                        Conta conectada: {customerDisplayName || customerEmail}
                      </p>
                      <p className="text-[11px] text-emerald-800/85">
                        Seu pedido ficará salvo para acompanhamento de status.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate('minha-conta');
                    }}
                    className="btn-fs-chip px-2.5 py-1 bg-white border border-emerald-300 text-[11px] font-medium text-emerald-900 rounded-full shrink-0 cursor-pointer"
                  >
                    Pedidos
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-[#EDE8E2] rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-[#9C7935] shrink-0" />
                      <p className="text-xs font-semibold text-[#1A2A4A]">
                        Acompanhar seu pedido
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuickAuthOpen((v) => !v)}
                      className="btn-fs-chip px-3 py-1 bg-[#F5E9DD] text-[#1A2A4A] text-[11px] font-medium rounded-full hover:bg-[#C5A15A] hover:text-white cursor-pointer"
                    >
                      {quickAuthOpen ? 'Fechar' : 'Entrar / Cadastrar'}
                    </button>
                  </div>

                  {!quickAuthOpen ? (
                    <p className="text-[11px] text-[#2C2B29]/70">
                      Cadastre seu e-mail e senha (mín. 6 dígitos) agora ou direto no checkout para acompanhar o status em tempo real.
                    </p>
                  ) : (
                    <form onSubmit={handleQuickAuthSubmit} className="space-y-2.5 pt-1">
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthTab('register');
                            setAuthError('');
                          }}
                          className={`btn-fs-chip flex-1 py-1.5 text-[11px] font-medium rounded-full border cursor-pointer ${
                            authTab === 'register'
                              ? 'bg-[#1A2A4A] text-white border-[#1A2A4A]'
                              : 'bg-[#FBF7F2] text-[#1A2A4A] border-[#EDE8E2]'
                          }`}
                        >
                          Criar Conta
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthTab('login');
                            setAuthError('');
                          }}
                          className={`btn-fs-chip flex-1 py-1.5 text-[11px] font-medium rounded-full border cursor-pointer ${
                            authTab === 'login'
                              ? 'bg-[#1A2A4A] text-white border-[#1A2A4A]'
                              : 'bg-[#FBF7F2] text-[#1A2A4A] border-[#EDE8E2]'
                          }`}
                        >
                          Já tenho conta
                        </button>
                      </div>

                      {authTab === 'register' && (
                        <input
                          type="text"
                          value={authName}
                          onChange={(e) => setAuthName(e.target.value)}
                          placeholder="Seu nome (opcional)"
                          className="w-full px-3 py-2 text-xs bg-[#FBF7F2] border border-[#EDE8E2] rounded-full focus:outline-none focus:border-[#C5A15A]"
                        />
                      )}

                      <div className="relative">
                        <Mail className="w-3.5 h-3.5 text-[#9C7935] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                          placeholder="Seu e-mail"
                          className="w-full pl-9 pr-3 py-2 text-xs bg-[#FBF7F2] border border-[#EDE8E2] rounded-full focus:outline-none focus:border-[#C5A15A]"
                        />
                      </div>

                      <div className="relative">
                        <Lock className="w-3.5 h-3.5 text-[#9C7935] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          placeholder="Senha (mín. 6 dígitos)"
                          className="w-full pl-9 pr-3 py-2 text-xs bg-[#FBF7F2] border border-[#EDE8E2] rounded-full focus:outline-none focus:border-[#C5A15A]"
                        />
                      </div>

                      {authError && (
                        <p className="text-[11px] text-red-600 px-1">{authError}</p>
                      )}

                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={authBusy}
                          className="btn-fs-primary flex-1 py-2 px-4 bg-[#1A2A4A] text-white text-xs font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] disabled:opacity-60 cursor-pointer"
                        >
                          {authBusy
                            ? 'Conectando...'
                            : authTab === 'register'
                              ? 'Cadastrar'
                              : 'Entrar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void signInWithGoogle()}
                          className="btn-fs-secondary px-3.5 py-2 border border-[#EDE8E2] bg-white text-[#1A2A4A] text-xs font-medium rounded-full hover:border-[#C5A15A] cursor-pointer"
                        >
                          Google
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-6 bg-white border-t border-[#EDE8E2] space-y-4">
            {/* Correios CEP calculator inside Cart */}
            <div className="bg-[#FBF7F2] border border-[#EDE8E2] rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1A2A4A]">
                  <Truck className="w-3.5 h-3.5 text-[#9C7935]" />
                  <span>Calcular Frete Correios (PAC / SEDEX)</span>
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={shippingCep}
                  onChange={(e) => {
                    const formatted = formatCep(e.target.value);
                    setShippingCep(formatted);
                    if (formatted.replace(/\D/g, '').length === 8) {
                      void handleCalculateShipping(formatted);
                    }
                  }}
                  placeholder="CEP (ex: 64000-000)"
                  className="flex-1 px-3 py-2 text-xs bg-white border border-[#EDE8E2] rounded-full font-mono focus:outline-none focus:border-[#C5A15A]"
                />
                <button
                  type="button"
                  onClick={() => void handleCalculateShipping()}
                  disabled={calculatingCep}
                  className="btn-fs-secondary px-4 py-2 text-xs font-medium bg-[#F5E9DD] text-[#1A2A4A] rounded-full hover:bg-[#C5A15A] hover:text-white cursor-pointer"
                >
                  {calculatingCep ? '...' : 'Calcular'}
                </button>
              </div>
              {cepError && <p className="text-[11px] text-red-600">{cepError}</p>}
              {cepRouteSummary && (
                <p className="text-[11px] text-[#9C7935] font-medium">{cepRouteSummary}</p>
              )}
              {cepQuotes.length > 0 && (
                <div className="space-y-1.5 max-h-32 overflow-y-auto pr-0.5">
                  {cepQuotes.map((q) => {
                    const checked = selectedShippingQuote?.id === q.id;
                    return (
                      <label
                        key={q.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-white border-[#C5A15A]'
                            : 'bg-white/70 border-[#EDE8E2] hover:border-[#C5A15A]/50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="radio"
                            name="cartShippingOption"
                            checked={checked}
                            onChange={() => setSelectedShippingQuote(q)}
                            className="accent-[#1A2A4A]"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-[#1A2A4A] truncate">{q.name}</p>
                            <p className="text-[10px] text-[#2C2B29]/60">{q.deadline}</p>
                          </div>
                        </div>
                        <span className="font-semibold text-[#1A2A4A] tabular-nums shrink-0">
                          {q.price === 0 ? 'R$ 0,00' : formatBRL(q.price)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-[#9C7935] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Cupom (ex: CULTURA10)"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#FBF7F2] border border-[#EDE8E2] rounded-full uppercase focus:outline-none focus:border-[#C5A15A]"
                />
              </div>
              <button
                type="submit"
                disabled={checkingCoupon}
                className="btn-fs-secondary px-5 py-2 text-xs font-medium bg-[#F5E9DD] text-[#1A2A4A] rounded-full hover:bg-[#C5A15A] hover:text-white cursor-pointer"
              >
                {checkingCoupon ? 'Validando...' : 'Aplicar'}
              </button>
            </form>

            {couponFeedback && (
              <p
                className={`text-xs ${
                  couponFeedback.ok ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {couponFeedback.message}
              </p>
            )}

            {appliedCoupon && (
              <div className="flex items-center justify-between text-xs text-emerald-700 bg-emerald-50 px-3 py-2 rounded-lg">
                <span>
                  Cupom {appliedCoupon.code} (-{formatBRL(discountAmount)})
                </span>
                <button
                  type="button"
                  onClick={removeCoupon}
                  className="underline cursor-pointer"
                >
                  Remover
                </button>
              </div>
            )}

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#2C2B29]/75">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatBRL(cartSubtotal)}</span>
              </div>
              {selectedShippingQuote && (
                <div className="flex justify-between text-[#2C2B29]/75">
                  <span className="truncate pr-2">{selectedShippingQuote.name}</span>
                  <span className="tabular-nums shrink-0">
                    {formatBRL(selectedShippingQuote.price)}
                  </span>
                </div>
              )}
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Desconto</span>
                  <span className="tabular-nums">-{formatBRL(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold text-[#1A2A4A] pt-2 border-t border-[#EDE8E2]">
                <span>{selectedShippingQuote ? 'Total com Frete' : 'Subtotal estimado'}</span>
                <span className="tabular-nums">{formatBRL(total)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                navigate('checkout');
              }}
              className="btn-fs-primary w-full py-3.5 px-6 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] cursor-pointer"
            >
              Ir para o Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

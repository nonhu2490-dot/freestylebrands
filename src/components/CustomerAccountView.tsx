import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lock,
  LogOut,
  Mail,
  Package,
  RefreshCw,
  Save,
  Truck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBRL, formatCep } from '../lib/validation';
import type { Order } from '../types/store';

const STATUS_STEPS: Array<{ key: Order['status']; label: string }> = [
  { key: 'pendente', label: 'Pendente' },
  { key: 'pago', label: 'Confirmado' },
  { key: 'enviado', label: 'Enviado' },
  { key: 'entregue', label: 'Entregue' },
];

function getStatusBadge(status: Order['status']): { label: string; className: string } {
  switch (status) {
    case 'pago':
      return {
        label: 'Pagamento Confirmado',
        className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      };
    case 'enviado':
      return {
        label: 'Enviado',
        className: 'bg-sky-50 text-sky-800 border-sky-200',
      };
    case 'entregue':
      return {
        label: 'Entregue',
        className: 'bg-emerald-100 text-emerald-900 border-emerald-300',
      };
    case 'cancelado':
      return {
        label: 'Cancelado',
        className: 'bg-red-50 text-red-700 border-red-200',
      };
    default:
      return {
        label: 'Aguardando Confirmação',
        className: 'bg-[#F5E9DD] text-[#9C7935] border-[#C5A15A]/40',
      };
  }
}

export function CustomerAccountView() {
  const {
    isCustomerLoggedIn,
    customerDisplayName,
    customerEmail,
    registerCustomerWithEmail,
    loginCustomerWithEmail,
    saveCustomerProfile,
    refreshCustomerData,
    signInWithGoogle,
    logout,
    customerProfile,
    customerOrders,
    notify,
    isAdmin,
    navigate,
  } = useStore();

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authWhatsapp, setAuthWhatsapp] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [cep, setCep] = useState('');
  const [stateUf, setStateUf] = useState('');
  const [city, setCity] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [saving, setSaving] = useState(false);
  const [refreshingOrders, setRefreshingOrders] = useState(false);

  useEffect(() => {
    if (customerProfile) {
      setFullName(customerProfile.fullName || '');
      setWhatsapp(customerProfile.whatsapp || '');
      setCep(customerProfile.cep || '');
      setStateUf(customerProfile.state || '');
      setCity(customerProfile.city || '');
      setNeighborhood(customerProfile.neighborhood || '');
      setStreet(customerProfile.street || '');
      setNumber(customerProfile.number || '');
      setComplement(customerProfile.complement || '');
    } else if (customerDisplayName) {
      setFullName(customerDisplayName);
    }
  }, [customerProfile, customerDisplayName]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!authEmail.includes('@')) {
      setAuthError('Informe um e-mail válido.');
      return;
    }
    if (authPassword.length < 6) {
      setAuthError('A senha deve conter no mínimo 6 dígitos.');
      return;
    }

    setAuthSubmitting(true);
    const res =
      authMode === 'register'
        ? await registerCustomerWithEmail({
            email: authEmail.trim(),
            password: authPassword,
            fullName: authName.trim() || undefined,
            whatsapp: authWhatsapp.trim() || undefined,
          })
        : await loginCustomerWithEmail(authEmail.trim(), authPassword);
    setAuthSubmitting(false);

    if (!res.ok) {
      setAuthError(res.message || 'Não foi possível entrar.');
      return;
    }
    setAuthPassword('');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCustomerLoggedIn) return;
    setSaving(true);
    const res = await saveCustomerProfile({
      fullName: fullName.trim().slice(0, 120) || customerDisplayName || 'Cliente',
      email: customerEmail,
      whatsapp: whatsapp.trim().slice(0, 32),
      cep: formatCep(cep),
      state: stateUf.trim().toUpperCase().slice(0, 40),
      city: city.trim().slice(0, 80),
      neighborhood: neighborhood.trim().slice(0, 80),
      street: street.trim().slice(0, 160),
      number: number.trim().slice(0, 24),
      complement: complement.trim().slice(0, 120),
    });
    setSaving(false);

    if (res.ok) {
      notify('Dados da conta atualizados com sucesso.', 'success');
    } else {
      notify(res.message || 'Erro ao atualizar dados.', 'error');
    }
  };

  const handleManualRefresh = async () => {
    setRefreshingOrders(true);
    await refreshCustomerData();
    setRefreshingOrders(false);
  };

  if (!isCustomerLoggedIn) {
    return (
      <section className="max-w-lg mx-auto px-4 sm:px-8 py-14">
        <div className="bg-white border border-[#EDE8E2] rounded-2xl p-7 sm:p-10 space-y-6 shadow-sm">
          <div className="text-center space-y-2">
            <UserCheck className="w-10 h-10 text-[#C5A15A] mx-auto" />
            <h1 className="font-display text-3xl font-semibold text-[#1A2A4A]">Minha Conta</h1>
            <p className="text-sm text-[#2C2B29]/75">
              Entre ou cadastre-se com e-mail e senha (mínimo 6 dígitos) para acompanhar seus pedidos em tempo real.
            </p>
          </div>

          <div className="flex gap-2 bg-[#FBF7F2] p-1 rounded-full border border-[#EDE8E2]">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
              className={`btn-fs-chip flex-1 py-2 text-xs font-semibold rounded-full cursor-pointer ${
                authMode === 'login' ? 'bg-[#1A2A4A] text-white' : 'text-[#1A2A4A]'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
              }}
              className={`btn-fs-chip flex-1 py-2 text-xs font-semibold rounded-full cursor-pointer ${
                authMode === 'register' ? 'bg-[#1A2A4A] text-white' : 'text-[#1A2A4A]'
              }`}
            >
              Criar Conta
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1A2A4A] mb-1">
                    Nome completo
                  </label>
                  <input
                    type="text"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1A2A4A] mb-1">
                    WhatsApp (opcional)
                  </label>
                  <input
                    type="tel"
                    value={authWhatsapp}
                    onChange={(e) => setAuthWhatsapp(e.target.value)}
                    placeholder="(86) 99999-0000"
                    className="w-full px-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">E-mail *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#9C7935] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="cliente@email.com"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">
                Senha (mínimo 6 dígitos) *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#9C7935] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                />
              </div>
            </div>

            {authError && <p className="text-xs text-red-600">{authError}</p>}

            <button
              type="submit"
              disabled={authSubmitting}
              className="btn-fs-primary w-full py-3.5 px-6 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] disabled:opacity-60 cursor-pointer"
            >
              {authSubmitting
                ? 'Validando...'
                : authMode === 'register'
                  ? 'Cadastrar e Acompanhar Pedidos'
                  : 'Entrar na Minha Conta'}
            </button>
          </form>

          <div className="relative flex items-center justify-center py-1">
            <span className="h-px bg-[#EDE8E2] flex-1" />
            <span className="px-3 text-[11px] uppercase tracking-wider text-[#2C2B29]/50">ou</span>
            <span className="h-px bg-[#EDE8E2] flex-1" />
          </div>

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="btn-fs-secondary w-full py-3 px-6 border border-[#EDE8E2] bg-white text-[#1A2A4A] text-sm font-medium rounded-full hover:border-[#C5A15A] cursor-pointer"
          >
            Entrar com Google
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-8 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EDE8E2] pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#9C7935]">Área da Cliente</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1A2A4A]">
            Olá, {customerDisplayName || customerEmail}
          </h1>
          {customerEmail && (
            <p className="text-xs text-[#2C2B29]/65 mt-1">{customerEmail}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="btn-fs-gold px-5 py-2.5 bg-[#C5A15A] text-[#1A2A4A] text-xs font-semibold rounded-full hover:bg-[#9C7935] hover:text-white cursor-pointer"
            >
              Acessar Painel Admin
            </button>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="btn-fs-secondary inline-flex items-center gap-2 px-5 py-2.5 border border-[#EDE8E2] bg-white rounded-full text-xs font-medium text-[#1A2A4A] hover:border-[#C5A15A] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 bg-white border border-[#EDE8E2] rounded-2xl p-6 sm:p-8 space-y-4 self-start"
        >
          <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
            Dados e Endereço Salvo
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Nome completo</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">WhatsApp</label>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">CEP</label>
              <input
                type="text"
                value={cep}
                onChange={(e) => setCep(formatCep(e.target.value))}
                className="w-full px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Cidade / UF</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Cidade"
                  className="flex-1 px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm"
                />
                <input
                  type="text"
                  value={stateUf}
                  onChange={(e) => setStateUf(e.target.value)}
                  placeholder="UF"
                  maxLength={2}
                  className="w-16 px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm uppercase"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Bairro</label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Rua</label>
              <input
                type="text"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                className="w-full px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Número</label>
              <input
                type="text"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                className="w-full px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Complemento</label>
              <input
                type="text"
                value={complement}
                onChange={(e) => setComplement(e.target.value)}
                className="w-full px-3 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-fs-primary inline-flex items-center gap-2 px-7 py-3 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Salvando...' : 'Salvar Dados'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-[#EDE8E2] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Package className="w-5 h-5 text-[#C5A15A]" />
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">Meus Pedidos</h2>
                <p className="text-[11px] text-emerald-700 font-medium">
                  Atualização automática quando o administrador confirma ou envia
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleManualRefresh()}
              disabled={refreshingOrders}
              className="btn-fs-secondary inline-flex items-center gap-1.5 px-4 py-2 border border-[#EDE8E2] bg-[#FBF7F2] rounded-full text-xs font-medium text-[#1A2A4A] hover:border-[#C5A15A] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingOrders ? 'animate-spin' : ''}`} />
              <span>Atualizar</span>
            </button>
          </div>

          {customerOrders.length === 0 ? (
            <div className="text-center py-10 space-y-3 bg-[#FBF7F2] border border-[#EDE8E2] rounded-xl">
              <Clock className="w-8 h-8 text-[#C5A15A] mx-auto" />
              <p className="text-sm text-[#2C2B29]/75">
                Você ainda não possui pedidos vinculados a esta conta.
              </p>
              <button
                type="button"
                onClick={() => navigate('catalogo')}
                className="btn-fs-primary px-6 py-2.5 bg-[#1A2A4A] text-white text-xs font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] cursor-pointer"
              >
                Explorar Coleção
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {customerOrders.map((ord) => {
                const badge = getStatusBadge(ord.status);
                const currentStepIndex = STATUS_STEPS.findIndex((s) => s.key === ord.status);

                return (
                  <div
                    key={ord.id}
                    className="p-5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-2xl space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-semibold text-[#1A2A4A]">
                          {ord.orderNumber}
                        </span>
                        <p className="text-[11px] text-[#2C2B29]/60 mt-0.5">
                          {ord.shippingService}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold border ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    {ord.status === 'cancelado' ? (
                      <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                        <XCircle className="w-4 h-4 shrink-0" />
                        <span>Este pedido foi marcado como cancelado pelo administrador.</span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-4 gap-2 pt-1">
                        {STATUS_STEPS.map((step, idx) => {
                          const reached = currentStepIndex >= idx;
                          return (
                            <div key={step.key} className="space-y-1.5">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  reached ? 'bg-[#1A2A4A]' : 'bg-[#EDE8E2]'
                                }`}
                              />
                              <div className="flex items-center gap-1">
                                {step.key === 'enviado' ? (
                                  <Truck
                                    className={`w-3 h-3 shrink-0 ${
                                      reached ? 'text-[#9C7935]' : 'text-[#2C2B29]/35'
                                    }`}
                                  />
                                ) : (
                                  <CheckCircle2
                                    className={`w-3 h-3 shrink-0 ${
                                      reached ? 'text-emerald-700' : 'text-[#2C2B29]/35'
                                    }`}
                                  />
                                )}
                                <span
                                  className={`text-[10px] font-medium truncate ${
                                    reached ? 'text-[#1A2A4A]' : 'text-[#2C2B29]/45'
                                  }`}
                                >
                                  {step.label}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <p className="text-xs text-[#2C2B29]/80 leading-relaxed">
                      {ord.items.map((i) => `${i.quantity}x ${i.name} (${i.size})`).join(' · ')}
                    </p>

                    <div className="flex justify-between items-center text-sm font-semibold text-[#1A2A4A] pt-2 border-t border-[#EDE8E2]">
                      <span className="text-xs font-normal text-[#2C2B29]/65">
                        Entrega: {ord.city}/{ord.state}
                      </span>
                      <span className="tabular-nums">{formatBRL(ord.total)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

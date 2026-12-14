import { useState } from 'react';
import { CheckCircle2, Database, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { initializeFreestyleStoreInFirestore } from '../lib/defaultData';

export function AdminSetupView() {
  const {
    user,
    signInWithGoogle,
    refreshAdminStatus,
    setupInitialized,
    isAdmin,
    navigate,
    notify,
  } = useStore();
  const [seedCatalog, setSeedCatalog] = useState(true);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);

  const handleInitialize = async () => {
    const activeUser = user || (await signInWithGoogle());
    if (!activeUser) return;

    setRunning(true);
    try {
      await initializeFreestyleStoreInFirestore({
        uid: activeUser.uid,
        email: activeUser.email || '',
        name: activeUser.displayName || 'Administrador',
        seedCatalog,
      });
      await refreshAdminStatus();
      setDone(true);
      notify('Loja e banco de dados configurados com sucesso!', 'success');
    } catch {
      notify('Não foi possível inicializar. Verifique se a configuração já foi concluída.', 'error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="max-w-2xl mx-auto px-4 sm:px-8 py-16">
      <div className="bg-white border border-[#EDE8E2] rounded-2xl p-8 sm:p-10 space-y-6 shadow-sm">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-7 h-7 text-[#C5A15A]" />
          <div>
            <p className="text-xs uppercase tracking-wider text-[#9C7935] font-medium">
              Primeiro Acesso Seguro
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1A2A4A]">
              Configuração Inicial — FREESTYLE BRANDS
            </h1>
          </div>
        </div>

        {setupInitialized || done ? (
          <div className="space-y-5 pt-2">
            <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3 text-emerald-900 text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Banco de dados inicializado e ativo!</p>
                <p className="text-xs mt-1 text-emerald-800">
                  A configuração inicial já foi concluída com segurança. Gerencie produtos, pedidos, banners, cupons e WhatsApp diretamente pelo Painel Administrativo.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate(isAdmin ? 'admin' : 'home')}
                className="btn-fs-primary px-6 py-3 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] cursor-pointer"
              >
                {isAdmin ? 'Abrir Painel Administrativo' : 'Voltar para a Loja'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <p className="text-sm text-[#2C2B29]/80 leading-relaxed">
              Esta etapa vincula o primeiro administrador verificado via Google Authentication ao banco de dados exclusivo da loja no Firebase Firestore, sem senhas fixas no código.
            </p>

            {!user ? (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="btn-fs-primary w-full py-3.5 px-6 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] cursor-pointer"
              >
                1. Entrar com Conta Google Administrativa
              </button>
            ) : (
              <div className="space-y-5">
                <div className="p-4 bg-[#FBF7F2] border border-[#EDE8E2] rounded-xl text-sm">
                  <p className="text-xs text-[#9C7935] font-medium">Conta autenticada</p>
                  <p className="font-semibold text-[#1A2A4A] mt-0.5">
                    {user.displayName} ({user.email})
                  </p>
                </div>

                <label className="flex items-start gap-3 p-4 bg-[#FBF7F2] border border-[#EDE8E2] rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seedCatalog}
                    onChange={(e) => setSeedCatalog(e.target.checked)}
                    className="mt-1 accent-[#1A2A4A]"
                  />
                  <div className="text-sm">
                    <p className="font-medium text-[#1A2A4A]">
                      Popular banco com coleção inicial, categorias, banners e cupom CULTURA10
                    </p>
                    <p className="text-xs text-[#2C2B29]/65 mt-0.5">
                      Você poderá editar, substituir ou importar novos produtos em lote via JSON/CSV a qualquer momento.
                    </p>
                  </div>
                </label>

                <button
                  type="button"
                  disabled={running}
                  onClick={() => void handleInitialize()}
                  className="btn-fs-primary w-full py-3.5 px-6 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Database className="w-4 h-4" />
                  <span>
                    {running
                      ? 'Configurando Firestore...'
                      : 'Concluir Configuração Inicial da Loja'}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

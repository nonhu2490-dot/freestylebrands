import { Instagram, MapPin, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppUrl } from '../lib/whatsapp';
import { BrandLogo } from './BrandLogo';

export function StoreFooter() {
  const { settings, navigate } = useStore();
  const whatsappLink = buildWhatsAppUrl(
    settings.whatsappNumber,
    'Olá! Vim pelo site da FREESTYLE BRANDS e gostaria de atendimento.'
  );

  return (
    <footer className="bg-white border-t border-[#EDE8E2] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-4 space-y-4">
          <BrandLogo size="md" />
          <p className="text-sm text-[#2C2B29]/75 leading-relaxed">
            {settings.concept} — {settings.tagline}
          </p>
          <div className="flex items-center gap-3 pt-2">
            <a
              href={settings.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-fs-secondary inline-flex items-center gap-2 px-4 py-2 border border-[#EDE8E2] bg-white rounded-full text-xs font-medium text-[#1A2A4A] hover:border-[#C5A15A]"
            >
              <Instagram className="w-4 h-4 text-[#9C7935]" />
              <span>@freestylebrands</span>
            </a>
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-fs-secondary inline-flex items-center gap-2 px-4 py-2 border border-[#EDE8E2] bg-white rounded-full text-xs font-medium text-[#1A2A4A] hover:border-[#C5A15A]"
            >
              <MessageCircle className="w-4 h-4 text-[#9C7935]" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9C7935]">
            Navegação
          </h3>
          <ul className="space-y-2 text-sm text-[#2C2B29]/80">
            <li>
              <button type="button" onClick={() => navigate('catalogo')} className="hover:text-[#1A2A4A] cursor-pointer">
                Todos os Produtos
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('novidades')} className="hover:text-[#1A2A4A] cursor-pointer">
                Novidades
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('mais-vendidos')} className="hover:text-[#1A2A4A] cursor-pointer">
                Mais Vendidos
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('promocoes')} className="hover:text-[#1A2A4A] cursor-pointer">
                Promoções
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('contato')} className="hover:text-[#1A2A4A] cursor-pointer">
                Contato & Lojas
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9C7935]">
            Lojas Físicas
          </h3>
          <div className="space-y-3">
            {settings.locations.map((loc) => (
              <div key={loc.name} className="text-xs text-[#2C2B29]/75 space-y-0.5">
                <p className="font-semibold text-[#1A2A4A] inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#C5A15A]" />
                  <span>{loc.name}</span>
                </p>
                <p>{loc.address}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-[#EDE8E2] bg-[#FBF7F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#2C2B29]/65">
          <p>© {new Date().getFullYear()} {settings.storeName}. Todos os direitos reservados.</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="hover:text-[#1A2A4A] cursor-pointer"
            >
              Painel Administrativo
            </button>
            <button
              type="button"
              onClick={() => navigate('admin-setup')}
              className="hover:text-[#1A2A4A] cursor-pointer"
            >
              Configuração Inicial
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

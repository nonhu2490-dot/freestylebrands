import { Instagram, Mail, MapPin, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppUrl } from '../lib/whatsapp';

export function ContactView() {
  const { settings } = useStore();
  const whatsappLink = buildWhatsAppUrl(
    settings.whatsappNumber,
    'Olá! Gostaria de falar com o atendimento da FREESTYLE BRANDS.'
  );

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-8 py-14 space-y-10">
      <div className="border-b border-[#EDE8E2] pb-6">
        <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#9C7935] mb-1.5">
          Atendimento & Lojas Físicas
        </p>
        <h1 className="font-display text-4xl font-semibold text-[#1A2A4A]">
          Conecte-se com a FREESTYLE BRANDS
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {settings.locations.map((loc) => (
          <div key={loc.name} className="bg-white border border-[#EDE8E2] rounded-2xl p-8 space-y-3">
            <div className="flex items-center gap-2 text-[#1A2A4A]">
              <MapPin className="w-5 h-5 text-[#C5A15A]" />
              <h2 className="font-display text-2xl font-semibold">{loc.name}</h2>
            </div>
            <p className="text-sm text-[#2C2B29]/80">{loc.address}</p>
            <p className="text-xs text-[#9C7935]">{loc.city} · {loc.hours}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <a
          href={whatsappLink}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-fs-primary bg-[#1A2A4A] text-white rounded-full px-7 py-5 flex items-center gap-4 hover:bg-[#C5A15A] hover:text-[#1A2A4A]"
        >
          <MessageCircle className="w-6 h-6 shrink-0" />
          <div>
            <p className="font-semibold text-sm">WhatsApp Oficial</p>
            <p className="text-xs opacity-80">Atendimento direto com consultoras</p>
          </div>
        </a>

        <a
          href={settings.instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-fs-secondary bg-white border border-[#EDE8E2] rounded-full px-7 py-5 flex items-center gap-4 hover:border-[#C5A15A]"
        >
          <Instagram className="w-6 h-6 text-[#9C7935] shrink-0" />
          <div>
            <p className="font-semibold text-sm text-[#1A2A4A]">@freestylebrands</p>
            <p className="text-xs text-[#2C2B29]/70">Novidades e provadores diários</p>
          </div>
        </a>

        <a
          href={`mailto:${settings.contactEmail}`}
          className="btn-fs-secondary bg-white border border-[#EDE8E2] rounded-full px-7 py-5 flex items-center gap-4 hover:border-[#C5A15A]"
        >
          <Mail className="w-6 h-6 text-[#9C7935] shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold text-sm text-[#1A2A4A]">E-mail</p>
            <p className="text-xs text-[#2C2B29]/70 truncate">{settings.contactEmail}</p>
          </div>
        </a>
      </div>
    </section>
  );
}

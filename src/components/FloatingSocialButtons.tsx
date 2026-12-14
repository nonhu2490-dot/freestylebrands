import { motion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppUrl } from '../lib/whatsapp';

export function OfficialInstagramIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none">
      <rect
        x="2.25"
        y="2.25"
        width="19.5"
        height="19.5"
        rx="5.75"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle cx="12" cy="12" r="4.35" stroke="currentColor" strokeWidth="2" />
      <circle cx="17.35" cy="6.65" r="1.25" fill="currentColor" />
    </svg>
  );
}

export function OfficialWhatsAppIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.19-1.18-1.57-1.18-2.99 0-1.42.74-2.12 1.01-2.41.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2.01.89 2.16.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.28 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.7-.17 1.38z" />
    </svg>
  );
}

export function FloatingSocialButtons() {
  const { settings, route } = useStore();
  if (route === 'admin' || route === 'admin-setup') return null;

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    'Olá! Vim pelo site da FREESTYLE BRANDS e gostaria de atendimento.'
  );
  const instagramUrl = settings.instagramUrl || 'https://www.instagram.com/freestylebrands/';

  return (
    <div
      className="fixed bottom-4 sm:bottom-5 right-4 sm:right-5 z-40 flex flex-col items-end gap-3"
      aria-label="Canais oficiais"
    >
      <motion.a
        href={instagramUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Instagram oficial @freestylebrands"
        whileHover={{ y: -2, scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        className="group relative inline-flex items-center gap-2.5"
      >
        <span className="hidden md:inline-flex opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-200 px-3 py-1.5 rounded-full bg-white text-[#1A2A4A] text-[11px] font-semibold shadow-md border border-[#EDE8E2] pointer-events-none whitespace-nowrap">
          Instagram @freestylebrands
        </span>
        <span className="w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full flex items-center justify-center text-white shadow-lg border-2 border-white bg-[radial-gradient(circle_at_30%_107%,#fdf497_0%,#fdf497_5%,#fd5949_45%,#d6249f_60%,#285AEB_90%)]">
          <OfficialInstagramIcon className="w-6 h-6" />
        </span>
      </motion.a>

      <motion.a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp oficial FREESTYLE BRANDS"
        whileHover={{ y: -2, scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        className="group relative inline-flex items-center gap-2.5"
      >
        <span className="hidden md:inline-flex opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-200 px-3 py-1.5 rounded-full bg-white text-[#1A2A4A] text-[11px] font-semibold shadow-md border border-[#EDE8E2] pointer-events-none whitespace-nowrap">
          WhatsApp Atendimento
        </span>
        <span className="relative w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full flex items-center justify-center text-white shadow-lg border-2 border-white bg-[#25D366]">
          <OfficialWhatsAppIcon className="w-6 h-6" />
          <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#C5A15A] border-2 border-white" />
        </span>
      </motion.a>
    </div>
  );
}

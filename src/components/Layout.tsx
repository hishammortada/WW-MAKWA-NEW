import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Settings } from '@/types';
import { Phone, MapPin, MessageCircle } from 'lucide-react';

export function WhatsAppFloat({ number, name }: { number: string; name: string }) {
  const clean = number.replace(/[^0-9+]/g, '');
  const text = encodeURIComponent(`السلام عليكم، أريد الاستفسار عن خدمات ${name}`);
  const href = `https://wa.me/${clean.replace('+', '')}?text=${text}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="تواصل عبر واتساب"
      className="group fixed bottom-6 left-6 z-50 flex items-center gap-3"
    >
      <span className="hidden rounded-full bg-navy-900/90 px-4 py-2 text-sm font-medium text-white shadow-lg backdrop-blur transition-opacity group-hover:block sm:block">
        تواصل معنا
      </span>
      <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] shadow-xl shadow-[#25D366]/30 transition-transform hover:scale-110">
        <span className="absolute inset-0 rounded-full bg-[#25D366] animate-pulse-ring" />
        <MessageCircle className="relative h-7 w-7 text-white" fill="white" />
      </span>
    </a>
  );
}

export function Header({ settings }: { settings: Settings }) {
  return (
    <header className="sticky top-0 z-40 border-b border-navy-700/40 bg-navy-950/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <a href="#top" className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500/15 ring-1 ring-teal-500/30">
            <svg viewBox="0 0 64 64" className="h-7 w-7" fill="none">
              <path d="M14 40c4-10 10-15 18-15s14 5 18 15" stroke="#2ec0b0" strokeWidth="4" strokeLinecap="round" />
              <circle cx="32" cy="20" r="4" fill="#2ec0b0" />
              <path d="M20 44h24" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>
          <div className="leading-tight">
            <div className="text-lg font-extrabold text-white">{settings.business_name_ar}</div>
            <div className="text-xs font-medium text-teal-400">خدمة كي الملابس</div>
          </div>
        </a>

        <nav className="hidden items-center gap-1 md:flex">
          <a href="#services" className="btn-ghost">الأسعار</a>
          <a href="#order" className="btn-ghost">اطلب الآن</a>
          <a href="#reviews" className="btn-ghost">آراء العملاء</a>
          <a href="#contact" className="btn-ghost">تواصل</a>
        </nav>

      </div>
    </header>
  );
}

export function Footer({ settings }: { settings: Settings }) {
  return (
    <footer id="contact" className="border-t border-navy-700/40 bg-navy-950">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="mb-3 text-lg font-bold text-white">{settings.business_name_ar}</div>
            <p className="text-sm text-navy-300">خدمة كي الملابس في السودان — أسعار واضحة وجودة عالية.</p>
          </div>
          <div>
            <div className="mb-3 text-sm font-semibold text-teal-400">تواصل معنا</div>
            <ul className="space-y-2 text-sm text-navy-200">
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-teal-400" />
                <span dir="ltr">{settings.phone_number || settings.whatsapp_number}</span>
              </li>
              {settings.address_ar && (
                <li className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-teal-400" />
                  <span>{settings.address_ar}</span>
                </li>
              )}
            </ul>
          </div>
          <div>
            <div className="mb-3 text-sm font-semibold text-teal-400">روابط</div>
            <ul className="space-y-2 text-sm">
              <li><a href="#services" className="text-navy-200 hover:text-teal-300">قائمة الأسعار</a></li>
              <li><a href="#order" className="text-navy-200 hover:text-teal-300">تقديم طلب</a></li>
              <li><a href="#reviews" className="text-navy-200 hover:text-teal-300">آراء العملاء</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-navy-800 pt-6 text-center text-xs text-navy-400">
          © {new Date().getFullYear()} {settings.business_name_ar} — جميع الحقوق محفوظة.
        </div>
      </div>
    </footer>
  );
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase.from('settings').select('*').maybeSingle();
      if (active) {
        setSettings(data as Settings | null);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return { settings, loading, setSettings };
}

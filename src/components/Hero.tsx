import type { Settings } from '@/types';
import { ChevronDown, Shirt } from 'lucide-react';

export function Hero({ settings }: { settings: Settings }) {
  return (
    <section id="top" className="relative overflow-hidden bg-navy-950">
      {settings.hero_image_visible !== false && (
        <div className="absolute inset-0">
          <img
            src={settings.hero_image_url || 'https://images.unsplash.com/photo-1582735689369-4fe9db08a297?auto=format&fit=crop&w=1600&q=80'}
            alt="كي الملابس"
            className="h-full w-full object-cover opacity-70"
            loading="eager"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-navy-950/35 via-navy-950/45 to-navy-950/80" />
          <div className="absolute inset-0 bg-gradient-to-l from-teal-950/10 to-transparent" />
        </div>
      )}

      <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 md:py-36">
        <div className="max-w-2xl animate-fade-up">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-4 py-1.5 text-sm font-medium text-teal-300">
            <Shirt className="h-4 w-4" />
            خدمة كي الملابس في السودان
          </div>
          <h1 className="text-4xl font-extrabold leading-tight text-white sm:text-5xl md:text-6xl">
            {settings.business_name_ar}
          </h1>
          <p className="mt-5 text-lg font-medium text-white drop-shadow-md sm:text-xl">
            أسعار واضحة لكل قطعة — اختر ملابسك، احسب الإجمالي، وأرسل طلبك عبر واتساب في دقيقة واحدة.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#services" className="btn-primary">
              عرض الأسعار
            </a>
            <a href="#order" className="btn-secondary">
              ابدأ طلبك الآن
            </a>
          </div>
          {settings.price_notice_ar && (
            <p className="mt-6 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              ⚠ {settings.price_notice_ar}
            </p>
          )}
        </div>
      </div>

      <a
        href="#services"
        className="absolute bottom-6 left-1/2 -translate-x-1/2 text-teal-400 transition-transform hover:translate-y-1"
        aria-label="انزل للأسفل"
      >
        <ChevronDown className="h-8 w-8 animate-float" />
      </a>
    </section>
  );
}

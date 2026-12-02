import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Service, Settings } from '@/types';
import { Header, Footer, WhatsAppFloat } from '@/components/Layout';
import { Hero } from '@/components/Hero';
import { ServiceList } from '@/components/ServiceList';
import { OrderForm } from '@/components/OrderForm';
import { Reviews } from '@/components/Reviews';
import { Megaphone, Sparkles } from 'lucide-react';
import { ShieldCheck, Clock, MapPin, Sparkles } from 'lucide-react';

type CartMap = Record<string, number>;

export function StorePage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [cart, setCart] = useState<CartMap>({});

  useEffect(() => {
    (async () => {
      const [{ data: sData }, { data: svcData }, { data: offerData }] = await Promise.all([
        supabase.from('settings').select('*').maybeSingle(),
        supabase.from('services').select('*').eq('is_active', true).order('display_order', { ascending: true }),
        supabase.from('offers').select('*').order('display_order').order('created_at', { ascending: false }),
      ]);
      setSettings(sData as Settings | null);
      setServices((svcData as Service[]) || []);
      setOffers((offerData ?? []).filter((o: any) => o.is_active && (!o.starts_at || new Date(o.starts_at) <= new Date()) && (!o.ends_at || new Date(o.ends_at) > new Date())));
    })();
  }, []);

  const add = (s: Service) => setCart((c) => ({ ...c, [s.id]: 1 }));
  const inc = (s: Service) => setCart((c) => ({ ...c, [s.id]: (c[s.id] ?? 0) + 1 }));
  const dec = (s: Service) =>
    setCart((c) => {
      const v = (c[s.id] ?? 0) - 1;
      const next = { ...c };
      if (v <= 0) delete next[s.id];
      else next[s.id] = v;
      return next;
    });
  const remove = (s: Service) =>
    setCart((c) => {
      const next = { ...c };
      delete next[s.id];
      return next;
    });
  const clear = () => setCart({});

  if (!settings) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-950">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-sand-50">
      <Header settings={settings} />
      <Hero settings={settings} />
      {offers.length > 0 && (
        <section aria-label="العروض الحالية" className="relative overflow-hidden bg-gradient-to-l from-amber-500 via-orange-500 to-rose-600 text-white shadow-lg">
          <div className="absolute -left-12 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
          <div className="relative mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
            <div className="mb-5 flex items-center justify-center gap-2 text-sm font-extrabold text-amber-50"><Megaphone className="h-5 w-5" /> عروض WW MAKWA الحالية <Sparkles className="h-4 w-4" /></div>
            <div className="grid gap-4 md:grid-cols-2">
              {offers.map((offer: any) => (
                <article key={offer.id} className="rounded-2xl border border-white/30 bg-white/15 p-5 text-center shadow-xl backdrop-blur-sm">
                  {offer.image_url && <img src={offer.image_url} alt={offer.title} loading="lazy" className="mb-4 max-h-64 w-full rounded-xl object-cover shadow-lg" />}
                  {offer.discount_label && <div className="mb-3 inline-flex rounded-full bg-white px-4 py-1.5 text-lg font-black text-rose-600 shadow">{offer.discount_label}</div>}
                  <h2 className="text-2xl font-black sm:text-3xl">{offer.title}</h2>
                  {offer.subtitle && <p className="mt-2 text-base font-semibold">{offer.subtitle}</p>}
                  {offer.description && <p className="mx-auto mt-2 max-w-xl text-sm leading-7 text-white/90">{offer.description}</p>}
                  {offer.ends_at && <p className="mt-3 text-xs text-amber-50">العرض ساري حتى {new Date(offer.ends_at).toLocaleDateString("ar-EG")}</p>}
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Features strip */}
      <section className="border-y border-navy-700/30 bg-navy-900">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:grid-cols-2 sm:px-6 md:grid-cols-4">
          {[
            { icon: Clock, title: 'خدمة سريعة', desc: 'كي في الوقت المحدد' },
            { icon: Sparkles, title: 'جودة عالية', desc: 'كي نظيف وأنيق' },
            { icon: MapPin, title: 'توصيل متاح', desc: 'نستلم ونسلم بمنطقتك' },
            { icon: ShieldCheck, title: 'أسعار واضحة', desc: 'بدون رسوم خفية' },
          ].map((f, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 ring-1 ring-teal-500/30">
                <f.icon className="h-5 w-5 text-teal-400" />
              </div>
              <div>
                <div className="text-sm font-bold text-white">{f.title}</div>
                <div className="text-xs text-navy-300">{f.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <ServiceList
        cart={cart}
        onAdd={add}
        onInc={inc}
        onDec={dec}
        orderingEnabled={settings.ordering_enabled}
      />

      <OrderForm
        cart={cart}
        services={services}
        onInc={inc}
        onDec={dec}
        onRemove={remove}
        onClear={clear}
        settings={settings}
      />

      <Reviews />
      <Footer settings={settings} />
      <WhatsAppFloat number={settings.whatsapp_number} name={settings.business_name_ar} />
    </div>
  );
}

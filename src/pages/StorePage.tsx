import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Service, Settings } from '@/types';
import { Header, Footer, WhatsAppFloat } from '@/components/Layout';
import { Hero } from '@/components/Hero';
import { ServiceList } from '@/components/ServiceList';
import { OrderForm } from '@/components/OrderForm';
import { Reviews } from '@/components/Reviews';
import { ShieldCheck, Clock, MapPin, Sparkles } from 'lucide-react';

type CartMap = Record<string, number>;

export function StorePage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [cart, setCart] = useState<CartMap>({});

  useEffect(() => {
    (async () => {
      const [{ data: sData }, { data: svcData }] = await Promise.all([
        supabase.from('settings').select('*').maybeSingle(),
        supabase.from('services').select('*').eq('is_active', true).order('display_order', { ascending: true }),
      ]);
      setSettings(sData as Settings | null);
      setServices((svcData as Service[]) || []);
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

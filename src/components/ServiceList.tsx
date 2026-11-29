import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Service } from '@/types';
import { formatSDG } from '@/lib/format';
import { Minus, Plus, ShoppingCart, Loader2 } from 'lucide-react';

export interface CartItem {
  service: Service;
  quantity: number;
}

export function ServiceList({
  cart,
  onAdd,
  onInc,
  onDec,
  orderingEnabled,
}: {
  cart: Record<string, number>;
  onAdd: (s: Service) => void;
  onInc: (s: Service) => void;
  onDec: (s: Service) => void;
  orderingEnabled: boolean;
}) {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase
        .from('services')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });
      if (active) {
        setServices((data as Service[]) || []);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-teal-400" />
      </div>
    );
  }

  return (
    <section id="services" className="bg-sand-50 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-extrabold text-navy-900 sm:text-4xl">قائمة الأسعار</h2>
          <p className="mt-3 text-navy-600">السعر بالجنيه السوداني للقطعة الواحدة</p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => {
            const qty = cart[s.id] ?? 0;
            return (
              <div
                key={s.id}
                className="group overflow-hidden rounded-2xl bg-white shadow-md ring-1 ring-navy-900/5 transition-all hover:shadow-xl hover:ring-teal-500/30"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-navy-100">
                  {s.image_url ? (
                    <img
                      src={s.image_url}
                      alt={s.name_ar}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-navy-300">
                      <ShoppingCart className="h-12 w-12" />
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/70 to-transparent p-3">
                    <span className="text-lg font-bold text-white">{formatSDG(s.price)}</span>
                  </div>
                </div>

                <div className="p-4">
                  <h3 className="text-lg font-bold text-navy-900">{s.name_ar}</h3>
                  {s.description_ar && (
                    <p className="mt-1 text-sm text-navy-500">{s.description_ar}</p>
                  )}

                  {orderingEnabled ? (
                    <div className="mt-4">
                      {qty === 0 ? (
                        <button
                          onClick={() => onAdd(s)}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-500 py-2.5 font-semibold text-navy-950 transition-colors hover:bg-teal-400"
                        >
                          <Plus className="h-4 w-4" /> أضف للطلب
                        </button>
                      ) : (
                        <div className="flex items-center justify-between rounded-xl border border-navy-200 bg-sand-50 p-1">
                          <button
                            onClick={() => onDec(s)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white transition-colors hover:bg-navy-700"
                            aria-label="إنقاص"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="text-lg font-bold text-navy-900">{qty}</span>
                          <button
                            onClick={() => onInc(s)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500 text-navy-950 transition-colors hover:bg-teal-400"
                            aria-label="زيادة"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-4 rounded-xl bg-navy-100 px-3 py-2.5 text-center text-sm font-medium text-navy-500">
                      الطلب غير متاح حالياً
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

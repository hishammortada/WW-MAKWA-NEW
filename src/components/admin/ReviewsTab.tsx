import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Review } from '@/types';
import { Stars } from '@/components/Stars';
import { formatDateAr } from '@/lib/format';
import { Check, Loader2, Trash2, X } from 'lucide-react';

export function ReviewsTab() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data } = await supabase.from('reviews').select('*').order('created_at', { ascending: false });
    setReviews((data as Review[]) || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function approve(r: Review, approve: boolean) {
    await supabase.from('reviews').update({ is_approved: approve }).eq('id', r.id);
    setReviews((prev) => prev.map((x) => (x.id === r.id ? { ...x, is_approved: approve } : x)));
  }

  async function remove(r: Review) {
    if (!confirm('حذف هذا التقييم نهائياً؟')) return;
    await supabase.from('reviews').delete().eq('id', r.id);
    setReviews((prev) => prev.filter((x) => x.id !== r.id));
  }

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-teal-400" /></div>;
  }

  const pending = reviews.filter((r) => !r.is_approved);
  const approved = reviews.filter((r) => r.is_approved);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="mb-4 text-xl font-bold text-white">بانتظار الموافقة ({pending.length})</h2>
        {pending.length === 0 ? (
          <div className="rounded-xl border border-dashed border-navy-700 px-6 py-8 text-center text-navy-400">لا توجد تقييمات جديدة.</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {pending.map((r) => (
              <div key={r.id} className="card p-4">
                <div className="flex items-center justify-between">
                  <Stars rating={r.rating} />
                  <span className="text-xs text-amber-300">قيد المراجعة</span>
                </div>
                {r.comment && <p className="mt-2 text-sm text-navy-200">{r.comment}</p>}
                <div className="mt-2 text-xs text-navy-500">{r.customer_name} · {formatDateAr(r.created_at)}</div>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => approve(r, true)} className="inline-flex items-center gap-1 rounded-lg bg-teal-500 px-3 py-1.5 text-xs font-semibold text-navy-950 hover:bg-teal-400">
                    <Check className="h-3.5 w-3.5" /> موافقة
                  </button>
                  <button onClick={() => remove(r)} className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/30">
                    <Trash2 className="h-3.5 w-3.5" /> حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-4 text-xl font-bold text-white">تقييمات منشورة ({approved.length})</h2>
        {approved.length === 0 ? (
          <div className="rounded-xl border border-dashed border-navy-700 px-6 py-8 text-center text-navy-400">لا توجد تقييمات منشورة.</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {approved.map((r) => (
              <div key={r.id} className="card p-4">
                <Stars rating={r.rating} />
                {r.comment && <p className="mt-2 text-sm text-navy-200">{r.comment}</p>}
                <div className="mt-2 text-xs text-navy-500">{r.customer_name} · {formatDateAr(r.created_at)}</div>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => approve(r, false)} className="inline-flex items-center gap-1 rounded-lg bg-navy-700 px-3 py-1.5 text-xs font-semibold text-navy-200 hover:bg-navy-600">
                    <X className="h-3.5 w-3.5" /> إلغاء النشر
                  </button>
                  <button onClick={() => remove(r)} className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/30">
                    <Trash2 className="h-3.5 w-3.5" /> حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

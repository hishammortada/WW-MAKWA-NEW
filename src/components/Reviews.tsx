import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Review } from '@/types';
import { Stars } from '@/components/Stars';
import { formatDateAr } from '@/lib/format';
import { Loader2, MessageSquarePlus, Quote } from 'lucide-react';

export function Reviews() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from('reviews')
      .select('*')
      .eq('is_approved', true)
      .order('created_at', { ascending: false });
    setReviews((data as Review[]) || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    const { error } = await supabase.from('reviews').insert({
      customer_name: name.trim(),
      rating,
      comment: comment.trim() || null,
      is_approved: false,
    });
    setSubmitting(false);
    if (error) {
      setMsg('تعذّر إرسال التقييم حالياً. حاول لاحقاً.');
      return;
    }
    setMsg('شكراً لتقييمك! سيظهر بعد موافقة الإدارة.');
    setName('');
    setComment('');
    setRating(5);
    setShowForm(false);
  }

  return (
    <section id="reviews" className="bg-sand-100 py-16 sm:py-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="mb-10 flex items-end justify-between">
          <div>
            <h2 className="text-3xl font-extrabold text-navy-900 sm:text-4xl">آراء العملاء</h2>
            <p className="mt-2 text-navy-600">شاركنا تجربتك مع {''}مكواة WW MAKWA</p>
          </div>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
          >
            <MessageSquarePlus className="h-4 w-4" /> أضف تقييمك
          </button>
        </div>

        {showForm && (
          <form onSubmit={submit} className="mb-8 rounded-2xl bg-white p-5 shadow-md ring-1 ring-navy-900/5 animate-fade-up">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field !text-navy-700" htmlFor="rname">الاسم</label>
                <input
                  id="rname"
                  className="w-full rounded-xl border border-navy-200 bg-sand-50 px-4 py-2.5 text-navy-900 focus:border-teal-500 focus:outline-none"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label-field !text-navy-700">التقييم</label>
                <div className="flex items-center gap-1 pt-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setRating(i + 1)}
                      className="p-1"
                      aria-label={`${i + 1} نجوم`}
                    >
                      <svg width="28" height="28" viewBox="0 0 24 24" fill={i < rating ? '#f5b301' : 'none'} stroke={i < rating ? '#f5b301' : '#cbd5e1'} strokeWidth="2">
                        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                      </svg>
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="label-field !text-navy-700" htmlFor="rcomment">تعليقك</label>
                <textarea
                  id="rcomment"
                  className="min-h-[80px] w-full resize-y rounded-xl border border-navy-200 bg-sand-50 px-4 py-2.5 text-navy-900 focus:border-teal-500 focus:outline-none"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="أخبرنا عن تجربتك"
                />
              </div>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <button type="submit" disabled={submitting} className="btn-primary !py-2.5">
                {submitting ? 'جارٍ الإرسال...' : 'إرسال التقييم'}
              </button>
              {msg && <span className="text-sm text-teal-700">{msg}</span>}
            </div>
          </form>
        )}

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-navy-400" />
          </div>
        ) : reviews.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-navy-300 bg-white/60 px-6 py-12 text-center text-navy-500">
            لا توجد تقييمات منشورة بعد. كن أول من يقيّم!
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r) => (
              <div key={r.id} className="relative rounded-2xl bg-white p-5 shadow-md ring-1 ring-navy-900/5">
                <Quote className="absolute left-4 top-4 h-8 w-8 text-teal-200" />
                <Stars rating={r.rating} />
                {r.comment && <p className="mt-3 text-navy-700">{r.comment}</p>}
                <div className="mt-4 border-t border-navy-100 pt-3">
                  <div className="font-semibold text-navy-900">{r.customer_name}</div>
                  <div className="text-xs text-navy-400">{formatDateAr(r.created_at)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

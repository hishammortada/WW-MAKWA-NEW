import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Service, Settings } from '@/types';
import { formatSDG, generateOrderReference, generateDedupKey, normalizePhone } from '@/lib/format';

function generateUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
import { Minus, Plus, Trash2, Send, Loader2, CheckCircle2, ShoppingBag } from 'lucide-react';

type CartMap = Record<string, number>;

export function OrderForm({
  cart,
  services,
  onInc,
  onDec,
  onRemove,
  onClear,
  settings,
}: {
  cart: CartMap;
  services: Service[];
  onInc: (s: Service) => void;
  onDec: (s: Service) => void;
  onRemove: (s: Service) => void;
  onClear: () => void;
  settings: Settings;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [customerLocation, setCustomerLocation] = useState<string | null>(null);
  const [locationStatus, setLocationStatus] = useState('');
  const [locating, setLocating] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ reference: string; whatsappUrl: string } | null>(null);
  const successCardRef = useRef<HTMLDivElement>(null);

  const items = services
    .filter((s) => (cart[s.id] ?? 0) > 0)
    .map((s) => ({ service: s, quantity: cart[s.id] }));
  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalAmount = items.reduce((sum, i) => sum + i.service.price * i.quantity, 0);

  function captureLocation() {
    if (!navigator.geolocation) {
      setLocationStatus('هذا المتصفح لا يدعم تحديد الموقع.');
      return;
    }
    setLocating(true);
    setLocationStatus('جارٍ تحديد موقعك...');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setCustomerLocation(`https://www.google.com/maps?q=${latitude},${longitude}`);
        setLocationStatus('تم تحديد موقعك بنجاح.');
        setLocating(false);
      },
      (error) => {
        const message = error.code === error.PERMISSION_DENIED
          ? 'لم تسمح بالوصول إلى الموقع. يمكنك السماح من إعدادات المتصفح والمحاولة مجدداً.'
          : error.code === error.POSITION_UNAVAILABLE
            ? 'تعذر تحديد الموقع حالياً. تحقق من تشغيل خدمة الموقع.'
            : 'انتهت مهلة تحديد الموقع. حاول مرة أخرى.';
        setLocationStatus(message);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!settings.ordering_enabled) {
      setError('الطلبات متوقفة مؤقتاً حتى اعتماد الأسعار النهائية.');
      return;
    }

    if (items.length === 0) {
      setError('لم تضف أي قطعة بعد. اختر من قائمة الأسعار أعلاه.');
      return;
    }
    if (!name.trim() || !phone.trim() || !address.trim()) {
      setError('يرجى تعبئة الاسم ورقم الهاتف والعنوان.');
      return;
    }

    // Open a tab synchronously during the user's click so popup blockers allow WhatsApp navigation after the async save.
    const whatsappWindow = window.open('about:blank', '_blank');
    setSubmitting(true);
    const orderId = generateUUID();
    const reference = generateOrderReference();
    const dedupKey = generateDedupKey();

    const { error: insertError } = await supabase
      .from('orders')
      .insert({
        id: orderId,
        reference,
        customer_name: name.trim(),
        customer_phone: normalizePhone(phone),
        customer_address: address.trim(),
        customer_location: customerLocation,
        notes: notes.trim() || null,
        total_amount: totalAmount,
        total_items: totalItems,
        status: 'new',
        dedup_key: dedupKey,
      });

    if (insertError) {
      if (whatsappWindow && !whatsappWindow.closed) whatsappWindow.close();
      setSubmitting(false);
      if (insertError.code === '23505') {
        setError('تم استلام هذا الطلب مسبقاً. لا داعي لإرساله مرة أخرى.');
      } else {
        setError('تعذّر حفظ الطلب. تحقق من الاتصال وحاول مرة أخرى.');
      }
      return;
    }

    const orderItemsPayload = items.map((i) => ({
      order_id: orderId,
      service_id: i.service.id,
      service_name_ar: i.service.name_ar,
      unit_price: i.service.price,
      quantity: i.quantity,
      line_total: i.service.price * i.quantity,
    }));

    const { error: itemsError } = await supabase.from('order_items').insert(orderItemsPayload);

    if (itemsError) {
      if (whatsappWindow && !whatsappWindow.closed) whatsappWindow.close();
      setSubmitting(false);
      setError('تم حفظ الطلب لكن حدث خطأ أثناء حفظ القطع. يرجى المحاولة مرة أخرى.');
      return;
    }

    const cleanNumber = settings.whatsapp_number.replace(/[^0-9]/g, '');
    const lines: string[] = [];
    lines.push(`*طلب جديد من ${settings.business_name_ar}*`);
    lines.push(`رقم الطلب: ${reference}`);
    lines.push('');
    lines.push('القطع المطلوبة:');
    items.forEach((i) => {
      lines.push(`• ${i.service.name_ar} × ${i.quantity} = ${formatSDG(i.service.price * i.quantity)}`);
    });
    lines.push('');
    lines.push(`إجمالي القطع: ${totalItems}`);
    lines.push(`الإجمالي: ${formatSDG(totalAmount)}`);
    lines.push('');
    lines.push(`الاسم: ${name.trim()}`);
    lines.push(`الهاتف: ${normalizePhone(phone)}`);
    lines.push(`العنوان: ${address.trim()}`);
    if (customerLocation) lines.push(`موقع العميل على الخريطة: ${customerLocation}`);
    if (notes.trim()) lines.push(`ملاحظات: ${notes.trim()}`);

    const text = encodeURIComponent(lines.join('\n'));
    const whatsappUrl = `https://wa.me/${cleanNumber}?text=${text}`;

    if (whatsappWindow && !whatsappWindow.closed) {
      whatsappWindow.location.href = whatsappUrl;
    }
    setSubmitting(false);
    setSuccess({ reference, whatsappUrl });

    setName('');
    setPhone('');
    setAddress('');
    setCustomerLocation(null);
    setLocationStatus('');
    setNotes('');
    onClear();
  }
useEffect(() => {
  if (success) {
    successCardRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }
}, [success]);
  if (success) {
    return (
      <section id="order" className="bg-navy-950 py-16 sm:py-20">
        <div className="mx-auto max-w-2xl px-4 text-center sm:px-6">
          <div ref={successCardRef} className="card p-8 animate-fade-up">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-teal-500/15 ring-1 ring-teal-500/40">
              <CheckCircle2 className="h-9 w-9 text-teal-400" />
            </div>
            <h2 className="text-2xl font-bold text-white">تم استلام طلبك!</h2>
            <p className="mt-2 text-navy-300">رقم مرجعي للطلب:</p>
            <p className="mt-1 text-2xl font-extrabold text-teal-400" dir="ltr">{success.reference}</p>
            <p className="mt-4 text-sm text-navy-300">
              اضغط الزر أدناه لإرسال تفاصيل طلبك عبر واتساب وإتمام الطلب.
            </p>
            <a
              href={success.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary mt-6 w-full"
            >
              <Send className="h-5 w-5" /> إرسال عبر واتساب
            </a>
            <button
              onClick={() => setSuccess(null)}
              className="btn-ghost mt-3 text-sm"
            >
              تقديم طلب آخر
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!settings.ordering_enabled) {
    return (
      <section id="order" className="bg-navy-950 py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <div className="card p-8">
            <h2 className="text-2xl font-bold text-white">الطلبات متوقفة مؤقتاً</h2>
            <p className="mt-3 text-navy-300">سيتم فتح استقبال الطلبات بعد اعتماد الأسعار النهائية من المحل.</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="order" className="bg-navy-950 py-16 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="mb-8 text-center">
          <h2 className="text-3xl font-extrabold text-white sm:text-4xl">بيانات الطلب</h2>
          <p className="mt-3 text-navy-300">راجع القطع ثم أدخل بياناتك وأرسل الطلب عبر واتساب</p>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-6 p-5 sm:p-7">
          {/* Cart summary */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">القطع المختارة</h3>
              {items.length > 0 && (
                <button type="button" onClick={onClear} className="text-xs text-rose-400 hover:text-rose-300">
                  إفراغ السلة
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-navy-700 px-4 py-10 text-center text-navy-400">
                <ShoppingBag className="mx-auto mb-2 h-8 w-8" />
                لم تضف أي قطعة بعد.
              </div>
            ) : (
              <div className="space-y-2">
                {items.map(({ service, quantity }) => (
                  <div
                    key={service.id}
                    className="flex items-center gap-3 rounded-xl border border-navy-700/50 bg-navy-900/40 p-3"
                  >
                    <div className="flex-1">
                      <div className="font-semibold text-white">{service.name_ar}</div>
                      <div className="text-xs text-navy-400">{formatSDG(service.price)} / قطعة</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onDec(service)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-700 text-white hover:bg-navy-600"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-8 text-center font-bold text-white">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => onInc(service)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-500 text-navy-950 hover:bg-teal-400"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="w-24 text-left font-bold text-teal-400">
                      {formatSDG(service.price * quantity)}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove(service)}
                      className="text-rose-400 hover:text-rose-300"
                      aria-label="حذف"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}

                <div className="mt-3 flex items-center justify-between rounded-xl bg-teal-500/10 px-4 py-3 ring-1 ring-teal-500/30">
                  <span className="font-semibold text-teal-300">الإجمالي ({totalItems} قطعة)</span>
                  <span className="text-xl font-extrabold text-teal-400">{formatSDG(totalAmount)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Customer info */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field" htmlFor="name">الاسم *</label>
              <input
                id="name"
                className="input-field"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="اسمك الكامل"
                required
              />
            </div>
            <div>
              <label className="label-field" htmlFor="phone">رقم الهاتف *</label>
              <input
                id="phone"
                className="input-field"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="مثال: 0912345678"
                inputMode="tel"
                dir="ltr"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label-field" htmlFor="address">العنوان *</label>
              <input
                id="address"
                className="input-field"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="الحي / الشارع / علامة مميزة"
                required
              />
            </div>
            <div className="sm:col-span-2 rounded-xl border border-navy-700 bg-navy-900/40 p-4">
              <div className="mb-2 font-semibold text-white">موقعك على الخريطة (اختياري)</div>
              <p className="mb-3 text-sm text-navy-300">اضغط لتحديد موقع استلام الملابس بدقة، وسيصل الرابط إلينا مع طلبك.</p>
              <button type="button" onClick={captureLocation} disabled={locating} className="btn-secondary">
                {locating ? 'جارٍ تحديد الموقع...' : customerLocation ? 'إعادة تحديد موقعي' : 'تحديد موقعي على الخريطة'}
              </button>
              {locationStatus && <p className="mt-2 text-sm text-teal-300" role="status">{locationStatus}</p>}
              {customerLocation && <a className="mt-2 block text-sm text-teal-400 underline" href={customerLocation} target="_blank" rel="noreferrer">عرض موقعي المحدد على الخريطة</a>}
            </div>
            <div className="sm:col-span-2">
              <label className="label-field" htmlFor="notes">ملاحظات (اختياري)</label>
              <textarea
                id="notes"
                className="input-field min-h-[80px] resize-y"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أي تفاصيل إضافية عن الطلب"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {error}
            </div>
          )}

          <button type="submit" disabled={submitting || items.length === 0} className="btn-primary w-full text-lg">
            {submitting ? (
              <><Loader2 className="h-5 w-5 animate-spin" /> جارٍ الحفظ...</>
            ) : (
              <><Send className="h-5 w-5" /> تأكيد الطلب وإرسال عبر واتساب</>
            )}
          </button>
          <p className="text-center text-xs text-navy-400">
            بالضغط على تأكيد الطلب يتم حفظ طلبك برقم مرجعي ويفتح واتساب لإرسال التفاصيل.
          </p>
        </form>
      </div>
    </section>
  );
}

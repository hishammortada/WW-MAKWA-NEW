import { supabase } from '@/lib/supabase';
import type { Order, OrderStatus } from '@/types';
import { ORDER_STATUSES } from '@/types';
import { formatDateAr, formatSDG, normalizePhone } from '@/lib/format';
import { useEffect, useState } from 'react';
import { ChevronDown, Eye, Loader2, Printer, Search } from 'lucide-react';

type OrderWithPieces = Order & { piece_tracking?: { id: string; piece_number: number; stage: string; location: string | null; barcode_active: boolean }[] };

const PIECE_STAGE_LABELS: Record<string, string> = { received: 'تم الاستلام', sorting: 'قيد الفرز', ironing: 'قيد الكي', quality_check: 'مراجعة الجودة', packaging: 'التغليف', out_for_delivery: 'جاهزة للتسليم', delivered: 'تم التسليم' };

export function OrdersTab({ canUpdate = true }: { canUpdate?: boolean }) {
  const [orders, setOrders] = useState<OrderWithPieces[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from('orders')
      .select('*, order_items(*), piece_tracking(id,piece_number,stage,location,barcode_active)')
      .order('created_at', { ascending: false });
    setOrders((data as OrderWithPieces[]) || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function changeStatus(orderId: string, status: OrderStatus) {
    setUpdating(orderId);
    setUpdateError(null);
    const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
    if (error) {
      setUpdateError(`تعذر حفظ حالة الطلب: ${error.message}`);
      setUpdating(null);
      return;
    }
    await load();
    setUpdating(null);
  }

  async function printReceipt(order: Order) {
    const win = window.open('', '_blank', 'width=420,height=640');
    if (!win) return;
    const items = order.order_items ?? [];
    const rows = items
      .map(
        (i) =>
          `<tr><td style="padding:4px 0">${i.service_name_ar}</td><td style="text-align:center">${i.quantity}</td><td style="text-align:left">${i.unit_price}</td><td style="text-align:left">${i.line_total}</td></tr>`
      )
      .join('');
    win.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>إيصال ${order.reference}</title>
    <style>
      *{font-family:'Cairo','Tajawal',sans-serif}
      body{padding:24px;color:#0f1b2e}
      h1{font-size:20px;margin:0}
      h2{font-size:16px;margin:4px 0 16px;color:#0f8278}
      table{width:100%;border-collapse:collapse;font-size:13px;margin-top:12px}
      th{border-bottom:2px solid #0f1b2e;padding:6px 0;text-align:right;font-size:12px}
      td{border-bottom:1px dashed #ccc}
      .total{margin-top:16px;padding:10px;background:#eef2f7;border-radius:8px;display:flex;justify-content:space-between;font-weight:bold;font-size:16px}
      .info{margin-top:16px;font-size:13px;line-height:1.8}
      .ref{font-size:18px;font-weight:bold;color:#0f8278}
      .foot{margin-top:28px;text-align:center;font-size:11px;color:#888}
    </style></head><body>
    <h1>مكواة WW MAKWA</h1>
    <h2>إيصال طلب</h2>
    <div class="ref">${order.reference}</div>
    <div style="font-size:12px;color:#666">${formatDateAr(order.created_at)}</div>
    <table><thead><tr><th>الصنف</th><th style="text-align:center">الكمية</th><th style="text-align:left">السعر</th><th style="text-align:left">الإجمالي</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="total"><span>الإجمالي (${order.total_items} قطعة)</span><span>${formatSDG(order.total_amount)}</span></div>
    <div class="info">
      <div><b>الاسم:</b> ${order.customer_name}</div>
      <div><b>الهاتف:</b> <span dir="ltr">${order.customer_phone}</span></div>
      <div><b>العنوان:</b> ${order.customer_address}</div>
      ${order.customer_location ? `<div><b>موقع الخريطة:</b> <a href="${order.customer_location}" target="_blank">فتح الموقع</a></div>` : ''}
      ${order.notes ? `<div><b>ملاحظات:</b> ${order.notes}</div>` : ''}
      <div><b>الحالة:</b> ${ORDER_STATUSES.find((s) => s.value === order.status)?.label_ar}</div>
    </div>
    <div class="foot">شكراً لثقتكم بـ WW MAKWA · ${order.reference}</div>
    <script>window.onload=function(){window.print()}</script>
    </body></html>`);
    win.document.close();
  }

  const filtered = orders.filter((o) => {
    if (filter !== 'all' && o.status !== filter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        o.reference.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.includes(q)
      );
    }
    return true;
  });

  return (
    <div>
      {updateError && <div role="alert" className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{updateError}</div>}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
          <input
            className="input-field !pr-9"
            placeholder="بحث برقم الطلب أو الاسم أو الهاتف"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-field !w-auto"
          value={filter}
          onChange={(e) => setFilter(e.target.value as OrderStatus | 'all')}
        >
          <option value="all">كل الحالات</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>{s.label_ar}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-teal-400" /></div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-navy-700 px-6 py-12 text-center text-navy-400">لا توجد طلبات.</div>
      ) : (
        <div className="space-y-3">
          {filtered.map((o) => {
            const isOpen = expanded === o.id;
            const statusMeta = ORDER_STATUSES.find((s) => s.value === o.status);
            return (
              <div key={o.id} className="card overflow-hidden">
                <button
                  onClick={() => setExpanded(isOpen ? null : o.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-right"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white" dir="ltr">{o.reference}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-xs ${statusMeta?.color}`}>{statusMeta?.label_ar}</span>
                    </div>
                    <div className="mt-1 text-sm text-navy-300">
                      {o.customer_name} · {o.total_items} قطعة · {formatSDG(o.total_amount)}
                    </div>
                    <div className="text-xs text-navy-500">{formatDateAr(o.created_at)}</div>
                  </div>
                  <ChevronDown className={`h-5 w-5 text-navy-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>

                {isOpen && (
                  <div className="border-t border-navy-700/40 px-4 py-4">
                    <div className="grid gap-3 text-sm sm:grid-cols-2">
                      <div>
                        <div className="text-navy-400">الاسم</div>
                        <div className="text-white">{o.customer_name}</div>
                      </div>
                      <div>
                        <div className="text-navy-400">الهاتف</div>
                        <a href={`https://wa.me/${o.customer_phone.replace(/[^0-9]/g, '')}`} target="_blank" rel="noreferrer" className="text-teal-400 hover:underline" dir="ltr">{o.customer_phone}</a>
                      </div>
                      <div className="sm:col-span-2">
                        <div className="text-navy-400">العنوان</div>
                        <div className="text-white">{o.customer_address}</div>
                        {o.customer_location && <a href={o.customer_location} target="_blank" rel="noreferrer" className="mt-1 inline-block text-teal-400 underline">فتح موقع العميل على الخريطة</a>}
                      </div>
                      {o.notes && (
                        <div className="sm:col-span-2">
                          <div className="text-navy-400">ملاحظات</div>
                          <div className="text-white">{o.notes}</div>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-navy-400">
                            <th className="py-1 text-right font-medium">الصنف</th>
                            <th className="py-1 text-center font-medium">الكمية</th>
                            <th className="py-1 text-left font-medium">السعر</th>
                            <th className="py-1 text-left font-medium">الإجمالي</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(o.order_items ?? []).map((i) => (
                            <tr key={i.id} className="border-t border-navy-800 text-white">
                              <td className="py-1.5">{i.service_name_ar}</td>
                              <td className="py-1.5 text-center">{i.quantity}</td>
                              <td className="py-1.5 text-left">{formatSDG(i.unit_price)}</td>
                              <td className="py-1.5 text-left">{formatSDG(i.line_total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-5 rounded-xl border border-teal-500/20 bg-teal-500/5 p-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-semibold text-white">تتبع قطع هذا الطلب</h3>
                        <span className="text-xs text-teal-300">{o.piece_tracking?.filter(p => ['out_for_delivery','delivered'].includes(p.stage)).length || 0} من {o.piece_tracking?.length || 0} جاهزة أو مسلّمة</span>
                      </div>
                      {!o.piece_tracking?.length ? <p className="text-xs text-navy-400">لا توجد سجلات تتبع لهذا الطلب حتى الآن.</p> : <div className="grid gap-2 sm:grid-cols-2">
                        {[...o.piece_tracking].sort((a,b)=>a.piece_number-b.piece_number).map(piece=><div key={piece.id} className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-navy-900/70 px-3 py-2 text-xs">
                          <span className="text-navy-200">القطعة #{piece.piece_number}</span>
                          <span className="text-teal-300">{PIECE_STAGE_LABELS[piece.stage] || piece.stage}</span>
                          <span className="truncate text-navy-400">{piece.location || 'الموقع غير محدد'}</span>
                        </div>)}
                      </div>}
                      <p className="mt-2 text-[11px] text-navy-400">تتحدث هذه القائمة تلقائياً عند تغيير حالة الطلب أو تحديث مراحل القطع من شاشة الباركود.</p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <select
                        className="input-field !w-auto !py-2"
                        value={o.status}
                        disabled={!canUpdate || updating === o.id}
                        onChange={(e) => changeStatus(o.id, e.target.value as OrderStatus)}
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>{s.label_ar}</option>
                        ))}
                      </select>
                      <button onClick={() => printReceipt(o)} className="btn-secondary !py-2 text-sm">
                        <Printer className="h-4 w-4" /> طباعة الإيصال
                      </button>
                      <a
                        href={`https://wa.me/${normalizePhone(o.customer_phone).replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-ghost text-sm"
                      >
                        <Eye className="h-4 w-4" /> مراسلة العميل
                      </a>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

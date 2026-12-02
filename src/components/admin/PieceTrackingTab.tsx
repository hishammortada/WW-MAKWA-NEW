import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Loader2, Search, Printer, ScanLine } from 'lucide-react';

const STAGES = [
  ['received', 'تم الاستلام'],
  ['sorting', 'قيد الفرز'],
  ['ironing', 'قيد الكي'],
  ['quality_check', 'مراجعة الجودة'],
  ['packaging', 'التغليف'],
  ['out_for_delivery', 'جاهزة للتسليم'],
  ['delivered', 'تم التسليم'],
] as const;

const CODE39: Record<string, string> = {
  '0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn',
  '4':'nnnwwnnnw','5':'wnnwwnnnn','6':'nnwwwnnnn','7':'nnnwnnwnw',
  '8':'wnnwnnwnn','9':'nnwwnnwnn','A':'wnnnnwnnw','B':'nnwnnwnnw',
  'C':'wnwnnwnnn','D':'nnnnwwnnw','E':'wnnnwwnnn','F':'nnwnwwnnn',
  '*':'nwnnwnwnn'
};

function Barcode({ value }: { value: string }) {
  const bars = useMemo(() => {
    const chars = `*${value.toUpperCase()}*`;
    let x = 10;
    const rects: {x:number;width:number}[] = [];
    for (const char of chars) {
      const pattern = CODE39[char];
      if (!pattern) continue;
      [...pattern].forEach((unit, index) => {
        const width = unit === 'w' ? 3 : 1;
        if (index % 2 === 0) rects.push({x, width});
        x += width;
      });
      x += 1;
    }
    return {rects, width:x+10};
  }, [value]);
  return <svg role="img" aria-label={`باركود ${value}`} viewBox={`0 0 ${bars.width} 54`} className="h-14 max-w-full bg-white p-1">
    {bars.rects.map((r,i)=><rect key={i} x={r.x} y="2" width={r.width} height="38" fill="#111827"/>)}
    <text x={bars.width/2} y="50" textAnchor="middle" fontSize="7" fill="#111827">{value}</text>
  </svg>;
}

type Piece = {
  id:string; order_id:string; order_item_id:string; barcode_token:string; piece_number:number;
  stage:string; location:string|null; barcode_active:boolean; delivered_at:string|null;
  barcode_expires_at:string|null; created_at:string;
  orders?:{reference:string;customer_name:string}|null;
  piece_tracking_events?:{scanned_at:string;stage:string;location:string|null;note:string|null}[];
  order_items?:{service_name_ar:string}|null;
};

export function PieceTrackingTab({ canUpdate = true }: { canUpdate?: boolean }) {
  const [pieces,setPieces] = useState<Piece[]>([]);
  const [loading,setLoading] = useState(true);
  const [search,setSearch] = useState('');
  const [stage,setStage] = useState<Record<string,string>>({});
  const [location,setLocation] = useState<Record<string,string>>({});
  const [busy,setBusy] = useState<string|null>(null);
  const [message,setMessage] = useState<string|null>(null);

  async function load() {
    setLoading(true);
    const {data,error} = await supabase.from('piece_tracking')
      .select('*, orders(reference,customer_name), order_items(service_name_ar), piece_tracking_events(scanned_at,stage,location,note)')
      .order('created_at',{ascending:false});
    if(error) setMessage(`تعذر تحميل سجل القطع: ${error.message}`);
    setPieces((data as unknown as Piece[]) || []);
    setLoading(false);
  }
  useEffect(()=>{ void load(); },[]);

  async function updatePiece(piece:Piece) {
    setBusy(piece.id); setMessage(null);
    const nextStage = stage[piece.id] || piece.stage;
    const orderPieces = pieces.filter(p => p.order_id === piece.order_id);
    if (nextStage === 'delivered' && orderPieces.some(p => p.id !== piece.id && !['out_for_delivery','delivered'].includes(p.stage))) {
      setMessage('لا يمكن تسليم القطعة قبل أن تصبح جميع قطع الطلب جاهزة للتسليم.');
      return;
    }
    const nextLocation = location[piece.id] ?? piece.location ?? '';
    const {error} = await supabase.rpc('scan_piece_barcode',{
      p_barcode_token:piece.barcode_token,p_stage:nextStage,
      p_location:nextLocation || null,p_note:null
    });
    if(error) setMessage(`تعذر تحديث القطعة: ${error.message}`);
    else { setMessage('تم تسجيل حركة القطعة وحفظها في السجل التاريخي.'); await load(); }
    setBusy(null);
  }

  function printLabel(piece:Piece) {
    const w=window.open('','_blank','width=420,height=300');
    if(!w) return;
    const code = `*${piece.barcode_token}*`;
    let x=10; let rects='';
    for(const c of code){
      for(const [i,u] of [...(CODE39[c]||'')].entries()){
        const width=u==='w'?3:1;
        if(i%2===0) rects+=`<rect x="${x}" y="2" width="${width}" height="42" fill="#111"/>`;
        x+=width;
      }
      x+=1;
    }
    w.document.write(`<!doctype html><html dir="rtl"><meta charset="utf-8"><title>ملصق القطعة</title><body style="font-family:Arial;text-align:center;padding:18px"><b>MKWA · ${piece.orders?.reference||''}</b><p>${piece.order_items?.service_name_ar||'قطعة'} - القطعة ${piece.piece_number}</p><svg viewBox="0 0 ${x+10} 50" style="width:100%;height:70px">${rects}</svg><p style="font-size:12px;direction:ltr">${piece.barcode_token}</p><script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  }

  // Keep every customer's pieces together under one order reference.
  const filtered=pieces.filter(p=>{
    const q=search.trim().toLowerCase();
    return !q || p.barcode_token.toLowerCase().includes(q) ||
      (p.orders?.reference||'').toLowerCase().includes(q) ||
      (p.orders?.customer_name||'').toLowerCase().includes(q);
  }).sort((a,b)=>(a.order_id||'').localeCompare(b.order_id||'') || a.piece_number-b.piece_number);
  return <div>
    <div className="mb-4 flex flex-wrap gap-3">
      <div className="relative min-w-[220px] flex-1"><Search className="absolute right-3 top-3 h-4 w-4 text-navy-400"/>
        <input className="input-field !pr-9" placeholder="بحث برقم الطلب أو العميل أو الباركود" value={search} onChange={e=>setSearch(e.target.value)}/>
      </div>
      <button className="btn-secondary" onClick={()=>void load()}><ScanLine className="h-4 w-4"/> تحديث القائمة</button>
    </div>
    {message&&<div role="status" className="mb-4 rounded-lg border border-teal-500/30 bg-teal-500/10 p-3 text-sm text-teal-200">{message}</div>}
    {loading?<div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin text-teal-400"/></div>:
      <div className="space-y-3">{filtered.map((piece,index)=><div key={piece.id} className="card flex flex-col gap-3 p-4 md:flex-row md:items-center">
        {index===0 || filtered[index-1].order_id!==piece.order_id ? <div className="w-full rounded-lg border border-teal-500/30 bg-teal-500/5 p-3 md:basis-full">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><div className="font-bold text-white">الطلب {piece.orders?.reference||'—'} · {piece.orders?.customer_name||'عميل'}</div>
              <div className="text-xs text-navy-300">مجموعة واحدة لجميع قطع هذا الطلب · {filtered.filter(p=>p.order_id===piece.order_id).length} قطعة</div></div>
            <div className="text-sm text-teal-300">{filtered.filter(p=>p.order_id===piece.order_id && ['out_for_delivery','delivered'].includes(p.stage)).length} جاهزة من أصل {filtered.filter(p=>p.order_id===piece.order_id).length}</div>
          </div>
        </div> : null}
        <div className="min-w-0 flex-1">
          <div className="font-bold text-white">{piece.orders?.reference||'طلب'} · {piece.order_items?.service_name_ar||'قطعة'} #{piece.piece_number}</div>
          <div className="text-sm text-navy-300">{piece.orders?.customer_name||''} · {STAGES.find(s=>s[0]===piece.stage)?.[1]||piece.stage}</div>
          <div className="mt-2">{piece.barcode_active?<Barcode value={piece.barcode_token}/>:<span className="text-xs text-rose-300">الباركود متوقف - السجل محفوظ</span>}</div>
          <div className="mt-1 break-all text-xs text-navy-500" dir="ltr">{piece.barcode_token}</div>
          {piece.delivered_at&&<div className="mt-1 text-xs text-navy-400">التسليم: {new Date(piece.delivered_at).toLocaleString('ar')} · انتهاء الصلاحية: {piece.barcode_expires_at?new Date(piece.barcode_expires_at).toLocaleString('ar'):''}</div>}
          <details className="mt-2 text-xs text-navy-300"><summary className="cursor-pointer">السجل التاريخي ({piece.piece_tracking_events?.length||0})</summary><div className="mt-2 space-y-1">{(piece.piece_tracking_events||[]).sort((a,b)=>new Date(b.scanned_at).getTime()-new Date(a.scanned_at).getTime()).map((event,index)=><div key={index} className="border-r border-navy-700 pr-2">{STAGES.find(s=>s[0]===event.stage)?.[1]||event.stage} · {new Date(event.scanned_at).toLocaleString('ar')} {event.location?`· ${event.location}`:''} {event.note?`· ${event.note}`:''}</div>)}</div></details>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input className="input-field !w-36 !py-2" placeholder="الموقع / الرف" value={location[piece.id]??piece.location??''} onChange={e=>setLocation(v=>({...v,[piece.id]:e.target.value}))}/>
          <select className="input-field !w-auto !py-2" disabled={!canUpdate||!piece.barcode_active} value={stage[piece.id]||piece.stage} onChange={e=>setStage(v=>({...v,[piece.id]:e.target.value}))}>
            {STAGES.map(s=><option key={s[0]} value={s[0]}>{s[1]}</option>)}
          </select>
          <button className="btn-primary !py-2" disabled={!canUpdate||!piece.barcode_active||busy===piece.id} onClick={()=>void updatePiece(piece)}>{busy===piece.id?'جارٍ الحفظ...':'تسجيل الحركة'}</button>
          <button className="btn-secondary !py-2" disabled={!piece.barcode_active} onClick={()=>printLabel(piece)}><Printer className="h-4 w-4"/> طباعة</button>
        </div>
      </div>)}</div>}
  </div>;
}

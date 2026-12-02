export type OrderStatus = 'new' | 'received' | 'in_progress' | 'ready' | 'delivered' | 'cancelled';

export const ORDER_STATUSES: { value: OrderStatus; label_ar: string; color: string }[] = [
  { value: 'new', label_ar: 'جديد', color: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
  { value: 'received', label_ar: 'تم الاستلام', color: 'bg-violet-500/20 text-violet-300 border-violet-500/40' },
  { value: 'in_progress', label_ar: 'قيد الكي', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  { value: 'ready', label_ar: 'جاهز', color: 'bg-teal-500/20 text-teal-300 border-teal-500/40' },
  { value: 'delivered', label_ar: 'تم التسليم', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  { value: 'cancelled', label_ar: 'ملغي', color: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
];

export interface Service {
  id: string;
  name_ar: string;
  name_en: string | null;
  description_ar: string | null;
  price: number;
  image_url: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  service_id: string | null;
  service_name_ar: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  created_at: string;
}

export interface Order {
  id: string;
  reference: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  customer_location: string | null;
  notes: string | null;
  total_amount: number;
  total_items: number;
  status: OrderStatus;
  dedup_key: string | null;
  created_at: string;
  updated_at: string;
  order_items?: OrderItem[];
}

export interface Review {
  id: string;
  customer_name: string;
  rating: number;
  comment: string | null;
  is_approved: boolean;
  created_at: string;
}

export interface Settings {
  id: string;
  whatsapp_number: string;
  business_name_ar: string;
  business_name_en: string;
  ordering_enabled: boolean;
  price_notice_ar: string;
  hero_image_url: string | null;
  hero_image_visible: boolean;
  phone_number: string | null;
  address_ar: string | null;
  updated_at: string;
}

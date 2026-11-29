/*
# Seed initial services and settings for WW MAKWA

1. Inserts a single settings row (ordering disabled by default until owner confirms prices).
2. Seeds a starter catalog of clothing items with illustrative SDG prices.
3. Prices are illustrative and will be updated by the owner from the admin dashboard.
*/

INSERT INTO settings (id, whatsapp_number, business_name_ar, business_name_en, ordering_enabled, price_notice_ar, hero_image_url, phone_number, address_ar)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  '+249916933621',
  'مكواة WW MAKWA',
  'WW MAKWA',
  false,
  'الأسعار توضيحية للعرض فقط وستحدّث من قبل المحل قبل التشغيل الفعلي.',
  'https://images.unsplash.com/photo-1582735689369-4fe9db08a297?auto=format&fit=crop&w=1600&q=80',
  '+249916933621',
  'الخرطوم، السودان'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO services (name_ar, name_en, description_ar, price, image_url, is_active, display_order)
VALUES
  ('قميص', 'Shirt', 'كي القميص', 500, 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=600&q=80', true, 1),
  ('بنطلون', 'Trousers', 'كي البنطلون', 500, 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=600&q=80', true, 2),
  ('جلباب / ثوب', 'Thobe / Jalabiya', 'كي الجلباب أو الثوب', 800, 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=600&q=80', true, 3),
  ('بدلة كاملة (جزمة + بنطلون)', 'Full Suit', 'كي البدلة كاملة', 1500, 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=600&q=80', true, 4),
  ('بدلة رياضية', 'Tracksuit', 'كي البدلة الرياضية', 1000, 'https://images.unsplash.com/photo-1556906781-9a412961c28c?auto=format&fit=crop&w=600&q=80', true, 5),
  ('فستان', 'Dress', 'كي الفستان', 700, 'https://images.unsplash.com/photo-1539008835657-9e171e5764c7?auto=format&fit=crop&w=600&q=80', true, 6),
  ('بلوزة / قميص نسائي', 'Blouse', 'كي البلوزة أو القميص النسائي', 500, 'https://images.unsplash.com/photo-1564257577154-75bd19e26395?auto=format&fit=crop&w=600&q=80', true, 7),
  ('تنورة', 'Skirt', 'كي التنورة', 600, 'https://images.unsplash.com/photo-1583496661160-fb5886a13d44?auto=format&fit=crop&w=600&q=80', true, 8),
  ('كوفية / شال', 'Scarf / Shawl', 'كي الكوفية أو الشال', 300, 'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?auto=format&fit=crop&w=600&q=80', true, 9),
  (' curtain ستارة', 'Curtains', 'كي الستائر (للمتر)', 400, 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=600&q=80', true, 10),
  ('طقم أطفال', 'Children''s set', 'كي طقم الأطفال', 400, 'https://images.unsplash.com/photo-1519278409-1f56fdda7fe5?auto=format&fit=crop&w=600&q=80', true, 11),
  ('مخدة / غطاء وسادة', 'Pillowcase', 'كي غطاء الوسادة', 200, 'https://images.unsplash.com/photo-1631779277361-2d06e9c0d6e5?auto=format&fit=crop&w=600&q=80', true, 12)
ON CONFLICT DO NOTHING;

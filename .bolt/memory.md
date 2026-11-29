# Project memory

## Product intent & audience

- **WW MAKWA | مكواة**: Arabic ironing/laundry service business with a customer-facing website and an admin dashboard.
- Audience is Arabic-speaking customers booking services; admins manage services, prices, and orders.
- Admin dashboard is the primary management surface; customer site displays services/images dynamically from the database.

## Brand personality & voice

- Arabic-first, RTL throughout. UI labels and messages in Arabic (e.g. "اضغط لاختيار صورة من جهازك", "استبدال", "حذف", "الخدمات والأسعار").
- Production-quality, polished, not cookie-cutter (per global `.bolt/prompt` design expectations).

## Visual design & UX direction

- Existing design, RTL layout, services, prices, and all features must be preserved when extending — never rebuild or remove.
- Admin dashboard organized by tabs; current tabs include "الخدمات والأسعار" (services & prices) and orders.
- Upload UX: large tappable upload area replacing the plain URL field, live preview with overlaid replace/delete actions, URL field retained as a fallback ("استخدام رابط صورة بدلاً من الرفع").
- Fully responsive for mobile (camera/gallery access) and desktop file pickers.
- Inline Arabic success/error messaging after actions.
- Icons via `lucide-react`; styling via Tailwind; modules imported via `@/` alias (per `.bolt/prompt`).

## Decisions, constraints & rationale

- Backend: **Supabase** for database + Storage. New bucket `service-images` created via migration with policies: public read; signed-in admins only for upload/replace/delete.
- Image processing before upload: resize max 1200px, convert to optimized WebP at 85% quality — small files without visible quality loss.
- Accepted formats: JPG, JPEG, PNG, WEBP; max 5MB enforced in UI and at the bucket level.
- Uploaded image URL is saved to the service record in the database, so it renders automatically on the customer site and survives refresh/restart.
- Deleting a service also removes its uploaded image from storage to prevent orphaned files.
- URL field remains as an alternative entry method alongside upload.
- Feature scope applies to all products/services.
- Build is verified passing after changes.

## Open questions & assumptions

- Assumes Supabase auth is already configured so "signed-in admin" policies resolve correctly.
- Assumes a single `service-images` bucket covers all product/service imagery; if distinct product types are added later, bucket/policy scope may need revisiting.
- No explicit image-alt-text or accessibility labeling requirements provided yet.
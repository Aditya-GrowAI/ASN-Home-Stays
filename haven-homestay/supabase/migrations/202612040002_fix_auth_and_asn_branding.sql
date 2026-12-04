-- ============================================================
-- ASN HOME STAY: AUTH FIX & BRANDING MIGRATION
-- Safe & rerunnable: does not delete existing bookings or users.
-- Run this in Supabase Dashboard -> SQL Editor.
-- ============================================================

-- 1. Fix public.rooms RLS policy so anonymous visitors don't hit
--    "42501: permission denied for function is_admin"
drop policy if exists "Anyone can view active rooms or admin views all" on public.rooms;
drop policy if exists "Anon can view active rooms" on public.rooms;
drop policy if exists "Authenticated can view active rooms or admin views all" on public.rooms;

create policy "Anon can view active rooms"
  on public.rooms for select to anon
  using (is_active = true);

create policy "Authenticated can view active rooms or admin views all"
  on public.rooms for select to authenticated
  using (is_active = true or (select private.is_admin()));

-- 2. Backfill public.profiles for any auth.users created before the trigger existed
insert into public.profiles (id, email, full_name, phone, role)
select
  u.id,
  coalesce(u.email, ''),
  nullif(btrim(coalesce(u.raw_user_meta_data->>'full_name', '')), ''),
  nullif(btrim(coalesce(u.raw_user_meta_data->>'phone', '')), ''),
  case when coalesce(u.raw_app_meta_data->>'role', '') = 'admin' then 'admin' else 'customer' end
from auth.users u
on conflict (id) do update
set email = excluded.email;

-- 3. Confirm existing unconfirmed users (if email confirmation blocked local sign-in)
update auth.users
set email_confirmed_at = coalesce(email_confirmed_at, now())
where email_confirmed_at is null;

-- 4. Ensure the admin account is confirmed and has admin role in both auth.users and public.profiles
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb,
    email_confirmed_at = coalesce(email_confirmed_at, now())
where lower(email) = lower('adityasairamsakamuri@gmail.com');

update public.profiles
set role = 'admin'
where lower(email) = lower('adityasairamsakamuri@gmail.com');

-- 5. Update branding & real supplied gallery images in site_settings & rooms
update public.site_settings
set property_name = 'ASN Home Stay',
    upi_payee_name = case when upi_payee_name in ('', 'Haven House') then 'ASN Home Stay' else upi_payee_name end,
    contact_email = case when contact_email = 'stay@havenhouse.example' then 'stay@asnhomestay.example' else contact_email end,
    property_image_url = '/images/property.jpg',
    gallery_images = '[
      {"src": "/images/property.jpg", "alt": "ASN Home Stay exterior facade", "caption": "Exterior Facade & Gated Entrance", "span": "md:col-span-2 md:row-span-2"},
      {"src": "/images/ASNHall.jpeg", "alt": "Spacious living hall with plush sofas and balcony access", "caption": "Living Hall & Lounge", "span": "md:col-span-2"},
      {"src": "/images/ASNBed.jpeg", "alt": "Air-conditioned master bedroom with wooden double bed", "caption": "Master AC Bedroom", "span": ""},
      {"src": "/images/ASNBed1.jpeg", "alt": "Bright second AC bedroom with curved ceiling", "caption": "Guest AC Bedroom", "span": ""},
      {"src": "/images/ASNKitchen.jpeg", "alt": "Open kitchen with gas stove, cookware and refrigerator", "caption": "Kitchen & Refrigerator", "span": "md:col-span-2"}
    ]'::jsonb
where id = 1;

update public.rooms
set description = 'All AC bedrooms, spacious living hall, stocked kitchen, balcony and rooftop pergola.'
where id = 'full'
  and description = 'All bedrooms, living area, kitchen and rooftop pergola.';


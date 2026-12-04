-- ============================================================
-- HAVEN HOUSE: SUPABASE SCHEMA, RLS, STORAGE & SERVER-SIDE RPCs
-- Rerunnable migration: existing policies are safely replaced.
-- ============================================================

-- 1. Private schema for internal authorization helpers
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- 2. Profiles table (customers and admins)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_email_idx on public.profiles (email);

-- 3. Rooms / homestay units
create table if not exists public.rooms (
  id text primary key,
  name text not null,
  description text not null,
  price_per_night numeric(12,2) not null check (price_per_night > 0),
  max_guests integer not null check (max_guests > 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Admin-blocked / unavailable dates
create table if not exists public.blocked_dates (
  id bigint generated always as identity primary key,
  room_id text not null references public.rooms(id) on delete cascade,
  blocked_date date not null,
  reason text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint blocked_dates_room_date_unique unique (room_id, blocked_date)
);

create index if not exists blocked_dates_room_date_idx on public.blocked_dates (room_id, blocked_date);
create index if not exists blocked_dates_created_by_idx on public.blocked_dates (created_by);

-- 5. Singleton site settings table
create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  property_name text not null default 'Haven House',
  property_location text not null default 'Secunderabad, Telangana',
  property_tagline text not null default 'A place to unwind, reconnect, and experience comfort.',
  property_description text not null default 'Three floors of warm timber tones, stone and glass, with a shaded balcony, rooftop pergola and covered parking.',
  property_image_url text not null default '/images/property.jpg',
  contact_phone text not null default '+91 00000 00000',
  contact_email text not null default 'stay@havenhouse.example',
  upi_id text not null default '',
  upi_payee_name text not null default 'Haven House',
  qr_code_path text,
  qr_code_url text,
  advance_payment_type text not null default 'percentage' check (advance_payment_type in ('percentage', 'fixed')),
  advance_payment_value numeric(12,2) not null default 30 check (advance_payment_value >= 0),
  cleaning_fee numeric(12,2) not null default 800 check (cleaning_fee >= 0),
  service_fee_rate numeric(5,4) not null default 0.05 check (service_fee_rate >= 0 and service_fee_rate <= 1),
  gst_rate numeric(5,4) not null default 0.12 check (gst_rate >= 0 and gst_rate <= 1),
  payment_instructions text not null default 'Scan the UPI QR code to pay the required advance amount. Enter your UPI transaction/UTR reference and upload a screenshot of the completed payment. Your booking will be confirmed once verified by our host.',
  booking_instructions text not null default 'Check-in from 1:00 PM · Check-out by 11:00 AM. Valid government ID required on arrival.',
  gallery_images jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

-- 6. Bookings table
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_ref text not null unique,
  user_id uuid not null references auth.users(id) on delete restrict,
  room_id text not null references public.rooms(id) on delete restrict,
  customer_name text not null,
  customer_email text not null,
  customer_phone text,
  special_requests text,
  check_in date not null,
  check_out date not null,
  nights integer not null check (nights > 0),
  guests integer not null check (guests > 0),
  nightly_rate numeric(12,2) not null check (nightly_rate >= 0),
  base_amount numeric(12,2) not null check (base_amount >= 0),
  cleaning_fee numeric(12,2) not null check (cleaning_fee >= 0),
  service_fee numeric(12,2) not null check (service_fee >= 0),
  gst_amount numeric(12,2) not null check (gst_amount >= 0),
  total_amount numeric(12,2) not null check (total_amount >= 0),
  advance_required numeric(12,2) not null check (advance_required >= 0),
  amount_paid numeric(12,2) not null default 0 check (amount_paid >= 0),
  balance_due numeric(12,2) not null check (balance_due >= 0),
  status text not null default 'pending_payment' check (
    status in ('pending_payment', 'payment_verification_pending', 'confirmed', 'rejected', 'cancelled', 'completed')
  ),
  admin_notes text,
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_dates_check check (check_out > check_in)
);

create index if not exists bookings_user_id_idx on public.bookings (user_id);
create index if not exists bookings_room_id_idx on public.bookings (room_id);
create index if not exists bookings_status_idx on public.bookings (status);
create index if not exists bookings_dates_idx on public.bookings (check_in, check_out);
create index if not exists bookings_created_at_idx on public.bookings (created_at desc);

-- 7. Payments table
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete restrict,
  payment_type text not null default 'advance' check (payment_type in ('advance', 'balance', 'full')),
  amount numeric(12,2) not null check (amount > 0),
  upi_transaction_ref text not null,
  screenshot_path text not null,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payments_booking_id_idx on public.payments (booking_id);
create index if not exists payments_user_id_idx on public.payments (user_id);
create index if not exists payments_status_idx on public.payments (verification_status);
create index if not exists payments_verified_by_idx on public.payments (verified_by);
create index if not exists payments_submitted_at_idx on public.payments (submitted_at desc);

-- Prevent duplicate pending payments, duplicate approved advances, or UTR reuse
create unique index if not exists payments_one_pending_per_booking_idx
  on public.payments (booking_id)
  where verification_status = 'pending';

create unique index if not exists payments_one_approved_advance_idx
  on public.payments (booking_id, payment_type)
  where verification_status = 'approved' and payment_type in ('advance', 'full');

create unique index if not exists payments_unique_active_utr_idx
  on public.payments (lower(btrim(upi_transaction_ref)))
  where verification_status in ('pending', 'approved') and upi_transaction_ref <> '';

-- 8. Audit logs & admin notifications
create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  entity_type text not null check (entity_type in ('booking', 'payment', 'site_settings', 'room', 'blocked_dates')),
  entity_id text not null,
  action text not null,
  old_status text,
  new_status text,
  actor_id uuid references auth.users(id) on delete set null,
  actor_role text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index if not exists audit_logs_actor_idx on public.audit_logs (actor_id);
create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);

create table if not exists public.admin_notifications (
  id bigint generated always as identity primary key,
  booking_id uuid references public.bookings(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete cascade,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists admin_notifications_unread_idx on public.admin_notifications (is_read, created_at desc);
create index if not exists admin_notifications_booking_idx on public.admin_notifications (booking_id);
create index if not exists admin_notifications_payment_idx on public.admin_notifications (payment_id);

-- 9. Helper functions & triggers
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists rooms_set_updated_at on public.rooms;
create trigger rooms_set_updated_at before update on public.rooms
  for each row execute function public.set_updated_at();

drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();

drop trigger if exists bookings_set_updated_at on public.bookings;
create trigger bookings_set_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();

drop trigger if exists payments_set_updated_at on public.payments;
create trigger payments_set_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- Prevent non-privileged users from escalating their own role
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    if current_user not in ('postgres', 'service_role', 'supabase_admin') then
      raise exception 'Permission denied: cannot modify profile role';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role before update on public.profiles
  for each row execute function public.protect_profile_role();

-- Auto-create profile when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  v_role := case
    when coalesce(new.raw_app_meta_data->>'role', '') = 'admin' then 'admin'
    else 'customer'
  end;

  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(btrim(coalesce(new.raw_user_meta_data->>'full_name', '')), ''),
    nullif(btrim(coalesce(new.raw_user_meta_data->>'phone', '')), ''),
    v_role
  )
  on conflict (id) do update
  set email = excluded.email,
      full_name = coalesce(excluded.full_name, public.profiles.full_name),
      phone = coalesce(excluded.phone, public.profiles.phone);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 10. Row Level Security & Least-Privilege Grants
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.site_settings enable row level security;
alter table public.bookings enable row level security;
alter table public.payments enable row level security;
alter table public.audit_logs enable row level security;
alter table public.admin_notifications enable row level security;

revoke all on all tables in schema public from anon, authenticated;

grant select on public.rooms, public.site_settings to anon, authenticated;
grant insert, update, delete on public.rooms to authenticated;
grant update on public.site_settings to authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, delete on public.blocked_dates to authenticated;
grant select on public.bookings, public.payments, public.audit_logs to authenticated;
grant select, update on public.admin_notifications to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Remove existing policies before recreating them.
-- This makes policy creation safe on repeated migration runs.

-- profiles
drop policy if exists "Users can view own profile or admin views all" on public.profiles;
drop policy if exists "Users can insert own customer profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;

create policy "Users can view own profile or admin views all"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id or (select private.is_admin()));

create policy "Users can insert own customer profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id and role = 'customer');

create policy "Users can update own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id or (select private.is_admin()))
  with check ((select auth.uid()) = id or (select private.is_admin()));

-- rooms
drop policy if exists "Anyone can view active rooms or admin views all" on public.rooms;
drop policy if exists "Admins can insert rooms" on public.rooms;
drop policy if exists "Admins can update rooms" on public.rooms;
drop policy if exists "Admins can delete rooms" on public.rooms;

create policy "Anyone can view active rooms or admin views all"
  on public.rooms for select to anon, authenticated
  using (is_active = true or (select private.is_admin()));

create policy "Admins can insert rooms"
  on public.rooms for insert to authenticated
  with check ((select private.is_admin()));

create policy "Admins can update rooms"
  on public.rooms for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Admins can delete rooms"
  on public.rooms for delete to authenticated
  using ((select private.is_admin()));

-- blocked_dates
drop policy if exists "Admins view blocked dates" on public.blocked_dates;
drop policy if exists "Admins insert blocked dates" on public.blocked_dates;
drop policy if exists "Admins delete blocked dates" on public.blocked_dates;

create policy "Admins view blocked dates"
  on public.blocked_dates for select to authenticated
  using ((select private.is_admin()));

create policy "Admins insert blocked dates"
  on public.blocked_dates for insert to authenticated
  with check ((select private.is_admin()));

create policy "Admins delete blocked dates"
  on public.blocked_dates for delete to authenticated
  using ((select private.is_admin()));

-- site_settings
drop policy if exists "Anyone can read site settings" on public.site_settings;
drop policy if exists "Admins can update site settings" on public.site_settings;

create policy "Anyone can read site settings"
  on public.site_settings for select to anon, authenticated
  using (true);

create policy "Admins can update site settings"
  on public.site_settings for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- bookings & payments (direct writes disabled; handled exclusively via RPCs)
drop policy if exists "Customers view own bookings and admins view all" on public.bookings;
drop policy if exists "Customers view own payments and admins view all" on public.payments;

create policy "Customers view own bookings and admins view all"
  on public.bookings for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

create policy "Customers view own payments and admins view all"
  on public.payments for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

-- audit_logs & admin_notifications
drop policy if exists "Admins can view audit logs" on public.audit_logs;
drop policy if exists "Admins can view notifications" on public.admin_notifications;
drop policy if exists "Admins can update notifications" on public.admin_notifications;

create policy "Admins can view audit logs"
  on public.audit_logs for select to authenticated
  using ((select private.is_admin()));

create policy "Admins can view notifications"
  on public.admin_notifications for select to authenticated
  using ((select private.is_admin()));

create policy "Admins can update notifications"
  on public.admin_notifications for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- 11. Storage Buckets & Policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('payment-qr', 'payment-qr', true, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('payment-screenshots', 'payment-screenshots', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']),
  ('site-assets', 'site-assets', true, 8388608, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Remove existing storage policies before recreating them.

-- payment-qr storage policies (admin upload/replace/remove)
drop policy if exists "Admin select payment-qr" on storage.objects;
drop policy if exists "Admin insert payment-qr" on storage.objects;
drop policy if exists "Admin update payment-qr" on storage.objects;
drop policy if exists "Admin delete payment-qr" on storage.objects;

create policy "Admin select payment-qr"
  on storage.objects for select to authenticated
  using (bucket_id = 'payment-qr' and (select private.is_admin()));

create policy "Admin insert payment-qr"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-qr' and (select private.is_admin()));

create policy "Admin update payment-qr"
  on storage.objects for update to authenticated
  using (bucket_id = 'payment-qr' and (select private.is_admin()))
  with check (bucket_id = 'payment-qr' and (select private.is_admin()));

create policy "Admin delete payment-qr"
  on storage.objects for delete to authenticated
  using (bucket_id = 'payment-qr' and (select private.is_admin()));

-- site-assets storage policies (admin upload/replace/remove)
drop policy if exists "Admin select site-assets" on storage.objects;
drop policy if exists "Admin insert site-assets" on storage.objects;
drop policy if exists "Admin update site-assets" on storage.objects;
drop policy if exists "Admin delete site-assets" on storage.objects;

create policy "Admin select site-assets"
  on storage.objects for select to authenticated
  using (bucket_id = 'site-assets' and (select private.is_admin()));

create policy "Admin insert site-assets"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'site-assets' and (select private.is_admin()));

create policy "Admin update site-assets"
  on storage.objects for update to authenticated
  using (bucket_id = 'site-assets' and (select private.is_admin()))
  with check (bucket_id = 'site-assets' and (select private.is_admin()));

create policy "Admin delete site-assets"
  on storage.objects for delete to authenticated
  using (bucket_id = 'site-assets' and (select private.is_admin()));

-- payment-screenshots storage policies
-- PRIVATE bucket: customer folder scoped by auth.uid(),
-- admin can read/delete.
drop policy if exists "Customers upload own payment screenshots" on storage.objects;
drop policy if exists "Customers view own and admins view all payment screenshots" on storage.objects;
drop policy if exists "Admins delete payment screenshots" on storage.objects;

create policy "Customers upload own payment screenshots"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-screenshots'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Customers view own and admins view all payment screenshots"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-screenshots'
    and (
      (storage.foldername(name))[1] = (select auth.uid()::text)
      or (select private.is_admin())
    )
  );

create policy "Admins delete payment screenshots"
  on storage.objects for delete to authenticated
  using (bucket_id = 'payment-screenshots' and (select private.is_admin()));

-- 12. Server-Side Business Logic RPCs

-- Return unavailable dates without exposing any customer PII
create or replace function public.get_unavailable_dates(p_room_id text default null)
returns table (unavailable_date date)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct d::date as unavailable_date
  from (
    select bd.blocked_date as d
    from public.blocked_dates bd
    where p_room_id is null or bd.room_id = p_room_id
    union all
    select gs::date as d
    from public.bookings b
    cross join lateral generate_series(b.check_in, b.check_out - 1, interval '1 day') as gs
    where b.status in ('payment_verification_pending', 'confirmed')
      and (p_room_id is null or b.room_id = p_room_id)
  ) t
  order by unavailable_date;
$$;

revoke all on function public.get_unavailable_dates(text) from public;
grant execute on function public.get_unavailable_dates(text) to anon, authenticated;

-- Create booking with authoritative server-side pricing & overlap validation
create or replace function public.create_booking(
  p_room_id text,
  p_check_in date,
  p_check_out date,
  p_guests integer,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text default null,
  p_special_requests text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms%rowtype;
  v_settings public.site_settings%rowtype;
  v_nights integer;
  v_base numeric(12,2);
  v_cleaning numeric(12,2);
  v_service numeric(12,2);
  v_gst numeric(12,2);
  v_total numeric(12,2);
  v_advance numeric(12,2);
  v_ref text;
  v_booking public.bookings%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required to create a booking';
  end if;

  if p_check_in is null or p_check_out is null or p_check_out <= p_check_in then
    raise exception 'Check-out date must be after check-in date';
  end if;

  if p_check_in < current_date then
    raise exception 'Check-in date cannot be in the past';
  end if;

  if length(btrim(coalesce(p_customer_name, ''))) < 2 then
    raise exception 'Please provide your full name';
  end if;

  if length(btrim(coalesce(p_customer_email, ''))) < 5 then
    raise exception 'Please provide a valid email address';
  end if;

  select * into v_room from public.rooms where id = p_room_id and is_active = true;
  if not found then
    raise exception 'Selected stay option is not available';
  end if;

  if p_guests < 1 or p_guests > v_room.max_guests then
    raise exception 'Guest count must be between 1 and %', v_room.max_guests;
  end if;

  -- Lock room row to prevent concurrent double-booking race conditions
  perform 1 from public.rooms where id = p_room_id for update;

  if exists (
    select 1 from public.blocked_dates
    where room_id = p_room_id
      and blocked_date >= p_check_in
      and blocked_date < p_check_out
  ) then
    raise exception 'Selected dates include blocked/unavailable dates';
  end if;

  if exists (
    select 1 from public.bookings
    where room_id = p_room_id
      and status in ('payment_verification_pending', 'confirmed')
      and daterange(check_in, check_out, '[)') && daterange(p_check_in, p_check_out, '[)')
  ) then
    raise exception 'Selected dates overlap with an existing reservation';
  end if;

  select * into v_settings from public.site_settings where id = 1;

  v_nights := p_check_out - p_check_in;
  v_base := round(v_nights * v_room.price_per_night, 2);
  v_cleaning := round(coalesce(v_settings.cleaning_fee, 0), 2);
  v_service := round(v_base * coalesce(v_settings.service_fee_rate, 0.05), 2);
  v_gst := round((v_base + v_cleaning + v_service) * coalesce(v_settings.gst_rate, 0.12), 2);
  v_total := round(v_base + v_cleaning + v_service + v_gst, 2);

  if coalesce(v_settings.advance_payment_type, 'percentage') = 'fixed' then
    v_advance := least(v_total, greatest(0, round(coalesce(v_settings.advance_payment_value, 0), 2)));
  else
    v_advance := least(v_total, greatest(0, round(v_total * (coalesce(v_settings.advance_payment_value, 30) / 100.0), 2)));
  end if;

  v_ref := 'HH-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.bookings (
    booking_ref, user_id, room_id, customer_name, customer_email, customer_phone, special_requests,
    check_in, check_out, nights, guests, nightly_rate, base_amount, cleaning_fee,
    service_fee, gst_amount, total_amount, advance_required, amount_paid, balance_due, status
  ) values (
    v_ref, v_uid, p_room_id, btrim(p_customer_name), btrim(p_customer_email),
    nullif(btrim(coalesce(p_customer_phone, '')), ''),
    nullif(btrim(coalesce(p_special_requests, '')), ''),
    p_check_in, p_check_out, v_nights, p_guests, v_room.price_per_night,
    v_base, v_cleaning, v_service, v_gst, v_total, v_advance, 0, v_total, 'pending_payment'
  ) returning * into v_booking;

  insert into public.audit_logs (entity_type, entity_id, action, old_status, new_status, actor_id, actor_role, metadata)
  values (
    'booking', v_booking.id::text, 'booking_created', null, 'pending_payment', v_uid, 'customer',
    jsonb_build_object('booking_ref', v_booking.booking_ref, 'total_amount', v_total, 'advance_required', v_advance)
  );

  return v_booking;
end;
$$;

revoke all on function public.create_booking(text, date, date, integer, text, text, text, text) from public, anon;
grant execute on function public.create_booking(text, date, date, integer, text, text, text, text) to authenticated;

-- Customer submits UPI payment screenshot proof
-- Moves booking to payment_verification_pending
create or replace function public.submit_payment_proof(
  p_booking_id uuid,
  p_upi_ref text,
  p_screenshot_path text
)
returns public.payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_booking public.bookings%rowtype;
  v_payment public.payments%rowtype;
  v_clean_ref text := btrim(coalesce(p_upi_ref, ''));
  v_old_status text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if length(v_clean_ref) < 4 then
    raise exception 'Please enter a valid UPI transaction / UTR reference';
  end if;

  if coalesce(p_screenshot_path, '') = '' or position(v_uid::text || '/' in p_screenshot_path) <> 1 then
    raise exception 'Invalid payment screenshot path';
  end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found or v_booking.user_id <> v_uid then
    raise exception 'Booking not found';
  end if;

  if v_booking.status not in ('pending_payment', 'rejected') then
    raise exception 'Payment cannot be submitted for a booking in status: %', v_booking.status;
  end if;

  if exists (
    select 1 from public.bookings
    where room_id = v_booking.room_id
      and id <> v_booking.id
      and status in ('payment_verification_pending', 'confirmed')
      and daterange(check_in, check_out, '[)') && daterange(v_booking.check_in, v_booking.check_out, '[)')
  ) then
    raise exception 'Sorry, those dates were reserved by another guest before your payment was submitted';
  end if;

  v_old_status := v_booking.status;

  insert into public.payments (
    booking_id, user_id, payment_type, amount, upi_transaction_ref, screenshot_path, verification_status
  ) values (
    v_booking.id, v_uid,
    case when v_booking.advance_required >= v_booking.total_amount then 'full' else 'advance' end,
    v_booking.advance_required,
    v_clean_ref,
    p_screenshot_path,
    'pending'
  ) returning * into v_payment;

  update public.bookings
  set status = 'payment_verification_pending'
  where id = v_booking.id;

  insert into public.admin_notifications (booking_id, payment_id, title, message)
  values (
    v_booking.id,
    v_payment.id,
    'Payment verification pending: ' || v_booking.booking_ref,
    v_booking.customer_name || ' submitted ₹' || round(v_payment.amount)::text || ' advance proof (UTR: ' || v_clean_ref || ').'
  );

  insert into public.audit_logs (entity_type, entity_id, action, old_status, new_status, actor_id, actor_role, metadata)
  values (
    'payment', v_payment.id::text, 'payment_submitted', v_old_status, 'payment_verification_pending', v_uid, 'customer',
    jsonb_build_object('booking_id', v_booking.id, 'booking_ref', v_booking.booking_ref, 'amount', v_payment.amount, 'upi_ref', v_clean_ref)
  );

  return v_payment;
end;
$$;

revoke all on function public.submit_payment_proof(uuid, text, text) from public, anon;
grant execute on function public.submit_payment_proof(uuid, text, text) to authenticated;

-- Customer cancels their own unpaid / rejected booking
create or replace function public.cancel_my_booking(p_booking_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_booking public.bookings%rowtype;
  v_old_status text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found or v_booking.user_id <> v_uid then
    raise exception 'Booking not found';
  end if;

  if v_booking.status not in ('pending_payment', 'rejected') then
    raise exception 'Only pending or rejected bookings can be cancelled online. Please contact the host.';
  end if;

  v_old_status := v_booking.status;

  update public.bookings
  set status = 'cancelled', cancelled_at = now()
  where id = v_booking.id
  returning * into v_booking;

  insert into public.audit_logs (entity_type, entity_id, action, old_status, new_status, actor_id, actor_role, metadata)
  values ('booking', v_booking.id::text, 'booking_cancelled_by_customer', v_old_status, 'cancelled', v_uid, 'customer',
    jsonb_build_object('booking_ref', v_booking.booking_ref));

  return v_booking;
end;
$$;

revoke all on function public.cancel_my_booking(uuid) from public, anon;
grant execute on function public.cancel_my_booking(uuid) to authenticated;

-- Admin verifies (approves or rejects) a pending payment submission
create or replace function public.admin_verify_payment(
  p_payment_id uuid,
  p_decision text,
  p_notes text default null
)
returns public.payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_payment public.payments%rowtype;
  v_booking public.bookings%rowtype;
  v_paid numeric(12,2);
  v_old_booking_status text;
begin
  if v_uid is null or not (select private.is_admin()) then
    raise exception 'Unauthorized: admin access required';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected';
  end if;

  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'Payment record not found';
  end if;

  if v_payment.verification_status <> 'pending' then
    raise exception 'This payment has already been %', v_payment.verification_status;
  end if;

  select * into v_booking from public.bookings where id = v_payment.booking_id for update;
  v_old_booking_status := v_booking.status;

  if p_decision = 'approved' then
    if exists (
      select 1 from public.bookings
      where room_id = v_booking.room_id
        and id <> v_booking.id
        and status = 'confirmed'
        and daterange(check_in, check_out, '[)') && daterange(v_booking.check_in, v_booking.check_out, '[)')
    ) then
      raise exception 'Cannot approve: dates conflict with another confirmed booking';
    end if;

    update public.payments
    set verification_status = 'approved',
        verified_by = v_uid,
        verified_at = now(),
        rejection_reason = null
    where id = v_payment.id
    returning * into v_payment;

    select coalesce(sum(amount), 0) into v_paid
    from public.payments
    where booking_id = v_booking.id and verification_status = 'approved';

    update public.bookings
    set amount_paid = v_paid,
        balance_due = greatest(0, total_amount - v_paid),
        status = 'confirmed',
        confirmed_at = coalesce(confirmed_at, now()),
        admin_notes = coalesce(nullif(btrim(coalesce(p_notes, '')), ''), admin_notes)
    where id = v_booking.id;

    insert into public.audit_logs (entity_type, entity_id, action, old_status, new_status, actor_id, actor_role, metadata)
    values
      ('payment', v_payment.id::text, 'payment_approved', 'pending', 'approved', v_uid, 'admin',
        jsonb_build_object('booking_id', v_booking.id, 'booking_ref', v_booking.booking_ref, 'amount', v_payment.amount)),
      ('booking', v_booking.id::text, 'booking_confirmed', v_old_booking_status, 'confirmed', v_uid, 'admin',
        jsonb_build_object('booking_ref', v_booking.booking_ref, 'notes', p_notes));
  else
    update public.payments
    set verification_status = 'rejected',
        verified_by = v_uid,
        verified_at = now(),
        rejection_reason = coalesce(nullif(btrim(coalesce(p_notes, '')), ''), 'Payment could not be verified against bank/UPI statement')
    where id = v_payment.id
    returning * into v_payment;

    update public.bookings
    set status = 'rejected',
        admin_notes = v_payment.rejection_reason
    where id = v_booking.id;

    insert into public.audit_logs (entity_type, entity_id, action, old_status, new_status, actor_id, actor_role, metadata)
    values
      ('payment', v_payment.id::text, 'payment_rejected', 'pending', 'rejected', v_uid, 'admin',
        jsonb_build_object('booking_id', v_booking.id, 'booking_ref', v_booking.booking_ref, 'reason', v_payment.rejection_reason)),
      ('booking', v_booking.id::text, 'booking_payment_rejected', v_old_booking_status, 'rejected', v_uid, 'admin',
        jsonb_build_object('booking_ref', v_booking.booking_ref, 'reason', v_payment.rejection_reason));
  end if;

  update public.admin_notifications
  set is_read = true
  where payment_id = v_payment.id or booking_id = v_booking.id;

  return v_payment;
end;
$$;

revoke all on function public.admin_verify_payment(uuid, text, text) from public, anon;
grant execute on function public.admin_verify_payment(uuid, text, text) to authenticated;

-- Admin booking management
-- (confirm, cancel, complete, or record verified balance payment)
create or replace function public.admin_update_booking(
  p_booking_id uuid,
  p_status text,
  p_admin_notes text default null,
  p_record_balance_payment boolean default false,
  p_balance_ref text default 'CASH/UPI-BALANCE'
)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_booking public.bookings%rowtype;
  v_old_status text;
  v_paid numeric(12,2);
begin
  if v_uid is null or not (select private.is_admin()) then
    raise exception 'Unauthorized: admin access required';
  end if;

  if p_status not in ('pending_payment', 'payment_verification_pending', 'confirmed', 'rejected', 'cancelled', 'completed') then
    raise exception 'Invalid booking status';
  end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking not found';
  end if;

  v_old_status := v_booking.status;

  if p_record_balance_payment and v_booking.balance_due > 0 then
    insert into public.payments (
      booking_id, user_id, payment_type, amount, upi_transaction_ref, screenshot_path, verification_status, verified_by, verified_at
    ) values (
      v_booking.id, v_booking.user_id, 'balance', v_booking.balance_due,
      coalesce(nullif(btrim(p_balance_ref), ''), 'BALANCE-' || v_booking.booking_ref),
      'admin-recorded', 'approved', v_uid, now()
    );
  end if;

  select coalesce(sum(amount), 0) into v_paid
  from public.payments
  where booking_id = v_booking.id and verification_status = 'approved';

  update public.bookings
  set status = p_status,
      amount_paid = v_paid,
      balance_due = greatest(0, total_amount - v_paid),
      admin_notes = coalesce(nullif(btrim(coalesce(p_admin_notes, '')), ''), admin_notes),
      confirmed_at = case when p_status = 'confirmed' then coalesce(confirmed_at, now()) else confirmed_at end,
      cancelled_at = case when p_status = 'cancelled' then coalesce(cancelled_at, now()) else cancelled_at end
  where id = v_booking.id
  returning * into v_booking;

  insert into public.audit_logs (entity_type, entity_id, action, old_status, new_status, actor_id, actor_role, metadata)
  values (
    'booking', v_booking.id::text, 'admin_updated_booking', v_old_status, p_status, v_uid, 'admin',
    jsonb_build_object('booking_ref', v_booking.booking_ref, 'notes', p_admin_notes, 'balance_recorded', p_record_balance_payment)
  );

  return v_booking;
end;
$$;

revoke all on function public.admin_update_booking(uuid, text, text, boolean, text) from public, anon;
grant execute on function public.admin_update_booking(uuid, text, text, boolean, text) to authenticated;

-- Seed initial room & site_settings
insert into public.rooms (id, name, description, price_per_night, max_guests, is_active, sort_order)
values (
  'full',
  'Entire House',
  'All bedrooms, living area, kitchen and rooftop pergola.',
  4500,
  6,
  true,
  1
)
on conflict (id) do nothing;

insert into public.site_settings (id, gallery_images)
values (
  1,
  '[
    {"src": "/images/property.jpg", "size": "100%", "pos": "50% 50%", "alt": "Full facade at midday", "span": "md:col-span-2 md:row-span-2"},
    {"src": "/images/property.jpg", "size": "260%", "pos": "30% 30%", "alt": "Terracotta cladding with carved jaali panel", "span": ""},
    {"src": "/images/property.jpg", "size": "260%", "pos": "80% 100%", "alt": "Entrance gate and steps", "span": ""},
    {"src": "/images/property.jpg", "size": "280%", "pos": "70% 45%", "alt": "Glass-railed balcony", "span": "md:row-span-2"},
    {"src": "/images/property.jpg", "size": "300%", "pos": "65% 0%", "alt": "Rooftop pergola", "span": ""},
    {"src": "/images/property.jpg", "size": "240%", "pos": "10% 85%", "alt": "Stone-clad base wall", "span": "md:col-span-2"}
  ]'::jsonb
)
on conflict (id) do nothing;

-- Assign admin role to the specified account
update public.profiles
set role = 'admin'
where email = 'adityasairamsakamuri@gmail.com';

-- ============================================================
-- END OF HAVEN HOUSE MIGRATION
-- ============================================================

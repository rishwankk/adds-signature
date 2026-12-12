-- ADSS Signature Food Studio - Juice Shop POS Schema
-- Run this in your Supabase SQL Editor

create extension if not exists "pgcrypto";

-- 1. Categories
create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- 2. Products
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Fresh Juices',
  price numeric(10, 2) not null check (price >= 0),
  image_url text,
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Orders
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  subtotal numeric(10, 2) not null,
  discount numeric(10, 2) not null default 0,
  gst_rate numeric(5, 2) not null default 0,
  gst_amount numeric(10, 2) not null default 0,
  total numeric(10, 2) not null,
  payment_method text not null default 'Cash',
  status text not null default 'completed',
  created_at timestamptz not null default now()
);

-- 4. Order Items
create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  product_name text not null,
  quantity int not null check (quantity > 0),
  unit_price numeric(10, 2) not null,
  line_total numeric(10, 2) not null
);

-- 5. Shop Settings
create table if not exists shop_settings (
  id int primary key default 1,
  shop_name text not null default 'ADSS Signature Food Studio',
  tagline text not null default 'Fresh Juices & Food Studio',
  show_tagline boolean not null default false,
  phone text not null default '',
  address text not null default '',
  receipt_footer text not null default 'Thank you for visiting ADSS Signature Food Studio!',
  printer_width text not null default '58mm',
  gst_enabled boolean not null default false,
  gst_rate numeric(5, 2) not null default 5,
  gst_number text not null default '',
  pos_password text not null default 'password',
  updated_at timestamptz not null default now()
);

-- Safe column upgrades if tables already exist from an earlier setup
alter table orders add column if not exists gst_rate numeric(5, 2) not null default 0;
alter table orders add column if not exists gst_amount numeric(10, 2) not null default 0;
alter table shop_settings add column if not exists show_tagline boolean not null default false;
alter table shop_settings add column if not exists gst_enabled boolean not null default false;
alter table shop_settings add column if not exists gst_rate numeric(5, 2) not null default 5;
alter table shop_settings add column if not exists gst_number text not null default '';
alter table shop_settings add column if not exists pos_password text not null default 'password';

-- Seed default categories
insert into categories (name, sort_order) values
  ('Fresh Juices', 1),
  ('Milkshakes', 2),
  ('Smoothies', 3),
  ('Mojitos & Coolers', 4),
  ('Snacks & Bites', 5)
on conflict (name) do nothing;

-- Seed default shop settings row
insert into shop_settings (id, shop_name, tagline, receipt_footer, printer_width)
values (1, 'ADSS Signature Food Studio', 'Fresh Juices & Food Studio', 'Thank you! Visit Again!', '58mm')
on conflict (id) do nothing;

-- Seed sample juice shop products (only if products table is empty)
insert into products (name, category, price, is_available)
select v.name, v.category, v.price, v.is_available
from (
  values
    ('Fresh Watermelon Juice', 'Fresh Juices', 60, true),
    ('Sweet Lime (Mosambi) Juice', 'Fresh Juices', 70, true),
    ('Fresh Pomegranate Juice', 'Fresh Juices', 110, true),
    ('Mango Thick Shake', 'Milkshakes', 110, true),
    ('Oreo Crunch Shake', 'Milkshakes', 120, true),
    ('Avocado Honey Smoothie', 'Smoothies', 140, true),
    ('Virgin Mint Mojito', 'Mojitos & Coolers', 80, true),
    ('Blue Lagoon Cooler', 'Mojitos & Coolers', 85, true),
    ('Veg Club Sandwich', 'Snacks & Bites', 95, true)
) as v(name, category, price, is_available)
where not exists (select 1 from products);

-- Enable Row Level Security with permissive policies for POS terminal use
-- (Tighten these if you add Supabase Auth later)
alter table categories enable row level security;
alter table products enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table shop_settings enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table categories, products, orders, order_items, shop_settings to anon, authenticated;

drop policy if exists "Allow all on categories" on categories;
drop policy if exists "Allow all on products" on products;
drop policy if exists "Allow all on orders" on orders;
drop policy if exists "Allow all on order_items" on order_items;
drop policy if exists "Allow all on shop_settings" on shop_settings;

create policy "Allow all on categories" on categories for all using (true) with check (true);
create policy "Allow all on products" on products for all using (true) with check (true);
create policy "Allow all on orders" on orders for all using (true) with check (true);
create policy "Allow all on order_items" on order_items for all using (true) with check (true);
create policy "Allow all on shop_settings" on shop_settings for all using (true) with check (true);

-- Cardápio Pedacinho do Céu: schema do banco (Neon Postgres)
-- Idempotente: pode rodar mais de uma vez.

create table if not exists sections (
  id          serial primary key,
  slug        text not null unique,
  title       text not null,
  subtitle    text,
  sort_order  int  not null default 0,
  visible     boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists menu_groups (
  id          serial primary key,
  section_id  int  not null references sections(id) on delete cascade,
  title       text,
  note        text,
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists menu_groups_section_idx on menu_groups(section_id, sort_order);

do $$ begin
  create type item_status as enum ('ativo', 'esgotado', 'oculto');
exception when duplicate_object then null; end $$;

create table if not exists items (
  id              serial primary key,
  group_id        int not null references menu_groups(id) on delete restrict,
  name            text not null check (length(name) between 1 and 160),
  price           numeric(10,2) not null check (price >= 0 and price < 100000),
  description     text,
  obs             text,
  salad_optional  boolean not null default false,
  status          item_status not null default 'ativo',
  featured        boolean not null default false,
  tags            text[] not null default '{}',
  image_key       text,
  sort_order      int not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists items_group_idx on items(group_id, sort_order);
create index if not exists items_status_idx on items(status);

create table if not exists item_price_history (
  id          bigserial primary key,
  item_id     int not null references items(id) on delete cascade,
  old_price   numeric(10,2),
  new_price   numeric(10,2) not null,
  reason      text,
  changed_by  text,
  changed_at  timestamptz not null default now()
);
create index if not exists price_history_item_idx on item_price_history(item_id, changed_at desc);

create table if not exists section_photos (
  id          serial primary key,
  section_id  int not null references sections(id) on delete cascade,
  src         text not null,
  alt         text not null default '',
  shape       text not null default 'retrato' check (shape in ('retrato', 'paisagem')),
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists site_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now(),
  updated_by  text
);

create table if not exists admin_users (
  id               serial primary key,
  email            text not null unique,
  name             text not null,
  password_hash    text not null,
  session_version  int  not null default 1,
  failed_attempts  int  not null default 0,
  locked_until     timestamptz,
  last_login_at    timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists login_attempts (
  id          bigserial primary key,
  email       text not null,
  ip          text,
  success     boolean not null,
  created_at  timestamptz not null default now()
);
create index if not exists login_attempts_ip_idx on login_attempts(ip, created_at desc);

create table if not exists audit_log (
  id          bigserial primary key,
  actor       text not null,
  action      text not null,
  entity      text not null,
  entity_id   text,
  summary     text not null,
  details     jsonb,
  ip          text,
  created_at  timestamptz not null default now()
);
create index if not exists audit_log_created_idx on audit_log(created_at desc);

-- Chaves de API para integrações (MCP): só o hash sha256 fica salvo
create table if not exists api_keys (
  id            serial primary key,
  name          text not null,
  key_prefix    text not null,
  key_hash      text not null unique,
  scopes        text[] not null default '{read}',
  active        boolean not null default true,
  last_used_at  timestamptz,
  created_at    timestamptz not null default now()
);

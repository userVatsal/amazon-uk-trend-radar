create table if not exists keywords (
  id integer generated always as identity primary key,
  phrase text not null,
  category text not null default 'General',
  wiki_title text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists keywords_phrase_lower_idx on keywords (lower(phrase));

create table if not exists trend_points (
  keyword_id integer not null references keywords(id),
  source text not null,
  day date not null,
  value double precision not null,
  primary key (keyword_id, source, day)
);

create table if not exists keyword_signals (
  keyword_id integer primary key references keywords(id),
  score double precision,
  growth double precision,
  direction text,
  status text,
  first_seen date,
  days_trending integer,
  latest_value double precision,
  history_source text,
  history_label text,
  amazon_price_gbp numeric,
  amazon_asin text,
  amazon_title text,
  amazon_rank integer,
  related_rising jsonb not null default '[]'::jsonb,
  related_top jsonb not null default '[]'::jsonb,
  autocomplete jsonb not null default '[]'::jsonb,
  rss_match jsonb,
  updated_at timestamptz,
  notes text
);

create table if not exists uk_trending (
  captured_on date not null,
  title text not null,
  traffic text,
  published_at timestamptz,
  primary key (captured_on, title)
);

create table if not exists source_status (
  source text primary key,
  ok boolean not null default false,
  last_success_at timestamptz,
  last_attempt_at timestamptz,
  message text
);

create table if not exists refresh_state (
  id integer primary key,
  running boolean not null default false,
  started_at timestamptz,
  last_success_at timestamptz,
  last_attempt_at timestamptz,
  last_error text,
  constraint refresh_state_singleton check (id = 1)
);

insert into refresh_state (id) values (1) on conflict (id) do nothing;

insert into keywords (phrase, category, wiki_title) values
  ('Christmas tree storage bag', 'Home storage', null),
  ('Packing cubes', 'Travel', 'Packing cube'),
  ('Hanging wardrobe organiser', 'Home storage', null),
  ('Velvet hangers', 'Home storage', null),
  ('Pilates ring', 'Fitness', null),
  ('2 litre water bottle with time markers', 'Fitness', null),
  ('Draught excluder', 'Home', 'Draught excluder'),
  ('Men''s wash bag', 'Travel', 'Toiletry bag'),
  ('Velvet jewellery box', 'Gifts', null),
  ('Valentine''s gift basket', 'Gifts', null),
  ('Artificial rose bouquet', 'Gifts', null),
  ('Photo album', 'Gifts', 'Photo album'),
  ('Kids paint-your-own canvas kit', 'Kids', null)
on conflict do nothing;

insert into source_status (source, ok, message) values
  ('google_trends_interest', false, 'Not refreshed yet'),
  ('google_trends_rss', false, 'Not refreshed yet'),
  ('google_trends_autocomplete', false, 'Not refreshed yet'),
  ('wikipedia', false, 'Not refreshed yet'),
  ('keepa', false, 'Keepa key not set')
on conflict (source) do nothing;

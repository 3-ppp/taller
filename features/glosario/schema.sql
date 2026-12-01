create table if not exists glosario_terminos (
  id serial primary key,
  user_id int not null references users(id) on delete cascade,
  termino text not null,
  clase text not null,
  definicion text not null,
  analogia text,
  created_at timestamptz not null default now()
);

create unique index if not exists glosario_termino_unico on glosario_terminos (lower(termino));

create table if not exists glosario_ejemplos (
  id serial primary key,
  termino_id int not null references glosario_terminos(id) on delete cascade,
  user_id int not null references users(id) on delete cascade,
  ejemplo text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_glosario_ejemplos_termino on glosario_ejemplos (termino_id, created_at);

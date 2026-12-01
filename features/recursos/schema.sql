-- Banco de recursos (Persona A): tablas según CONTRACT.md.

-- Cada recurso que comparte un estudiante (prompt, herramienta o guía).
create table if not exists recursos (
  id serial primary key,
  user_id int not null references users(id) on delete cascade,
  categoria text not null,
  titulo text not null,
  contenido text not null,
  url text,
  created_at timestamptz not null default now()
);

-- Votos "Me sirvió": una persona puede votar cada recurso una sola vez.
create table if not exists recurso_votos (
  id serial primary key,
  recurso_id int not null references recursos(id) on delete cascade,
  user_id int not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (recurso_id, user_id)
);

-- La lista se ordena por fecha y se puede filtrar por categoría.
create index if not exists recursos_created_at_idx on recursos (created_at desc);
create index if not exists recursos_categoria_idx on recursos (categoria);

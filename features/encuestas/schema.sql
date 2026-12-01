create table if not exists encuestas (
  id serial primary key,
  user_id int not null references users(id) on delete cascade,
  pregunta text not null,
  cerrada boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists encuesta_opciones (
  id serial primary key,
  encuesta_id int not null references encuestas(id) on delete cascade,
  texto text not null,
  position int not null
);

create table if not exists encuesta_votos (
  id serial primary key,
  encuesta_id int not null references encuestas(id) on delete cascade,
  opcion_id int not null references encuesta_opciones(id) on delete cascade,
  user_id int not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (encuesta_id, user_id)
);

create index if not exists idx_encuesta_opciones_encuesta on encuesta_opciones (encuesta_id, position);
create index if not exists idx_encuesta_votos_encuesta on encuesta_votos (encuesta_id);
create index if not exists idx_encuesta_votos_opcion on encuesta_votos (opcion_id);

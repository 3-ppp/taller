-- Galería del Lab (Persona A): reacciones, calificaciones (1-5 estrellas) y comentarios sobre los proyectos de lab.puaj.club.
-- Los proyectos en sí no se guardan acá: vienen de la API del Lab y se identifican por su id (texto).

create table if not exists lab_reacciones (
  id serial primary key,
  project_id text not null,
  user_id int not null references users(id) on delete cascade,
  tipo text not null,
  created_at timestamptz not null default now(),
  unique (project_id, user_id, tipo)
);

create table if not exists lab_estrellas (
  id serial primary key,
  project_id text not null,
  user_id int not null references users(id) on delete cascade,
  estrellas int not null check (estrellas between 1 and 5),
  created_at timestamptz not null default now(),
  unique (project_id, user_id)
);

create table if not exists lab_comentarios (
  id serial primary key,
  project_id text not null,
  user_id int not null references users(id) on delete cascade,
  texto text not null,
  created_at timestamptz not null default now()
);

create index if not exists lab_comentarios_project_idx on lab_comentarios (project_id, created_at);

-- Respuestas: un comentario puede responder a otro del mismo proyecto. Si se borra el comentario
-- original, la respuesta queda como comentario suelto (no se borran textos de otras personas).
alter table lab_comentarios add column if not exists parent_id int references lab_comentarios(id) on delete set null;

-- Comentarios del docente: se marca al guardar (con el rol de la sesión), así nunca hace falta
-- leer columnas de `users` que no sean id y name.
alter table lab_comentarios add column if not exists es_docente boolean not null default false;

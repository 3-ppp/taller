create table if not exists ejemplo_notas (
  id serial primary key,
  user_id int not null references users(id) on delete cascade,
  texto text not null,
  created_at timestamptz not null default now()
);

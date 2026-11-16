-- =============================================================
-- Quiz por aula.
-- - quiz_perguntas: só instrutores leem e editam (a resposta certa
--   nunca é exposta pela API para alunos ou visitantes).
-- - quiz_da_aula(): entrega as perguntas SEM a resposta certa,
--   apenas de aulas publicadas.
-- - corrigir_quiz(): corrige e, se quem responde é um aluno logado,
--   guarda o melhor resultado em resultados_quiz.
-- =============================================================

create table if not exists public.quiz_perguntas (
  id            uuid primary key default gen_random_uuid(),
  aula_id       uuid not null references public.aulas(id) on delete cascade,
  ordem         int  not null default 0,
  pergunta      text not null check (length(trim(pergunta)) between 3 and 300),
  alternativas  jsonb not null check (jsonb_typeof(alternativas) = 'array' and jsonb_array_length(alternativas) between 2 and 4),
  correta       int  not null check (correta >= 0),
  explicacao    text check (length(explicacao) <= 500),
  created_at    timestamptz not null default now(),
  check (correta < jsonb_array_length(alternativas))
);

create table if not exists public.resultados_quiz (
  aluno_id  uuid not null references public.alunos(id) on delete cascade,
  aula_id   uuid not null references public.aulas(id) on delete cascade,
  acertos   int  not null check (acertos >= 0),
  total     int  not null check (total > 0 and acertos <= total),
  feito_em  timestamptz not null default now(),
  primary key (aluno_id, aula_id)
);

create index if not exists quiz_perguntas_aula_idx on public.quiz_perguntas (aula_id, ordem);
create index if not exists resultados_quiz_aula_idx on public.resultados_quiz (aula_id);

alter table public.quiz_perguntas  enable row level security;
alter table public.resultados_quiz enable row level security;

-- Visitantes não tocam nas tabelas; resultados só são gravados pela função.
revoke all on public.quiz_perguntas, public.resultados_quiz from anon;
revoke insert, update, delete on public.resultados_quiz from authenticated;

create policy "quiz_perguntas: instrutores leem" on public.quiz_perguntas
  for select to authenticated using ((select public.eh_instrutor()));
create policy "quiz_perguntas: instrutores criam" on public.quiz_perguntas
  for insert to authenticated with check ((select public.eh_instrutor()));
create policy "quiz_perguntas: instrutores editam" on public.quiz_perguntas
  for update to authenticated using ((select public.eh_instrutor())) with check ((select public.eh_instrutor()));
create policy "quiz_perguntas: instrutores apagam" on public.quiz_perguntas
  for delete to authenticated using ((select public.eh_instrutor()));

create policy "resultados_quiz: aluno e instrutor leem" on public.resultados_quiz
  for select to authenticated using (aluno_id = (select public.meu_aluno_id()) or (select public.eh_instrutor()));

-- Perguntas de uma aula publicada, sem a resposta certa.
create or replace function public.quiz_da_aula(p_aula uuid)
returns table (id uuid, pergunta text, alternativas jsonb)
language sql
security definer
set search_path = public
stable
as $$
  select q.id, q.pergunta, q.alternativas
  from public.quiz_perguntas q
  join public.aulas a on a.id = q.aula_id
  where q.aula_id = p_aula and a.publicada
  order by q.ordem, q.created_at;
$$;

-- p_respostas = { "<id da pergunta>": <índice da alternativa escolhida>, ... }
create or replace function public.corrigir_quiz(p_aula uuid, p_respostas jsonb)
returns table (pergunta_id uuid, escolhida int, correta int, explicacao text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total   int;
  v_acertos int;
  v_aluno   uuid := public.meu_aluno_id();
begin
  if not exists (select 1 from public.aulas a where a.id = p_aula and a.publicada) then
    raise exception 'Aula não encontrada.' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_respostas) is distinct from 'object' then
    raise exception 'Respostas inválidas.' using errcode = 'P0001';
  end if;

  select count(*),
         count(*) filter (where (p_respostas->>q.id::text) ~ '^[0-3]$' and (p_respostas->>q.id::text)::int = q.correta)
    into v_total, v_acertos
  from public.quiz_perguntas q
  where q.aula_id = p_aula;

  if v_total = 0 then
    raise exception 'Esta aula ainda não tem quiz.' using errcode = 'P0001';
  end if;

  -- Aluno logado: guarda o melhor resultado.
  if v_aluno is not null then
    insert into public.resultados_quiz as r (aluno_id, aula_id, acertos, total)
    values (v_aluno, p_aula, v_acertos, v_total)
    on conflict (aluno_id, aula_id) do update
      set acertos  = greatest(r.acertos, excluded.acertos),
          total    = excluded.total,
          feito_em = case when excluded.acertos > r.acertos then now() else r.feito_em end;
  end if;

  return query
    select q.id,
           case when (p_respostas->>q.id::text) ~ '^[0-3]$' then (p_respostas->>q.id::text)::int end,
           q.correta,
           q.explicacao
    from public.quiz_perguntas q
    where q.aula_id = p_aula
    order by q.ordem, q.created_at;
end;
$$;

revoke all on function public.quiz_da_aula(uuid) from public;
revoke all on function public.corrigir_quiz(uuid, jsonb) from public;
grant execute on function public.quiz_da_aula(uuid) to anon, authenticated;
grant execute on function public.corrigir_quiz(uuid, jsonb) to anon, authenticated;

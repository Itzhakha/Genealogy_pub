-- The family's data, and the rules on who may read what.
--
-- The tables live in the schema `family`, which the data API does not expose. The site can call
-- one function, public.family_tree(), and that function decides what leaves the database.

create schema family;
revoke all on schema family from public;

create table family.settings (
  only_row boolean primary key default true check (only_row),
  title jsonb not null,
  start_person text not null
);

-- People who may enter the site. An account alone gives no access.
create table family.members (
  email text primary key check (email = lower(email)),
  role text not null default 'viewer' check (role in ('viewer', 'editor', 'admin'))
);

create table family.people (
  id text primary key,
  given jsonb not null,
  surname jsonb not null,
  sex text not null check (sex in ('M', 'F', 'U')),
  -- True unless a death is recorded.
  living boolean not null default true,
  parent_family text,
  families text[] not null default '{}',
  -- Birth, death, burial, residences, occupation, notes, portrait and photos, as in src/data/types.ts.
  details jsonb not null default '{}'
);

create table family.families (
  id text primary key,
  partners text[] not null,
  children text[] not null,
  marriage jsonb,
  divorced boolean not null default false
);

-- A second lock: even if the schema is exposed one day, no row can be read directly.
alter table family.settings enable row level security;
alter table family.members enable row level security;
alter table family.people enable row level security;
alter table family.families enable row level security;

create function family.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select from auth.users as account
    join family.members as member on member.email = lower(account.email)
    where account.id = (select auth.uid())
      and account.email_confirmed_at is not null
  );
$$;

-- The same rule as src/data/privacy.ts: anyone who may be living keeps only name, sex and links.
create function public.family_tree() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not family.is_member() then
    raise exception 'not a member' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object(
      'title', settings.title,
      'startPerson', settings.start_person,
      'people', (
        select coalesce(jsonb_agg(
          jsonb_build_object('residences', '[]'::jsonb)
          || case when person.living then '{"redacted": true}'::jsonb else person.details end
          || jsonb_strip_nulls(jsonb_build_object(
            'id', person.id,
            'given', person.given,
            'surname', person.surname,
            'sex', person.sex,
            'living', person.living,
            'parentFamily', person.parent_family,
            'families', person.families
          ))
          order by person.id
        ), '[]')
        from family.people as person
      ),
      'families', (
        select coalesce(jsonb_agg(
          jsonb_strip_nulls(jsonb_build_object(
            'id', unit.id,
            'partners', unit.partners,
            'children', unit.children,
            'divorced', case when unit.divorced then true end,
            'marriage', case when not exists (
              select from family.people as partner
              where partner.id = any (unit.partners) and partner.living
            ) then unit.marriage end
          ))
          order by unit.id
        ), '[]')
        from family.families as unit
      )
    )
    from family.settings as settings
  );
end;
$$;

-- A photo opens only when it is attached to someone deceased and to no one who may be living.
create function family.can_see_photo(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select family.is_member() and coalesce(bool_and(not person.living), false)
  from family.people as person
  where person.details ->> 'portrait' = path
     or person.details -> 'photos' @> jsonb_build_array(jsonb_build_object('src', path));
$$;

-- Replaces the whole tree with a document in the shape that family_tree() returns.
-- For whoever runs the database; the site cannot call it. Members are left as they are.
create function family.load(doc jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  delete from family.settings;
  delete from family.people;
  delete from family.families;
  insert into family.settings (title, start_person)
  values (doc -> 'title', doc ->> 'startPerson');
  insert into family.people (id, given, surname, sex, living, parent_family, families, details)
  select
    person ->> 'id',
    person -> 'given',
    person -> 'surname',
    person ->> 'sex',
    coalesce((person ->> 'living')::boolean, true),
    person ->> 'parentFamily',
    array(select jsonb_array_elements_text(person -> 'families')),
    person - array['id', 'given', 'surname', 'sex', 'living', 'parentFamily', 'families', 'redacted']
  from jsonb_array_elements(doc -> 'people') as person;
  insert into family.families (id, partners, children, marriage, divorced)
  select
    unit ->> 'id',
    array(select jsonb_array_elements_text(unit -> 'partners')),
    array(select jsonb_array_elements_text(unit -> 'children')),
    unit -> 'marriage',
    coalesce((unit ->> 'divorced')::boolean, false)
  from jsonb_array_elements(doc -> 'families') as unit;
end;
$$;

revoke execute on all functions in schema family from public;
revoke execute on function public.family_tree() from public, anon;
grant execute on function public.family_tree() to authenticated;
-- The storage policy below runs as the signed-in visitor, so they need to reach this one function.
grant usage on schema family to authenticated;
grant execute on function family.can_see_photo(text) to authenticated;

insert into storage.buckets (id, name, public) values ('family-photos', 'family-photos', false);

create policy "Members see photos of the deceased" on storage.objects
for select to authenticated
using (bucket_id = 'family-photos' and family.can_see_photo(name));

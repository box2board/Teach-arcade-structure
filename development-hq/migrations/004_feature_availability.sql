begin;

create table if not exists public.ta_feature_availability (
  feature_id text primary key,
  status text not null check (status in ('live', 'under_improvement', 'coming_soon')),
  updated_at timestamptz not null default clock_timestamp(),
  updated_by text not null
);

create table if not exists public.ta_feature_availability_history (
  id bigint generated always as identity primary key,
  feature_id text not null references public.ta_feature_availability(feature_id),
  status text not null check (status in ('live', 'under_improvement', 'coming_soon')),
  updated_at timestamptz not null,
  updated_by text not null
);

create or replace view public.ta_public_feature_availability as
select feature_id, status
from public.ta_feature_availability
where status <> 'live';

revoke all on public.ta_feature_availability, public.ta_feature_availability_history,
  public.ta_public_feature_availability from public;

commit;

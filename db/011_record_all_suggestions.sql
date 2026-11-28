-- 29 Nov 2026 (Rahul: every form submission is recorded in the database).
-- web_suggest_site used to keep only suggestions for stores we didn't know; now every submission is kept,
-- with the outcome shown to the visitor (new, tracked, known, blocked, terms_prohibit, opted_out, invalid).
-- The 300-a-day cap stays as spam protection. Contact and opt-out forms were already stored (contact_messages).
create or replace function public.web_suggest_site(p_domain text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v text; d record; outcome text;
begin
  v := lower(regexp_replace(regexp_replace(trim(coalesce(p_domain, '')), '^https?://', ''), '^www\.', ''));
  v := split_part(split_part(v, '/', 1), '?', 1);
  if v !~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' or length(v) > 100 then
    outcome := 'invalid';
    v := left(trim(coalesce(p_domain, '')), 100);
  else
    select * into d from public.domains where domain = v;
    if found then
      outcome := case
        when coalesce(d.opted_out, false) then 'opted_out'
        when d.terms_verdict = 'prohibited' then 'terms_prohibit'
        when d.terms_verdict = 'blocked' then 'blocked'
        when d.scan_enabled then 'tracked'
        else 'known' end;
    else
      outcome := 'new';
    end if;
  end if;
  if v <> '' and (select count(*) from public.site_suggestions where submitted_at > now() - interval '1 day') < 300 then
    insert into public.site_suggestions (domain, outcome) values (v, outcome);
  end if;
  if outcome = 'invalid' then return jsonb_build_object('outcome', 'invalid'); end if;
  return jsonb_build_object('outcome', outcome, 'domain', v);
end $$;

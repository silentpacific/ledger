-- 29 Nov 2026 (Rahul approved): marketing-email consent on the contact form.
-- An unticked opt-in box; we keep whether the person agreed and when, as evidence of consent (Spam Act 2003).
alter table public.contact_messages
  add column if not exists marketing_consent boolean not null default false,
  add column if not exists consent_at timestamptz;

drop function if exists public.web_contact(text, text, text, text, text, text, text);
create or replace function public.web_contact(p_kind text, p_name text, p_email text, p_company text, p_website text,
                                              p_topic text, p_message text, p_consent boolean default false)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if coalesce(p_kind, '') not in ('contact', 'opt_out') then return jsonb_build_object('ok', false); end if;
  if coalesce(p_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'email'); end if;
  if (select count(*) from public.contact_messages where created_at > now() - interval '1 day') >= 500 then
    return jsonb_build_object('ok', false, 'error', 'busy');
  end if;
  insert into public.contact_messages (kind, name, email, company, website, topic, message, marketing_consent, consent_at)
  values (p_kind, left(p_name, 200), left(p_email, 200), left(p_company, 200), left(p_website, 200),
          left(p_topic, 100), left(p_message, 5000), coalesce(p_consent, false),
          case when coalesce(p_consent, false) then now() end);
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.web_contact(text, text, text, text, text, text, text, boolean) to anon, authenticated;

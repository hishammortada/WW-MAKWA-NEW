-- Allow only OWNER and DEPUTY to manage the public hero banner.
create policy "hero_images_owner_deputy_insert"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'service-images'
  and (storage.foldername(name))[1] = 'hero'
  and private.current_user_role() in ('OWNER', 'DEPUTY')
);

create policy "hero_images_owner_deputy_delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'service-images'
  and (storage.foldername(name))[1] = 'hero'
  and private.current_user_role() in ('OWNER', 'DEPUTY')
);

create or replace function public.update_hero_image_url(p_image_url text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or coalesce(private.current_user_role() in ('OWNER', 'DEPUTY'), false) = false then
    raise exception 'not authorized';
  end if;

  if p_image_url is not null and (
    length(p_image_url) > 2048
    or p_image_url !~ '^https://[^ ]+/storage/v1/object/public/service-images/hero/'
  ) then
    raise exception 'invalid hero image URL';
  end if;

  update public.settings
  set hero_image_url = p_image_url,
      updated_at = now();
end;
$$;

revoke all on function public.update_hero_image_url(text) from public;
grant execute on function public.update_hero_image_url(text) to authenticated;

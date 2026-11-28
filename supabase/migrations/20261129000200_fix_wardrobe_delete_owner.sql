-- storage.objects includes owner_id. Give the request identity a distinct
-- variable name and qualify every table column in the deletion function.
-- Keep the already-applied foundation migration unchanged.
begin;

create or replace function public.finish_wardrobe_delete(p_item_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  request_user_id uuid := auth.uid();
  selected_item public.wardrobe_items;
begin
  if request_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select w.* into selected_item
    from public.wardrobe_items w
    where w.id = p_item_id and w.user_id = request_user_id
    for update;
  if not found then return; end if;

  if not selected_item.deleting then
    raise exception 'Item was not marked for deletion' using errcode = '22023';
  end if;
  if exists (
      select 1 from public.wardrobe_images i
      where i.item_id = p_item_id and i.user_id = request_user_id and i.status <> 'removed'
    ) or exists (
      select 1 from storage.objects o
      join public.wardrobe_images i on i.path = o.name
      where o.bucket_id = 'wardrobe' and i.item_id = p_item_id and i.user_id = request_user_id
    ) then
    raise exception 'Image cleanup is incomplete' using errcode = '22023';
  end if;

  delete from public.wardrobe_items w
    where w.id = p_item_id and w.user_id = request_user_id;
end;
$$;

-- CREATE OR REPLACE preserves the authenticated-only execution grants.
commit;

-- Apply once after 20261128000100_user_profiles.sql.
-- Create the PRIVATE `wardrobe` bucket through the Storage API/dashboard:
-- 5 MiB, image/jpeg, image/png, image/webp. Never delete Storage objects by SQL.
begin;

do $$
begin
  if exists (select 1 from storage.buckets where id = 'wardrobe' and public) then
    raise exception 'The wardrobe bucket must be private before applying this migration';
  end if;
end;
$$;

create table public.wardrobe_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  category text not null check (category in ('top','bottom','outerwear','onepiece','shoes','bag','accessory')),
  color text not null check (color in ('black','white','gray','beige','brown','red','orange','yellow','green','blue','purple','pink','multicolor')),
  season text not null check (season in ('spring','summer','autumn','winter','all')),
  style text not null check (style in ('casual','minimal','classic','street','sporty','formal','other')),
  notes text not null default '' check (char_length(notes) <= 500),
  image_id uuid,
  deleting boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index wardrobe_items_owner_created on public.wardrobe_items (user_id, created_at desc, id);

-- A durable journal makes upload/replace/delete interruptions recoverable.
-- Only lifecycle functions change these rows; every object has an owner and item.
create table public.wardrobe_images (
  id uuid primary key,
  item_id uuid not null,
  user_id uuid not null references auth.users(id) on delete restrict,
  extension text not null check (extension in ('jpg','png','webp')),
  path text generated always as (user_id::text || '/' || item_id::text || '/' || id::text || '.' || extension) stored unique,
  status text not null default 'pending' check (status in ('pending','active','cleanup','removed')),
  created_at timestamptz not null default now(),
  unique (id, item_id, user_id)
);
-- Keep removed journal rows after the item is deleted. Storage may finish an
-- already-authorized upload later; the tombstone keeps its path discoverable.
-- prepare_wardrobe_image enforces the item/owner relationship under a row lock.
create index wardrobe_images_owner_status on public.wardrobe_images (user_id, status);
create index wardrobe_images_item on public.wardrobe_images (item_id);
create unique index wardrobe_images_one_active on public.wardrobe_images (item_id) where status = 'active';
alter table public.wardrobe_items add constraint wardrobe_items_image_owner
  foreign key (image_id, id, user_id) references public.wardrobe_images (id, item_id, user_id);

alter table public.wardrobe_items enable row level security;
alter table public.wardrobe_images enable row level security;
revoke all on table public.wardrobe_items, public.wardrobe_images from public, anon, authenticated;
grant select on public.wardrobe_items, public.wardrobe_images to authenticated;
grant insert (id,user_id,name,category,color,season,style,notes) on public.wardrobe_items to authenticated;
grant update (name,category,color,season,style,notes) on public.wardrobe_items to authenticated;
grant all on public.wardrobe_items, public.wardrobe_images to service_role;
create policy wardrobe_items_select_own on public.wardrobe_items for select to authenticated using ((select auth.uid()) = user_id);
create policy wardrobe_items_insert_own on public.wardrobe_items for insert to authenticated with check ((select auth.uid()) = user_id and image_id is null and not deleting);
create policy wardrobe_items_update_own on public.wardrobe_items for update to authenticated using ((select auth.uid()) = user_id and not deleting) with check ((select auth.uid()) = user_id and not deleting);
create policy wardrobe_images_select_own on public.wardrobe_images for select to authenticated using ((select auth.uid()) = user_id);
create trigger wardrobe_items_set_updated_at before update on public.wardrobe_items
  for each row execute function public.set_profile_updated_at();

create function public.prepare_wardrobe_image(p_item_id uuid, p_image_id uuid, p_extension text)
returns setof public.wardrobe_images language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid(); current_image public.wardrobe_images;
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  perform 1 from public.wardrobe_items where id = p_item_id and user_id = owner_id and not deleting for update;
  if not found then raise exception 'Item unavailable' using errcode = '42501'; end if;
  if p_image_id is null or p_extension not in ('jpg','png','webp') or p_extension is null then
    raise exception 'Invalid image request' using errcode = '22023';
  end if;
  select * into current_image from public.wardrobe_images where id = p_image_id;
  if found then
    if current_image.item_id <> p_item_id or current_image.user_id <> owner_id
        or current_image.extension <> p_extension or current_image.status in ('cleanup','removed') then
      raise exception 'Image unavailable' using errcode = '42501';
    end if;
    return next current_image;
    return;
  end if;
  return query insert into public.wardrobe_images (id,item_id,user_id,extension)
    values (p_image_id,p_item_id,owner_id,p_extension) returning *;
end;
$$;

create function public.activate_wardrobe_image(p_item_id uuid, p_image_id uuid)
returns setof public.wardrobe_items language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid(); selected_image public.wardrobe_images; expected_type text;
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  perform 1 from public.wardrobe_items where id = p_item_id and user_id = owner_id and not deleting for update;
  if not found then raise exception 'Item unavailable' using errcode = '42501'; end if;
  select * into selected_image from public.wardrobe_images
    where id = p_image_id and item_id = p_item_id and user_id = owner_id and status in ('pending','active');
  if not found then raise exception 'Image unavailable' using errcode = '42501'; end if;
  expected_type := case selected_image.extension when 'jpg' then 'image/jpeg' when 'png' then 'image/png' else 'image/webp' end;
  if not exists (select 1 from storage.buckets where id = 'wardrobe' and not public)
      or not exists (select 1 from storage.objects where bucket_id = 'wardrobe' and name = selected_image.path
        and metadata->>'mimetype' = expected_type and (metadata->>'size')::bigint between 1 and 5242880) then
    raise exception 'Upload is missing or invalid' using errcode = '22023';
  end if;
  -- A successful retry replaces abandoned uploads too. Storage is a separate
  -- service: its late writes are handled by persistent removed tombstones.
  update public.wardrobe_images set status = 'cleanup'
    where item_id = p_item_id and user_id = owner_id and id <> p_image_id and status in ('pending','active');
  update public.wardrobe_images set status = 'active' where id = p_image_id;
  return query update public.wardrobe_items set image_id = p_image_id where id = p_item_id returning *;
end;
$$;

create function public.discard_wardrobe_image(p_image_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid(); selected_item uuid;
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select item_id into selected_item from public.wardrobe_images where id = p_image_id and user_id = owner_id;
  if not found then return; end if;
  if exists (select 1 from public.wardrobe_images where id = p_image_id and status = 'removed') then return; end if;
  perform 1 from public.wardrobe_items where id = selected_item and user_id = owner_id for update;
  if not found then raise exception 'Item unavailable' using errcode = '42501'; end if;
  if exists (select 1 from public.wardrobe_images where id = p_image_id and status = 'active') then
    raise exception 'Active images cannot be discarded' using errcode = '22023';
  end if;
  update public.wardrobe_images set status = 'cleanup' where id = p_image_id and user_id = owner_id and status = 'pending';
end;
$$;

create function public.begin_wardrobe_delete(p_item_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  perform 1 from public.wardrobe_items where id = p_item_id and user_id = owner_id for update;
  if not found then return; end if;
  update public.wardrobe_items set deleting = true, image_id = null where id = p_item_id;
  update public.wardrobe_images set status = 'cleanup' where item_id = p_item_id and user_id = owner_id and status <> 'removed';
end;
$$;

create function public.finish_wardrobe_image_cleanup(p_image_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid(); selected_image public.wardrobe_images;
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into selected_image from public.wardrobe_images where id = p_image_id and user_id = owner_id;
  if not found then return; end if;
  -- A removed image may outlive its item; cleanup must also work in that case.
  perform 1 from public.wardrobe_items where id = selected_image.item_id and user_id = owner_id for update;
  select * into selected_image from public.wardrobe_images where id = p_image_id and user_id = owner_id for update;
  if not found then return; end if;
  if selected_image.status not in ('cleanup','removed') then raise exception 'Image is still in use' using errcode = '22023'; end if;
  if exists (select 1 from storage.objects where bucket_id = 'wardrobe' and name = selected_image.path) then
    raise exception 'Remove the file through the Storage API first' using errcode = '22023';
  end if;
  update public.wardrobe_images set status = 'removed' where id = p_image_id and user_id = owner_id;
end;
$$;

create function public.finish_wardrobe_delete(p_item_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid(); selected_item public.wardrobe_items;
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into selected_item from public.wardrobe_items where id = p_item_id and user_id = owner_id for update;
  if not found then return; end if;
  if not selected_item.deleting then raise exception 'Item was not marked for deletion' using errcode = '22023'; end if;
  if exists (select 1 from public.wardrobe_images where item_id = p_item_id and user_id = owner_id and status <> 'removed')
      or exists (select 1 from storage.objects o join public.wardrobe_images i on i.path = o.name
        where o.bucket_id = 'wardrobe' and i.item_id = p_item_id and i.user_id = owner_id) then
    raise exception 'Image cleanup is incomplete' using errcode = '22023';
  end if;
  delete from public.wardrobe_items where id = p_item_id and user_id = owner_id;
end;
$$;

-- This is authorization at the time Storage checks permission, not a lock on
-- its subsequent object write. Persistent tombstones handle late completion.
create function public.can_upload_wardrobe_object(p_name text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid(); selected_item uuid;
begin
  if owner_id is null then return false; end if;
  select item_id into selected_item from public.wardrobe_images where path = p_name and user_id = owner_id;
  if not found then return false; end if;
  perform 1 from public.wardrobe_items where id = selected_item and user_id = owner_id and not deleting;
  if not found then return false; end if;
  return exists (select 1 from public.wardrobe_images where path = p_name and user_id = owner_id and status = 'pending');
end;
$$;

create function public.list_wardrobe_cleanup(p_item_id uuid default null)
returns setof public.wardrobe_images language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  return query select i.* from public.wardrobe_images i
    where i.user_id = owner_id and (p_item_id is null or i.item_id = p_item_id)
      and (i.status = 'cleanup' or (i.status = 'removed' and exists
        (select 1 from storage.objects o where o.bucket_id = 'wardrobe' and o.name = i.path)))
    order by i.created_at, i.id limit 100;
end;
$$;

create function public.get_wardrobe_maintenance()
returns table (pending_images bigint, cleanup_images bigint)
language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  return query select count(*) filter (where i.status = 'pending'),
    count(*) filter (where i.status = 'cleanup' or (i.status = 'removed' and exists
      (select 1 from storage.objects o where o.bucket_id = 'wardrobe' and o.name = i.path)))
    from public.wardrobe_images i where i.user_id = owner_id;
end;
$$;

revoke all on function public.prepare_wardrobe_image(uuid,uuid,text), public.activate_wardrobe_image(uuid,uuid),
  public.discard_wardrobe_image(uuid), public.begin_wardrobe_delete(uuid), public.finish_wardrobe_image_cleanup(uuid),
  public.finish_wardrobe_delete(uuid), public.can_upload_wardrobe_object(text),
  public.list_wardrobe_cleanup(uuid), public.get_wardrobe_maintenance() from public, anon, authenticated;
grant execute on function public.prepare_wardrobe_image(uuid,uuid,text), public.activate_wardrobe_image(uuid,uuid),
  public.discard_wardrobe_image(uuid), public.begin_wardrobe_delete(uuid), public.finish_wardrobe_image_cleanup(uuid),
  public.finish_wardrobe_delete(uuid), public.can_upload_wardrobe_object(text),
  public.list_wardrobe_cleanup(uuid), public.get_wardrobe_maintenance() to authenticated;

create policy wardrobe_objects_select_own on storage.objects for select to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.wardrobe_images i where i.path = name and i.user_id = (select auth.uid())));
create policy wardrobe_objects_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.can_upload_wardrobe_object(name));
create policy wardrobe_objects_delete_cleanup on storage.objects for delete to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.wardrobe_images i where i.path = name and i.user_id = (select auth.uid()) and i.status in ('cleanup','removed')));
-- No UPDATE policy: image objects are immutable; a replacement gets a new UUID.
-- Restrictive guards keep this bucket isolated even if another bucket has a
-- broad permissive policy. They do not grant access to any other bucket.
create policy wardrobe_objects_select_guard on storage.objects as restrictive for select to authenticated
  using (bucket_id <> 'wardrobe' or ((storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.wardrobe_images i where i.path = name and i.user_id = (select auth.uid()))));
create policy wardrobe_objects_insert_guard on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'wardrobe' or ((storage.foldername(name))[1] = (select auth.uid())::text
    and public.can_upload_wardrobe_object(name)));
create policy wardrobe_objects_delete_guard on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'wardrobe' or ((storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.wardrobe_images i where i.path = name and i.user_id = (select auth.uid()) and i.status in ('cleanup','removed'))));
create policy wardrobe_objects_update_guard on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'wardrobe') with check (bucket_id <> 'wardrobe');
create policy wardrobe_objects_anon_guard on storage.objects as restrictive for all to anon
  using (bucket_id <> 'wardrobe') with check (bucket_id <> 'wardrobe');

-- Future recommendation/saved-outfit foundations (#2). Their screens and
-- recommendation validation belong to #5/#6 and later feature branches.
create table public.saved_outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('anchor','refresh','purchase','reference')),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  reason text not null default '' check (char_length(reason) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id,user_id)
);
create index saved_outfits_owner_created on public.saved_outfits (user_id,created_at desc);
create table public.outfit_items (
  outfit_id uuid not null,
  user_id uuid not null,
  position integer not null check (position between 0 and 19),
  item_id uuid,
  item_name text not null check (char_length(btrim(item_name)) between 1 and 80),
  primary key (outfit_id,position),
  unique (outfit_id,item_id),
  foreign key (outfit_id,user_id) references public.saved_outfits(id,user_id) on delete cascade,
  foreign key (item_id,user_id) references public.wardrobe_items(id,user_id) on delete set null (item_id)
);
create index outfit_items_owner on public.outfit_items (user_id);
create index outfit_items_item on public.outfit_items (item_id);
create table public.outfit_feedback (
  outfit_id uuid primary key,
  user_id uuid not null,
  sentiment text not null check (sentiment in ('want','improve')),
  reason text not null default '' check (char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (outfit_id,user_id) references public.saved_outfits(id,user_id) on delete cascade
);
create index outfit_feedback_owner on public.outfit_feedback (user_id);

alter table public.saved_outfits enable row level security;
alter table public.outfit_items enable row level security;
alter table public.outfit_feedback enable row level security;
revoke all on public.saved_outfits,public.outfit_items,public.outfit_feedback from public,anon,authenticated;
grant select,delete on public.saved_outfits,public.outfit_items,public.outfit_feedback to authenticated;
grant insert (id,user_id,mode,title,reason) on public.saved_outfits to authenticated;
grant update (title,reason) on public.saved_outfits to authenticated;
grant insert (outfit_id,user_id,position,item_id,item_name) on public.outfit_items to authenticated;
grant update (position,item_id,item_name) on public.outfit_items to authenticated;
grant insert (outfit_id,user_id,sentiment,reason) on public.outfit_feedback to authenticated;
grant update (sentiment,reason) on public.outfit_feedback to authenticated;
grant all on public.saved_outfits,public.outfit_items,public.outfit_feedback to service_role;
create policy saved_outfits_own on public.saved_outfits for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy outfit_items_own on public.outfit_items for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy outfit_feedback_own on public.outfit_feedback for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create trigger saved_outfits_set_updated_at before update on public.saved_outfits for each row execute function public.set_profile_updated_at();
create trigger outfit_feedback_set_updated_at before update on public.outfit_feedback for each row execute function public.set_profile_updated_at();

commit;

-- Development-only SQL policy/lifecycle test. Run the WHOLE file as postgres.
-- Requires the foundation migration and private wardrobe bucket configured.
-- All rows below are uniquely named fixtures created and ROLLED BACK here.
-- Storage rows simulate API metadata only; no real file is created or removed.
-- Never use SQL deletion for real Storage files. The application uses its API.
begin;

do $$
begin
  if not exists (select 1 from storage.buckets where id = 'wardrobe' and not public
      and file_size_limit = 5242880
      and allowed_mime_types @> array['image/jpeg','image/png','image/webp']::text[]
      and cardinality(allowed_mime_types) = 3) then
    raise exception 'Configure private wardrobe bucket: 5 MiB and JPEG/PNG/WebP only';
  end if;
  if (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname in ('wardrobe_items','wardrobe_images','saved_outfits','outfit_items','outfit_feedback')
      and c.relrowsecurity) <> 5 then
    raise exception 'FAIL: every foundation table must have RLS enabled';
  end if;
  if has_function_privilege('anon','public.prepare_wardrobe_image(uuid,uuid,text)','execute')
      or has_function_privilege('anon','public.begin_wardrobe_delete(uuid)','execute') then
    raise exception 'FAIL: anonymous RPC execution is enabled';
  end if;
end;
$$;

-- Collisions abort rather than modifying any existing account or item.
insert into auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at) values
  ('41111111-1111-4111-8111-111111111111','authenticated','authenticated','bellous-wardrobe-a@example.invalid','{"display_name":"Wardrobe A"}',now(),now()),
  ('42222222-2222-4222-8222-222222222222','authenticated','authenticated','bellous-wardrobe-b@example.invalid','{"display_name":"Wardrobe B"}',now(),now());

-- Only for ephemeral metadata fixtures: simulate the Storage API's DB context.
-- This setting is transaction-local and rolled back with every other change.
select set_config('storage.allow_delete_query','true',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','42222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"sub":"42222222-2222-4222-8222-222222222222","role":"authenticated"}',true);
insert into public.wardrobe_items (id,user_id,name,category,color,season,style)
values ('52222222-2222-4222-8222-222222222222',auth.uid(),'User B jacket','outerwear','blue','winter','casual');
select * from public.prepare_wardrobe_image('52222222-2222-4222-8222-222222222222','62222222-2222-4222-8222-222222222222','jpg');
insert into storage.objects (bucket_id,name,metadata)
values ('wardrobe','42222222-2222-4222-8222-222222222222/52222222-2222-4222-8222-222222222222/62222222-2222-4222-8222-222222222222.jpg','{"size":512,"mimetype":"image/jpeg"}');
select * from public.activate_wardrobe_image('52222222-2222-4222-8222-222222222222','62222222-2222-4222-8222-222222222222');
insert into public.saved_outfits (id,user_id,mode,title)
values ('72222222-2222-4222-8222-222222222222',auth.uid(),'anchor','B outfit');

select set_config('request.jwt.claim.sub','41111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"sub":"41111111-1111-4111-8111-111111111111","role":"authenticated"}',true);
insert into public.wardrobe_items (id,user_id,name,category,color,season,style)
values ('51111111-1111-4111-8111-111111111111',auth.uid(),'User A shirt','top','white','all','minimal');

do $$
declare affected integer;
begin
  if (select count(*) from public.wardrobe_items) <> 1 then raise exception 'FAIL: clothing SELECT isolation'; end if;
  if exists (select 1 from public.wardrobe_images where id = '62222222-2222-4222-8222-222222222222') then
    raise exception 'FAIL: image journal SELECT isolation';
  end if;
  if exists (select 1 from storage.objects where bucket_id = 'wardrobe' and name like '42222222-%') then
    raise exception 'FAIL: another user can read/list/download image metadata';
  end if;
  update public.wardrobe_items set name = 'Edited A shirt' where id = '51111111-1111-4111-8111-111111111111';
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'FAIL: owner cannot edit clothing'; end if;
  update public.wardrobe_items set name = 'Forbidden edit' where id = '52222222-2222-4222-8222-222222222222';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'FAIL: cross-owner edit'; end if;
  begin
    insert into public.wardrobe_items (id,user_id,name,category,color,season,style)
    values ('53333333-3333-4333-8333-333333333333','42222222-2222-4222-8222-222222222222','Forged','top','white','all','casual');
    raise exception 'FAIL: forged owner INSERT';
  exception when insufficient_privilege then null; end;
  begin
    update public.wardrobe_items set user_id = '42222222-2222-4222-8222-222222222222' where id = '51111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: mutable owner';
  exception when insufficient_privilege then null; end;
  begin
    update public.wardrobe_items set image_id = '62222222-2222-4222-8222-222222222222' where id = '51111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: direct image pointer mutation';
  exception when insufficient_privilege then null; end;
  begin
    update public.wardrobe_items set deleting = true where id = '51111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: direct lifecycle mutation';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.wardrobe_items where id = '51111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: direct clothing delete bypasses image cleanup';
  exception when insufficient_privilege then null; end;
  begin
    update public.wardrobe_items set category = 'unsupported' where id = '51111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: invalid category accepted';
  exception when check_violation then null; end;
  begin
    perform * from public.prepare_wardrobe_image('52222222-2222-4222-8222-222222222222','63333333-3333-4333-8333-333333333333','png');
    raise exception 'FAIL: prepare image for another user';
  exception when insufficient_privilege then null; end;
  -- Cross-owner idempotent delete calls reveal nothing and change nothing.
  perform public.begin_wardrobe_delete('52222222-2222-4222-8222-222222222222');
  perform public.finish_wardrobe_delete('52222222-2222-4222-8222-222222222222');
end;
$$;

select * from public.prepare_wardrobe_image('51111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111','png');
-- Exact retry must not create duplicate journal rows.
select * from public.prepare_wardrobe_image('51111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111','png');
do $$
begin
  if (select count(*) from public.wardrobe_images) <> 1 then raise exception 'FAIL: image prepare not idempotent'; end if;
  begin
    perform * from public.activate_wardrobe_image('51111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111');
    raise exception 'FAIL: activating missing upload';
  exception when invalid_parameter_value then null; end;
  begin
    insert into public.wardrobe_images (id,item_id,user_id,extension)
    values ('63333333-3333-4333-8333-333333333333','51111111-1111-4111-8111-111111111111',auth.uid(),'png');
    raise exception 'FAIL: direct journal insert';
  exception when insufficient_privilege then null; end;
  begin
    insert into storage.objects (bucket_id,name,metadata)
    values ('wardrobe','41111111-1111-4111-8111-111111111111/unregistered.png','{"size":512,"mimetype":"image/png"}');
    raise exception 'FAIL: unregistered path accepted';
  exception when insufficient_privilege then null; end;
  begin
    insert into storage.objects (bucket_id,name,metadata)
    values ('wardrobe','42222222-2222-4222-8222-222222222222/forged.png','{"size":512,"mimetype":"image/png"}');
    raise exception 'FAIL: other user path accepted';
  exception when insufficient_privilege then null; end;
end;
$$;
insert into storage.objects (bucket_id,name,metadata)
values ('wardrobe','41111111-1111-4111-8111-111111111111/51111111-1111-4111-8111-111111111111/61111111-1111-4111-8111-111111111111.png','{"size":512,"mimetype":"image/png"}');
select * from public.activate_wardrobe_image('51111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111');
select * from public.activate_wardrobe_image('51111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111');

do $$
declare affected integer;
begin
  if not exists (select 1 from public.wardrobe_items where image_id = '61111111-1111-4111-8111-111111111111') then
    raise exception 'FAIL: image activation did not update item';
  end if;
  delete from storage.objects where bucket_id = 'wardrobe' and name like '41111111-%';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'FAIL: active image can be directly removed'; end if;
  update storage.objects set metadata = '{"size":5}' where bucket_id = 'wardrobe' and name like '41111111-%';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'FAIL: immutable image can be updated'; end if;
  begin
    perform public.discard_wardrobe_image('61111111-1111-4111-8111-111111111111');
    raise exception 'FAIL: active image discard';
  exception when invalid_parameter_value then null; end;
end;
$$;

-- Replacement queues the old active image and a never-uploaded abandoned image.
select * from public.prepare_wardrobe_image('51111111-1111-4111-8111-111111111111','63333333-3333-4333-8333-333333333333','webp');
select * from public.prepare_wardrobe_image('51111111-1111-4111-8111-111111111111','64444444-4444-4444-8444-444444444444','jpg');
insert into storage.objects (bucket_id,name,metadata)
values ('wardrobe','41111111-1111-4111-8111-111111111111/51111111-1111-4111-8111-111111111111/63333333-3333-4333-8333-333333333333.webp','{"size":600,"mimetype":"image/webp"}');
select * from public.activate_wardrobe_image('51111111-1111-4111-8111-111111111111','63333333-3333-4333-8333-333333333333');
do $$
begin
  if (select count(*) from public.wardrobe_images where status = 'cleanup') <> 2 then
    raise exception 'FAIL: replaced/abandoned images were not queued';
  end if;
  begin
    perform public.finish_wardrobe_image_cleanup('61111111-1111-4111-8111-111111111111');
    raise exception 'FAIL: journal deleted while file still exists';
  exception when invalid_parameter_value then null; end;
  begin
    insert into storage.objects (bucket_id,name,metadata)
    values ('wardrobe','41111111-1111-4111-8111-111111111111/51111111-1111-4111-8111-111111111111/64444444-4444-4444-8444-444444444444.jpg','{"size":512,"mimetype":"image/jpeg"}');
    raise exception 'FAIL: late upload after cleanup queued';
  exception when insufficient_privilege then null; end;
end;
$$;
delete from storage.objects where bucket_id = 'wardrobe'
  and name = '41111111-1111-4111-8111-111111111111/51111111-1111-4111-8111-111111111111/61111111-1111-4111-8111-111111111111.png';
select public.finish_wardrobe_image_cleanup('61111111-1111-4111-8111-111111111111');
select public.finish_wardrobe_image_cleanup('61111111-1111-4111-8111-111111111111');
select public.finish_wardrobe_image_cleanup('64444444-4444-4444-8444-444444444444');

-- Saved outfit/feedback ownership includes referenced rows, not only owner tags.
insert into public.saved_outfits (id,user_id,mode,title) values
  ('71111111-1111-4111-8111-111111111111',auth.uid(),'anchor','A outfit');
insert into public.outfit_items (outfit_id,user_id,position,item_id,item_name) values
  ('71111111-1111-4111-8111-111111111111',auth.uid(),0,'51111111-1111-4111-8111-111111111111','Edited A shirt');
insert into public.outfit_feedback (outfit_id,user_id,sentiment) values
  ('71111111-1111-4111-8111-111111111111',auth.uid(),'want');
do $$
begin
  if (select count(*) from public.saved_outfits) <> 1 then raise exception 'FAIL: outfit SELECT isolation'; end if;
  begin
    insert into public.outfit_items (outfit_id,user_id,position,item_id,item_name) values
      ('71111111-1111-4111-8111-111111111111',auth.uid(),1,'52222222-2222-4222-8222-222222222222','B jacket');
    raise exception 'FAIL: own outfit can refer to another user item';
  exception when foreign_key_violation then null; end;
  begin
    insert into public.outfit_feedback (outfit_id,user_id,sentiment) values
      ('72222222-2222-4222-8222-222222222222',auth.uid(),'want');
    raise exception 'FAIL: feedback can refer to another user outfit';
  exception when foreign_key_violation then null; end;
end;
$$;

select public.begin_wardrobe_delete('51111111-1111-4111-8111-111111111111');
do $$
declare affected integer;
begin
  begin
    perform public.finish_wardrobe_delete('51111111-1111-4111-8111-111111111111');
    raise exception 'FAIL: clothing removed before image cleanup';
  exception when invalid_parameter_value then null; end;
  begin
    perform * from public.prepare_wardrobe_image('51111111-1111-4111-8111-111111111111','65555555-5555-4555-8555-555555555555','png');
    raise exception 'FAIL: upload allowed during deletion';
  exception when insufficient_privilege then null; end;
  update public.wardrobe_items set name = 'Edit during delete' where id = '51111111-1111-4111-8111-111111111111';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'FAIL: item edit allowed during deletion'; end if;
end;
$$;
delete from storage.objects where bucket_id = 'wardrobe'
  and name = '41111111-1111-4111-8111-111111111111/51111111-1111-4111-8111-111111111111/63333333-3333-4333-8333-333333333333.webp';
select public.finish_wardrobe_image_cleanup('63333333-3333-4333-8333-333333333333');
select public.finish_wardrobe_delete('51111111-1111-4111-8111-111111111111');
select public.finish_wardrobe_delete('51111111-1111-4111-8111-111111111111');
do $$
begin
  if exists (select 1 from public.wardrobe_items) or exists (select 1 from public.wardrobe_images where status <> 'removed') then
    raise exception 'FAIL: deletion left active wardrobe data behind';
  end if;
  if (select count(*) from public.wardrobe_images where status = 'removed') <> 3 then
    raise exception 'FAIL: removed image tombstones were not retained';
  end if;
  if not exists (select 1 from public.outfit_items where item_id is null and item_name = 'Edited A shirt') then
    raise exception 'FAIL: deleted outfit item snapshot was lost';
  end if;
end;
$$;

-- Storage can finish an upload after its permission probe was rolled back.
-- Simulate that privileged late metadata commit AFTER the item was deleted.
-- This remains a fixture inside this transaction, not an actual stored file.
reset role;
insert into storage.objects (bucket_id,name,metadata)
values ('wardrobe','41111111-1111-4111-8111-111111111111/51111111-1111-4111-8111-111111111111/61111111-1111-4111-8111-111111111111.png','{"size":512,"mimetype":"image/png"}');
set local role authenticated;
do $$
begin
  if (select count(*) from public.list_wardrobe_cleanup()) <> 1 then
    raise exception 'FAIL: global cleanup cannot discover a late upload after item deletion';
  end if;
  if (select cleanup_images from public.get_wardrobe_maintenance()) <> 1 then
    raise exception 'FAIL: maintenance count misses late stored file';
  end if;
  begin
    perform public.finish_wardrobe_image_cleanup('61111111-1111-4111-8111-111111111111');
    raise exception 'FAIL: cleanup ignored a late file';
  exception when invalid_parameter_value then null; end;
end;
$$;
delete from storage.objects where bucket_id = 'wardrobe'
  and name = '41111111-1111-4111-8111-111111111111/51111111-1111-4111-8111-111111111111/61111111-1111-4111-8111-111111111111.png';
select public.finish_wardrobe_image_cleanup('61111111-1111-4111-8111-111111111111');
do $$
begin
  if exists (select 1 from public.list_wardrobe_cleanup())
      or (select cleanup_images from public.get_wardrobe_maintenance()) <> 0 then
    raise exception 'FAIL: late upload retry did not complete';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub','42222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"sub":"42222222-2222-4222-8222-222222222222","role":"authenticated"}',true);
do $$
begin
  if not exists (select 1 from public.wardrobe_items where name = 'User B jacket' and not deleting
      and image_id = '62222222-2222-4222-8222-222222222222') then
    raise exception 'FAIL: user B item changed through user A operations';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'wardrobe' and name like '42222222-%') then
    raise exception 'FAIL: user B image changed through user A operations';
  end if;
  if exists (select 1 from public.outfit_feedback where user_id <> auth.uid()) then
    raise exception 'FAIL: feedback SELECT isolation';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{"role":"authenticated"}',true);
do $$
begin
  if exists (select 1 from public.wardrobe_items) or exists (select 1 from public.wardrobe_images) then
    raise exception 'FAIL: missing user claim can read rows';
  end if;
  begin
    perform public.begin_wardrobe_delete('52222222-2222-4222-8222-222222222222');
    raise exception 'FAIL: missing user claim can execute lifecycle';
  exception when insufficient_privilege then null; end;
end;
$$;
reset role;
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
do $$
begin
  begin perform 1 from public.wardrobe_items; raise exception 'FAIL: anonymous clothing read';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.wardrobe_images; raise exception 'FAIL: anonymous image journal read';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.saved_outfits; raise exception 'FAIL: anonymous outfit read';
  exception when insufficient_privilege then null; end;
  begin perform public.begin_wardrobe_delete('52222222-2222-4222-8222-222222222222'); raise exception 'FAIL: anonymous lifecycle';
  exception when insufficient_privilege then null; end;
  if exists (select 1 from storage.objects where bucket_id = 'wardrobe') then
    raise exception 'FAIL: anonymous private image access';
  end if;
end;
$$;
reset role;
select 'PASS: wardrobe ownership, immutable private images, retryable replacement/deletion, outfit references and anonymous denial' as result;
rollback;

/* eslint-disable @typescript-eslint/no-require-imports */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs, projectRequire } = require('./load-ts.cjs');
const sharp = projectRequire('sharp');
const { NextRequest } = projectRequire('next/server');
const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ITEM_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const IMAGE_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const plain = value => JSON.parse(JSON.stringify(value));
const form = values => {
  const result = new FormData();
  for (const [key, value] of Object.entries(values)) result.set(key, value);
  return result;
};
const validFields = overrides => form({ id: ITEM_ID, name: '초록 니트', category: 'top', color: 'green', season: 'spring', style: 'casual', notes: '', ...overrides });
const basicMocks = { 'server-only': {} };

test('wardrobe validation normalizes text while accepting bounded Unicode names and notes', () => {
  const { validateWardrobeFields } = loadTs('src/lib/wardrobe/validation.ts');
  const result = validateWardrobeFields(validFields({ name: `  ${'😀'.repeat(80)}  `, notes: `  ${'가'.repeat(500)}  `, user_id: USER_B }));
  assert.equal(result.valid, true);
  assert.equal([...result.values.name].length, 80);
  assert.equal(result.values.notes.length, 500);
  assert.equal(Object.hasOwn(result.values, 'user_id'), false);
});

test('wardrobe validation rejects blank names, forged choices, overlong notes and file-valued text', () => {
  const { validateWardrobeFields } = loadTs('src/lib/wardrobe/validation.ts');
  const result = validateWardrobeFields(validFields({ name: new Blob(['name']), category: 'admin', color: 'invalid', season: '*', style: 'anything', notes: 'x'.repeat(501) }));
  assert.equal(result.valid, false);
  assert.deepEqual(Object.keys(result.fieldErrors).sort(), ['category', 'color', 'name', 'notes', 'season', 'style']);
  assert.ok(validateWardrobeFields(validFields({ name: '😀'.repeat(81) })).fieldErrors.name);
});

test('item IDs reject path injection and invalid UUID variants', () => {
  const { isUuid } = loadTs('src/lib/wardrobe/validation.ts');
  assert.equal(isUuid(ITEM_ID), true);
  for (const value of ['', '../wardrobe', `${ITEM_ID}/photo`, 'cccccccc-cccc-0ccc-0ccc-cccccccccccc', 'not-a-uuid']) assert.equal(isUuid(value), false);
});

test('upload validation rejects empty, oversized and unsupported images', () => {
  const { validateImageFile } = loadTs('src/lib/wardrobe/validation.ts');
  assert.equal(validateImageFile(new File(['x'], 'photo.png', { type: 'image/png' })), null);
  assert.ok(validateImageFile(new File([], 'empty.png', { type: 'image/png' })));
  assert.ok(validateImageFile(new File(['<svg/>'], 'picture.svg', { type: 'image/svg+xml' })));
  assert.ok(validateImageFile(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' })));
});

test('real image decoder resizes and strips private EXIF before storing WebP', async () => {
  const { normalizeWardrobeImage } = loadTs('src/lib/wardrobe/image.ts', { ...basicMocks, sharp });
  const input = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#285740' } })
    .withExif({ IFD0: { Artist: 'private-fixture-metadata' } }).jpeg().toBuffer();
  assert.ok((await sharp(input).metadata()).exif);
  const normalized = await normalizeWardrobeImage(new File([input], 'shirt.jpg', { type: 'image/jpeg' }));
  const metadata = await sharp(normalized).metadata();
  assert.equal(metadata.format, 'webp');
  assert.equal(metadata.width, 1600);
  assert.equal(metadata.height, 800);
  assert.equal(metadata.exif, undefined);
});

test('real image decoder rejects spoofed content types and corrupt content', async () => {
  const { normalizeWardrobeImage } = loadTs('src/lib/wardrobe/image.ts', { ...basicMocks, sharp });
  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#285740' } }).png().toBuffer();
  await assert.rejects(normalizeWardrobeImage(new File([png], 'fake.jpg', { type: 'image/jpeg' })));
  await assert.rejects(normalizeWardrobeImage(new File(['<script>not an image</script>'], 'fake.png', { type: 'image/png' })));
});

function queryHarness({ count = 25, countError = null, item = null, error = null, maintenance = { pending_images: 0, cleanup_images: 0 } } = {}) {
  const calls = [];
  let authCalls = 0;
  const supabase = { rpc(name) { calls.push({ rpc: name }); return { single: async () => ({ data: maintenance, error }) }; }, from(table) {
    const record = { table, filters: [], options: {}, range: null }; calls.push(record);
    const chain = {
      select(columns, options = {}) { record.columns = columns; record.options = options; return chain; },
      eq(key, value) { record.filters.push([key, value]); return chain; },
      order(...args) { (record.orders ||= []).push(args); return chain; },
      range(...args) { record.range = args; return chain; },
      maybeSingle: async () => ({ data: item, error }),
      then(resolve, reject) { return Promise.resolve({ data: [], count, error: record.options.head ? countError : error }).then(resolve, reject); },
    };
    return chain;
  } };
  const query = loadTs('src/lib/wardrobe/queries.ts', { ...basicMocks, '@/lib/auth/session': { requireUser: async () => { authCalls++; return { supabase, user: { id: USER_A } }; } } });
  return { ...query, calls, authCalls: () => authCalls };
}

test('list queries bind both count and rows to verified owner and allowed filters, clamp pagination', async () => {
  const query = queryHarness({ count: 25 });
  const result = await query.getWardrobeItems({ category: 'top', color: 'invalid', season: 'all', page: 999 });
  assert.equal(result.total, 25); assert.equal(result.page, 2); assert.equal(result.hasFilters, true);
  assert.equal(query.authCalls(), 1);
  assert.deepEqual(query.calls.map(row => row.filters), [
    [['user_id', USER_A], ['category', 'top'], ['season', 'all']],
    [['user_id', USER_A], ['category', 'top'], ['season', 'all']],
  ]);
  assert.deepEqual(query.calls[1].range, [24, 47]);
});

test('list returns no matches distinctly and propagates database failures', async () => {
  const empty = queryHarness({ count: 0 });
  const result = await empty.getWardrobeItems({ color: 'blue', page: -3 });
  assert.equal(result.total, 0); assert.equal(result.page, 1); assert.equal(result.hasFilters, true);
  await assert.rejects(queryHarness({ countError: { code: 'offline' } }).getWardrobeItems(), /불러오지 못했어요/);
});

test('detail refuses invalid IDs, scopes valid IDs to owner, and leaves missing rows missing', async () => {
  const query = queryHarness();
  assert.equal(await query.getWardrobeItem('../other'), null);
  assert.equal(query.calls.length, 0);
  assert.equal(await query.getWardrobeItem(ITEM_ID), null);
  assert.deepEqual(query.calls[0].filters, [['id', ITEM_ID], ['user_id', USER_A]]);
});

test('maintenance counts include durable late-upload cleanup through verified RPC', async () => {
  const query = queryHarness({ maintenance: { pending_images: 2, cleanup_images: 1 } });
  assert.deepEqual(plain(await query.getWardrobeMaintenance()), { pendingImages: 2, cleanupImages: 1 });
  assert.equal(query.authCalls(), 1);
  assert.deepEqual(query.calls, [{ rpc: 'get_wardrobe_maintenance' }]);
  await assert.rejects(queryHarness({ error: { code: 'offline' } }).getWardrobeMaintenance(), /불러오지 못했어요/);
});

const fixtureImage = overrides => ({ id: IMAGE_ID, user_id: USER_A, item_id: ITEM_ID, extension: 'webp', path: `${USER_A}/${ITEM_ID}/${IMAGE_ID}.webp`, status: 'pending', created_at: '2026-01-01T00:00:00Z', ...overrides });
const fixtureItem = overrides => ({ id: ITEM_ID, user_id: USER_A, name: '초록 니트', category: 'top', color: 'green', season: 'spring', style: 'casual', notes: '', image_id: IMAGE_ID, deleting: false, ...overrides });

function serviceHarness(options = {}) {
  const calls = [];
  const normalized = Buffer.from('normalized fixture bytes');
  const existing = options.existing === undefined ? fixtureItem() : options.existing;
  const prepared = options.prepared || fixtureImage();
  const cleanupImages = options.cleanupImages || [];
  let cleanupReads = 0;
  const chainResponse = record => {
    if (record.table === 'wardrobe_images') return record.options?.head
      ? { data: null, count: options.remaining ?? 0, error: null }
      : { data: cleanupImages, error: options.cleanupQueryError || null };
    if (record.operation === 'insert') return { data: null, error: options.insertError || null };
    if (record.operation === 'update') return { data: options.updated || existing || fixtureItem({ image_id: null }), error: options.updateError || null };
    return { data: existing, error: options.lookupError || null };
  };
  const supabase = {
    from(table) {
      const record = { kind: 'query', table, filters: [] }; calls.push(record);
      const chain = {
        select(columns, options) { record.columns = columns; record.options = options; return chain; },
        eq(key, value) { record.filters.push([key, value]); return chain; },
        order() { return chain; }, limit() { return chain; },
        insert(value) { record.operation = 'insert'; record.value = plain(value); return chain; },
        update(value) { record.operation = 'update'; record.value = plain(value); return chain; },
        maybeSingle: async () => chainResponse(record), single: async () => chainResponse(record),
        then(resolve, reject) { return Promise.resolve(chainResponse(record)).then(resolve, reject); },
      };
      return chain;
    },
    rpc(name, args) {
      calls.push({ kind: 'rpc', name, args: plain(args) });
      if (name === 'list_wardrobe_cleanup') {
        const response = { data: cleanupReads++ === 0 || options.remaining ? cleanupImages : [], error: options.cleanupQueryError || null };
        return { then(resolve, reject) { return Promise.resolve(response).then(resolve, reject); } };
      }
      const response = { data: name === 'prepare_wardrobe_image' ? prepared : fixtureItem(), error: options.rpcErrors?.[name] || null };
      return { single: async () => response, then(resolve, reject) { return Promise.resolve(response).then(resolve, reject); } };
    },
    storage: { from(bucket) { return {
      upload: async (path, bytes, config) => { calls.push({ kind: 'upload', bucket, path, bytes, config: plain(config) }); return { error: options.uploadError || null }; },
      download: async path => { calls.push({ kind: 'download', bucket, path }); return { data: options.downloadBytes === undefined ? null : new Blob([options.downloadBytes]), error: options.downloadError || null }; },
      remove: async paths => { calls.push({ kind: 'remove', bucket, paths: plain(paths) }); return { error: options.removeError || null }; },
    }; } },
  };
  const service = loadTs('src/lib/wardrobe/service.ts', { ...basicMocks, './image': { normalizeWardrobeImage: async () => normalized } });
  return { ...service, supabase, calls, normalized };
}

function saveForm(overrides = {}) {
  return validFields({ intent: 'edit', imageId: IMAGE_ID, image: new File(['image'], 'shirt.png', { type: 'image/png' }), ...overrides });
}

test('save rejects invalid inputs or another owner\'s missing row before writes', async () => {
  const invalid = serviceHarness();
  assert.equal((await invalid.saveWardrobe(invalid.supabase, USER_A, saveForm({ name: '' }))).status, 'error');
  assert.equal(invalid.calls.length, 0);
  const hidden = serviceHarness({ existing: null });
  assert.equal((await hidden.saveWardrobe(hidden.supabase, USER_A, saveForm())).status, 'error');
  assert.equal(hidden.calls.length, 1);
  assert.deepEqual(hidden.calls[0].filters, [['id', ITEM_ID], ['user_id', USER_A]]);
});

test('save derives ownership from verified identity and registers immutable image path before upload', async () => {
  const h = serviceHarness({ existing: null });
  const result = await h.saveWardrobe(h.supabase, USER_A, saveForm({ intent: 'create', user_id: USER_B, image_path: `${USER_B}/other.png` }));
  assert.equal(result.status, 'success');
  const inserted = h.calls.find(call => call.operation === 'insert');
  assert.equal(inserted.value.user_id, USER_A);
  assert.equal(Object.hasOwn(inserted.value, 'image_path'), false);
  const updated = h.calls.find(call => call.operation === 'update');
  assert.deepEqual(updated.filters, [['id', ITEM_ID], ['user_id', USER_A], ['deleting', false]]);
  assert.equal(Object.hasOwn(updated.value, 'user_id'), false);
  const preparedAt = h.calls.findIndex(call => call.name === 'prepare_wardrobe_image');
  const uploadedAt = h.calls.findIndex(call => call.kind === 'upload');
  assert.ok(preparedAt < uploadedAt);
  assert.deepEqual(h.calls[uploadedAt].config, { contentType: 'image/webp', cacheControl: '0', upsert: false });
  assert.equal(h.calls[uploadedAt].path, fixtureImage().path);
});

test('upload failure retains a resumable draft and never activates unknown or mismatched bytes', async () => {
  const h = serviceHarness({ existing: fixtureItem({ image_id: null }), uploadError: { message: 'failure' }, downloadBytes: Buffer.from('different bytes') });
  const result = await h.saveWardrobe(h.supabase, USER_A, saveForm());
  assert.equal(result.status, 'error');
  assert.equal(result.itemId, ITEM_ID);
  assert.match(result.message, /업로드하지 못했어요/);
  assert.equal(h.calls.some(call => call.name === 'activate_wardrobe_image'), false);
  assert.equal(h.calls.some(call => call.kind === 'remove'), false);
});

test('a lost upload response is recovered only when stored bytes match the same immutable operation', async () => {
  const h = serviceHarness({ existing: fixtureItem({ image_id: null }), uploadError: { code: 'Duplicate' }, downloadBytes: Buffer.from('normalized fixture bytes') });
  const result = await h.saveWardrobe(h.supabase, USER_A, saveForm());
  assert.equal(result.status, 'success');
  assert.ok(h.calls.some(call => call.kind === 'download'));
  assert.ok(h.calls.some(call => call.name === 'activate_wardrobe_image'));
});

test('activation failures stay retryable and completed image operations do not reupload', async () => {
  const failure = serviceHarness({ existing: fixtureItem({ image_id: null }), rpcErrors: { activate_wardrobe_image: { code: 'offline' } } });
  assert.equal((await failure.saveWardrobe(failure.supabase, USER_A, saveForm())).status, 'error');
  assert.equal(failure.calls.some(call => call.kind === 'remove'), false);
  const completed = serviceHarness();
  assert.equal((await completed.saveWardrobe(completed.supabase, USER_A, saveForm())).status, 'success');
  assert.equal(completed.calls.some(call => call.kind === 'upload' || call.name === 'prepare_wardrobe_image'), false);
});

test('cleanup uses exact owner paths, deletes physical files before journal finalization, and rejects path tampering', async () => {
  const h = serviceHarness({ cleanupImages: [fixtureImage({ status: 'cleanup' })] });
  assert.equal(await h.cleanupWardrobeImages(h.supabase, USER_A, ITEM_ID), true);
  assert.ok(h.calls.findIndex(call => call.kind === 'remove') < h.calls.findIndex(call => call.name === 'finish_wardrobe_image_cleanup'));
  const tampered = serviceHarness({ cleanupImages: [fixtureImage({ status: 'cleanup', path: `${USER_B}/secret.png` })] });
  assert.equal(await tampered.cleanupWardrobeImages(tampered.supabase, USER_A), false);
  assert.equal(tampered.calls.some(call => call.kind === 'remove' || (call.kind === 'rpc' && call.name !== 'list_wardrobe_cleanup')), false);
});

test('global cleanup retries late objects from removed tombstones even when the parent item is gone', async () => {
  const h = serviceHarness({ existing: null, cleanupImages: [fixtureImage({ status: 'removed' })] });
  assert.equal(await h.cleanupWardrobeImages(h.supabase, USER_A), true);
  assert.deepEqual(h.calls.find(call => call.name === 'list_wardrobe_cleanup').args, { p_item_id: null });
  assert.deepEqual(h.calls.find(call => call.kind === 'remove').paths, [fixtureImage().path]);
  assert.equal(h.calls.some(call => call.table === 'wardrobe_items'), false);
  assert.ok(h.calls.some(call => call.name === 'finish_wardrobe_image_cleanup'));
});

test('failed physical removal preserves journal and prevents final item deletion', async () => {
  const h = serviceHarness({ cleanupImages: [fixtureImage({ status: 'cleanup' })], removeError: { code: 'offline' }, remaining: 1 });
  const result = await h.deleteWardrobe(h.supabase, USER_A, ITEM_ID);
  assert.equal(result.status, 'error');
  assert.match(result.message, /삭제가 아직 완료되지 않았어요/);
  assert.ok(h.calls.some(call => call.name === 'begin_wardrobe_delete'));
  assert.equal(h.calls.some(call => call.name === 'finish_wardrobe_image_cleanup' || call.name === 'finish_wardrobe_delete'), false);
});

test('successful delete finishes only after files and journal cleanup, while missing items are idempotent', async () => {
  const h = serviceHarness({ cleanupImages: [fixtureImage({ status: 'cleanup' })] });
  assert.equal((await h.deleteWardrobe(h.supabase, USER_A, ITEM_ID)).status, 'success');
  const mutations = h.calls.filter(call => (call.kind === 'rpc' && call.name !== 'list_wardrobe_cleanup') || call.kind === 'remove').map(call => call.name || call.kind);
  assert.deepEqual(mutations, ['begin_wardrobe_delete', 'remove', 'finish_wardrobe_image_cleanup', 'finish_wardrobe_delete']);
  const missing = serviceHarness({ existing: null });
  assert.equal((await missing.deleteWardrobe(missing.supabase, USER_A, ITEM_ID)).status, 'success');
  assert.equal(missing.calls.some(call => call.kind === 'rpc'), false);
});

function imageRouteHarness({ user = { id: USER_A }, authError = null, item = { image_id: IMAGE_ID }, image = fixtureImage({ status: 'active' }), downloadError = null } = {}) {
  const calls = [];
  const supabase = {
    auth: { getUser: async () => ({ data: { user }, error: authError }) },
    from(table) {
      const record = { table, filters: [] }; calls.push(record);
      const chain = { select() { return chain; }, eq(key, value) { record.filters.push([key, value]); return chain; }, maybeSingle: async () => ({ data: table === 'wardrobe_items' ? item : image, error: null }) };
      return chain;
    },
    storage: { from(bucket) { return { download: async path => { calls.push({ bucket, path }); return { data: new Blob(['fixture-image']), error: downloadError }; } }; } },
  };
  const route = loadTs('src/app/api/wardrobe/[id]/image/route.ts', {
    ...basicMocks,
    '@/lib/wardrobe/service': { isOwnedImagePath: serviceHarness().isOwnedImagePath },
    '@/lib/supabase/route': { createRouteClient: () => ({ supabase, withSession: response => { response.headers.set('Cache-Control', 'private, no-store'); return response; } }) },
  });
  return { ...route, calls };
}
const imageRequest = () => new NextRequest(`http://localhost:3000/api/wardrobe/${ITEM_ID}/image`);
const imageParams = () => ({ params: Promise.resolve({ id: ITEM_ID }) });

test('image proxy denies anonymous and missing/foreign records without touching storage', async () => {
  const anon = imageRouteHarness({ user: null });
  assert.equal((await anon.GET(imageRequest(), imageParams())).status, 401);
  assert.equal(anon.calls.length, 0);
  for (const options of [{ item: null }, { image: fixtureImage({ user_id: USER_B }) }]) {
    const h = imageRouteHarness(options);
    assert.equal((await h.GET(imageRequest(), imageParams())).status, 404);
    assert.equal(h.calls.some(call => call.bucket), false);
  }
});

test('image proxy serves owner-bound images privately with anti-sniffing and same-origin policy', async () => {
  const h = imageRouteHarness();
  const response = await h.GET(imageRequest(), imageParams());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(response.headers.get('Content-Type'), 'image/webp');
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(response.headers.get('Cross-Origin-Resource-Policy'), 'same-origin');
  assert.equal(response.headers.get('Vary'), 'Cookie');
  assert.deepEqual(h.calls[0].filters, [['id', ITEM_ID], ['user_id', USER_A], ['deleting', false]]);
  assert.deepEqual(h.calls[1].filters, [['id', IMAGE_ID], ['user_id', USER_A], ['item_id', ITEM_ID], ['status', 'active']]);
  assert.equal(await response.text(), 'fixture-image');
});

test('every wardrobe server action authenticates independently and uses verified user ID', async () => {
  const calls = [];
  const redirect = location => { const error = new Error('redirect'); error.location = location; throw error; };
  const client = {};
  const actions = loadTs('src/app/wardrobe/actions.ts', {
    'next/navigation': { redirect }, 'next/cache': { revalidatePath: () => {} },
    '@/lib/auth/session': { requireUser: async () => { calls.push('auth'); return { supabase: client, user: { id: USER_A } }; } },
    '@/lib/wardrobe/service': {
      saveWardrobe: async (sdk, owner) => { assert.equal(sdk, client); assert.equal(owner, USER_A); calls.push('save'); return { status: 'success', itemId: ITEM_ID }; },
      deleteWardrobe: async (sdk, owner) => { assert.equal(sdk, client); assert.equal(owner, USER_A); calls.push('delete'); return { status: 'success' }; },
      cleanupWardrobeImages: async (sdk, owner) => { assert.equal(sdk, client); assert.equal(owner, USER_A); calls.push('cleanup'); return true; },
    },
  });
  const input = validFields({ user_id: USER_B, next: 'https://evil.test' });
  await assert.rejects(actions.saveWardrobeItem({ status: 'idle' }, input), error => error.location === `/wardrobe/${ITEM_ID}?notice=saved`);
  await assert.rejects(actions.deleteWardrobeItem({ status: 'idle' }, input), error => error.location === '/wardrobe?notice=deleted');
  assert.equal((await actions.retryWardrobeCleanup({ status: 'idle' }, input)).status, 'success');
  assert.deepEqual(calls, ['auth', 'save', 'auth', 'delete', 'auth', 'cleanup']);
});

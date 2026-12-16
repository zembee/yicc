// Migrate the app's JSON stores (Supabase Storage `participants-assets/data/…`) into Postgres tables.
//
//   node scripts/migrate-to-postgres.mjs            # dry run: shows what would be copied
//   node scripts/migrate-to-postgres.mjs --apply    # create tables + copy data
//   node scripts/migrate-to-postgres.mjs --apply --force   # also overwrite tables that already have rows
//
// Needs in .env.local: SUPABASE_DB_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
// After a successful --apply, set DATA_BACKEND=postgres in the deployment.
//
// Keep STORES in sync with src/lib/recordStore.ts.

import dotenv from 'dotenv';
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';

dotenv.config({ path: '.env.local', quiet: true });

const APPLY = process.argv.includes('--apply');
const FORCE = process.argv.includes('--force');

const str = (v) => (v === undefined || v === null || v === '' ? undefined : String(v));

const STORES = {
  events: { file: 'events.json', key: (r) => str(r.id) },
  privileges: { file: 'privileges.json', key: (r) => str(r.id) },
  missions: { file: 'missions.json', key: (r) => str(r.id) },
  privilege_redemptions: { file: 'privilege-redemptions.json', key: (r) => str(r.id), owner: (r) => r.memberId },
  event_checkins: { file: 'event-checkins.json', key: (r) => str(r.id), owner: (r) => r.memberId, event: (r) => r.eventId },
  member_roles: {
    file: 'member-roles.json',
    key: (r) => str(r.member_id) || str(r.participant_id) || str(r.line_user_id),
    owner: (r) => r.member_id || r.participant_id,
  },
  member_links: { file: 'member-links.json', key: (r) => str(r.line_user_id), owner: (r) => r.id },
  member_applications: { file: 'member-applications.json', key: (r) => str(r.line_user_id) },
  member_avatars: {
    file: 'member-avatars.json',
    key: (r) => (str(r.member_id) ? `m:${r.member_id}` : str(r.line_user_id) ? `l:${r.line_user_id}` : undefined),
    owner: (r) => r.member_id,
  },
  houses: { file: 'collection-houses.json', key: (r) => str(r.id) },
  news: { file: 'collection-news.json', key: (r) => str(r.id) },
  gallery: { file: 'collection-gallery.json', key: (r) => str(r.id) },
  notifications: { file: 'collection-notifications.json', key: (r) => str(r.id) },
  event_registrations: {
    file: 'collection-event-registrations.json',
    key: (r) => str(r.id),
    owner: (r) => r.profileId,
    event: (r) => r.eventId,
  },
  mission_submissions: {
    file: 'collection-mission-submissions.json',
    key: (r) => str(r.id),
    owner: (r) => r.profile_id,
    event: (r) => r.event_id,
  },
  chat_messages: { file: 'collection-chat-messages.json', key: (r) => str(r.id), thread: (r) => r.threadId },
};

const META_FILES = { 'member-applications-meta': 'member-applications-meta.json' };

function need(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing ${name} in .env.local`);
    process.exit(1);
  }
  return v;
}

const sb = createClient(need('NEXT_PUBLIC_SUPABASE_URL'), need('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false },
});
const bucket = sb.storage.from('participants-assets');

// Same lookup as readCloudJsonStore: newest version under data/<name>/, else legacy data/<file>.
async function readLegacyJson(filename) {
  const dir = `data/${filename.replace(/\.json$/i, '')}`;
  const { data: files } = await bucket.list(dir, { limit: 1, sortBy: { column: 'name', order: 'desc' } });
  const latest = files?.find((f) => f.name.endsWith('.json'));
  for (const target of [latest ? `${dir}/${latest.name}` : null, `data/${filename}`].filter(Boolean)) {
    const { data, error } = await bucket.download(target);
    if (!error && data) return { source: target, value: JSON.parse(await data.text()) };
  }
  return null;
}

function ddl(table) {
  return `
    CREATE TABLE IF NOT EXISTS public.${table} (
      id text PRIMARY KEY,
      data jsonb NOT NULL,
      owner_id text,
      event_id text,
      thread_id text,
      position double precision NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS ${table}_position_idx ON public.${table} (position DESC);
    CREATE INDEX IF NOT EXISTS ${table}_owner_idx ON public.${table} (owner_id);
    CREATE INDEX IF NOT EXISTS ${table}_event_idx ON public.${table} (event_id);
    CREATE INDEX IF NOT EXISTS ${table}_thread_idx ON public.${table} (thread_id);
    -- Server-only: reachable with the service role key, never with the public anon key.
    ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.${table} FROM anon, authenticated;
  `;
}

async function main() {
  // The dry run only reads Storage; the database is touched only with --apply.
  const client = APPLY ? new pg.Client({ connectionString: need('SUPABASE_DB_URL') }) : null;
  if (client) await client.connect();
  console.log(APPLY ? 'APPLY mode' : 'DRY RUN (pass --apply to write)');

  if (APPLY) {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.app_meta (
        key text PRIMARY KEY,
        value jsonb,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE public.app_meta ENABLE ROW LEVEL SECURITY;
      REVOKE ALL ON public.app_meta FROM anon, authenticated;
    `);
    for (const store of Object.keys(STORES)) await client.query(ddl(`app_${store}`));
  }

  for (const [store, def] of Object.entries(STORES)) {
    const table = `app_${store}`;
    const legacy = await readLegacyJson(def.file);
    if (!legacy || !Array.isArray(legacy.value)) {
      console.log(`${table.padEnd(28)} no legacy data → will be seeded by the app on first use`);
      continue;
    }
    const rows = legacy.value
      .map((rec, i) => ({ rec, key: def.key(rec), position: legacy.value.length - i }))
      .filter((r) => r.key);
    const dupes = rows.length - new Set(rows.map((r) => r.key)).size;
    const skipped = legacy.value.length - rows.length;

    let existing = 0;
    if (APPLY) {
      existing = Number((await client.query(`SELECT count(*) FROM public.${table}`)).rows[0].count);
    }
    const note = `${rows.length} records from ${legacy.source}` +
      (skipped ? `, ${skipped} without key skipped` : '') +
      (dupes ? `, ${dupes} duplicate keys (last wins)` : '');

    if (!APPLY) {
      console.log(`${table.padEnd(28)} would copy ${note}`);
      continue;
    }
    if (existing > 0 && !FORCE) {
      console.log(`${table.padEnd(28)} already has ${existing} rows → skipped (use --force to overwrite)`);
      continue;
    }

    await client.query('BEGIN');
    try {
      // Later array entries win on duplicate keys, matching how the JSON stores were read.
      const byKey = new Map(rows.map((r) => [r.key, r]));
      for (const { rec, key, position } of byKey.values()) {
        await client.query(
          `INSERT INTO public.${table} (id, data, owner_id, event_id, thread_id, position)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, owner_id = EXCLUDED.owner_id,
             event_id = EXCLUDED.event_id, thread_id = EXCLUDED.thread_id,
             position = EXCLUDED.position, updated_at = now()`,
          [key, rec, str(def.owner?.(rec)) ?? null, str(def.event?.(rec)) ?? null, str(def.thread?.(rec)) ?? null, position]
        );
      }
      // Present in storage = already initialised: the app must not seed mock data over it.
      await client.query(
        `INSERT INTO public.app_meta (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING`,
        [`seeded:${store}`, { migratedFrom: legacy.source, at: new Date().toISOString() }]
      );
      await client.query('COMMIT');
      console.log(`${table.padEnd(28)} copied ${note}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    }
  }

  for (const [metaKey, file] of Object.entries(META_FILES)) {
    const legacy = await readLegacyJson(file);
    if (!legacy) continue;
    if (APPLY) {
      await client.query(
        `INSERT INTO public.app_meta (key, value) VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
        [metaKey, legacy.value]
      );
    }
    console.log(`app_meta ${metaKey.padEnd(19)} ${APPLY ? 'copied' : 'would copy'} from ${legacy.source}`);
  }

  if (APPLY) {
    await client.query(`NOTIFY pgrst, 'reload schema'`);
    console.log('\nDone. Set DATA_BACKEND=postgres in the deployment, then redeploy.');
  }
  if (client) await client.end();
}

main().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});

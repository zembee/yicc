import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(ROOT, '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or Supabase key in .env.local');
  process.exit(1);
}

const EXECUTE = process.argv.includes('--execute');
const BUCKET = 'participants-assets';
const MAX_JSON_VERSIONS = 2;
const supabase = createClient(supabaseUrl, supabaseKey);

async function listAll(prefix) {
  const items = [];
  let offset = 0;
  const limit = 1000;

  while (true) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefix, {
      limit,
      offset,
      sortBy: { column: 'name', order: 'desc' },
    });
    if (error) {
      throw new Error(`Failed to list ${prefix}: ${error.message}`);
    }
    if (!data || data.length === 0) break;
    items.push(...data);
    if (data.length < limit) break;
    offset += limit;
  }

  return items;
}

async function collectObsoleteImages(folder) {
  const entries = await listAll(folder);
  const webpBases = new Set(
    entries
      .filter((e) => e.name.toLowerCase().endsWith('.webp'))
      .map((e) => e.name.replace(/\.webp$/i, '').toLowerCase())
  );

  const toDelete = [];
  for (const entry of entries) {
    if (!entry.id) continue; // skip sub-folder placeholders
    const lower = entry.name.toLowerCase();
    const match = lower.match(/\.(jpg|jpeg|png)$/);
    if (!match) continue;
    const base = lower.slice(0, -match[0].length);
    if (webpBases.has(base)) {
      toDelete.push({
        path: `${folder}/${entry.name}`,
        size: Number(entry.metadata?.size || 0),
      });
    }
  }
  return toDelete;
}

async function collectOldJsonVersions() {
  const dirs = await listAll('data');
  const toDelete = [];

  for (const dir of dirs) {
    if (dir.id) continue; // skip top-level files
    const subDir = `data/${dir.name}`;
    const files = await listAll(subDir);
    const jsonFiles = files.filter((f) => f.id && f.name.endsWith('.json'));
    for (const oldFile of jsonFiles.slice(MAX_JSON_VERSIONS)) {
      toDelete.push({
        path: `${subDir}/${oldFile.name}`,
        size: Number(oldFile.metadata?.size || 0),
      });
    }
  }

  return toDelete;
}

async function removeInBatches(paths) {
  const batchSize = 100;
  let removed = 0;

  for (let i = 0; i < paths.length; i += batchSize) {
    const batch = paths.slice(i, i + batchSize);
    const { error } = await supabase.storage.from(BUCKET).remove(batch);
    if (error) {
      console.error(`Failed to remove batch starting at ${i}: ${error.message}`);
    } else {
      removed += batch.length;
    }
  }

  return removed;
}

async function main() {
  console.log(`Mode: ${EXECUTE ? 'EXECUTE (will delete files)' : 'DRY RUN (no files deleted)'}`);

  const obsoleteParticipants = await collectObsoleteImages('participants');
  const obsoleteLogos = await collectObsoleteImages('logos');
  const obsoleteAbout = await collectObsoleteImages('about');
  const oldJson = await collectOldJsonVersions();

  const allTargets = [
    ...obsoleteParticipants,
    ...obsoleteLogos,
    ...obsoleteAbout,
    ...oldJson,
  ];

  const totalBytes = allTargets.reduce((sum, item) => sum + item.size, 0);
  const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);

  console.log(`Found ${obsoleteParticipants.length} obsolete images in participants/`);
  console.log(`Found ${obsoleteLogos.length} obsolete images in logos/`);
  console.log(`Found ${obsoleteAbout.length} obsolete images in about/`);
  console.log(`Found ${oldJson.length} old JSON snapshots in data/*/`);
  console.log(`Total to remove: ${allTargets.length} files (${totalMb} MB)`);

  if (!EXECUTE || allTargets.length === 0) {
    if (!EXECUTE && allTargets.length > 0) {
      console.log('Re-run with --execute to delete these files.');
    }
    return;
  }

  const removed = await removeInBatches(allTargets.map((t) => t.path));
  console.log(`Removed ${removed} / ${allTargets.length} files.`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

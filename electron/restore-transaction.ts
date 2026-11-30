import { createHash } from 'node:crypto';
import { closeSync, fsyncSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';

const folders = ['data', 'assets'] as const;
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const fingerprints = z.strictObject({ data: digest, assets: digest });
const planSchema = z.strictObject({
  version: z.literal(1), id: z.uuid(), preserved: z.string().regex(/^replaced-\d{8}-\d{6}-[a-f0-9]{8}$/),
  old: z.strictObject({ data: digest.nullable(), assets: digest.nullable() }), candidate: fingerprints,
});
const commitSchema = z.strictObject({ plan: digest, installed: fingerprints });
const envelopeSchema = z.strictObject({ payload: z.string(), sha256: digest });
type Plan = z.infer<typeof planSchema>;
const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export function present(path: string) {
  try { return lstatSync(path); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

function syncDirectory(path: string) {
  // Node cannot flush a directory handle on Windows. Files are flushed before publication.
  if (process.platform === 'win32') return;
  const fd = openSync(path, 'r');
  try { fsyncSync(fd); } finally { closeSync(fd); }
}

function move(from: string, to: string) {
  renameSync(from, to);
  syncDirectory(dirname(from));
  if (dirname(from) !== dirname(to)) syncDirectory(dirname(to));
}

function writeDurable(path: string, content: string) {
  const fd = openSync(path, 'wx');
  try { writeFileSync(fd, content); fsyncSync(fd); } finally { closeSync(fd); }
}

export function publishRestoreRequest(path: string, content: string, token: string) {
  const partial = join(dirname(path), `request-${token}.partial`);
  try {
    writeDurable(partial, content);
    move(partial, path);
  } finally { rmSync(partial, { force: true }); }
}

function writeRecord(path: string, record: object) {
  const payload = JSON.stringify(record);
  const partial = path + '.partial';
  writeDurable(partial, JSON.stringify({ payload, sha256: hash(payload) }));
  move(partial, path);
}

function readRecord<T>(path: string, schema: z.ZodType<T>) {
  if (!lstatSync(path).isFile()) throw new Error('Invalid restore record file.');
  const { payload, sha256 } = envelopeSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
  if (hash(payload) !== sha256) throw new Error('Restore record checksum mismatch.');
  return { value: schema.parse(JSON.parse(payload)), sha256 };
}

function fingerprint(root: string, ignoreShm: boolean): string | null {
  if (!present(root)) return null;
  const tree = createHash('sha256');
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  function visit(path: string, segments: string[]) {
    const info = lstatSync(path);
    if (info.isDirectory()) {
      tree.update(JSON.stringify(['dir', segments]));
      for (const name of readdirSync(path).sort()) {
        // SQLite recreates this coordination file. The database and WAL are both hashed.
        if (ignoreShm && segments.length === 0 && name === 'app.sqlite3-shm') continue;
        visit(join(path, name), [...segments, name]);
      }
    } else if (info.isFile()) {
      const fd = openSync(path, 'r');
      const file = createHash('sha256');
      try {
        let bytes: number;
        while ((bytes = readSync(fd, buffer))) file.update(buffer.subarray(0, bytes));
      } finally { closeSync(fd); }
      tree.update(JSON.stringify(['file', segments, file.digest('hex')]));
    } else throw new Error('Restore folders must contain regular files and directories.');
  }
  if (!lstatSync(root).isDirectory()) throw new Error('Invalid restore folder.');
  visit(root, []);
  return tree.digest('hex');
}

const pair = (root: string) => ({
  data: fingerprint(join(root, 'data'), true), assets: fingerprint(join(root, 'assets'), false),
});
const matches = (a: Plan['old'], b: Plan['old']) => a.data === b.data && a.assets === b.assets;
const activeAt = (root: string) => join(root, 'restore', 'transaction');
const guardAt = (root: string) => join(root, 'restore', 'swap-active');

function recoveryError(root: string, cause: unknown) {
  return new Error(`중단된 백업 복원의 데이터와 이미지를 확인할 수 없습니다. 앱을 종료하고 아래 폴더 전체를 별도 위치에 복사해 주세요. 업데이트 전 전체 ZIP이 있으면 별도 프로필에서 먼저 확인해 주세요. 복구 사본이 있는 폴더: ${root}`, { cause });
}

function finish(root: string, plan: Plan, committed: boolean) {
  const active = activeAt(root);
  const parent = dirname(active);
  const retired = join(parent, `${committed ? 'completed' : 'recovered'}-${plan.id}`);
  rmSync(join(parent, 'pending.json'), { force: true });
  rmSync(guardAt(root), { force: true });
  syncDirectory(parent);
  move(active, retired);
  if (committed) {
    try { rmSync(join(retired, 'candidate'), { recursive: true, force: true }); }
    catch (error) { console.error('[restore-cleanup]', error); }
  }
}

function rollBack(root: string, plan: Plan) {
  const active = activeAt(root);
  const preserved = join(root, 'backups', plan.preserved);
  const displaced = join(active, 'displaced');
  const locations = folders.map(folder => {
    const live = join(root, folder);
    const old = join(preserved, folder);
    const holding = join(displaced, folder);
    const oldMoved = !!present(old);
    const liveExists = !!present(live);
    const mustMoveLive = liveExists && (oldMoved || plan.old[folder] === null);
    if (fingerprint(oldMoved ? old : live, folder === 'data') !== plan.old[folder] &&
        (oldMoved || plan.old[folder] !== null))
      throw new Error(`Missing or changed previous ${folder}.`);
    if (mustMoveLive && present(holding)) throw new Error(`Ambiguous ${folder} during recovery.`);
    return { live, old, holding, oldMoved, mustMoveLive };
  });
  // Validate both previous folders before moving either one. Renames can be replayed after termination.
  mkdirSync(displaced, { recursive: true });
  for (const entry of locations) {
    if (entry.mustMoveLive) move(entry.live, entry.holding);
    if (entry.oldMoved) move(entry.old, entry.live);
  }
  if (!matches(pair(root), plan.old)) throw new Error('Previous profile did not verify after rollback.');
  finish(root, plan, false);
}

export function recoverRestore(root: string): { notice?: string; warning?: string } | undefined {
  const active = activeAt(root);
  try {
    const directory = present(active);
    if (!directory) {
      if (present(guardAt(root))) throw new Error('The active restore plan is missing.');
      return;
    }
    if (!directory.isDirectory()) throw new Error('Invalid active restore directory.');
    const { value: plan, sha256 } = readRecord(join(active, 'plan.json'), planSchema);
    const commit = join(active, 'commit.json');
    if (present(commit)) {
      const { value } = readRecord(commit, commitSchema);
      if (value.plan !== sha256 || !matches(pair(root), value.installed)) throw new Error('Committed profile did not verify.');
      finish(root, plan, true);
      return { notice: `백업에서 복원했습니다. 이전 데이터는 ${join(root, 'backups', plan.preserved)}에 보존했습니다.` };
    }
    rollBack(root, plan);
    return { warning: '중단된 백업 복원을 취소하고 검증된 이전 데이터로 되돌렸습니다.' };
  } catch (error) { throw recoveryError(root, error); }
}

export function replaceProfile(root: string, token: string, staging: string, preservedName: string, initialize: () => void) {
  const active = activeAt(root);
  const preserved = join(root, 'backups', preservedName);
  const preparation = join(dirname(active), `preparing-${token}`);
  try {
    const plan = planSchema.parse({
      version: 1, id: token, preserved: preservedName, old: pair(root), candidate: pair(staging),
    });
    mkdirSync(preparation);
    mkdirSync(dirname(preserved), { recursive: true });
    syncDirectory(root);
    mkdirSync(preserved);
    writeDurable(join(preserved, 'README.txt'), '복원 전에 쓰던 데이터입니다. 앱을 종료하고 data와 assets를 같은 시점의 한 쌍으로 별도 프로필에 복사해 확인하세요.\n');
    syncDirectory(preserved);
    syncDirectory(dirname(preserved));
    writeRecord(join(preparation, 'plan.json'), plan);
    move(staging, join(preparation, 'candidate'));
    move(preparation, active);
    writeDurable(guardAt(root), token);
    syncDirectory(dirname(active));

    for (const folder of folders) if (plan.old[folder] !== null) move(join(root, folder), join(preserved, folder));
    for (const folder of folders) move(join(active, 'candidate', folder), join(root, folder));
    if (!matches(pair(root), plan.candidate)) throw new Error('Installed backup differs from the verified candidate.');
    initialize();
    // Thumbnail keys can be shared by both generations. Remove the old cache before any new read.
    const cached = join(root, 'cache', 'thumbnails');
    if (present(cached)) move(cached, join(preserved, 'thumbnails'));
    const installed = fingerprints.parse(pair(root));
    const { sha256 } = readRecord(join(active, 'plan.json'), planSchema);
    writeRecord(join(active, 'commit.json'), { plan: sha256, installed });
  } catch (error) {
    console.error('[restore-swap]', error);
    const recovered = recoverRestore(root);
    if (recovered) return recovered;
    // Publication has not happened. The only changes were to backup and preparation paths.
    rmSync(join(dirname(active), 'pending.json'), { force: true });
    return { warning: '백업을 교체하지 못했습니다. 백업 파일과 저장 공간을 확인해 주세요. 현재 데이터를 그대로 열었습니다.' };
  }
  return recoverRestore(root)!;
}

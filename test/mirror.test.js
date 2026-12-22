'use strict';
// The mirror (task 359), offline: tools/mirror.js against the examples' recorded chain answers and
// batch files, each changed one way at a time; tools/mirror-run.sh against a real git remote on disk;
// the workflow file read as it is written. Refusals first: a file that is not the one both chains
// hold must never be written.
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = path.join(__dirname, '..');
const EX = path.join(REPO, 'examples');
const MIRROR = require(process.env.GVS_PUBLIC_MIRROR_UNDER_TEST || '../tools/mirror.js');
const RUN_SCRIPT = process.env.GVS_PUBLIC_MIRROR_RUN_UNDER_TEST || path.join(REPO, 'tools', 'mirror-run.sh');
const WORKFLOW = process.env.GVS_PUBLIC_MIRROR_WORKFLOW_UNDER_TEST || path.join(REPO, '.github', 'workflows', 'mirror.yml');
const CI = process.env.GVS_PUBLIC_CI_UNDER_TEST || path.join(REPO, '.github', 'workflows', 'ci.yml');

const DAY1 = '2035-01-01'; const DAY2 = '2035-01-02'; const DAY3 = '2035-01-03';
const DAY_WORD = { [DAY1]: '0000000000000000000000000000000000000000000000000000000000005cbd', [DAY2]: '0000000000000000000000000000000000000000000000000000000000005cbe', [DAY3]: '0000000000000000000000000000000000000000000000000000000000005cbf' };
const SEL = { lastDay: '0x6b0c932d', getRecord: '0x91890e42', retired: '0x2eb38ae0', lastGoodDay: '0xafeabbd1' };
const answers = JSON.parse(fs.readFileSync(path.join(EX, 'chain-answers.json'), 'utf8'));
const pins = JSON.parse(fs.readFileSync(path.join(EX, 'pins', 'contracts.json'), 'utf8'));
const ADDRESS = { a: pins.dev.a.contracts[0].address.toLowerCase(), b: pins.dev.b.contracts[0].address.toLowerCase() };
const fileOf = (date) => fs.readFileSync(path.join(EX, 'batches', `${date}.json`));
const sha = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

const tmp = (what = 'gvs-mirror-') => fs.mkdtempSync(path.join(os.tmpdir(), what));
const keyParts = (k) => { const [method, ...rest] = k.split(' '); return { method, params: JSON.parse(rest.join(' ')) }; };

/** The examples' chain answers, changed by `edit(chain, selector, dayWord, value) -> value | undefined (drop)`, in a file. */
function answersFile(edit = () => {}) {
    const out = { ...answers, answers: {} };
    for (const [k, v] of Object.entries(answers.answers)) {
        const { method, params } = keyParts(k);
        let value = v;
        if (method === 'eth_call') {
            const chain = params[0].to.toLowerCase() === ADDRESS.a ? 'a' : 'b';
            const data = params[0].data;
            const got = edit(chain, data.slice(0, 10), data.slice(10, 74), v);
            if (got === null) continue;
            if (got !== undefined) value = got;
        }
        out.answers[k] = value;
    }
    const file = path.join(tmp(), 'answers.json');
    fs.writeFileSync(file, JSON.stringify(out));
    return file;
}
/** The chains hold days up to `date` only. */
const holdingUpTo = (date) => answersFile((chain, sel, w, v) => (sel === SEL.lastDay ? '0x' + DAY_WORD[date] : undefined));
/** A record's batch file hash replaced, on one chain or both. */
function withBatchHash(date, hashHex, chains = ['a', 'b']) {
    return answersFile((chain, sel, w, v) => {
        if (sel !== SEL.getRecord || w !== DAY_WORD[date] || !chains.includes(chain)) return undefined;
        return v.slice(0, 2 + 64 * 2) + hashHex + v.slice(2 + 64 * 3);
    });
}
/** A folder serving the examples' files, with some replaced or left out. */
function sourceDir(replace = {}) {
    const dir = tmp();
    for (const date of [DAY1, DAY2, DAY3]) {
        if (replace[date] === null) continue;
        fs.writeFileSync(path.join(dir, `${date}.json`), replace[date] !== undefined ? replace[date] : fileOf(date));
    }
    return dir;
}
function argv(out, over = {}) {
    const a = { '--out': out, '--env': 'dev', '--pins': path.join(EX, 'pins'), '--chain-answers': path.join(EX, 'chain-answers.json'), '--source-dir': path.join(EX, 'batches'), ...over };
    return Object.entries(a).filter(([, v]) => v !== null).flat();
}
async function run(args, options = {}) {
    const lines = [];
    const code = await MIRROR.main(args, { out: (l) => lines.push(l), ...options });
    return { code, lines, text: lines.join('\n'), last: lines[lines.length - 1] };
}
const mirrored = (out) => { try { return fs.readdirSync(path.join(out, 'records')).sort(); } catch (e) { return []; } };
const tampered = () => { const b = Buffer.from(fileOf(DAY2)); b[b.length - 2] = b[b.length - 2] === 0x5d ? 0x7d : 0x5d; return b; };

// ═══ refusals first ═══════════════════════════════════════════════════════════════════════════════

test('TAMPERED: one changed byte in a day\'s file is REFUSED (exit 1), naming the day and both hashes; the day is not written, nor any after it; the days before it are; the next run with the true file finishes', async () => {
    const out = tmp();
    const bad = tampered();
    let r = await run(argv(out, { '--source-dir': sourceDir({ [DAY2]: bad }) }));
    assert.strictEqual(r.code, 1, r.text);
    assert.match(r.last, new RegExp(`^REFUSED: the file the record CDN serves for ${DAY2} is NOT the one both chains hold: its SHA-256 is 0x${sha(bad)}, the chains hold 0x${sha(fileOf(DAY2))}\\. It was not written \\(1 day\\(s\\) before it were mirrored, up to ${DAY1}\\)$`));
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`]);
    r = await run(argv(out));
    assert.strictEqual(r.code, 0, r.text);
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`, `${DAY2}.json`, `${DAY3}.json`]);
    for (const d of [DAY1, DAY2, DAY3]) assert.ok(fs.readFileSync(path.join(out, 'records', `${d}.json`)).equals(fileOf(d)), d);
});

test('THE CHAINS DISAGREE: when the two records of a day name different batch files, that day is REFUSED and nothing is written for it', async () => {
    const out = tmp();
    const r = await run(argv(out, { '--chain-answers': withBatchHash(DAY2, 'ab'.repeat(32), ['b']) }));
    assert.strictEqual(r.code, 1, r.text);
    assert.match(r.last, new RegExp(`^REFUSED: the two chains hold DIFFERENT batch files for ${DAY2} \\(Example A 0x${sha(fileOf(DAY2))}, Example B 0x${'ab'.repeat(32)}\\)`));
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`]);
});

test('BOTH CHAINS VOUCH FOR A FILE THAT IS NOT A SOUND BATCH FILE, or for another day\'s file: REFUSED, not written', async () => {
    const junk = Buffer.from('{"date":"2035-01-02","name":"someone"}');
    let out = tmp();
    let r = await run(argv(out, { '--chain-answers': withBatchHash(DAY2, sha(junk)), '--source-dir': sourceDir({ [DAY2]: junk }) }));
    assert.strictEqual(r.code, 1, r.text);
    assert.match(r.last, new RegExp(`^REFUSED: the file of ${DAY2} is the one both chains hold but is not a sound batch file`));
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`]);
    out = tmp();
    r = await run(argv(out, { '--chain-answers': withBatchHash(DAY2, sha(fileOf(DAY3))), '--source-dir': sourceDir({ [DAY2]: fileOf(DAY3) }) }));
    assert.strictEqual(r.code, 1, r.text);
    assert.match(r.last, new RegExp(`^REFUSED: the file served as ${DAY2} is the batch file of ${DAY3}`));
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`]);
});

test('INCOMPLETE (exit 2), nothing written for the day: the CDN does not have it; a chain cannot be read; no contract or no CDN pinned; a pinned CDN that is not a bare https host', async () => {
    let out = tmp();
    let r = await run(argv(out, { '--source-dir': sourceDir({ [DAY2]: null }) }));
    assert.strictEqual(r.code, 2, r.text);
    assert.match(r.last, new RegExp(`^INCOMPLETE: the record CDN answered 404 for ${DAY2} \\(1 day\\(s\\) before it were mirrored, up to ${DAY1}\\)$`));
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`]);

    out = tmp();
    r = await run(argv(out, { '--chain-answers': answersFile((chain, sel, w) => (sel === SEL.getRecord && w === DAY_WORD[DAY2] && chain === 'a' ? null : undefined)) }));
    assert.strictEqual(r.code, 2, r.text);
    assert.match(r.last, new RegExp(`^INCOMPLETE: Example A: the record of ${DAY2} could not be read \\(unreachable`));
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`]);

    out = tmp();
    r = await run(argv(out, { '--env': 'prd' }));
    assert.strictEqual(r.code, 2, r.text);
    assert.match(r.last, /^INCOMPLETE: no contract is pinned for prd yet$/);

    const pinsDir = tmp();
    for (const n of fs.readdirSync(path.join(EX, 'pins'))) fs.copyFileSync(path.join(EX, 'pins', n), path.join(pinsDir, n));
    for (const [value, why] of [
        [{ dev: null, stg: null, prd: null }, /^INCOMPLETE: no record CDN is pinned for dev yet/],
        [{ dev: 'http://d1.cloudfront.net', stg: null, prd: null }, /^INCOMPLETE: the record CDN pinned for dev is not an https address with nothing after the host$/],
        [{ dev: 'https://d1.cloudfront.net/records', stg: null, prd: null }, /^INCOMPLETE: the record CDN pinned for dev is not an https address/],
    ]) {
        fs.writeFileSync(path.join(pinsDir, 'record-source.json'), JSON.stringify(value));
        r = await run(argv(tmp(), { '--pins': pinsDir, '--source-dir': null }), { fetchBytes: async () => { throw new Error('the CDN was asked'); } });
        assert.strictEqual(r.code, 2, r.text);
        assert.match(r.last, why);
    }
});

// ═══ what it does ═════════════════════════════════════════════════════════════════════════════════

test('every day both chains hold is mirrored, oldest first, byte for byte, from <CDN>/records/<date>.json; a second run finds nothing to do', async () => {
    const pinsDir = tmp();
    for (const n of fs.readdirSync(path.join(EX, 'pins'))) fs.copyFileSync(path.join(EX, 'pins', n), path.join(pinsDir, n));
    fs.writeFileSync(path.join(pinsDir, 'record-source.json'), JSON.stringify({ dev: 'https://d111111abcdef8.cloudfront.net', stg: null, prd: null }));
    const asked = [];
    const fetchBytes = async (url) => { asked.push(url); return { status: 200, bytes: fileOf(url.slice(-15, -5)) }; };
    const out = tmp();
    let r = await run(argv(out, { '--pins': pinsDir, '--source-dir': null }), { fetchBytes });
    assert.strictEqual(r.code, 0, r.text);
    assert.deepStrictEqual(asked, [DAY1, DAY2, DAY3].map((d) => `https://d111111abcdef8.cloudfront.net/records/${d}.json`));
    assert.deepStrictEqual(r.lines.filter((l) => l.includes('MIRRORED')).map((l) => l.trim().split(/\s+/)[1]), [DAY1, DAY2, DAY3]);
    assert.match(r.last, new RegExp(`^DONE: 3 day\\(s\\) mirrored, up to ${DAY3}$`));
    for (const d of [DAY1, DAY2, DAY3]) assert.ok(fs.readFileSync(path.join(out, 'records', `${d}.json`)).equals(fileOf(d)), d);
    assert.deepStrictEqual(fs.readdirSync(path.join(out, 'records')).sort(), [DAY1, DAY2, DAY3].map((d) => `${d}.json`), 'something besides the day files was left behind');
    asked.length = 0;
    r = await run(argv(out, { '--pins': pinsDir, '--source-dir': null }), { fetchBytes });
    assert.strictEqual(r.code, 0, r.text);
    assert.deepStrictEqual(asked, []);
    assert.match(r.last, new RegExp(`^DONE: every day both chains hold is mirrored, up to ${DAY3}$`));
});

test('A SKIPPED RUN IS CAUGHT UP: the chains held one day at the last run; two days later the next run takes both missing days, in date order, and nothing else', async () => {
    const out = tmp();
    let r = await run(argv(out, { '--chain-answers': holdingUpTo(DAY1) }));
    assert.strictEqual(r.code, 0, r.text);
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`]);
    const before = fs.statSync(path.join(out, 'records', `${DAY1}.json`)).mtimeMs;
    r = await run(argv(out));
    assert.strictEqual(r.code, 0, r.text);
    assert.deepStrictEqual(r.lines.filter((l) => l.includes('MIRRORED')).map((l) => l.trim().split(/\s+/)[1]), [DAY2, DAY3]);
    assert.match(r.text, new RegExp(`2 day\\(s\\) to mirror, from ${DAY2}`));
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`, `${DAY2}.json`, `${DAY3}.json`]);
    assert.strictEqual(fs.statSync(path.join(out, 'records', `${DAY1}.json`)).mtimeMs, before, 'the day mirrored before was written again');
});

test('only days BOTH chains hold: a day one chain does not hold yet is left for a later run', async () => {
    const out = tmp();
    const r = await run(argv(out, { '--chain-answers': answersFile((chain, sel) => (sel === SEL.lastDay && chain === 'b' ? '0x' + DAY_WORD[DAY2] : undefined)) }));
    assert.strictEqual(r.code, 0, r.text);
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`, `${DAY2}.json`]);
});

test('a RETIRED contract counts only up to its last good day: the days after it are not mirrored from it', async () => {
    const out = tmp();
    const r = await run(argv(out, { '--chain-answers': answersFile((chain, sel) => (sel === SEL.retired ? '0x' + '0'.repeat(63) + '1' : sel === SEL.lastGoodDay ? '0x' + DAY_WORD[DAY2] : undefined)) }));
    assert.strictEqual(r.code, 0, r.text);
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`, `${DAY2}.json`]);
    assert.match(r.text, new RegExp(`Example A +holds ${DAY1} to ${DAY2}`));
});

test('a file already in records/ is never read or rewritten (the watcher compares the mirror with the stored files)', async () => {
    const out = tmp();
    fs.mkdirSync(path.join(out, 'records'));
    fs.writeFileSync(path.join(out, 'records', `${DAY2}.json`), 'what was there');
    const r = await run(argv(out));
    assert.strictEqual(r.code, 0, r.text);
    assert.strictEqual(fs.readFileSync(path.join(out, 'records', `${DAY2}.json`), 'utf8'), 'what was there');
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`, `${DAY2}.json`, `${DAY3}.json`]);
});

test('a long catch-up is spread over runs, oldest first, and each run says how many days are left', async () => {
    const out = tmp();
    let r = await run(argv(out), { maxDays: 2 });
    assert.strictEqual(r.code, 0, r.text);
    assert.match(r.text, /3 day\(s\) to mirror, from 2035-01-01; 2 in this run, the rest in the next/);
    assert.match(r.last, new RegExp(`^DONE: 2 day\\(s\\) mirrored, up to ${DAY2}; 1 day\\(s\\) left for the next run$`));
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`, `${DAY2}.json`]);
    r = await run(argv(out), { maxDays: 2 });
    assert.deepStrictEqual(mirrored(out), [`${DAY1}.json`, `${DAY2}.json`, `${DAY3}.json`]);
    assert.ok(MIRROR.MAX_DAYS_PER_RUN >= 30 && MIRROR.MAX_DAYS_PER_RUN <= 400);
});

test('the replaced pins, chains and files are each said, on every run; prd is the default environment', async () => {
    const r = await run(argv(tmp(), { '--env': null }));
    assert.match(r.lines[0], /environment prd$/);
    const all = (await run(argv(tmp()))).text;
    assert.match(all, /WARNING: the pins are NOT this repository's own/);
    assert.match(all, /WARNING: the chain answers are REPLAYED/);
    assert.match(all, /WARNING: the files are read from the folder .*, NOT from the record CDN/);
});

// ═══ the run: the records branch on a real git remote ═════════════════════════════════════════════

// This suite also runs inside the repository's commit hook, and git hands a hook GIT_INDEX_FILE=.git/index
// and more (GIT_DIR too, from a linked worktree). Passed on, they point every git command below at another
// index, and in the run's worktree `.git` is a file, so its commit fails (2026-12-21). So no git variable
// from outside reaches git or the run: only the ones set here.
const gitEnv = (outside = process.env) => ({
    ...Object.fromEntries(Object.entries(outside).filter(([k]) => !k.startsWith('GIT_'))),
    GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0',
});
const GIT_ENV = gitEnv();
function git(cwd, ...args) {
    const r = spawnSync('git', args, { cwd, env: GIT_ENV, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout.trim();
}
/** A remote holding this repository on main, and a shallow clone of it, as the workflow's checkout makes. */
function remoteAndClone() {
    const top = tmp('gvs-mirror-git-');
    const seed = path.join(top, 'seed');
    // dereference: run from the mutation runner's mirror, the folders beside this file are links into the
    // real repository, and a copied link would let the next line write through it.
    fs.cpSync(REPO, seed, { recursive: true, dereference: true, filter: (src) => !/[\\/](\.git|node_modules)([\\/]|$)/.test(src) });
    fs.copyFileSync(RUN_SCRIPT, path.join(seed, 'tools', 'mirror-run.sh'));
    git(seed, 'init', '--quiet', '-b', 'main');
    git(seed, 'add', '-A');
    git(seed, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '--quiet', '-m', 'main');
    const remote = path.join(top, 'remote.git');
    git(top, 'clone', '--quiet', '--bare', seed, remote);
    const clone = path.join(top, 'clone');
    git(top, 'clone', '--quiet', '--depth', '1', '--branch', 'main', `file://${remote}`, clone);
    return { top, remote, clone, main: git(remote, 'rev-parse', 'refs/heads/main') };
}
function runScript(clone, nodeArgs, extraEnv = {}, outside = process.env) {
    const r = spawnSync('bash', [path.join(clone, 'tools', 'mirror-run.sh')], {
        cwd: clone, encoding: 'utf8',
        env: { ...gitEnv(outside), MIRROR_ENV: 'dev', MIRROR_NODE_ARGS: nodeArgs, ...extraEnv },
    });
    return { code: r.status, text: `${r.stdout}\n${r.stderr}` };
}
const nodeArgs = (answersPath, sourcePath) => `--pins ${path.join(EX, 'pins')} --chain-answers ${answersPath} --source-dir ${sourcePath}`;
const branchFiles = (remote) => git(remote, 'ls-tree', '-r', '--name-only', 'refs/heads/records').split('\n').filter(Boolean);

test('THE RUN: the first run starts the records branch holding records/ only; a later run fast-forwards it with the days missed, in one commit; main is never touched', () => {
    const { remote, clone, main } = remoteAndClone();
    let r = runScript(clone, nodeArgs(holdingUpTo(DAY1), sourceDir()));
    assert.strictEqual(r.code, 0, r.text);
    assert.match(r.text, /the remote has no records branch yet: starting it/);
    assert.match(r.text, new RegExp(`PUSHED: records: ${DAY1}`));
    assert.deepStrictEqual(branchFiles(remote), [`records/${DAY1}.json`]);
    const first = git(remote, 'rev-parse', 'refs/heads/records');
    assert.strictEqual(git(remote, 'log', '--format=%an', '-1', 'refs/heads/records'), 'github-actions[bot]');

    r = runScript(clone, nodeArgs(path.join(EX, 'chain-answers.json'), sourceDir()));
    assert.strictEqual(r.code, 0, r.text);
    assert.match(r.text, new RegExp(`PUSHED: records: ${DAY2} to ${DAY3} \\(2 days\\)`));
    assert.deepStrictEqual(branchFiles(remote), [DAY1, DAY2, DAY3].map((d) => `records/${d}.json`));
    assert.strictEqual(git(remote, 'rev-parse', 'refs/heads/records^'), first, 'the records branch was not fast-forwarded');
    for (const d of [DAY1, DAY2, DAY3]) assert.ok(Buffer.from(spawnSync('git', ['show', `refs/heads/records:records/${d}.json`], { cwd: remote, env: GIT_ENV }).stdout).equals(fileOf(d)), d);
    assert.strictEqual(git(remote, 'rev-parse', 'refs/heads/main'), main, 'main was changed');

    r = runScript(clone, nodeArgs(path.join(EX, 'chain-answers.json'), sourceDir()));
    assert.strictEqual(r.code, 0, r.text);
    assert.match(r.text, /nothing new to commit/);
    assert.strictEqual(git(remote, 'rev-list', '--count', 'refs/heads/records'), '2');
});

test('THE RUN, refused: the days before the refused one are pushed, the refused one is not, and the run ends with exit 1', () => {
    const { remote, clone } = remoteAndClone();
    const r = runScript(clone, nodeArgs(path.join(EX, 'chain-answers.json'), sourceDir({ [DAY2]: tampered() })));
    assert.strictEqual(r.code, 1, r.text);
    assert.match(r.text, /REFUSED: the file the record CDN serves for 2035-01-02 is NOT the one both chains hold/);
    assert.deepStrictEqual(branchFiles(remote), [`records/${DAY1}.json`]);
});

test('THE RUN, could not finish: a remote that cannot be asked starts nothing (exit 2); a push the remote refuses turns a done run into exit 2', () => {
    const { remote, clone } = remoteAndClone();
    let r = runScript(clone, nodeArgs(path.join(EX, 'chain-answers.json'), sourceDir()), { MIRROR_REMOTE: 'file:///nowhere/at/all.git' });
    assert.strictEqual(r.code, 2, r.text);
    assert.match(r.text, /INCOMPLETE: the remote could not be asked about the records branch/);
    assert.throws(() => git(remote, 'rev-parse', '--verify', 'refs/heads/records'));

    const hook = path.join(remote, 'hooks', 'pre-receive');
    fs.writeFileSync(hook, '#!/bin/sh\necho "refused by the test"; exit 1\n');
    fs.chmodSync(hook, 0o755);
    r = runScript(clone, nodeArgs(path.join(EX, 'chain-answers.json'), sourceDir()));
    assert.strictEqual(r.code, 2, r.text);
    assert.match(r.text, /DONE: 3 day\(s\) mirrored/);
    assert.match(r.text, /INCOMPLETE: the push to the records branch failed/);
});

test('THE RUN inside a git hook: the variables git hands a hook (GIT_INDEX_FILE=.git/index, GIT_DIR and the rest) reach neither git nor the run, so it runs as anywhere else', () => {
    const { remote, clone } = remoteAndClone();
    const hook = {
        ...process.env, GIT_INDEX_FILE: '.git/index', GIT_DIR: path.join(clone, 'not-a-repository'),
        GIT_EDITOR: ':', GIT_PREFIX: '', GIT_AUTHOR_DATE: '@1797877866 -0600',
    };
    const r = runScript(clone, nodeArgs(path.join(EX, 'chain-answers.json'), sourceDir()), {}, hook);
    assert.strictEqual(r.code, 0, r.text);
    assert.match(r.text, new RegExp(`PUSHED: records: ${DAY1} to ${DAY3} \\(3 days\\)`));
    assert.deepStrictEqual(branchFiles(remote), [DAY1, DAY2, DAY3].map((d) => `records/${d}.json`));
});

// ═══ the workflow, as written ═════════════════════════════════════════════════════════════════════

test('THE WORKFLOW: every six hours and by hand; may write contents and nothing else; no stored secret; actions pinned by commit; it runs tools/mirror-run.sh; one run at a time', () => {
    const y = fs.readFileSync(WORKFLOW, 'utf8');
    const code = y.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
    assert.match(code, /^on:\n {2}schedule:\n {4}- cron: '30 2,8,14,20 \* \* \*'\n {2}workflow_dispatch:\npermissions:\n {2}contents: write\nconcurrency:/m, 'the triggers or the permissions changed');
    assert.ok(!/pull_request|push:/.test(code), 'the mirror must not run on code that is not main\'s');
    assert.ok(!/secrets\./.test(code), 'the mirror holds no stored secret');
    assert.ok(!/(id-token|actions|packages|pull-requests|issues|deployments|pages|statuses|checks|security-events): *write/.test(code), 'a permission besides contents');
    const uses = [...code.matchAll(/uses: *([^\s#]+)/g)].map((m) => m[1]);
    assert.ok(uses.length >= 1 && uses.every((u) => /^actions\/[a-z-]+@[0-9a-f]{40}$/.test(u)), `an action not pinned by its commit: ${uses.join(', ')}`);
    assert.match(code, /run: bash tools\/mirror-run\.sh\n?$/);
    assert.match(code, /cancel-in-progress: false/);
    assert.match(code, /ref: main/);
    const s = fs.readFileSync(RUN_SCRIPT, 'utf8').split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
    assert.ok(/git push --quiet "\$REMOTE" "HEAD:refs\/heads\/\$BRANCH"/.test(s) && /^BRANCH=records$/m.test(s), 'the run pushes somewhere besides the records branch');
    assert.ok(!/--force|\+HEAD|-f /.test(s.replace(/\+refs\/heads\/\$BRANCH:refs\/remotes/, '')), 'the run forces a push');
    const ci = fs.readFileSync(CI, 'utf8');
    assert.match(ci, /push:\n(?: *#.*\n)* {4}branches-ignore: \[records\]/, 'the checks would run on the records branch, which holds no code');
    // ci.yml too: every action by its commit (task 358.5), so a moved tag cannot change what the checks run.
    const ciUses = [...ci.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n').matchAll(/uses: *([^\s#]+)/g)].map((m) => m[1]);
    assert.ok(ciUses.length >= 2 && ciUses.every((u) => /^actions\/[a-z-]+@[0-9a-f]{40}$/.test(u)), `ci.yml: an action not pinned by its commit: ${ciUses.join(', ')}`);
});

test('NO CREDENTIAL IN THE REPOSITORY: no private key, AWS key or GitHub token in any file', () => {
    const hits = [];
    const walk = (dir) => {
        for (const name of fs.readdirSync(dir)) {
            if (name === '.git' || name === 'node_modules') continue;
            const p = path.join(dir, name);
            if (fs.statSync(p).isDirectory()) { walk(p); continue; }
            const text = fs.readFileSync(p).toString('latin1');
            for (const re of [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bAKIA[0-9A-Z]{16}\b/, /\bASIA[0-9A-Z]{16}\b/, new RegExp('aws_secret_' + 'access_key', 'i'), /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bgithub_pat_[A-Za-z0-9_]{20,}/]) {
                if (re.test(text)) hits.push(`${path.relative(REPO, p)} ${re}`);
            }
        }
    };
    walk(REPO);
    assert.deepStrictEqual(hits, []);
});

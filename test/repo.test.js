'use strict';
// tools/check-repo.js: clean on this repository, and red for each thing that must never be published.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = path.join(__dirname, '..');
const CHECK = process.env.GVS_PUBLIC_REPO_CHECK_UNDER_TEST || path.join(REPO, 'tools', 'check-repo.js');
const { check } = require(CHECK);

function copy() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gvs-repo-'));
    fs.cpSync(REPO, dir, { recursive: true, filter: (src) => !/[\\/](\.git|node_modules)([\\/]|$)/.test(src) });
    return dir;
}
const day1 = fs.readFileSync(path.join(REPO, 'examples', 'batches', '2035-01-01.json'));

test('this repository is clean, and the command says so with exit 0', () => {
    assert.deepStrictEqual(check(REPO), []);
    const r = spawnSync(process.execPath, [CHECK, REPO], { encoding: 'utf8' });
    assert.strictEqual(r.status, 0, r.stdout);
    assert.match(r.stdout, /^CLEAN$/m);
});

test('a sound batch file under records/ is clean', () => {
    const dir = copy();
    fs.mkdirSync(path.join(dir, 'records', 'dev'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'records', 'dev', '2035-01-01.json'), day1);
    assert.deepStrictEqual(check(dir), []);
});

test('a batch file outside the allow-list, misnamed, or not canonical is refused, and the command exits 1', () => {
    const cases = [
        ['2035-01-01.json', JSON.stringify({ ...JSON.parse(day1), userId: 'x' }), /not a sound batch file: the fields must be exactly/],
        ['2035-01-02.json', day1.toString(), /it is the batch file of 2035-01-01/],
        ['notes.json', day1.toString(), /only batch files named <date>\.json/],
        ['2035-01-01.json', JSON.stringify(JSON.parse(day1), null, 1), /canonical form/],
    ];
    for (const [name, text, why] of cases) {
        const dir = copy();
        fs.mkdirSync(path.join(dir, 'records', 'dev'), { recursive: true });
        fs.writeFileSync(path.join(dir, 'records', 'dev', name), text);
        assert.match(check(dir).join('\n'), why);
        const r = spawnSync(process.execPath, [CHECK, dir], { encoding: 'utf8' });
        assert.strictEqual(r.status, 1, r.stdout);
        assert.match(r.stdout, /NOT CLEAN/);
    }
});

test('a key file whose fingerprint is not the pinned one is refused', () => {
    const dir = copy();
    fs.copyFileSync(path.join(REPO, 'examples', 'keys', 'dev.pem'), path.join(dir, 'keys', 'dev.pem'));
    assert.match(check(dir).join('\n'), /keys\/dev\.pem: its fingerprint is not the one pinned for dev/);
    fs.copyFileSync(path.join(REPO, 'examples', 'keys', 'dev.pem'), path.join(dir, 'keys', 'test.pem'));
    assert.match(check(dir).join('\n'), /keys\/test\.pem: there is no environment test/);
});

test('something shaped like an account id outside examples/ and test/ is refused', () => {
    const dir = copy();
    fs.appendFileSync(path.join(dir, 'README.md'), '\n123e4567-e89b-42d3-a456-426614174000\n');
    assert.match(check(dir).join('\n'), /README\.md: holds something shaped like an account id/);
});

test('a file of the policy set that is not the listed one, or missing, is refused; the set names this repository\'s own files', () => {
    const list = JSON.parse(fs.readFileSync(path.join(REPO, 'policy', 'policy-set.json'), 'utf8'));
    assert.deepStrictEqual(list.files.map((f) => f.path), ['verifier/credential.js', 'verifier/record.js', 'verifier/verify.js', 'verify-page/checker.js']);
    assert.strictEqual(fs.existsSync(path.join(REPO, 'policy', 'files')), false, 'policy/files/ is back: the set is hashed from the files themselves');
    for (const f of list.files) {
        let dir = copy();
        fs.appendFileSync(path.join(dir, f.path), '\n');
        assert.match(check(dir).join('\n'), new RegExp(`^${f.path.replace(/[./]/g, '\\$&')}: its SHA-256 is not the one policy/policy-set.json lists$`, 'm'));
        dir = copy();
        fs.rmSync(path.join(dir, f.path));
        assert.match(check(dir).join('\n'), new RegExp(`^${f.path.replace(/[./]/g, '\\$&')} is in the policy set and missing$`, 'm'));
    }
});

test('a chain with fewer than three endpoints, or a key fingerprint missing, is refused', () => {
    const dir = copy();
    const endpoints = JSON.parse(fs.readFileSync(path.join(dir, 'pinned', 'endpoints.json'), 'utf8'));
    const contracts = JSON.parse(fs.readFileSync(path.join(dir, 'pinned', 'contracts.json'), 'utf8'));
    const id = String(Object.values(contracts.dev)[0].chainId);
    endpoints[id] = endpoints[id].slice(0, 2);
    fs.writeFileSync(path.join(dir, 'pinned', 'endpoints.json'), JSON.stringify(endpoints));
    const keys = JSON.parse(fs.readFileSync(path.join(dir, 'pinned', 'keys.json'), 'utf8'));
    delete keys.keys.prd;
    fs.writeFileSync(path.join(dir, 'pinned', 'keys.json'), JSON.stringify(keys));
    const found = check(dir).join('\n');
    assert.match(found, new RegExp(`chain ${id} needs at least three different https endpoints`));
    assert.match(found, /prd has no signing key fingerprint/);
});

// ═══ retired signing keys (task 374) ════════════════════════════════════════════════════════════
const C = require('../verifier/credential');
const fpOfPem = (file) => C.keyIdOf(C.publicKeyOf(fs.readFileSync(file, 'utf8')));
function withRetired(dir, list) {
    const keys = JSON.parse(fs.readFileSync(path.join(dir, 'pinned', 'keys.json'), 'utf8'));
    keys.keys.dev.retiredSigningKeys = list;
    fs.writeFileSync(path.join(dir, 'pinned', 'keys.json'), JSON.stringify(keys, null, 2));
}

test('a retired signing key list that is not well formed is refused (the verifier\'s own rules)', () => {
    for (const [list, why] of [['x', /pinned\/keys\.json: dev: retiredSigningKeys is not a list/],
        [[{ signingKeyFingerprint: '0x' + 'ab'.repeat(32), lastDay: '2035-02-30' }], /pinned\/keys\.json: dev: retiredSigningKeys\[0\] is not \{signingKeyFingerprint, lastDay\}/]]) {
        const dir = copy();
        withRetired(dir, list);
        assert.match(check(dir).join('\n'), why);
    }
});

test('a retired key file <env>-<fingerprint>.pem: clean when dev lists that key as retired; refused when its key is another, when no such key is listed, or for no environment', () => {
    const other = path.join(REPO, 'examples', 'keys', 'other.pem');
    const fp = fpOfPem(other);
    let dir = copy();
    withRetired(dir, [{ signingKeyFingerprint: fp, lastDay: '2035-01-01' }]);
    fs.copyFileSync(other, path.join(dir, 'keys', `dev-${fp.slice(2)}.pem`));
    assert.deepStrictEqual(check(dir), []);
    fs.copyFileSync(path.join(REPO, 'examples', 'keys', 'dev.pem'), path.join(dir, 'keys', `dev-${fp.slice(2)}.pem`));
    assert.match(check(dir).join('\n'), new RegExp(`keys/dev-${fp.slice(2)}\\.pem: its fingerprint is not the one its name gives`));
    dir = copy();
    withRetired(dir, [{ signingKeyFingerprint: fp, lastDay: '2035-01-01' }]);
    fs.copyFileSync(other, path.join(dir, 'keys', `dev-${'ab'.repeat(32)}.pem`));
    assert.match(check(dir).join('\n'), /: dev lists no retired signing key with that fingerprint/);
    dir = copy();
    fs.copyFileSync(other, path.join(dir, 'keys', `stg-${fp.slice(2)}.pem`));
    assert.match(check(dir).join('\n'), /: stg lists no retired signing key with that fingerprint/);
    dir = copy();
    fs.copyFileSync(other, path.join(dir, 'keys', `test-${fp.slice(2)}.pem`));
    assert.match(check(dir).join('\n'), /: there is no environment test/);
});

test('pinned/record-source.json (task 359): null or an https host per environment is clean; anything else, or a missing environment, is refused', () => {
    const write = (dir, value) => fs.writeFileSync(path.join(dir, 'pinned', 'record-source.json'), typeof value === 'string' ? value : JSON.stringify(value));
    let dir = copy();
    write(dir, { dev: 'https://d111111abcdef8.cloudfront.net', stg: null, prd: 'https://d222222abcdef8.cloudfront.net' });
    assert.deepStrictEqual(check(dir), []);
    const bad = [
        [{ dev: 'http://d111111abcdef8.cloudfront.net', stg: null, prd: null }, /dev must be null or an https address/],
        [{ dev: null, stg: 'https://d111111abcdef8.cloudfront.net/records', prd: null }, /stg must be null or an https address/],
        [{ dev: null, stg: null, prd: 'https://d111111abcdef8.cloudfront.net/' }, /prd must be null or an https address/],
        [{ dev: null, stg: null }, /must name exactly dev, stg, prd/],
        [{ dev: null, stg: null, prd: null, test: null }, /must name exactly dev, stg, prd/],
        ['not json', /pinned\/record-source\.json cannot be read/],
    ];
    for (const [value, why] of bad) {
        dir = copy();
        write(dir, value);
        assert.match(check(dir).join('\n'), why, JSON.stringify(value));
    }
    dir = copy();
    fs.rmSync(path.join(dir, 'pinned', 'record-source.json'));
    assert.match(check(dir).join('\n'), /pinned\/record-source\.json cannot be read/);
});

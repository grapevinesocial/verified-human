'use strict';
// The verifier end to end, offline, with the examples and their recorded chain answers changed one
// way at a time: each change must turn the answer into INVALID or INCOMPLETE, never VALID.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO = path.join(__dirname, '..');
const EX = path.join(REPO, 'examples');
const VERIFY = require(process.env.GVS_PUBLIC_VERIFIER_UNDER_TEST || '../verifier/verify.js');
const C = require('../verifier/credential');
const R = require('../verifier/record');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gvs-public-'));
const exFile = (rel) => path.join(EX, rel);
const credentialA = JSON.parse(fs.readFileSync(exFile('credential-a.json'), 'utf8'));
const answers = JSON.parse(fs.readFileSync(exFile('chain-answers.json'), 'utf8'));
const pinnedAddresses = Object.values(JSON.parse(fs.readFileSync(exFile('pins/contracts.json'), 'utf8')).dev).map((c) => c.contracts[0].address.toLowerCase());

function argv(over = {}) {
    const a = {
        '--env': 'dev', '--pins': exFile('pins'), '--chain-answers': exFile('chain-answers.json'), '--key': exFile('keys/dev.pem'),
        '--at': '2035-01-04T00:00:00.000Z', '--batch-dir': exFile('batches'), '--credential': exFile('credential-a.json'), '--salt-file': exFile('credential-a.salt'), ...over,
    };
    return Object.entries(a).filter(([, v]) => v !== null).flat();
}
async function run(args, options = {}) {
    const lines = [];
    const code = await VERIFY.main(args, { out: (l) => lines.push(l), ...options });
    return { code, lines, last: lines[lines.length - 1] };
}
const writeJson = (dir, name, value) => { const p = path.join(dir, name); fs.writeFileSync(p, typeof value === 'string' ? value : JSON.stringify(value)); return p; };
function batchCopy(skip = []) {
    const dir = tmp();
    for (const n of fs.readdirSync(exFile('batches'))) if (!skip.includes(n)) fs.copyFileSync(path.join(exFile('batches'), n), path.join(dir, n));
    return dir;
}

test('the examples as given are VALID, and both warnings are said', async () => {
    const { code, lines, last } = await run(argv());
    assert.strictEqual(code, 0, lines.join('\n'));
    assert.match(last, /^VALID: /);
    assert.ok(lines.some((l) => l.includes('WARNING: the pins are NOT this repository\'s own')));
    assert.ok(lines.some((l) => l.includes('WARNING: the chain answers are REPLAYED')));
});

test('a high-s signature (the same signature spelled the other way) is INVALID', async () => {
    const sig = Buffer.from(credentialA.proof.signature, 'base64url');
    const s = (C.P256_N - BigInt('0x' + sig.subarray(32).toString('hex'))).toString(16).padStart(64, '0');
    const high = { ...credentialA, proof: { ...credentialA.proof, signature: Buffer.concat([sig.subarray(0, 32), Buffer.from(s, 'hex')]).toString('base64url') } };
    const { code, last } = await run(argv({ '--credential': writeJson(tmp(), 'c.json', high) }));
    assert.strictEqual(code, 1);
    assert.match(last, /^INVALID: SIGNATURE: the signature is high-s/);
});

test('the day\'s root, or a batch file\'s line, presented as a credential is INVALID', async () => {
    const day1 = R.readBatchFile(fs.readFileSync(exFile('batches/2035-01-01.json'))).file;
    const { root } = R.rootAndProof(day1.entries.map((e) => e.entry), day1.entries[0].entry);
    let r = await run(argv({ '--credential': writeJson(tmp(), 'root.json', JSON.stringify(root)) }));
    assert.strictEqual(r.code, 1);
    assert.match(r.last, /^INVALID: FORMAT: it is not a credential/);
    r = await run(argv({ '--credential': writeJson(tmp(), 'line.json', day1.entries[0]) }));
    assert.strictEqual(r.code, 1);
    assert.match(r.last, /^INVALID: FORMAT: unknown field\(s\): entry; missing field\(s\): checks/);
});

test('a record that names another signing key than the pinned one is INVALID', async () => {
    const other = '0x' + 'ab'.repeat(32);
    const changed = { ...answers, answers: {} };
    let touched = 0;
    for (const [k, v] of Object.entries(answers.answers)) {
        if (k.includes('"data":"0x91890e42')) { changed.answers[k] = v.slice(0, 2 + 64 * 4) + other.slice(2) + v.slice(2 + 64 * 5); touched++; } else changed.answers[k] = v;
    }
    assert.ok(touched > 0);
    const { code, last } = await run(argv({ '--chain-answers': writeJson(tmp(), 'a.json', changed) }));
    assert.strictEqual(code, 1);
    assert.match(last, /^INVALID: the record of 2035-01-01 on Example A names another signing key/);
});

test('a batch file that is not the one the chain recorded is INCOMPLETE, never VALID', async () => {
    const dir = batchCopy(['2035-01-01.json']);
    const day1 = R.readBatchFile(fs.readFileSync(exFile('batches/2035-01-01.json'))).file;
    const entryA = C.entryOf(credentialA, fs.readFileSync(exFile('credential-a.salt'), 'utf8'));
    const fewer = { ...day1, entries: day1.entries.filter((e) => e.entry === entryA), counts: { ...day1.counts, entries: 1 } };
    writeJson(dir, '2035-01-01.json', C.jcs(fewer));
    const { code, last } = await run(argv({ '--batch-dir': dir }));
    assert.strictEqual(code, 2);
    assert.match(last, /^INCOMPLETE: Example A: the batch file given for 2035-01-01 is not the one this chain recorded/);
});

test('revocation lists that leave out a day that revoked something are INCOMPLETE: the newest record\'s hash decides', async () => {
    const { code, last } = await run(argv({ '--batch-dir': batchCopy(['2035-01-03.json']) }));
    assert.strictEqual(code, 2);
    assert.match(last, /^INCOMPLETE: Example A: the revocation lists given do not give the hash the newest record holds/);
});

test('a chain whose pinned contract does not answer for the record is INCOMPLETE, and names that chain', async () => {
    const pins = tmp();
    const contracts = JSON.parse(fs.readFileSync(exFile('pins/contracts.json'), 'utf8'));
    contracts.dev.b.contracts[0].address = '0x' + '12'.repeat(20);
    writeJson(pins, 'contracts.json', contracts);
    fs.copyFileSync(exFile('pins/endpoints.json'), path.join(pins, 'endpoints.json'));
    fs.copyFileSync(exFile('pins/keys.json'), path.join(pins, 'keys.json'));
    const { code, lines, last } = await run(argv({ '--pins': pins }));
    assert.strictEqual(code, 2);
    assert.match(last, /^INCOMPLETE: Example B: /);
    assert.ok(lines.some((l) => /Example A {4}recorded on 2035-01-01/.test(l)));
});

test('only the pinned contracts are ever asked', async () => {
    const asked = new Set();
    const transport = async (url, method, params) => {
        if (method === 'eth_call') asked.add(String(params[0].to).toLowerCase());
        const key = `${method} ${JSON.stringify(params)}`;
        if (!(key in answers.answers)) throw new Error('no answer');
        return answers.answers[key];
    };
    const { code } = await run(argv({ '--chain-answers': null }), { transport });
    assert.strictEqual(code, 0);
    assert.deepStrictEqual([...asked].sort(), [...pinnedAddresses].sort());
});

test('no contract pinned for the environment yet is INCOMPLETE', async () => {
    const pins = tmp();
    writeJson(pins, 'contracts.json', { dev: null, stg: null, prd: null });
    fs.copyFileSync(exFile('pins/endpoints.json'), path.join(pins, 'endpoints.json'));
    fs.copyFileSync(exFile('pins/keys.json'), path.join(pins, 'keys.json'));
    const { code, last } = await run(argv({ '--pins': pins }));
    assert.strictEqual(code, 2);
    assert.match(last, /^INCOMPLETE: no contract is pinned for dev yet/);
});

test('the key: none given and none published is INCOMPLETE; a key that is not the pinned one is INCOMPLETE', async () => {
    let r = await run(argv({ '--key': null }));
    assert.strictEqual(r.code, 2);
    assert.match(r.last, /^INCOMPLETE: .*keys\/dev\.pem/);
    r = await run(argv({ '--key': exFile('keys/other.pem') }));
    assert.strictEqual(r.code, 2);
    assert.match(r.last, /is not dev's published key: its fingerprint is not the pinned one$/);
});

test('a folder with something that is not a sound batch file in it is INCOMPLETE', async () => {
    const dir = batchCopy();
    writeJson(dir, '2035-01-04.json', { date: '2035-01-04', counts: {}, entries: [], linkEntries: [], revokedEntries: [], badges: [], note: 'x' });
    const { code, last } = await run(argv({ '--batch-dir': dir }));
    assert.strictEqual(code, 2);
    assert.match(last, /^INCOMPLETE: the batch file 2035-01-04\.json is not sound/);
});

test('a proof bundle is checked by its credential, and says the Apple evidence is not checked', async () => {
    const bundle = { format: 'gvs-proof-bundle-v1', credential: credentialA, appleEvidence: {} };
    const { code, lines } = await run(argv({ '--credential': writeJson(tmp(), 'b.json', bundle) }));
    assert.strictEqual(code, 0);
    assert.ok(lines.some((l) => l.includes('the Apple evidence in it is not checked')));
});

// ── the holder's exported file: a proof bundle with the credential's salt in it ──
const saltA = fs.readFileSync(exFile('credential-a.salt'), 'utf8').trim();
const fileOf = (over = {}) => ({ format: 'gvs-proof-bundle-v1', credential: credentialA, appleEvidence: null, salt: saltA, ...over });
const ENTRY_FROM_FILE = '  ENTRY        ok   worked out from the credential and the salt in the file';
const ENTRY_FROM_FLAG = '  ENTRY        ok   worked out from the credential and its salt';

test('the holder\'s file is checked with the salt in it, with no salt given, and the answer says where the salt came from', async () => {
    const { code, lines, last } = await run(argv({ '--salt-file': null, '--credential': writeJson(tmp(), 'f.json', fileOf()) }));
    assert.strictEqual(code, 0, lines.join('\n'));
    assert.match(last, /^VALID: recorded on 2035-01-01 /);
    assert.ok(lines.includes(ENTRY_FROM_FILE), lines.join('\n'));
    assert.ok(!lines.includes(ENTRY_FROM_FLAG));
    assert.ok(lines.some((l) => l.includes('the Apple evidence in it is not checked')));
});

test('the example file is the first example\'s credential and its salt, in one file', async () => {
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(exFile('credential-file-a.json'), 'utf8')), fileOf());
    const { code, last } = await run(argv({ '--salt-file': null, '--credential': exFile('credential-file-a.json') }));
    assert.strictEqual(code, 0);
    assert.match(last, /^VALID: /);
});

test('a file whose salt is not the credential\'s is never VALID: its entry is in no record', async () => {
    const other = saltA.replace(/^../, saltA.startsWith('ab') ? 'cd' : 'ab');
    const { code, lines, last } = await run(argv({ '--salt-file': null, '--credential': writeJson(tmp(), 'f.json', fileOf({ salt: other })) }));
    assert.notStrictEqual(code, 0, lines.join('\n'));
    assert.doesNotMatch(last, /^VALID/);
    // the same answer as that salt given on the command line: the file is no other way in
    const flag = await run(argv({ '--salt-file': null, '--salt': other }));
    assert.deepStrictEqual([code, last], [flag.code, flag.last]);
});

test('a salt in the file that is not text, or not 64 hex, is INCOMPLETE; none at all is "no salt"', async () => {
    for (const salt of [7, true, { hex: saltA }, [saltA]]) {
        const { code, last } = await run(argv({ '--salt-file': null, '--credential': writeJson(tmp(), 'f.json', fileOf({ salt })) }));
        assert.strictEqual(code, 2, JSON.stringify(salt));
        assert.strictEqual(last, 'INCOMPLETE: the salt in the file is not text', JSON.stringify(salt));
    }
    for (const salt of ['xyz', saltA.slice(2), `${saltA}00`, `0x${saltA}`]) {
        const { code, last } = await run(argv({ '--salt-file': null, '--credential': writeJson(tmp(), 'f.json', fileOf({ salt })) }));
        assert.strictEqual(code, 2, salt.length);
        assert.strictEqual(last, 'INCOMPLETE: the salt must be 64 hex characters (32 bytes)');
    }
    for (const bundle of [fileOf({ salt: null }), fileOf({ salt: '' }), (({ salt, ...rest }) => rest)(fileOf())]) {
        const { code, lines, last } = await run(argv({ '--salt-file': null, '--credential': writeJson(tmp(), 'f.json', bundle) }));
        assert.strictEqual(code, 2);
        assert.match(last, /^INCOMPLETE: without the credential's salt/);
        assert.ok(lines.includes('  ENTRY        NOT CHECKED: no salt'));
    }
});

test('a salt given on the command line is used in place of the one in the file', async () => {
    const other = saltA.replace(/^../, saltA.startsWith('ab') ? 'cd' : 'ab');
    // the file's salt is wrong, the given one is right: VALID, by the given one
    let r = await run(argv({ '--credential': writeJson(tmp(), 'f.json', fileOf({ salt: other })) }));
    assert.strictEqual(r.code, 0, r.lines.join('\n'));
    assert.ok(r.lines.includes(ENTRY_FROM_FLAG) && !r.lines.includes(ENTRY_FROM_FILE));
    r = await run(argv({ '--salt-file': null, '--salt': saltA, '--credential': writeJson(tmp(), 'f.json', fileOf({ salt: 7 })) }));
    assert.strictEqual(r.code, 0, r.lines.join('\n'));
    // the file's salt is right, the given one is wrong: never VALID
    r = await run(argv({ '--salt-file': null, '--salt': other, '--credential': writeJson(tmp(), 'f.json', fileOf()) }));
    assert.notStrictEqual(r.code, 0);
    assert.doesNotMatch(r.last, /^VALID/);
});

test('a salt is read from a bundle only: beside a bare credential it is one field too many', async () => {
    const { code, last } = await run(argv({ '--salt-file': null, '--credential': writeJson(tmp(), 'c.json', { ...credentialA, salt: saltA }) }));
    assert.strictEqual(code, 1);
    assert.match(last, /^INVALID: FORMAT: /);
});

test('arguments: an unknown one, a missing value, a link without its salt, no batch folder: INCOMPLETE', async () => {
    for (const args of [[...argv(), '--whatever', 'x'], [...argv(), '--salt'], [...argv(), '--public-id', 'AAAAAAAAAAAAAAAAAAAAAA'], argv({ '--batch-dir': null })]) {
        const { code, last } = await run(args);
        assert.strictEqual(code, 2, last);
        assert.match(last, /^INCOMPLETE: /);
    }
});

test('without --env the environment asked about is prd, so a dev credential is INVALID', async () => {
    const { code, last } = await run(argv({ '--env': null }));
    assert.strictEqual(code, 1);
    assert.match(last, /^INVALID: FORMAT: issuer is not grapevine-social-prd/);
});

test('a contract that says the entry is not part of the day\'s record makes it INVALID', async () => {
    const changed = { ...answers, answers: {} };
    let touched = 0;
    for (const [k, v] of Object.entries(answers.answers)) {
        if (k.includes('"data":"0x333d5845')) { changed.answers[k] = '0x' + '0'.repeat(64); touched++; } else changed.answers[k] = v;
    }
    assert.ok(touched > 0);
    const { code, last } = await run(argv({ '--chain-answers': writeJson(tmp(), 'a.json', changed) }));
    assert.strictEqual(code, 1);
    assert.match(last, /^INVALID: the entry is not part of 2035-01-01's record on Example A/);
});

// ═══ a RETIRED signing key (task 374): accepted up to its last day, and not a day later ═══════════
// The pins are made here: the examples' key (keys/dev.pem, which signed credential A, recorded on
// 2035-01-01) is listed as retired, and keys/other.pem plays the key that replaced it.
const fpOfPem = (rel) => C.keyIdOf(C.publicKeyOf(fs.readFileSync(exFile(rel), 'utf8')));
const FP_DEV = fpOfPem('keys/dev.pem');
const FP_OTHER = fpOfPem('keys/other.pem');
const FP_EARLIER = '0x' + 'cd'.repeat(32);
function pinsWithKeys(dev) {
    const dir = tmp();
    fs.copyFileSync(exFile('pins/contracts.json'), path.join(dir, 'contracts.json'));
    fs.copyFileSync(exFile('pins/endpoints.json'), path.join(dir, 'endpoints.json'));
    writeJson(dir, 'keys.json', { keys: { dev } });
    return dir;
}
const retiredDev = (lastDay) => pinsWithKeys({ signingKeyFingerprint: FP_OTHER, retiredSigningKeys: [{ signingKeyFingerprint: FP_DEV, lastDay }] });
/** The recorded chain answers with every getRecord answer naming `fp` as the day's signing key. */
function answersNaming(fp) {
    const changed = { ...answers, answers: {} };
    let touched = 0;
    for (const [k, v] of Object.entries(answers.answers)) {
        if (k.includes('"data":"0x91890e42')) { changed.answers[k] = v.slice(0, 2 + 64 * 4) + fp.slice(2) + v.slice(2 + 64 * 5); touched++; } else changed.answers[k] = v;
    }
    assert.ok(touched > 0);
    return writeJson(tmp(), 'a.json', changed);
}

test('control: the examples\' key is not the other key, and the fixture answers name the examples\' key', () => {
    assert.notStrictEqual(FP_DEV, FP_OTHER);
    assert.strictEqual(JSON.parse(fs.readFileSync(exFile('pins/keys.json'), 'utf8')).keys.dev.signingKeyFingerprint, FP_DEV);
});

test('RETIRED KEY: a credential it signed is VALID when its record is dated on or before the key\'s last day, and the verifier says the key is retired', async () => {
    const { code, lines, last } = await run(argv({ '--pins': retiredDev('2035-01-01') }));
    assert.strictEqual(code, 0, lines.join('\n'));
    assert.match(last, /^VALID: recorded on 2035-01-01/);
    assert.ok(lines.some((l) => l.includes('KEY          ok   a RETIRED dev key, published for records up to 2035-01-01')), lines.join('\n'));
    assert.ok(lines.some((l) => l.includes('the record names the credential\'s retired key')), lines.join('\n'));
});

test('RETIRED KEY: the same credential is INVALID when its record is dated after the key\'s last day', async () => {
    const { code, last } = await run(argv({ '--pins': retiredDev('2034-12-31') }));
    assert.strictEqual(code, 1, last);
    assert.match(last, /^INVALID: KEY: the credential's key was retired after 2034-12-31, and its entry is in the record of 2035-01-01$/);
});

test('RETIRED KEY: the last day is judged only once the chains vouch for the batch file (a file the chain did not record is INCOMPLETE, not INVALID)', async () => {
    const dir = batchCopy(['2035-01-01.json']);
    const day1 = R.readBatchFile(fs.readFileSync(exFile('batches/2035-01-01.json'))).file;
    const entryA = C.entryOf(credentialA, fs.readFileSync(exFile('credential-a.salt'), 'utf8'));
    writeJson(dir, '2035-01-01.json', C.jcs({ ...day1, entries: day1.entries.filter((e) => e.entry === entryA), counts: { ...day1.counts, entries: 1 } }));
    const { code, last } = await run(argv({ '--pins': retiredDev('2034-12-31'), '--batch-dir': dir }));
    assert.strictEqual(code, 2, last);
    assert.match(last, /^INCOMPLETE: Example A: the batch file given for 2035-01-01 is not the one this chain recorded/);
});

test('RETIRED KEY: a record that names the key which replaced it is VALID (the day the key was replaced on)', async () => {
    const { code, lines, last } = await run(argv({ '--pins': retiredDev('2035-01-01'), '--chain-answers': answersNaming(FP_OTHER) }));
    assert.strictEqual(code, 0, lines.join('\n'));
    assert.match(last, /^VALID: /);
    assert.ok(lines.some((l) => l.includes('the record names a key published after the credential\'s')), lines.join('\n'));
});

test('RETIRED KEY: a record that names a key retired BEFORE the credential\'s, or a key never published, is INVALID', async () => {
    const pins = pinsWithKeys({ signingKeyFingerprint: FP_OTHER, retiredSigningKeys: [{ signingKeyFingerprint: FP_EARLIER, lastDay: '2034-06-01' }, { signingKeyFingerprint: FP_DEV, lastDay: '2035-01-01' }] });
    for (const fp of [FP_EARLIER, '0x' + 'ab'.repeat(32)]) {
        const { code, last } = await run(argv({ '--pins': pins, '--chain-answers': answersNaming(fp) }));
        assert.strictEqual(code, 1, last);
        assert.match(last, /^INVALID: the record of 2035-01-01 on Example A names another signing key/);
    }
});

test('KEY IN FORCE: a credential of the key in force whose record names a retired key is INVALID', async () => {
    const pins = pinsWithKeys({ signingKeyFingerprint: FP_DEV, retiredSigningKeys: [{ signingKeyFingerprint: FP_OTHER, lastDay: '2034-12-31' }] });
    let r = await run(argv({ '--pins': pins }));
    assert.strictEqual(r.code, 0, r.last);
    assert.ok(r.lines.some((l) => l.includes('the record names the pinned key')));
    r = await run(argv({ '--pins': pins, '--chain-answers': answersNaming(FP_OTHER) }));
    assert.strictEqual(r.code, 1, r.last);
    assert.match(r.last, /^INVALID: the record of 2035-01-01 on Example A names another signing key/);
});

test('RETIRED KEY: its key file is keys/<env>-<fingerprint>.pem when none is given; a file of another key is INCOMPLETE', async () => {
    let r = await run(argv({ '--pins': retiredDev('2035-01-01'), '--key': null }));
    assert.strictEqual(r.code, 2, r.last);
    assert.ok(r.last.includes(`keys/dev-${FP_DEV.slice(2)}.pem`), r.last);
    r = await run(argv({ '--pins': retiredDev('2035-01-01'), '--key': exFile('keys/other.pem') }));
    assert.strictEqual(r.code, 2, r.last);
    assert.match(r.last, /is not the retired dev key the credential names: its fingerprint is not that one$/);
});

test('a key that is neither in force nor retired is still INVALID at KEY', async () => {
    const { code, last } = await run(argv({ '--pins': pinsWithKeys({ signingKeyFingerprint: FP_OTHER, retiredSigningKeys: [{ signingKeyFingerprint: FP_EARLIER, lastDay: '2035-06-01' }] }) }));
    assert.strictEqual(code, 1, last);
    assert.match(last, /^INVALID: KEY: the credential names a signing key that is not dev's published key$/);
});

test('pinned retired keys that are not well formed are INCOMPLETE, never VALID', async () => {
    const bad = {
        'not a list': 'x',
        'an entry without its last day': [{ signingKeyFingerprint: FP_DEV }],
        'a last day that does not exist': [{ signingKeyFingerprint: FP_DEV, lastDay: '2035-02-30' }],
        'a fingerprint in upper case': [{ signingKeyFingerprint: FP_DEV.toUpperCase().replace('0X', '0x'), lastDay: '2035-01-01' }],
        'an extra field': [{ signingKeyFingerprint: FP_DEV, lastDay: '2035-01-01', note: 'x' }],
        'the same key twice': [{ signingKeyFingerprint: FP_DEV, lastDay: '2035-01-01' }, { signingKeyFingerprint: FP_DEV, lastDay: '2035-02-01' }],
        'the key in force listed as retired': [{ signingKeyFingerprint: FP_OTHER, lastDay: '2035-01-01' }, { signingKeyFingerprint: FP_DEV, lastDay: '2035-01-01' }],
        'out of the order they were retired': [{ signingKeyFingerprint: FP_EARLIER, lastDay: '2035-02-01' }, { signingKeyFingerprint: FP_DEV, lastDay: '2035-01-01' }],
    };
    for (const [what, list] of Object.entries(bad)) {
        const { code, last } = await run(argv({ '--pins': pinsWithKeys({ signingKeyFingerprint: FP_OTHER, retiredSigningKeys: list }) }));
        assert.strictEqual(code, 2, `${what}: ${last}`);
        assert.match(last, /^INCOMPLETE: the pinned keys of dev: retiredSigningKeys/, what);
    }
});

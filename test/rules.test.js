'use strict';
// The credential's rules (verifier/credential.js) and the batch file's (verifier/record.js), case by case.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const C = require(process.env.GVS_PUBLIC_CREDENTIAL_UNDER_TEST || '../verifier/credential.js');
const R = require(process.env.GVS_PUBLIC_RECORD_UNDER_TEST || '../verifier/record.js');

const EX = path.join(__dirname, '..', 'examples');
const A = JSON.parse(fs.readFileSync(path.join(EX, 'credential-a.json'), 'utf8'));
const KEY = C.publicKeyOf(fs.readFileSync(path.join(EX, 'keys', 'dev.pem'), 'utf8'));
const SALT = fs.readFileSync(path.join(EX, 'credential-a.salt'), 'utf8');
const DAY1 = fs.readFileSync(path.join(EX, 'batches', '2035-01-01.json'));
const sha = (...parts) => '0x' + crypto.createHash('sha256').update(Buffer.concat(parts)).digest('hex');

// ── the credential ──
test('the example credential is a credential v1 of dev with a good signature', () => {
    assert.deepStrictEqual(C.contentProblems(A, 'dev'), []);
    assert.deepStrictEqual(C.checkSignature(A, KEY), { ok: true });
    assert.strictEqual(C.keyIdOf(KEY), A.keyId);
});

test('the signature covers the purpose prefix: the canonical bytes alone do not verify', () => {
    assert.ok(C.signingInput(A).subarray(0, 28).equals(Buffer.from('gvs-credential-signature-v1\u0000')));
    const sig = Buffer.from(A.proof.signature, 'base64url');
    assert.strictEqual(crypto.verify('sha256', C.canonicalBytes(A), { key: KEY, dsaEncoding: 'ieee-p1363' }, sig), false);
});

test('the proof: high-s, another type, another field, a short signature, none at all are refused', () => {
    const sig = Buffer.from(A.proof.signature, 'base64url');
    const s = (C.P256_N - BigInt('0x' + sig.subarray(32).toString('hex'))).toString(16).padStart(64, '0');
    const high = Buffer.concat([sig.subarray(0, 32), Buffer.from(s, 'hex')]).toString('base64url');
    assert.match(C.checkSignature({ ...A, proof: { ...A.proof, signature: high } }, KEY).reason, /high-s/);
    assert.match(C.checkSignature({ ...A, proof: { ...A.proof, type: 'other' } }, KEY).reason, /proof type/);
    assert.match(C.checkSignature({ ...A, proof: { ...A.proof, extra: 1 } }, KEY).reason, /exactly type and signature/);
    assert.match(C.checkSignature({ ...A, proof: { ...A.proof, signature: A.proof.signature.slice(4) } }, KEY).reason, /64 bytes/);
    const { proof, ...none } = A; // eslint-disable-line no-unused-vars
    assert.match(C.checkSignature(none, KEY).reason, /no proof/);
});

test('every field of the content is held to its rule', () => {
    const cases = [
        [{ ...A, extra: 1 }, /unknown field\(s\): extra/],
        [(() => { const { subject, ...c } = A; return c; })(), /missing field\(s\): subject/], // eslint-disable-line no-unused-vars
        [{ ...A, type: 'x' }, /type is not/],
        [{ ...A, version: 2 }, /version is not 1/],
        [{ ...A, credentialId: 'abc' }, /credentialId/],
        [{ ...A, subject: '0x12' }, /subject/],
        [{ ...A, keyId: 'x' }, /keyId/],
        [{ ...A, issued: '2035-01-01' }, /issued is not an ISO time/],
        [{ ...A, expires: '2036-01-02T09:00:00.000Z' }, /more than one year/],
        [{ ...A, expires: A.issued }, /not after issued/],
        [{ ...A, statement: A.statement + ' ' }, /statement/],
        [{ ...A, checks: [...A.checks].reverse() }, /checks are not exactly/],
        [{ ...A, status: 'https://example.org/verify' }, /status is not/],
    ];
    for (const [c, why] of cases) assert.match(C.contentProblems(c, 'dev').join('; '), why);
    assert.match(C.contentProblems(A, 'prd').join('; '), /issuer is not grapevine-social-prd/);
    assert.match(C.contentProblems(A, 'stg').join('; '), /status is not https:\/\/stg\.api/);
    assert.match(C.contentProblems(A, 'test').join('; '), /there is no environment test/);
    assert.match(C.contentProblems('0x' + '0'.repeat(64), 'dev').join(''), /not a credential/);
});

test('canonical JSON: keys sorted at every depth, no whitespace, nothing that is not JSON', () => {
    assert.strictEqual(C.jcs({ b: [1, { d: 1, c: 'x' }], a: null }), '{"a":null,"b":[1,{"c":"x","d":1}]}');
    for (const bad of [NaN, Infinity, undefined, () => 1, { a: undefined }, '\ud800']) assert.throws(() => C.jcs(bad));
});

test('the entry is worked out from the credential, its key and its salt, and from nothing else', () => {
    const e = C.entryOf(A, SALT);
    assert.strictEqual(e, sha(Buffer.from('gvs-cred-v1'), C.canonicalBytes(A), Buffer.from(A.keyId.slice(2), 'hex'), Buffer.from(SALT.trim(), 'hex')));
    assert.notStrictEqual(C.entryOf(A, 'ab'.repeat(32)), e);
    assert.notStrictEqual(C.entryOf({ ...A, subject: '0x' + '1'.repeat(64) }, SALT), e);
    assert.throws(() => C.entryOf(A, 'ab'), /64 hex/);
    assert.throws(() => C.linkEntryOf('short', e, SALT), /22 base64url/);
    assert.strictEqual(C.linkEntryOf('AAAAAAAAAAAAAAAAAAAAAA', e, SALT), sha(Buffer.from('gvs-link-v1'), Buffer.from('AAAAAAAAAAAAAAAAAAAAAA'), Buffer.from(e.slice(2), 'hex'), Buffer.from(SALT.trim(), 'hex')));
});

test('only a P-256 public key is a key', () => {
    assert.throws(() => C.publicKeyOf('not a key'), /not a public key/);
    const rsa = crypto.generateKeyPairSync('rsa', { modulusLength: 1024 }).publicKey.export({ type: 'spki', format: 'pem' });
    assert.throws(() => C.publicKeyOf(rsa), /not a P-256 key/);
    const k1 = crypto.generateKeyPairSync('ec', { namedCurve: 'secp256k1' }).publicKey.export({ type: 'spki', format: 'pem' });
    assert.throws(() => C.publicKeyOf(k1), /not a P-256 key/);
});

// ── the batch file ──
test('the example batch file is sound, canonical, and its hash is SHA-256 of its bytes', () => {
    const { file, day, hash } = R.readBatchFile(DAY1);
    assert.strictEqual(file.date, '2035-01-01');
    assert.strictEqual(R.dateOfDay(day), '2035-01-01');
    assert.strictEqual(hash, sha(DAY1));
});

test('a batch file outside the allow-list, or not in canonical form, is refused', () => {
    const good = JSON.parse(DAY1.toString());
    const bad = [
        [{ ...good, userId: 'x' }, /fields must be exactly/],
        [{ ...good, entries: [{ ...good.entries[0], publicId: 'x' }, good.entries[1]] }, /must hold exactly entry, keyId, issued/],
        [{ ...good, revokedEntries: ['reason: x'], counts: { ...good.counts, revokedEntries: 1 } }, /revokedEntries\[0\]/],
        [{ ...good, counts: { ...good.counts, entries: 3 } }, /counts\.entries/],
        [{ ...good, entries: [...good.entries].reverse() }, /ascending/],
        [{ ...good, badges: [{ type: 'Other', serial: 1, cap: 1000 }], counts: { ...good.counts, badges: 1 } }, /not a badge type/],
        [{ ...good, badges: [{ type: 'The_1K_badge', serial: 1001, cap: 1000 }], counts: { ...good.counts, badges: 1 } }, /serial/],
        [{ ...good, date: '2035-02-30' }, /calendar date/],
        [{ ...good, entries: [{ ...good.entries[0], issued: '2035-01-02' }, good.entries[1]] }, /issued after/],
    ];
    for (const [f, why] of bad) assert.throws(() => R.readBatchFile(Buffer.from(C.jcs(f))), why);
    assert.throws(() => R.readBatchFile(Buffer.from(JSON.stringify(good, null, 2))), /canonical form/);
    assert.throws(() => R.readBatchFile(Buffer.concat([DAY1, Buffer.from('\n')])), /canonical form/);
    assert.throws(() => R.readBatchFile(Buffer.from('not json')), /not JSON/);
});

test('the tree is the contract\'s: leaves, ordered nodes, the odd node going up, the empty root', () => {
    const e = (n) => sha(Buffer.from(`e${n}`));
    const three = [e(1), e(2), e(3)].sort();
    const leaf = (x) => sha(Buffer.from([0]), Buffer.from(x.slice(2), 'hex'));
    const node = (a, b) => (a < b ? sha(Buffer.from([1]), Buffer.from(a.slice(2), 'hex'), Buffer.from(b.slice(2), 'hex')) : sha(Buffer.from([1]), Buffer.from(b.slice(2), 'hex'), Buffer.from(a.slice(2), 'hex')));
    const root = node(node(leaf(three[0]), leaf(three[1])), leaf(three[2]));
    assert.deepStrictEqual(R.rootAndProof(three, three[2]), { root, proof: [node(leaf(three[0]), leaf(three[1]))] });
    assert.deepStrictEqual(R.rootAndProof(three, three[0]), { root, proof: [leaf(three[1]), leaf(three[2])] });
    assert.deepStrictEqual(R.rootAndProof([e(1)], e(1)), { root: leaf(e(1)), proof: [] });
    assert.strictEqual(R.rootAndProof(three, e(9)).proof, null);
    assert.strictEqual(R.rootAndProof([], e(1)).root, '0xdbc1b4c900ffe48d575b5da5c638040125f65db0fe3e24494b76ea986457d986');
});

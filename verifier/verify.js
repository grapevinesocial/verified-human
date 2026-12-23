#!/usr/bin/env node
'use strict';
/**
 * Check a GrapeVine Social Verified Human credential (format v1) yourself: no GrapeVine Social
 * account and no question to GrapeVine Social's servers. The only questions asked are reads of
 * the two public blockchains, through public endpoints run by different operators.
 *
 *   node verifier/verify.js --credential <file> --batch-dir <dir> [--salt <64 hex>] [--env prd]
 *        [--key <pem>] [--public-id <id> --link-salt <64 hex>] [--at <ISO time>]
 *
 * THE FILE is a credential, or the credential file a holder exports from the app: a proof bundle
 * (format gvs-proof-bundle-v1) with the credential and its salt in it. With a bundle that carries
 * its salt, no --salt is needed; a --salt or --salt-file given on the command line is used in
 * place of the one in the file.
 *
 * WHAT IS CHECKED, in this order (guide/GUIDE.md says each step in full):
 *   FORMAT      every field of a credential v1, and nothing else, for the environment asked about
 *   KEY         the credential names the signing key pinned for that environment (pinned/keys.json),
 *               or one of its RETIRED keys, and the public key used is that key (its SHA-256 is
 *               that fingerprint). A retired key is accepted only for an entry whose record is
 *               dated on or before the last day published with it (checked once the chains vouch
 *               for the batch file)
 *   SIGNATURE   ECDSA P-256 over the purpose prefix and the canonical credential; low s only
 *   EXPIRY      not expired, and not issued after the time checked
 *   ENTRY       worked out from the credential and its salt (given, or the one in the holder's
 *               file). Never taken from anywhere else.
 *   BATCH FILE  the day's published file lists the entry; its hash is the one the record holds
 *   CHAINS      on EACH chain, through the pinned contract only: the record of that day names the
 *               credential's key, or a key published after it (a day the key was replaced on), and
 *               the contract itself says the entry is part of the record
 *   REVOKED     the published revocation lists, held to the hash the NEWEST record holds
 *   CORRECTIONS every later record that says it corrects that day, with its date
 *
 * THE ANSWER, and the exit code:
 *   VALID        (0)  every step passed on both chains
 *   INVALID      (1)  a step found the credential is not good: forged, edited, another key or
 *                     environment, expired, not in the record, or revoked
 *   INCOMPLETE   (2)  something needed is missing or could not be asked (no salt, no key file, a
 *                     chain that could not be reached, a contract not pinned yet). Never a pass.
 *
 * WHAT IT TRUSTS: the files in pinned/ (which contracts, which endpoints, which key fingerprint),
 * SHA-256 and ECDSA as Node provides them, and verify-page/checker.js (in this repository: the same
 * file the public /verify page runs in the browser) for every chain read. --pins and
 * --chain-answers replace the first and the chains; both say so loudly, on every run.
 */

const fs = require('fs');
const path = require('path');
const C = require('./credential');
const R = require('./record');
const checker = require('../verify-page/checker.js');

const REPO = path.join(__dirname, '..');
const EXIT = { VALID: 0, INVALID: 1, INCOMPLETE: 2 };
const HEX32 = /^0x[0-9a-f]{64}$/;
const USAGE = 'usage: node verifier/verify.js --credential <file> --batch-dir <dir> [--salt <64 hex>] [--env prd] [--key <pem>] [--public-id <id> --link-salt <64 hex>] [--at <ISO time>]';
const FLAGS = new Set(['--credential', '--salt', '--salt-file', '--batch-dir', '--env', '--key', '--public-id', '--link-salt', '--at', '--pins', '--chain-answers']);

class Stop extends Error {
    constructor(verdict, reason) { super(reason); this.verdict = verdict; }
}
const invalid = (reason) => new Stop('INVALID', reason);
const incomplete = (reason) => new Stop('INCOMPLETE', reason);

function parseArgs(argv) {
    const a = {};
    for (let i = 0; i < argv.length; i++) {
        const flag = argv[i];
        if (!FLAGS.has(flag)) throw incomplete(`unknown argument ${JSON.stringify(flag)}. ${USAGE}`);
        if (i + 1 >= argv.length) throw incomplete(`${flag} needs a value. ${USAGE}`);
        if (a[flag] !== undefined) throw incomplete(`${flag} is given twice`);
        a[flag] = argv[++i];
    }
    return a;
}

function readJson(file, what) {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch (e) { throw incomplete(`cannot read the ${what} ${file}`); }
    try { return JSON.parse(text); } catch (e) { throw invalid(`the ${what} is not JSON`); }
}

function loadPins(dir) {
    const read = (name) => {
        try { return JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')); } catch (e) { throw incomplete(`cannot read ${name} in the pins folder ${dir}`); }
    };
    return { contracts: read('contracts.json'), endpoints: read('endpoints.json'), keys: read('keys.json') };
}

/** A calendar date written YYYY-MM-DD that exists. */
function isDate(text) {
    if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
    const d = new Date(`${text}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

/**
 * The signing keys an environment used before the one in force (pinned/keys.json,
 * retiredSigningKeys, oldest first), each with the last day whose record may hold a credential it
 * signed. A replaced key is not forgotten: what it signed up to that day stays checkable, and
 * nothing it signs afterwards is accepted, because no record after that day may hold it.
 */
function retiredKeysOf(pinnedOfEnv, current) {
    const list = pinnedOfEnv.retiredSigningKeys;
    if (list === undefined) return [];
    if (!Array.isArray(list)) throw new Error('retiredSigningKeys is not a list');
    const seen = new Set([current]);
    let before = '';
    return list.map((k, i) => {
        if (!k || typeof k !== 'object' || Object.keys(k).sort().join(',') !== 'lastDay,signingKeyFingerprint' || !HEX32.test(k.signingKeyFingerprint) || !isDate(k.lastDay)) {
            throw new Error(`retiredSigningKeys[${i}] is not {signingKeyFingerprint, lastDay}`);
        }
        if (seen.has(k.signingKeyFingerprint)) throw new Error(`retiredSigningKeys[${i}] names a key that is listed twice, or the key in force`);
        if (k.lastDay < before) throw new Error('retiredSigningKeys is not in the order the keys were retired');
        seen.add(k.signingKeyFingerprint);
        before = k.lastDay;
        return { signingKeyFingerprint: k.signingKeyFingerprint, lastDay: k.lastDay };
    });
}

/** Answers recorded earlier, replayed: a question that was not recorded gets no answer. */
function replayTransport(file) {
    const recorded = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!recorded || typeof recorded.answers !== 'object') throw incomplete(`${file} holds no recorded chain answers`);
    return async (url, method, params) => {
        const key = `${method} ${JSON.stringify(params)}`;
        if (!Object.prototype.hasOwnProperty.call(recorded.answers, key)) throw new Error('not among the recorded answers');
        return recorded.answers[key];
    };
}

/** This repository's policy set: SHA-256 of policy/policy-set.json in canonical form. */
function repoPolicySetHash() {
    try {
        const list = JSON.parse(fs.readFileSync(path.join(REPO, 'policy', 'policy-set.json'), 'utf8'));
        return '0x' + require('crypto').createHash('sha256').update(C.jcs(list), 'utf8').digest('hex');
    } catch (e) { return null; }
}

async function inGroups(items, size, fn) {
    const out = [];
    for (let i = 0; i < items.length; i += size) out.push(...await Promise.all(items.slice(i, i + size).map(fn)));
    return out;
}

/**
 * The whole check. Writes one line per step to `say`. -> { verdict, reason }.
 * options: { transport, now (a Date) } — the transport replaces the network (the tests use it).
 */
async function verify(argv, say, options = {}) {
    const a = parseArgs(argv);
    const env = a['--env'] || 'prd';
    say(`GrapeVine Social credential check: environment ${env}`);
    if (env !== 'prd') say(`  (${env} is a test environment: its credentials are not real people's)`);

    const pinsDir = a['--pins'] ? path.resolve(a['--pins']) : path.join(REPO, 'pinned');
    if (a['--pins']) say(`  WARNING: the pins are NOT this repository's own (${a['--pins']}). The answer is only as good as they are.`);
    const pins = loadPins(pinsDir);
    let transport = options.transport;
    if (a['--chain-answers']) {
        say(`  WARNING: the chain answers are REPLAYED from ${a['--chain-answers']}. This is not a live check of the chains.`);
        transport = replayTransport(a['--chain-answers']);
    }
    const ask = { transport };

    // ── FORMAT ──
    if (!a['--credential']) throw incomplete(`no --credential. ${USAGE}`);
    let credential = readJson(a['--credential'], 'credential file');
    // The salt a holder's exported file carries (undefined: the file has none).
    let saltInFile;
    if (credential && credential.format === 'gvs-proof-bundle-v1') {
        say('  (a proof bundle: its credential is checked; the Apple evidence in it is not checked by this verifier)');
        if (credential.salt !== undefined && credential.salt !== null) saltInFile = credential.salt;
        credential = credential.credential;
    }
    const problems = C.contentProblems(credential, env);
    if (problems.length) throw invalid(`FORMAT: ${problems.join('; ')}`);
    say(`  FORMAT       ok   a credential v1 of ${env}, issued ${credential.issued}`);

    // ── KEY ──
    const pinnedOfEnv = pins.keys && pins.keys.keys && pins.keys.keys[env];
    const pinned = pinnedOfEnv && pinnedOfEnv.signingKeyFingerprint;
    if (typeof pinned !== 'string' || !HEX32.test(pinned)) throw incomplete(`no signing key is pinned for ${env}`);
    let retired;
    try { retired = retiredKeysOf(pinnedOfEnv, pinned); } catch (e) { throw incomplete(`the pinned keys of ${env}: ${e.message}`); }
    // Every key the environment has published, oldest first; the key in force is the last.
    const history = [...retired.map((k) => k.signingKeyFingerprint), pinned];
    const retiredKey = retired.find((k) => k.signingKeyFingerprint === credential.keyId) || null;
    if (credential.keyId !== pinned && !retiredKey) throw invalid(`KEY: the credential names a signing key that is not ${env}'s published key`);
    const keyName = retiredKey ? `${env}-${credential.keyId.slice(2)}.pem` : `${env}.pem`;
    const keyFile = a['--key'] || path.join(REPO, 'keys', keyName);
    let pem;
    try { pem = fs.readFileSync(keyFile, 'utf8'); } catch (e) { throw incomplete(`the public key of ${env} is not at ${a['--key'] ? keyFile : `keys/${keyName}`} (give it with --key)`); }
    let key;
    try { key = C.publicKeyOf(pem); } catch (e) { throw incomplete(`${keyFile}: ${e.message}`); }
    if (retiredKey) {
        if (C.keyIdOf(key) !== credential.keyId) throw incomplete(`${keyFile} is not the retired ${env} key the credential names: its fingerprint is not that one`);
        say(`  KEY          ok   a RETIRED ${env} key, published for records up to ${retiredKey.lastDay}; the key's fingerprint is that one`);
    } else {
        if (C.keyIdOf(key) !== pinned) throw incomplete(`${keyFile} is not ${env}'s published key: its fingerprint is not the pinned one`);
        say(`  KEY          ok   the key's fingerprint is the one pinned for ${env}`);
    }
    // A record names the key in force when its day was built. On the day a key was replaced that
    // can already be the new key, so a record may name the credential's key or one published after it.
    const recordKey = (named) => {
        const at = history.indexOf(named);
        return { ok: at >= 0 && at >= history.indexOf(credential.keyId), same: named === credential.keyId, current: named === pinned };
    };

    // ── SIGNATURE ──
    const signature = C.checkSignature(credential, key);
    if (!signature.ok) throw invalid(`SIGNATURE: ${signature.reason}`);
    say('  SIGNATURE    ok');

    // ── EXPIRY ──
    const at = a['--at'] ? new Date(a['--at']) : (options.now || new Date());
    if (Number.isNaN(at.getTime())) throw incomplete('--at is not a time');
    const asOf = a['--at'] ? ` (checked as of ${at.toISOString()}, not now)` : '';
    if (at < new Date(credential.issued)) throw invalid(`EXPIRY: it was issued after the time checked${asOf}`);
    if (at >= new Date(credential.expires)) throw invalid(`EXPIRY: it expired at ${credential.expires}${asOf}`);
    say(`  EXPIRY       ok   good until ${credential.expires}${asOf}`);

    // ── ENTRY ──
    let saltText = a['--salt'];
    if (!saltText && a['--salt-file']) {
        try { saltText = fs.readFileSync(a['--salt-file'], 'utf8'); } catch (e) { throw incomplete(`cannot read ${a['--salt-file']}`); }
    }
    // A salt given on the command line is used in place of the one in the file.
    const fromFile = !saltText && saltInFile !== undefined;
    if (fromFile) {
        if (typeof saltInFile !== 'string') throw incomplete('the salt in the file is not text');
        saltText = saltInFile;
    }
    if (!saltText) {
        say('  ENTRY        NOT CHECKED: no salt');
        throw incomplete('without the credential\'s salt (the holder has it) its entry cannot be worked out, so the record cannot be checked');
    }
    let entry;
    try { entry = C.entryOf(credential, saltText); } catch (e) { throw incomplete(e.message); }
    say(`  ENTRY        ok   worked out from the credential and ${fromFile ? 'the salt in the file' : 'its salt'}`);

    // ── BATCH FILES ──
    if (!a['--batch-dir']) throw incomplete('no --batch-dir: the published batch files are needed to find the entry and the revocations');
    let names;
    try { names = fs.readdirSync(a['--batch-dir']).filter((n) => n.endsWith('.json')).sort(); } catch (e) { throw incomplete(`cannot read the folder ${a['--batch-dir']}`); }
    const files = new Map();
    for (const name of names) {
        let read;
        try { read = R.readBatchFile(fs.readFileSync(path.join(a['--batch-dir'], name))); } catch (e) { throw incomplete(`the batch file ${name} is not sound: ${e.message}`); }
        if (files.has(read.day)) throw incomplete(`two batch files are dated ${read.file.date}`);
        files.set(read.day, read);
    }
    const holding = [...files.values()].filter((f) => f.file.entries.some((e) => e.entry === entry));
    if (holding.length === 0) throw incomplete('the entry is in none of the batch files given (it may be recorded on a day whose file was not given, or not yet)');
    if (holding.length > 1) throw incomplete('the entry is listed in more than one batch file given');
    const day = holding[0].day;
    const date = R.dateOfDay(day);
    const row = holding[0].file.entries.find((e) => e.entry === entry);
    const { proof } = R.rootAndProof(holding[0].file.entries.map((e) => e.entry), entry);
    say(`  BATCH FILE   ok   ${date} lists the entry`);
    const revocations = [...files.values()].filter((f) => f.file.revokedEntries.length > 0).map((f) => ({ day: f.day, entries: [...f.file.revokedEntries] }));

    // ── LINK (asked for only) ──
    let link = null;
    if (a['--public-id'] || a['--link-salt']) {
        if (!a['--public-id'] || !a['--link-salt']) throw incomplete('the link needs both --public-id and --link-salt');
        let linkEntry;
        try { linkEntry = C.linkEntryOf(a['--public-id'], entry, a['--link-salt']); } catch (e) { throw incomplete(e.message); }
        const at2 = [...files.values()].filter((f) => f.file.linkEntries.some((e) => e.entry === linkEntry));
        if (at2.length !== 1) throw incomplete('the link entry is in none of the batch files given, or in more than one');
        link = { day: at2[0].day, entry: linkEntry, proof: R.rootAndProof(at2[0].file.linkEntries.map((e) => e.entry), linkEntry).proof };
    }

    // ── CHAINS ──
    const chainsOfEnv = pins.contracts && pins.contracts[env];
    if (!chainsOfEnv) throw incomplete(`no contract is pinned for ${env} yet`);
    const policyHere = repoPolicySetHash();
    const results = [];
    for (const name of Object.keys(chainsOfEnv)) {
        const pin = chainsOfEnv[name];
        let chain;
        try { chain = checker.chainOf({ name: pin.label, chainId: pin.chainId, endpoints: pins.endpoints[String(pin.chainId)], contracts: pin.contracts }); } catch (e) { throw incomplete(e.message); }
        results.push(await checkChain(chain, { day, date, entry, proof, link, revocations, recordKey, policyHere, fileHash: holding[0].hash }, ask, say));
    }

    // ── the batch file's own line for the entry, now that the chains vouch for the file ──
    if (results.every((r) => r.fileMatches) && (row.keyId !== credential.keyId || row.issued !== credential.issued.slice(0, 10))) {
        throw invalid(`BATCH FILE: ${date} lists the entry with another key or issue date than the credential's`);
    }
    // ── a retired key: the record day, now that the chains vouch for the file ──
    if (retiredKey && results.every((r) => r.fileMatches) && date > retiredKey.lastDay) {
        throw invalid(`KEY: the credential's key was retired after ${retiredKey.lastDay}, and its entry is in the record of ${date}`);
    }

    // ── the answer ──
    const revoked = results.find((r) => r.revocation.state === 'revoked');
    if (revoked) throw invalid(`REVOKED on ${R.dateOfDay(revoked.revocation.day)} (${revoked.chain})`);
    const keyDiffers = results.find((r) => r.keyMatches === false);
    if (keyDiffers) throw invalid(`the record of ${date} on ${keyDiffers.chain} names another signing key`);
    const notRecorded = results.find((r) => r.record.state === 'not-recorded');
    if (notRecorded) throw invalid(`the entry is not part of ${date}'s record on ${notRecorded.chain}`);
    if (link) {
        const linkNot = results.find((r) => r.link.state === 'not-recorded');
        if (linkNot) throw invalid(`the link entry is not part of ${R.dateOfDay(link.day)}'s record on ${linkNot.chain}`);
    }
    const unsure = results.find((r) => r.why);
    if (unsure) throw incomplete(`${unsure.chain}: ${unsure.why}`);
    return { verdict: 'VALID', reason: `recorded on ${date} on ${results.map((r) => r.chain).join(' and ')}, not revoked` };
}

/** One chain: the record of the day, the contract's word on the entry, the revocations, the corrections. */
async function checkChain(chain, w, ask, say) {
    const out = { chain: chain.name, record: { state: 'cannot-check' }, link: { state: 'not-asked' }, revocation: { state: 'cannot-check' } };
    const cannot = (why) => { out.why = why; say(`  ${chain.name.padEnd(12)} CANNOT CHECK: ${why}`); return out; };
    const held = await checker.contractOfDay(chain, w.day, ask);
    if (!held.ok) return cannot(`the endpoints did not agree or did not answer (${held.cannot.why})`);
    if (held.contract === null) { out.record = { state: 'not-recorded' }; say(`  ${chain.name.padEnd(12)} no pinned contract holds ${w.date}`); return out; }
    const last = await checker.ask(chain, held.contract, 'lastDay', [], ask);
    if (!last.ok) return cannot(`the endpoints did not agree or did not answer (${last.why})`);
    if (last.value < w.day) return cannot(`${w.date} is not recorded on this chain yet`);
    const rec = await checker.ask(chain, held.contract, 'getRecord', [w.day], ask);
    if (!rec.ok) return cannot(`the record of ${w.date} could not be read (${rec.why})`);
    out.fileMatches = rec.value.batchFileHash === w.fileHash;
    if (!out.fileMatches) return cannot(`the batch file given for ${w.date} is not the one this chain recorded`);
    const named = w.recordKey(rec.value.signingKeyFingerprint);
    out.keyMatches = named.ok;
    const found = await checker.checkCredentialOnChain(chain, {
        recordDay: w.day, entry: w.entry, entryProof: w.proof,
        linkDay: w.link ? w.link.day : null, linkEntry: w.link ? w.link.entry : null, linkProof: w.link ? w.link.proof : null,
    }, w.revocations, ask);
    out.record = found.record;
    out.revocation = found.revocation;
    if (w.link) out.link = found.link;
    const words = { recorded: `recorded on ${w.date}`, 'not-recorded': `NOT in the record of ${w.date}`, 'cannot-check': 'CANNOT CHECK the record' };
    const rev = found.revocation.state === 'revoked' ? `REVOKED on ${R.dateOfDay(found.revocation.day)}`
        : found.revocation.state === 'not-revoked' ? `not revoked (records up to ${R.dateOfDay(found.revocation.upTo)})`
            : `revocations CANNOT BE CHECKED (${found.revocation.why})`;
    say(`  ${chain.name.padEnd(12)} ${words[found.record.state] || found.record.state}${found.record.agreed ? ` (${found.record.agreed} of ${found.record.asked} endpoints agree)` : ''}; ${!named.ok ? 'the record names ANOTHER signing key' : named.same && named.current ? 'the record names the pinned key' : named.same ? 'the record names the credential\'s retired key' : 'the record names a key published after the credential\'s'}; ${rev}`);
    if (w.link) say(`  ${''.padEnd(12)} link: ${found.link.state}`);
    if (found.record.state === 'cannot-check') out.why = `the contract's answer could not be had (${found.record.why})`;
    else if (w.link && found.link.state === 'cannot-check') out.why = `the contract's answer on the link could not be had (${found.link.why})`;
    else if (found.revocation.state === 'cannot-check') out.why = found.revocation.why === 'list-does-not-match'
        ? 'the revocation lists given do not give the hash the newest record holds: give every published batch file'
        : `the revocations could not be checked (${found.revocation.why})`;

    // ── CORRECTIONS: every later record of this contract that corrects the day ──
    const later = [];
    for (let d = w.day + 1; d <= last.value; d++) later.push(d);
    const records = await inGroups(later, 8, async (d) => ({ d, r: await checker.ask(chain, held.contract, 'getRecord', [d], ask) }));
    const unread = records.filter((x) => !x.r.ok).length;
    const corrections = records.filter((x) => x.r.ok && x.r.value.correctsDay === w.day);
    for (const c of corrections) say(`  ${''.padEnd(12)} CORRECTION: the record of ${R.dateOfDay(c.d)} corrects ${w.date} (note hash ${c.r.value.correctionNoteHash})`);
    if (unread) say(`  ${''.padEnd(12)} ${unread} later record(s) could not be read for corrections`);
    if (!corrections.length && !unread) say(`  ${''.padEnd(12)} no later record corrects ${w.date}`);
    say(`  ${''.padEnd(12)} policy set of ${w.date}: ${rec.value.policySetHash === w.policyHere ? 'the same as this repository\'s policy/policy-set.json' : 'NOT this repository\'s policy/policy-set.json'}`);
    return out;
}

/** The command. -> the exit code. options: { out (one line), transport, now }. */
async function main(argv, options = {}) {
    const say = options.out || ((line) => process.stdout.write(line + '\n'));
    try {
        const { verdict, reason } = await verify(argv, say, options);
        say(`${verdict}: ${reason}`);
        return EXIT[verdict];
    } catch (e) {
        if (e instanceof Stop) { say(`${e.verdict}: ${e.message}`); return EXIT[e.verdict]; }
        say(`INCOMPLETE: the check stopped: ${e.message}`);
        return EXIT.INCOMPLETE;
    }
}

module.exports = { main, verify, EXIT, retiredKeysOf };

if (require.main === module) main(process.argv.slice(2)).then((code) => { process.exitCode = code; });

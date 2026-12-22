#!/usr/bin/env node
'use strict';
/**
 * The mirror (task 359): every daily batch file the two chains hold, copied into this repository's
 * `records` branch, byte for byte, and only after both chains vouch for it.
 *
 *   node tools/mirror.js --out <the records branch's folder> [--env prd]
 *
 * Run by .github/workflows/mirror.yml (through tools/mirror-run.sh, which commits what this writes).
 * It reads ONLY public addresses: the chains through the pinned endpoints (pinned/endpoints.json),
 * and the day's file from the record CDN this repository pins (pinned/record-source.json). It holds
 * no credential of any kind.
 *
 * WHAT IT DOES, in this order:
 *   1. On each chain, through the pinned contracts only (pinned/contracts.json) and with the same
 *      checker the public /verify page runs (verify-page/checker.js: an answer counts only when at
 *      least two endpoints that serve the pinned chain give it and they are more than half of those
 *      that answered), it reads the first day and the newest day the chain holds (a retired
 *      contract's last good day; the newest contract's last day).
 *   2. The days to mirror are those from the first day both chains hold to the newest day both
 *      hold, whose <date>.json is not in <out>/records/ yet, OLDEST FIRST. A run that was skipped is
 *      caught up by the next one, in date order. A file already there is never read or rewritten.
 *   3. For each such day: both chains' records of that day must name the SAME batch file hash, and
 *      the file the CDN serves must have exactly that SHA-256 and be a sound batch file of that
 *      date (verifier/record.js, the allow-list). Only then is it written, as the exact bytes.
 *
 * WHAT STOPS IT, and the exit code. It stops at the FIRST day it cannot mirror, so what is mirrored
 * is always every day up to some date, with no hole; the days before that one stay written.
 *   0  done: every day due is mirrored (or nothing was due)
 *   1  REFUSED: a file is not the one both chains hold, is not a sound batch file of its date, or the
 *      two chains hold different files for a day. That file is NOT written. Nothing else is written
 *      anywhere either: the run ends red, and its log names the day and why.
 *   2  INCOMPLETE: a chain or the CDN could not be asked, or nothing is pinned for the environment.
 *      Nothing about the day is written; the next run tries again.
 *
 * --pins <dir>, --chain-answers <file> and --source-dir <dir> replace the pins, the chains and the
 * CDN, for the tests only; each says so on every run.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const checker = require('../verify-page/checker.js');
const R = require('../verifier/record');

const REPO = path.join(__dirname, '..');
const EXIT = { DONE: 0, REFUSED: 1, INCOMPLETE: 2 };
/** At most this many days in one run: a long catch-up is spread over several runs, and says so. */
const MAX_DAYS_PER_RUN = 60;
const FETCH_TIMEOUT_MS = 30000;
const USAGE = 'usage: node tools/mirror.js --out <dir> [--env prd]';
const FLAGS = new Set(['--out', '--env', '--pins', '--chain-answers', '--source-dir']);

class Stop extends Error {
    constructor(verdict, reason) { super(reason); this.verdict = verdict; }
}
const refused = (reason) => new Stop('REFUSED', reason);
const incomplete = (reason) => new Stop('INCOMPLETE', reason);
const sha256 = (bytes) => '0x' + crypto.createHash('sha256').update(bytes).digest('hex');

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

function readPin(dir, name) {
    try { return JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')); } catch (e) { throw incomplete(`cannot read ${name} in the pins folder ${dir}`); }
}

/** The record CDN's address for an environment: https, a host and nothing after it. */
function sourceOf(pinned, env) {
    const url = pinned && Object.prototype.hasOwnProperty.call(pinned, env) ? pinned[env] : undefined;
    if (url === null || url === undefined) throw incomplete(`no record CDN is pinned for ${env} yet (pinned/record-source.json)`);
    if (typeof url !== 'string' || !/^https:\/\/[a-z0-9.-]+$/.test(url)) throw incomplete(`the record CDN pinned for ${env} is not an https address with nothing after the host`);
    return url;
}

/** Answers recorded earlier, replayed: a question that was not recorded gets no answer. */
function replayTransport(file) {
    let recorded;
    try { recorded = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw incomplete(`cannot read ${file}`); }
    if (!recorded || typeof recorded.answers !== 'object') throw incomplete(`${file} holds no recorded chain answers`);
    return async (url, method, params) => {
        const key = `${method} ${JSON.stringify(params)}`;
        if (!Object.prototype.hasOwnProperty.call(recorded.answers, key)) throw new Error('not among the recorded answers');
        return recorded.answers[key];
    };
}

/** One file from the CDN: -> { status, bytes }. */
async function httpFetchBytes(url) {
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), headers: { accept: 'application/json' } });
    return { status: response.status, bytes: response.status === 200 ? Buffer.from(await response.arrayBuffer()) : null };
}

/** The same, from a folder (the tests): a file that is not there answers 404. */
function folderFetchBytes(dir) {
    return async (url) => {
        const name = url.split('/').pop();
        try { return { status: 200, bytes: fs.readFileSync(path.join(dir, name)) }; } catch (e) { return { status: 404, bytes: null }; }
    };
}

/**
 * One chain: its pinned contracts, oldest first, with what each says about its days.
 * -> { chain, contracts: [{ address, firstDay, last }], first, newest }
 */
async function readChain(chain, options) {
    const contracts = [];
    for (const pinned of chain.contracts) {
        const facts = {};
        for (const name of ['firstDay', 'lastDay', 'retired', 'lastGoodDay']) {
            const a = await checker.ask(chain, pinned.address, name, [], options);
            if (!a.ok) throw incomplete(`${chain.name}: the endpoints did not agree or did not answer on ${name} (${a.why}, ${a.answered} of ${a.asked} answered)`);
            facts[name] = a.value;
        }
        contracts.push({ address: pinned.address, firstDay: facts.firstDay, last: facts.retired ? facts.lastGoodDay : facts.lastDay });
    }
    return { chain, contracts, first: contracts[0].firstDay, newest: contracts[contracts.length - 1].last };
}

/** The batch file hash a chain's record holds for a day, from the contract that holds the day. */
async function hashOnChain(held, day, options) {
    let contract = null;
    for (let i = held.contracts.length - 1; i >= 0; i--) if (day >= held.contracts[i].firstDay) { contract = held.contracts[i]; break; }
    if (contract === null || day > held.newest) throw incomplete(`${held.chain.name} holds no record of ${R.dateOfDay(day)}`);
    const rec = await checker.ask(held.chain, contract.address, 'getRecord', [day], options);
    if (!rec.ok) throw incomplete(`${held.chain.name}: the record of ${R.dateOfDay(day)} could not be read (${rec.why}, ${rec.answered} of ${rec.asked} answered)`);
    return rec.value.batchFileHash;
}

/** The dates whose file is in <out>/records/ already. */
function mirroredDates(out) {
    const dir = path.join(out, 'records');
    let names = [];
    try { names = fs.readdirSync(dir); } catch (e) { if (e.code !== 'ENOENT') throw incomplete(`cannot read ${dir}`); }
    return new Set(names.filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n)).map((n) => n.slice(0, 10)));
}

/** Write the exact bytes, so that a file is either whole or not there. */
function writeExact(out, date, bytes) {
    const dir = path.join(out, 'records');
    fs.mkdirSync(dir, { recursive: true });
    const tmp = path.join(dir, `.${date}.json.part`);
    fs.writeFileSync(tmp, bytes);
    fs.renameSync(tmp, path.join(dir, `${date}.json`));
}

/**
 * The whole run. Writes one line per step to `say`. -> { verdict, reason, added: [dates] }.
 * options: { transport, fetchBytes, maxDays } — the tests replace the network and the cap.
 */
async function mirror(argv, say, options = {}) {
    const a = parseArgs(argv);
    if (!a['--out']) throw incomplete(`no --out. ${USAGE}`);
    const out = path.resolve(a['--out']);
    const env = a['--env'] || 'prd';
    say(`GrapeVine Social record mirror: environment ${env}`);
    const pinsDir = a['--pins'] ? path.resolve(a['--pins']) : path.join(REPO, 'pinned');
    if (a['--pins']) say(`  WARNING: the pins are NOT this repository's own (${a['--pins']}).`);
    let transport = options.transport;
    if (a['--chain-answers']) {
        say(`  WARNING: the chain answers are REPLAYED from ${a['--chain-answers']}. This is not a live read of the chains.`);
        transport = replayTransport(a['--chain-answers']);
    }
    let fetchBytes = options.fetchBytes || httpFetchBytes;
    if (a['--source-dir']) {
        say(`  WARNING: the files are read from the folder ${a['--source-dir']}, NOT from the record CDN.`);
        fetchBytes = folderFetchBytes(a['--source-dir']);
    }
    const ask = { transport };
    const maxDays = options.maxDays || MAX_DAYS_PER_RUN;

    const contracts = readPin(pinsDir, 'contracts.json');
    const endpoints = readPin(pinsDir, 'endpoints.json');
    const source = a['--source-dir'] ? 'https://source-dir.invalid' : sourceOf(readPin(pinsDir, 'record-source.json'), env);
    const chainsOfEnv = contracts && contracts[env];
    if (!chainsOfEnv) throw incomplete(`no contract is pinned for ${env} yet`);
    const names = Object.keys(chainsOfEnv);
    if (names.length < 2) throw incomplete(`${env} pins ${names.length} chain(s): the record is held on two`);

    // 1. what each chain holds
    const held = [];
    for (const name of names) {
        const pin = chainsOfEnv[name];
        let chain;
        try { chain = checker.chainOf({ name: pin.label, chainId: pin.chainId, endpoints: endpoints[String(pin.chainId)], contracts: pin.contracts }); } catch (e) { throw incomplete(e.message); }
        const facts = await readChain(chain, ask);
        say(`  ${chain.name.padEnd(12)} holds ${R.dateOfDay(facts.first)} to ${facts.newest >= facts.first ? R.dateOfDay(facts.newest) : '(no day yet)'}`);
        held.push(facts);
    }
    const from = Math.max(...held.map((h) => h.first));
    const to = Math.min(...held.map((h) => h.newest));

    // 2. what is missing, oldest first
    const have = mirroredDates(out);
    const missing = [];
    for (let day = from; day <= to; day++) if (!have.has(R.dateOfDay(day))) missing.push(day);
    if (missing.length === 0) {
        const reason = to >= from ? `every day both chains hold is mirrored, up to ${R.dateOfDay(to)}` : 'the chains hold no day yet';
        return { verdict: 'DONE', reason, added: [] };
    }
    const now = missing.slice(0, maxDays);
    say(`  ${missing.length} day(s) to mirror, from ${R.dateOfDay(missing[0])}${missing.length > now.length ? `; ${now.length} in this run, the rest in the next` : ''}`);

    // 3. each day: both chains agree, the file is that file, then it is written
    const added = [];
    try {
        for (const day of now) {
            const date = R.dateOfDay(day);
            const hashes = [];
            for (const h of held) hashes.push(await hashOnChain(h, day, ask));
            if (!hashes.every((x) => x === hashes[0])) throw refused(`the two chains hold DIFFERENT batch files for ${date} (${held.map((h, i) => `${h.chain.name} ${hashes[i]}`).join(', ')}): nothing is mirrored for it`);
            const url = `${source}/records/${date}.json`;
            let answer;
            try { answer = await fetchBytes(url); } catch (e) { throw incomplete(`the file of ${date} could not be had from the record CDN: ${e.message}`); }
            if (!answer || answer.status !== 200 || !Buffer.isBuffer(answer.bytes)) throw incomplete(`the record CDN answered ${answer && answer.status} for ${date}`);
            const got = sha256(answer.bytes);
            if (got !== hashes[0]) throw refused(`the file the record CDN serves for ${date} is NOT the one both chains hold: its SHA-256 is ${got}, the chains hold ${hashes[0]}. It was not written`);
            let read;
            try { read = R.readBatchFile(answer.bytes); } catch (e) { throw refused(`the file of ${date} is the one both chains hold but is not a sound batch file (${e.message}). It was not written`); }
            if (read.file.date !== date) throw refused(`the file served as ${date} is the batch file of ${read.file.date}. It was not written`);
            writeExact(out, date, answer.bytes);
            added.push(date);
            say(`  MIRRORED     ${date}  ${got}`);
        }
    } catch (e) {
        if (e && typeof e === 'object') e.added = added;
        throw e;
    }
    const left = missing.length - now.length;
    return { verdict: 'DONE', reason: `${added.length} day(s) mirrored, up to ${added[added.length - 1]}${left ? `; ${left} day(s) left for the next run` : ''}`, added };
}

/** The command. -> the exit code. options: { out (one line), transport, fetchBytes, maxDays }. */
async function main(argv, options = {}) {
    const say = options.out || ((line) => process.stdout.write(line + '\n'));
    try {
        const { verdict, reason } = await mirror(argv, say, options);
        say(`${verdict}: ${reason}`);
        return EXIT[verdict];
    } catch (e) {
        const kept = e.added && e.added.length ? ` (${e.added.length} day(s) before it were mirrored, up to ${e.added[e.added.length - 1]})` : '';
        if (e instanceof Stop) { say(`${e.verdict}: ${e.message}${kept}`); return EXIT[e.verdict]; }
        say(`INCOMPLETE: the mirror stopped: ${e.message}${kept}`);
        return EXIT.INCOMPLETE;
    }
}

module.exports = { main, mirror, EXIT, MAX_DAYS_PER_RUN, sourceOf };

if (require.main === module) main(process.argv.slice(2)).then((code) => { process.exitCode = code; });

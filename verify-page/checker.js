/*
 * GrapeVine Social — the public checker (task 351; plan v3 step 7).
 *
 * WHAT THIS IS. The one piece of code that decides what the public check page shows about a
 * credential and about the badges. It asks the two public blockchains ITSELF, from the reader's
 * browser, and takes nothing of that from GrapeVine Social's servers. The same file runs under Node
 * (the tests run it against the real contract on a local chain), so what is tested is what the
 * page runs. It has no dependency: no library, nothing loaded from another site.
 *
 * WHAT IT TRUSTS, AND NOTHING ELSE.
 *   - The contracts it is given: a pinned list of (chain id, contract address) per chain, oldest
 *     first. An address that is not in the list is never asked.
 *   - For each chain, a fixed list of public endpoints run by different operators. An endpoint is
 *     believed only when (a) it says it serves the pinned chain id, on every question, and
 *     (b) at least one other endpoint gives the same answer and they are more than half of those
 *     that answered. One endpoint alone decides nothing. When that cannot be had the answer is
 *     "can't check right now" — never "not recorded".
 *   - SHA-256 as the browser (or Node) provides it.
 *
 * WHAT IT CHECKS FOR A CREDENTIAL, on each chain separately:
 *   record     the contract says the entry is part of the day's record (verifyCredential: the
 *              contract builds the leaf itself and refuses a day that was set aside);
 *   link       the same for the link entry that ties the public link to this credential (verifyLink);
 *   revoked    the entry is not in the revocation list. The contract holds no list, only a running
 *              hash: after each day, SHA-256(the hash before || that day's new entries, ascending).
 *              The lists are handed in (they are public), and they are believed only if, chained
 *              day by day from the first day to the newest, they give the hash the contract holds
 *              for its NEWEST day. A credential's own day is never used for this. What the list
 *              says about a day the chain does not hold yet decides nothing.
 *   It also folds each proof locally, so that a proof that cannot give ANY root is reported as
 *   such without asking a chain.
 *
 * WHAT IT CHECKS FOR A BADGE TYPE, on each chain: the cap, the number given out (next serial - 1)
 * and the image fingerprint the contract holds, by the type's name hash
 * (SHA-256("gvs-badge-type-v1" || name)); and that the image it is shown hashes to that fingerprint.
 *
 * THE CONTRACT'S RULES IT REPEATS (contracts/contracts/HVSRegistry.sol is the specification):
 *   leaf = SHA-256(0x00 || entry);  node = SHA-256(0x01 || smaller || larger);  a level's odd node
 *   goes up unchanged, so a proof is the list of siblings that exist, bottom up.
 *
 * The function selectors below are the first four bytes of Keccak-256 of each signature. They are
 * written out so that the page needs no Keccak; contracts/test/checker.test.js holds every one of
 * them against the contract's own interface.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.GvsChecker = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const SIGNATURES = Object.freeze({
        firstDay: 'firstDay()',
        lastDay: 'lastDay()',
        retired: 'retired()',
        lastGoodDay: 'lastGoodDay()',
        predecessor: 'predecessor()',
        stateAfter: 'stateAfter(uint32)',
        getRecord: 'getRecord(uint32)',
        verifyCredential: 'verifyCredential(uint32,bytes32,bytes32[])',
        verifyLink: 'verifyLink(uint32,bytes32,bytes32[])',
        badgeType: 'badgeType(bytes32)',
    });
    const SELECTORS = Object.freeze({
        firstDay: '0xcf1405fe',
        lastDay: '0x6b0c932d',
        retired: '0x2eb38ae0',
        lastGoodDay: '0xafeabbd1',
        predecessor: '0xb719d032',
        stateAfter: '0x7c3bf558',
        getRecord: '0x91890e42',
        verifyCredential: '0x333d5845',
        verifyLink: '0xeb9a1409',
        badgeType: '0xe7cf065b',
    });
    /** The words of the contract's Record, in order (getRecord returns them inline: all are fixed size). */
    const RECORD_WORDS = Object.freeze(['credentialRoot', 'linkRoot', 'batchFileHash', 'policySetHash', 'signingKeyFingerprint', 'revocationHash',
        'badgeHash', 'badgeStateHash', 'correctionNoteHash', 'contentHash', 'credentialCount', 'linkCount', 'correctsDay', 'recordedAt']);
    const BADGE_TYPE_DOMAIN = 'gvs-badge-type-v1';
    const HEX32 = /^0x[0-9a-f]{64}$/;
    const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
    const MAX_PROOF_STEPS = 64;
    const DEFAULT_TIMEOUT_MS = 8000;

    // ── bytes ────────────────────────────────────────────────────────────────────────────────
    function bytesOf(hex, what) {
        if (typeof hex !== 'string' || !/^0x([0-9a-fA-F]{2})*$/.test(hex)) throw new Error(`checker: ${what || 'a value'} is not hex`);
        const out = new Uint8Array((hex.length - 2) / 2);
        for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(2 + 2 * i, 2), 16);
        return out;
    }
    function hexOf(bytes) {
        let s = '0x';
        for (let i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
        return s;
    }
    function hex32(value, what) {
        if (typeof value !== 'string' || !HEX32.test(value.toLowerCase())) throw new Error(`checker: ${what} is not 32 bytes of hex`);
        return value.toLowerCase();
    }
    function joined(parts) {
        let n = 0;
        for (const p of parts) n += p.length;
        const out = new Uint8Array(n);
        let at = 0;
        for (const p of parts) { out.set(p, at); at += p.length; }
        return out;
    }
    async function sha256(...parts) {
        const subtle = (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) || null;
        if (!subtle) throw new Error('checker: this browser offers no SHA-256');
        return hexOf(new Uint8Array(await subtle.digest('SHA-256', joined(parts))));
    }
    const ascii = (text) => { const out = new Uint8Array(text.length); for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i) & 0xff; return out; };

    // ── the tree, as the contract checks it ─────────────────────────────────────────────────────
    const leafOf = (entry) => sha256(Uint8Array.of(0x00), bytesOf(hex32(entry, 'an entry')));
    const nodeOf = (a, b) => (a < b ? sha256(Uint8Array.of(0x01), bytesOf(a), bytesOf(b)) : sha256(Uint8Array.of(0x01), bytesOf(b), bytesOf(a)));
    function proofOf(proof, what) {
        if (!Array.isArray(proof) || proof.length > MAX_PROOF_STEPS) throw new Error(`checker: ${what} is not a proof`);
        return proof.map((p) => hex32(p, `a step of ${what}`));
    }
    /** The root a proof gives for an entry. */
    async function rootOf(entry, proof) {
        let h = await leafOf(entry);
        for (const p of proofOf(proof, 'the proof')) h = await nodeOf(h, p);
        return h;
    }
    async function inTree(root, count, entry, proof) {
        if (!(Number(count) > 0)) return false;
        return (await rootOf(entry, proof)) === hex32(root, 'the root');
    }

    // ── the revocation hash ──────────────────────────────────────────────────────────────────────
    /** The hash after a day: SHA-256(the hash before || that day's new entries, ascending, each once). */
    async function revocationHashAfter(previous, entries) {
        const list = entries.map((e) => hex32(e, 'a revoked entry'));
        for (let i = 1; i < list.length; i++) if (!(list[i - 1] < list[i])) throw new Error('checker: a day\'s revoked entries are not ascending');
        return sha256(bytesOf(hex32(previous, 'the hash before')), ...list.map((e) => bytesOf(e)));
    }

    // ── badge types ──────────────────────────────────────────────────────────────────────────────
    const badgeNameHash = (name) => sha256(ascii(BADGE_TYPE_DOMAIN), ascii(String(name)));

    // ── calls to the contract ────────────────────────────────────────────────────────────────────
    const word = (n) => {
        const v = BigInt(n);
        if (v < 0n || v >= (1n << 256n)) throw new Error('checker: a number does not fit a word');
        return v.toString(16).padStart(64, '0');
    };
    const dayWord = (day) => {
        if (!Number.isInteger(day) || day < 0 || day > 0xffffffff) throw new Error('checker: a day is not a day number');
        return word(day);
    };
    const callData = {
        firstDay: () => SELECTORS.firstDay,
        lastDay: () => SELECTORS.lastDay,
        retired: () => SELECTORS.retired,
        lastGoodDay: () => SELECTORS.lastGoodDay,
        predecessor: () => SELECTORS.predecessor,
        stateAfter: (day) => SELECTORS.stateAfter + dayWord(day),
        getRecord: (day) => SELECTORS.getRecord + dayWord(day),
        badgeType: (nameHash) => SELECTORS.badgeType + hex32(nameHash, 'a name hash').slice(2),
        verifyCredential: (day, entry, proof) => SELECTORS.verifyCredential + inclusionArguments(day, entry, proof),
        verifyLink: (day, entry, proof) => SELECTORS.verifyLink + inclusionArguments(day, entry, proof),
    };
    function inclusionArguments(day, entry, proof) {
        const steps = proofOf(proof, 'the proof');
        // (uint32 day, bytes32 entry, bytes32[] proof): two fixed words, the offset of the list (3 words), its length, its items
        return dayWord(day) + hex32(entry, 'the entry').slice(2) + word(96) + word(steps.length) + steps.map((s) => s.slice(2)).join('');
    }
    function wordsOf(result, count, what) {
        if (typeof result !== 'string' || !/^0x[0-9a-fA-F]*$/.test(result) || result.length !== 2 + 64 * count) throw new Error(`checker: ${what} did not answer ${count} word(s)`);
        const out = [];
        for (let i = 0; i < count; i++) out.push(result.substr(2 + 64 * i, 64).toLowerCase());
        return out;
    }
    const numberOf = (w, what) => {
        const v = BigInt('0x' + w);
        if (v > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error(`checker: ${what} is not a count`);
        return Number(v);
    };
    const boolOf = (w, what) => {
        if (w === word(0)) return false;
        if (w === word(1)) return true;
        throw new Error(`checker: ${what} is neither yes nor no`);
    };
    const decode = {
        firstDay: (r) => numberOf(wordsOf(r, 1, 'firstDay')[0], 'firstDay'),
        lastDay: (r) => numberOf(wordsOf(r, 1, 'lastDay')[0], 'lastDay'),
        lastGoodDay: (r) => numberOf(wordsOf(r, 1, 'lastGoodDay')[0], 'lastGoodDay'),
        retired: (r) => boolOf(wordsOf(r, 1, 'retired')[0], 'retired'),
        predecessor: (r) => '0x' + wordsOf(r, 1, 'predecessor')[0].slice(24),
        verifyCredential: (r) => boolOf(wordsOf(r, 1, 'verifyCredential')[0], 'verifyCredential'),
        verifyLink: (r) => boolOf(wordsOf(r, 1, 'verifyLink')[0], 'verifyLink'),
        stateAfter: (r) => { const w = wordsOf(r, 3, 'stateAfter'); return { contentHash: '0x' + w[0], revocationHash: '0x' + w[1], badgeStateHash: '0x' + w[2] }; },
        getRecord: (r) => {
            const w = wordsOf(r, RECORD_WORDS.length, 'getRecord');
            const out = {};
            RECORD_WORDS.forEach((name, i) => { out[name] = i < 10 ? '0x' + w[i] : numberOf(w[i], name); });
            return out;
        },
        badgeType: (r) => {
            const w = wordsOf(r, 4, 'badgeType');
            return { exists: boolOf(w[0], 'badgeType'), cap: numberOf(w[1], 'the cap'), artHash: '0x' + w[2], nextSerial: numberOf(w[3], 'the next serial') };
        },
    };

    // ── asking a chain ───────────────────────────────────────────────────────────────────────────
    /** One JSON-RPC question to one endpoint, with a time limit. Replaced in the tests. */
    async function httpTransport(url, method, params, timeoutMs) {
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
        try {
            const response = await fetch(url, {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
                signal: controller ? controller.signal : undefined,
                credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const body = await response.json();
            if (!body || typeof body !== 'object' || body.error || typeof body.result !== 'string') throw new Error('no result');
            return body.result;
        } finally { if (timer) clearTimeout(timer); }
    }

    /**
     * A chain to ask: { name, chainId, endpoints: [url, ...], contracts: [{ address }, ...] (oldest first) }.
     * Refused unless it names at least three endpoints: fewer cannot outvote one that lies.
     */
    function chainOf(config) {
        if (!config || typeof config !== 'object') throw new Error('checker: a chain is not described');
        const { name, chainId, endpoints, contracts } = config;
        if (typeof name !== 'string' || !name) throw new Error('checker: a chain has no name');
        if (!Number.isInteger(chainId) || chainId <= 0) throw new Error(`checker: ${name} has no chain id`);
        if (!Array.isArray(endpoints) || endpoints.length < 3 || new Set(endpoints).size !== endpoints.length || !endpoints.every((u) => typeof u === 'string' && /^https:\/\//.test(u))) {
            throw new Error(`checker: ${name} needs at least three different https endpoints`);
        }
        if (!Array.isArray(contracts) || contracts.length === 0 || !contracts.every((c) => c && typeof c.address === 'string' && ADDRESS.test(c.address))) {
            throw new Error(`checker: ${name} has no pinned contract`);
        }
        return { name, chainId, endpoints: [...endpoints], contracts: contracts.map((c) => ({ address: c.address.toLowerCase() })) };
    }

    /**
     * Ask every endpoint of a chain one question of one pinned contract.
     * -> { ok: true, value, agreed, answered, asked } when at least two endpoints that serve the
     *    pinned chain id give the same answer and are more than half of those that answered;
     * -> { ok: false, why: 'unreachable' | 'disagree', answered, asked } otherwise.
     * An endpoint that fails, answers something unreadable, or passes on the contract's refusal
     * (a revert) has given no answer.
     */
    async function ask(chain, contractAddress, name, args, options) {
        const transport = (options && options.transport) || httpTransport;
        const timeoutMs = (options && options.timeoutMs) || DEFAULT_TIMEOUT_MS;
        const address = String(contractAddress).toLowerCase();
        if (!chain.contracts.some((c) => c.address === address)) throw new Error(`checker: ${address} is not a pinned contract of ${chain.name}`);
        const data = callData[name](...args);
        const answers = await Promise.all(chain.endpoints.map(async (url) => {
            try {
                // The chain id is asked with every question: an endpoint that changes chain between two questions is not believed.
                const id = await transport(url, 'eth_chainId', [], timeoutMs);
                if (typeof id !== 'string' || !/^0x[0-9a-fA-F]+$/.test(id) || BigInt(id) !== BigInt(chain.chainId)) return null;
                const raw = await transport(url, 'eth_call', [{ to: address, data }, 'latest'], timeoutMs);
                decode[name](raw);                       // an answer that cannot be read is no answer
                return raw.toLowerCase();
            } catch (e) { return null; }
        }));
        const given = answers.filter((a) => a !== null);
        const counts = new Map();
        for (const a of given) counts.set(a, (counts.get(a) || 0) + 1);
        let best = null;
        for (const [value, n] of counts) if (best === null || n > best.n) best = { value, n };
        const out = { answered: given.length, asked: chain.endpoints.length };
        if (given.length < 2) return { ok: false, why: 'unreachable', ...out };
        if (best.n < 2 || best.n * 2 <= given.length) return { ok: false, why: 'disagree', ...out };
        return { ok: true, value: decode[name](best.value), agreed: best.n, ...out };
    }

    const cannot = (answer) => ({ state: 'cannot-check', why: answer.why, answered: answer.answered, asked: answer.asked });

    // ── a credential ─────────────────────────────────────────────────────────────────────────────
    /**
     * The contract of a chain that holds a day: the newest pinned contract whose first day is not
     * after it. (After a retire-and-replace the days up to the last good day stay on the retired
     * contract.) -> { ok, contract } | a cannot-check
     */
    async function contractOfDay(chain, day, options) {
        for (let i = chain.contracts.length - 1; i >= 0; i--) {
            const first = await ask(chain, chain.contracts[i].address, 'firstDay', [], options);
            if (!first.ok) return { ok: false, cannot: cannot(first) };
            if (day >= first.value) return { ok: true, contract: chain.contracts[i].address };
        }
        return { ok: true, contract: null };
    }

    /**
     * Is this entry part of that day's record on this chain?
     * kind: 'credential' | 'link'. -> { state: 'recorded' | 'not-recorded' | 'cannot-check', ... }
     */
    async function checkInclusion(chain, kind, day, entry, proof, options) {
        const held = await contractOfDay(chain, day, options);
        if (!held.ok) return held.cannot;
        if (held.contract === null) return { state: 'not-recorded', contract: null };
        const answer = await ask(chain, held.contract, kind === 'link' ? 'verifyLink' : 'verifyCredential', [day, entry, proof], options);
        if (!answer.ok) return cannot(answer);
        return { state: answer.value ? 'recorded' : 'not-recorded', contract: held.contract, agreed: answer.agreed, answered: answer.answered, asked: answer.asked };
    }

    /**
     * Is the entry in the revocation list this chain vouches for?
     * `days` is the public list: [{ day, entries: [...] }], one item per day that revoked something.
     * It is believed only if, chained over EVERY day from the oldest pinned contract's first day,
     * it gives the hash each pinned contract holds for its last day that counts; the last of those
     * is the newest record.
     * -> { state: 'not-revoked' | 'revoked' (with `day`) | 'cannot-check' (with `why`) }
     */
    async function checkRevocation(chain, entry, days, options) {
        const wanted = hex32(entry, 'the entry');
        const byDay = new Map();
        if (!Array.isArray(days)) return { state: 'cannot-check', why: 'no-list' };
        for (const d of days) {
            if (!d || !Number.isInteger(d.day) || !Array.isArray(d.entries) || d.entries.length === 0 || byDay.has(d.day)) return { state: 'cannot-check', why: 'no-list' };
            byDay.set(d.day, d.entries);
        }
        let hash = null;
        let from = null;
        let start = null;
        let revokedOn = null;
        let newest = null;
        let previous = '0x' + '0'.repeat(40);
        for (const pinned of chain.contracts) {
            const facts = {};
            for (const name of ['firstDay', 'lastDay', 'retired', 'lastGoodDay', 'predecessor']) {
                const a = await ask(chain, pinned.address, name, [], options);
                if (!a.ok) return cannot(a);
                facts[name] = a.value;
            }
            // The pinned contracts must be the WHOLE history: the oldest continues nothing, and each
            // later one names the one before it. A history with a hole could hide a revocation.
            if (facts.predecessor !== previous) return { state: 'cannot-check', why: 'contracts-do-not-follow' };
            previous = pinned.address;
            if (start === null) start = facts.firstDay;
            const before = await ask(chain, pinned.address, 'stateAfter', [facts.firstDay - 1], options);
            if (!before.ok) return cannot(before);
            if (hash === null) { hash = before.value.revocationHash; from = facts.firstDay; }
            // A contract that continues another starts from the hash the other one ended with, on the day after.
            else if (before.value.revocationHash !== hash || facts.firstDay !== from) return { state: 'cannot-check', why: 'contracts-do-not-follow' };
            // Only the newest pinned contract may still take records: an older one must have been retired.
            if (pinned !== chain.contracts[chain.contracts.length - 1] && !facts.retired) return { state: 'cannot-check', why: 'contracts-do-not-follow' };
            const last = facts.retired ? facts.lastGoodDay : facts.lastDay;
            if (last < facts.firstDay - 1) return { state: 'cannot-check', why: 'contracts-do-not-follow' };
            for (let day = facts.firstDay; day <= last; day++) {
                const entries = byDay.get(day) || [];
                try { hash = await revocationHashAfter(hash, entries); } catch (e) { return { state: 'cannot-check', why: 'list-does-not-match' }; }
                if (revokedOn === null && entries.some((e) => String(e).toLowerCase() === wanted)) revokedOn = day;
            }
            const after = await ask(chain, pinned.address, 'stateAfter', [last], options);
            if (!after.ok) return cannot(after);
            if (after.value.revocationHash !== hash) return { state: 'cannot-check', why: 'list-does-not-match' };
            from = last + 1;
            newest = last;
        }
        // A day before the first pinned day is a list for another history. A day AFTER the newest
        // record is not vouched for by this chain yet (the day's file exists, its record is not
        // written here yet): it is left out, and decides nothing.
        for (const day of byDay.keys()) if (day < start) return { state: 'cannot-check', why: 'list-does-not-match' };
        return revokedOn === null ? { state: 'not-revoked', upTo: newest } : { state: 'revoked', day: revokedOn, upTo: newest };
    }

    /**
     * Everything the page shows about one credential on one chain.
     * credential: { recordDay, entry, entryProof, linkDay, linkEntry, linkProof } (days as numbers; a
     * part that is not recorded yet is null). revocations: the public per-day list, or null.
     */
    async function checkCredentialOnChain(chain, credential, revocations, options) {
        const out = { chain: chain.name, chainId: chain.chainId };
        if (credential.recordDay === null || credential.recordDay === undefined) out.record = { state: 'not-recorded', contract: null };
        else {
            // A proof that folds to nothing the contract could hold is not worth a question; the contract is still the judge.
            await rootOf(credential.entry, credential.entryProof);
            out.record = await checkInclusion(chain, 'credential', credential.recordDay, credential.entry, credential.entryProof, options);
        }
        if (credential.linkDay === null || credential.linkDay === undefined || !credential.linkEntry) out.link = { state: 'not-recorded', contract: null };
        else {
            await rootOf(credential.linkEntry, credential.linkProof);
            out.link = await checkInclusion(chain, 'link', credential.linkDay, credential.linkEntry, credential.linkProof, options);
        }
        out.revocation = revocations === null || revocations === undefined ? { state: 'cannot-check', why: 'no-list' } : await checkRevocation(chain, credential.entry, revocations, options);
        return out;
    }

    /**
     * The one line the page leads with, from the per-chain answers (the first chain is named first).
     * Revoked wins over everything; "can't check" is said whenever a chain could not be asked,
     * and nothing is ever called recorded on the word of fewer chains than answered so.
     */
    function summaryOf(results) {
        if (results.some((r) => r.revocation.state === 'revoked')) return { state: 'revoked' };
        const recorded = results.filter((r) => r.record.state === 'recorded').map((r) => r.chain);
        const unknown = results.filter((r) => r.record.state === 'cannot-check').map((r) => r.chain);
        const unsure = results.filter((r) => r.revocation.state === 'cannot-check').map((r) => r.chain);
        if (recorded.length === results.length && unsure.length === 0) return { state: 'recorded', chains: recorded };
        if (recorded.length === 0 && unknown.length === 0) return { state: 'not-recorded' };
        return { state: recorded.length ? 'partly' : 'cannot-check', chains: recorded, cannotCheck: [...new Set([...unknown, ...unsure])] };
    }

    // ── badges ───────────────────────────────────────────────────────────────────────────────────
    /** The newest pinned contract of a chain: the one that takes records today. */
    const currentContract = (chain) => chain.contracts[chain.contracts.length - 1].address;

    /**
     * One badge type on one chain: -> { state: 'known', cap, given, artHash } | { state: 'unknown' }
     * (the contract has no such type: nothing is shown, never zero) | a cannot-check.
     */
    async function checkBadgeOnChain(chain, name, options) {
        const answer = await ask(chain, currentContract(chain), 'badgeType', [await badgeNameHash(name)], options);
        if (!answer.ok) return { chain: chain.name, ...cannot(answer) };
        if (!answer.value.exists) return { chain: chain.name, state: 'unknown' };
        if (answer.value.nextSerial < 1) return { chain: chain.name, state: 'cannot-check', why: 'not-the-contract' };
        return { chain: chain.name, state: 'known', cap: answer.value.cap, given: answer.value.nextSerial - 1, artHash: answer.value.artHash };
    }

    /**
     * What the badge page says for one type, from the per-chain answers and the image's own hash.
     * -> { state: 'agree', cap, given, image: 'matches' | 'does-not-match' | 'not-checked' }
     *  | { state: 'disagree' } | { state: 'cannot-check' } | { state: 'unknown' }
     */
    function badgeSummaryOf(results, imageHash) {
        if (results.some((r) => r.state === 'cannot-check')) return { state: 'cannot-check' };
        if (results.every((r) => r.state === 'unknown')) return { state: 'unknown' };
        if (results.some((r) => r.state !== 'known')) return { state: 'disagree' };
        const first = results[0];
        if (!results.every((r) => r.cap === first.cap && r.given === first.given && r.artHash === first.artHash)) return { state: 'disagree' };
        const image = typeof imageHash === 'string' ? (imageHash.toLowerCase() === first.artHash ? 'matches' : 'does-not-match') : 'not-checked';
        return { state: 'agree', cap: first.cap, given: first.given, artHash: first.artHash, image };
    }

    return {
        SIGNATURES, SELECTORS, RECORD_WORDS, BADGE_TYPE_DOMAIN,
        bytesOf, hexOf, sha256, leafOf, nodeOf, rootOf, inTree, revocationHashAfter, badgeNameHash,
        callData, decode, chainOf, ask, httpTransport,
        contractOfDay, checkInclusion, checkRevocation, checkCredentialOnChain, summaryOf,
        currentContract, checkBadgeOnChain, badgeSummaryOf,
    };
}));

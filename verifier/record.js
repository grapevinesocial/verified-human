'use strict';
/**
 * The daily record's batch file, and the tree a day's entries form. Written for this repository on
 * its own; contracts/HVSRegistry.sol (in this repository) is the specification of the tree.
 *
 * THE BATCH FILE is what one day's record was built from. Its hash (SHA-256 of its exact bytes) is
 * in that day's record on both chains, so a file can be held to the record. It holds these fields
 * and NOTHING else, at any depth:
 *
 *   { date, counts, entries, linkEntries, revokedEntries, badges }
 *     date             "YYYY-MM-DD", the UTC day
 *     entries          [{ entry, keyId, issued }]   credential entries, ascending, each once
 *     linkEntries      [{ entry, date }]            link entries, ascending, each once
 *     revokedEntries   [entry]                      entries revoked that day, ascending, each once
 *     badges           [{ type, serial, cap }]      badge serials declared that day, by type then serial
 *     counts           { entries, linkEntries, revokedEntries, badges }: how many of each
 *
 * An entry is 32 bytes of hex and names nobody without its salt. There is no field that could take
 * an account id, a public ID, a salt, a reason or any free text, so a file that carries one is
 * refused here.
 *
 * THE TREE (as the contract checks it)
 *   leaf = SHA-256(0x00 || entry);  node = SHA-256(0x01 || smaller || larger);
 *   a level's odd node goes up unchanged;  no entries: root = SHA-256(0x02).
 *
 * node:crypto only.
 */

const crypto = require('crypto');
const { jcs } = require('./credential');

/** The badge types there are, with their caps. A type is only ever added. */
const BADGE_TYPES = Object.freeze({ The_1K_badge: Object.freeze({ cap: 1000 }) });

const HEX32 = /^0x[0-9a-f]{64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86400 * 1000;
const FILE_KEYS = 'badges,counts,date,entries,linkEntries,revokedEntries';
const COUNT_KEYS = ['badges', 'entries', 'linkEntries', 'revokedEntries'];

const sha = (...parts) => '0x' + crypto.createHash('sha256').update(Buffer.concat(parts)).digest('hex');
const bytes = (h) => Buffer.from(h.slice(2), 'hex');
const keysAre = (o, list) => o !== null && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).sort().join(',') === list;

function dayOfDate(date) {
    if (typeof date !== 'string' || !DATE.test(date)) throw new Error('a date is YYYY-MM-DD');
    const ms = Date.parse(`${date}T00:00:00.000Z`);
    if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date) throw new Error(`${date} is not a calendar date`);
    return ms / DAY_MS;
}
const dateOfDay = (day) => new Date(day * DAY_MS).toISOString().slice(0, 10);

/** What is wrong with a batch file; [] when nothing is. */
function batchFileProblems(file) {
    if (!keysAre(file, FILE_KEYS)) return [`the fields must be exactly ${FILE_KEYS.split(',').join(', ')}`];
    const p = [];
    if (typeof file.date !== 'string' || !DATE.test(file.date)) p.push('date must be YYYY-MM-DD');
    else { try { dayOfDate(file.date); } catch (e) { p.push(e.message); } }
    for (const k of COUNT_KEYS) if (!Array.isArray(file[k])) p.push(`${k} must be a list`);
    if (p.length) return p;
    const ascending = (list, what) => { for (let i = 1; i < list.length; i++) if (!(list[i - 1] < list[i])) { p.push(`${what} must be ascending, each once`); return; } };
    file.entries.forEach((e, i) => {
        if (!keysAre(e, 'entry,issued,keyId')) { p.push(`entries[${i}] must hold exactly entry, keyId, issued`); return; }
        if (!HEX32.test(e.entry)) p.push(`entries[${i}].entry must be 0x + 64 lowercase hex`);
        if (!HEX32.test(e.keyId)) p.push(`entries[${i}].keyId must be 0x + 64 lowercase hex`);
        if (typeof e.issued !== 'string' || !DATE.test(e.issued)) p.push(`entries[${i}].issued must be YYYY-MM-DD`);
        else if (e.issued > file.date) p.push(`entries[${i}] was issued after the file's date`);
    });
    file.linkEntries.forEach((e, i) => {
        if (!keysAre(e, 'date,entry')) { p.push(`linkEntries[${i}] must hold exactly entry, date`); return; }
        if (!HEX32.test(e.entry)) p.push(`linkEntries[${i}].entry must be 0x + 64 lowercase hex`);
        if (typeof e.date !== 'string' || !DATE.test(e.date)) p.push(`linkEntries[${i}].date must be YYYY-MM-DD`);
        else if (e.date > file.date) p.push(`linkEntries[${i}] is dated after the file's date`);
    });
    file.revokedEntries.forEach((e, i) => { if (typeof e !== 'string' || !HEX32.test(e)) p.push(`revokedEntries[${i}] must be 0x + 64 lowercase hex`); });
    file.badges.forEach((b, i) => {
        if (!keysAre(b, 'cap,serial,type')) { p.push(`badges[${i}] must hold exactly type, serial, cap`); return; }
        const type = typeof b.type === 'string' && Object.prototype.hasOwnProperty.call(BADGE_TYPES, b.type) ? BADGE_TYPES[b.type] : null;
        if (!type) { p.push(`badges[${i}].type is not a badge type`); return; }
        if (b.cap !== type.cap) p.push(`badges[${i}].cap is not the cap of ${b.type}`);
        if (!Number.isInteger(b.serial) || b.serial < 1 || b.serial > type.cap) p.push(`badges[${i}].serial must be a whole number from 1 to ${type.cap}`);
    });
    if (p.length) return p;
    ascending(file.entries.map((e) => e.entry), 'entries');
    ascending(file.linkEntries.map((e) => e.entry), 'linkEntries');
    ascending(file.revokedEntries, 'revokedEntries');
    ascending(file.badges.map((b) => `${b.type}\u0000${String(b.serial).padStart(12, '0')}`), 'badges (by type, then serial)');
    if (!keysAre(file.counts, COUNT_KEYS.join(','))) p.push(`counts must hold exactly ${COUNT_KEYS.join(', ')}`);
    else for (const k of COUNT_KEYS) if (file.counts[k] !== file[k].length) p.push(`counts.${k} is ${JSON.stringify(file.counts[k])}, the list holds ${file[k].length}`);
    return p;
}

/**
 * A batch file read from its bytes. -> { file, day, hash }. Throws unless the bytes are a sound
 * batch file in its canonical form (the form whose hash the record holds).
 */
function readBatchFile(raw) {
    const buf = Buffer.from(raw);
    let file;
    try { file = JSON.parse(buf.toString('utf8')); } catch (e) { throw new Error('it is not JSON'); }
    const problems = batchFileProblems(file);
    if (problems.length) throw new Error(problems.join('; '));
    if (!Buffer.from(jcs(file), 'utf8').equals(buf)) throw new Error('it is not in its canonical form (RFC 8785, one line, no newline at the end)');
    return { file, day: dayOfDate(file.date), hash: sha(buf) };
}

// ── the tree ──────────────────────────────────────────────────────────────────────────────────
const EMPTY_ROOT = sha(Buffer.from([0x02]));
const leafOf = (entry) => sha(Buffer.from([0x00]), bytes(entry));
const nodeOf = (a, b) => (a < b ? sha(Buffer.from([0x01]), bytes(a), bytes(b)) : sha(Buffer.from([0x01]), bytes(b), bytes(a)));

/** The root of a list of entries (ascending, each once, as a batch file holds them) and the proof for one of them. */
function rootAndProof(entries, entry) {
    if (entries.length === 0) return { root: EMPTY_ROOT, proof: null };
    let index = entries.indexOf(entry);
    let level = entries.map(leafOf);
    const proof = [];
    while (level.length > 1) {
        const sibling = index ^ 1;
        if (index >= 0 && sibling < level.length) proof.push(level[sibling]);
        const next = [];
        for (let i = 0; i < level.length; i += 2) next.push(i + 1 < level.length ? nodeOf(level[i], level[i + 1]) : level[i]);
        level = next;
        if (index >= 0) index = Math.floor(index / 2);
    }
    return { root: level[0], proof: entries.includes(entry) ? proof : null };
}

module.exports = { BADGE_TYPES, EMPTY_ROOT, dayOfDate, dateOfDay, batchFileProblems, readBatchFile, leafOf, nodeOf, rootAndProof };

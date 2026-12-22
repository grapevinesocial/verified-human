#!/usr/bin/env node
'use strict';
/**
 * The repository's own check, run by CI on every change: what is published here is only what
 * may be published, and it agrees with the pins.
 *
 *   pinned/     contracts.json, endpoints.json, keys.json and record-source.json are well formed (a retired signing
 *               key list too, by the verifier's own rules); every chain has at least three
 *               different https endpoints
 *   keys/       each <env>.pem is a P-256 public key whose fingerprint is the one pinned for <env>;
 *               each <env>-<64 hex>.pem is a key <env> lists as retired, with that fingerprint
 *               (task 374: a replaced key stays published, so what it signed stays checkable)
 *   records/    every file is a batch file named <date>.json, sound and in canonical form: the
 *               fields of the allow-list and nothing else, so no account id, public ID, salt,
 *               reason or free text can be published as part of one
 *   policy/     policy-set.json is sound, and every file it lists is in this repository (its path
 *               is a path from the repository's root) with exactly the listed SHA-256
 *   everywhere  no account id (a UUID) in any file outside examples/ and test/
 *
 *   node tools/check-repo.js [root]      exit 0 = clean, 1 = something is wrong (each named)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const C = require('../verifier/credential');
const R = require('../verifier/record');
const { retiredKeysOf } = require('../verifier/verify');

const HEX32 = /^0x[0-9a-f]{64}$/;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const TEXT = /\.(js|json|md|txt|pem|sol|yml|yaml|html|css|salt)$/;
const UUID_FREE_EXCEPT = ['examples', 'test', '.git', 'node_modules'];

function filesUnder(root, dir) {
    const out = [];
    const walk = (rel) => {
        const abs = path.join(root, rel);
        if (!fs.existsSync(abs)) return;
        for (const name of fs.readdirSync(abs).sort()) {
            const r = path.join(rel, name);
            if (fs.statSync(path.join(root, r)).isDirectory()) { if (name !== '.git' && name !== 'node_modules') walk(r); } else out.push(r);
        }
    };
    walk(dir);
    return out;
}

function check(root) {
    const problems = [];
    const read = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
    let contracts; let endpoints; let keys;
    try { contracts = read('pinned/contracts.json'); } catch (e) { problems.push('pinned/contracts.json cannot be read'); }
    try { endpoints = read('pinned/endpoints.json'); } catch (e) { problems.push('pinned/endpoints.json cannot be read'); }
    try { keys = read('pinned/keys.json'); } catch (e) { problems.push('pinned/keys.json cannot be read'); }
    const envs = Object.keys(C.ENVIRONMENTS);

    if (keys) {
        for (const env of envs) {
            const fp = keys.keys && keys.keys[env] && keys.keys[env].signingKeyFingerprint;
            if (typeof fp !== 'string' || !HEX32.test(fp)) problems.push(`pinned/keys.json: ${env} has no signing key fingerprint (0x + 64 lowercase hex)`);
            else {
                try { retiredKeysOf(keys.keys[env], fp); } catch (e) { problems.push(`pinned/keys.json: ${env}: ${e.message}`); }
            }
        }
    }
    if (contracts && endpoints) {
        for (const env of envs) {
            const chains = contracts[env];
            if (chains === null) continue;
            if (!chains || typeof chains !== 'object') { problems.push(`pinned/contracts.json: ${env} must be null or its chains`); continue; }
            for (const [name, c] of Object.entries(chains)) {
                if (!c || !Number.isInteger(c.chainId) || typeof c.label !== 'string') { problems.push(`pinned/contracts.json: ${env}.${name} has no chain id or label`); continue; }
                if (!Array.isArray(c.contracts) || c.contracts.length === 0 || !c.contracts.every((k) => k && ADDRESS.test(k.address) && Number.isInteger(k.firstDay))) problems.push(`pinned/contracts.json: ${env}.${name} has no well-formed contract`);
                const urls = endpoints[String(c.chainId)];
                if (!Array.isArray(urls) || urls.length < 3 || new Set(urls).size !== urls.length || !urls.every((u) => typeof u === 'string' && u.startsWith('https://'))) problems.push(`pinned/endpoints.json: chain ${c.chainId} needs at least three different https endpoints`);
            }
        }
    }

    // The record CDN the mirror reads each day's file from (task 359): per environment, null or an
    // https address with nothing after the host.
    let source;
    try { source = read('pinned/record-source.json'); } catch (e) { problems.push('pinned/record-source.json cannot be read'); }
    if (source !== undefined) {
        if (!source || typeof source !== 'object' || Array.isArray(source) || Object.keys(source).sort().join(',') !== [...envs].sort().join(',')) problems.push(`pinned/record-source.json must name exactly ${envs.join(', ')}`);
        else for (const env of envs) if (source[env] !== null && (typeof source[env] !== 'string' || !/^https:\/\/[a-z0-9.-]+$/.test(source[env]))) problems.push(`pinned/record-source.json: ${env} must be null or an https address with nothing after the host`);
    }

    for (const rel of filesUnder(root, 'keys')) {
        if (!rel.endsWith('.pem')) continue;
        const base = path.basename(rel, '.pem');
        const named = /^(.*)-([0-9a-f]{64})$/.exec(base);   // <env>-<fingerprint>: a retired key
        const env = named ? named[1] : base;
        if (!envs.includes(env)) { problems.push(`${rel}: there is no environment ${env}`); continue; }
        const pinnedEnv = keys && keys.keys && keys.keys[env];
        let fp = pinnedEnv && pinnedEnv.signingKeyFingerprint;
        if (named) {
            let retired = [];
            try { retired = retiredKeysOf(pinnedEnv || {}, fp); } catch (e) { /* reported with pinned/keys.json above */ }
            fp = '0x' + named[2];
            if (!retired.some((k) => k.signingKeyFingerprint === fp)) { problems.push(`${rel}: ${env} lists no retired signing key with that fingerprint`); continue; }
        }
        try {
            const key = C.publicKeyOf(fs.readFileSync(path.join(root, rel), 'utf8'));
            if (C.keyIdOf(key) !== fp) problems.push(named ? `${rel}: its fingerprint is not the one its name gives` : `${rel}: its fingerprint is not the one pinned for ${env}`);
        } catch (e) { problems.push(`${rel}: ${e.message}`); }
    }

    for (const rel of filesUnder(root, 'records')) {
        if (path.basename(rel) === 'README.md') continue;
        if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(path.basename(rel))) { problems.push(`${rel}: only batch files named <date>.json belong in records/`); continue; }
        try {
            const { file } = R.readBatchFile(fs.readFileSync(path.join(root, rel)));
            if (`${file.date}.json` !== path.basename(rel)) problems.push(`${rel}: it is the batch file of ${file.date}`);
        } catch (e) { problems.push(`${rel}: not a sound batch file: ${e.message}`); }
    }

    try {
        const list = read('policy/policy-set.json');
        if (!list || Object.keys(list).join(',') !== 'files' || !Array.isArray(list.files) || list.files.length === 0) problems.push('policy/policy-set.json must hold exactly a non-empty "files" list');
        else {
            list.files.forEach((f, i) => {
                if (!f || Object.keys(f).sort().join(',') !== 'path,sha256' || typeof f.path !== 'string' || !HEX32.test(f.sha256) || f.path.startsWith('/') || f.path.includes('..')) { problems.push(`policy/policy-set.json: files[${i}] must hold exactly path and sha256`); return; }
                if (i > 0 && !(list.files[i - 1].path < f.path)) problems.push('policy/policy-set.json: the files must be in path order, each once');
                const abs = path.join(root, f.path);
                if (!fs.existsSync(abs)) { problems.push(`${f.path} is in the policy set and missing`); return; }
                const sha = '0x' + crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
                if (sha !== f.sha256) problems.push(`${f.path}: its SHA-256 is not the one policy/policy-set.json lists`);
            });
        }
    } catch (e) { problems.push('policy/policy-set.json cannot be read'); }

    for (const rel of filesUnder(root, '.')) {
        if (UUID_FREE_EXCEPT.includes(rel.split(path.sep)[0]) || !TEXT.test(rel)) continue;
        if (UUID.test(fs.readFileSync(path.join(root, rel), 'utf8'))) problems.push(`${rel}: holds something shaped like an account id (a UUID)`);
    }
    return problems;
}

if (require.main === module) {
    const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
    const problems = check(root);
    for (const p of problems) process.stdout.write(`PROBLEM: ${p}\n`);
    process.stdout.write(problems.length ? `NOT CLEAN: ${problems.length} problem(s)\n` : 'CLEAN\n');
    process.exitCode = problems.length ? 1 : 0;
}

module.exports = { check };

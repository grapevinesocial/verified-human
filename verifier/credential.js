'use strict';
/**
 * The Verified Human credential, format v1: the rules a credential must meet, and the values
 * derived from it. Written for this repository on its own; GrapeVine Social's issuer is a separate
 * program, and the tests in GrapeVine Social's repository sign with the issuer's code and verify
 * with this one, so a difference between the two shows.
 *
 * WHAT IS SIGNED
 *   message   = "gvs-credential-signature-v1" || 0x00 || JCS(the credential without "proof")
 *   signature = ECDSA P-256 over SHA-256(message): 64 bytes r||s, with s <= n/2 (low s)
 *   JCS is the canonical JSON of RFC 8785: keys sorted, no whitespace.
 *
 * WHAT IS DERIVED (each "0x" + 64 lowercase hex)
 *   keyId      = SHA-256(the public key's SPKI DER)
 *   entry      = SHA-256("gvs-cred-v1" || JCS bytes || keyId || salt)     what the daily record lists
 *   link entry = SHA-256("gvs-link-v1" || public ID || entry || link salt)
 * The salt (32 bytes) is held by the credential's holder. Without it the entry cannot be worked
 * out, and nothing here accepts an entry handed in instead: an entry, a root or any other value
 * from a record is never a credential.
 *
 * node:crypto only.
 */

const crypto = require('crypto');

const TYPE = 'gvs-verified-human';
const VERSION = 1;
const SIGNATURE_PURPOSE = 'gvs-credential-signature-v1';
const PROOF_TYPE = 'gvs-ecdsa-p256-sha256-v1';
const ENTRY_DOMAIN = 'gvs-cred-v1';
const LINK_DOMAIN = 'gvs-link-v1';
const CHECKS = Object.freeze([
    'app-attest-passed',
    'app-asked-face-id-or-touch-id',
    'apple-or-google-identity-linked',
    'device-flag-clear',
]);
const FIELDS = Object.freeze(['checks', 'credentialId', 'expires', 'issued', 'issuer', 'keyId', 'statement', 'status', 'subject', 'type', 'version']);
const ENVIRONMENTS = Object.freeze({
    dev: 'dev.api.grapevine-social.com',
    stg: 'stg.api.grapevine-social.com',
    prd: 'api.grapevine-social.com',
});
const P256_N = BigInt('0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551');
const HALF_N = P256_N >> 1n;
const HEX32 = /^0x[0-9a-f]{64}$/;
const SALT = /^[0-9a-f]{64}$/;
const PUBLIC_ID = /^[A-Za-z0-9_-]{22}$/;
const UUID_URN = /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// ── canonical JSON (RFC 8785) ────────────────────────────────────────────────────────────────
/** Anything that is not JSON data is refused, never dropped: a dropped value is a field the signature would not cover. */
function jcs(value) {
    if (value === null) return 'null';
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) throw new Error('not JSON: a number that is not finite');
        return JSON.stringify(value);
    }
    if (typeof value === 'string') {
        if (/\p{Cs}/u.test(value)) throw new Error('not JSON: a lone surrogate');
        return JSON.stringify(value);
    }
    if (Array.isArray(value)) return '[' + value.map(jcs).join(',') + ']';
    if (typeof value === 'object') {
        return '{' + Object.keys(value).sort().map((k) => {
            if (/\p{Cs}/u.test(k)) throw new Error('not JSON: a lone surrogate');
            return JSON.stringify(k) + ':' + jcs(value[k]);
        }).join(',') + '}';
    }
    throw new Error(`not JSON: a ${typeof value}`);
}

const sha256 = (...parts) => crypto.createHash('sha256').update(Buffer.concat(parts)).digest();
const hex = (buf) => '0x' + buf.toString('hex');
const utf8 = (s) => Buffer.from(s, 'utf8');

function withoutProof(credential) {
    const { proof, ...rest } = credential; // eslint-disable-line no-unused-vars
    return rest;
}
const canonicalBytes = (credential) => utf8(jcs(withoutProof(credential)));
const signingInput = (credential) => Buffer.concat([utf8(SIGNATURE_PURPOSE), Buffer.from([0]), canonicalBytes(credential)]);

// ── keys ────────────────────────────────────────────────────────────────────────────────────
/** A P-256 public key from PEM text (SPKI). Throws on anything else. */
function publicKeyOf(pem) {
    let key;
    try { key = crypto.createPublicKey(pem); } catch (e) { throw new Error('the key file is not a public key'); }
    if (key.type !== 'public') throw new Error('the key file is not a public key');
    if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails.namedCurve !== 'prime256v1') throw new Error('the key is not a P-256 key');
    return key;
}
const keyIdOf = (key) => hex(sha256(key.export({ type: 'spki', format: 'der' })));

// ── the derived values ──────────────────────────────────────────────────────────────────────
function saltOf(text, what) {
    const s = String(text || '').trim().toLowerCase();
    if (!SALT.test(s)) throw new Error(`the ${what} must be 64 hex characters (32 bytes)`);
    return Buffer.from(s, 'hex');
}
function entryOf(credential, salt) {
    if (typeof credential.keyId !== 'string' || !HEX32.test(credential.keyId)) throw new Error('keyId is not 0x + 64 hex');
    return hex(sha256(utf8(ENTRY_DOMAIN), canonicalBytes(credential), Buffer.from(credential.keyId.slice(2), 'hex'), saltOf(salt, 'salt')));
}
function linkEntryOf(publicId, entry, linkSalt) {
    if (typeof publicId !== 'string' || !PUBLIC_ID.test(publicId)) throw new Error('the public ID must be 22 base64url characters');
    if (!HEX32.test(entry)) throw new Error('the entry is not 0x + 64 hex');
    return hex(sha256(utf8(LINK_DOMAIN), Buffer.from(publicId, 'ascii'), Buffer.from(entry.slice(2), 'hex'), saltOf(linkSalt, 'link salt')));
}

// ── the content ─────────────────────────────────────────────────────────────────────────────
const isIso = (s) => typeof s === 'string' && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString() === s;
function oneYearAfter(iso) {
    const d = new Date(iso);
    d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d;
}
function statementFor(issued) {
    return `GrapeVine Social issued this credential on ${issued.slice(0, 10)} after Apple's App Attest service vouched ` +
        'that the request came from our app on a genuine Apple device, our app asked for Face ID or Touch ID on that device, ' +
        'and the account was linked to an Apple or Google identity.';
}

/** Every rule of a credential v1 for one environment. -> a list of problems; [] = none. */
function contentProblems(credential, env) {
    if (!credential || typeof credential !== 'object' || Array.isArray(credential)) return ['it is not a credential (a JSON object)'];
    const p = [];
    const c = withoutProof(credential);
    const keys = Object.keys(c).sort();
    const extra = keys.filter((k) => !FIELDS.includes(k));
    const missing = FIELDS.filter((k) => !keys.includes(k));
    if (extra.length) p.push(`unknown field(s): ${extra.join(', ')}`);
    if (missing.length) p.push(`missing field(s): ${missing.join(', ')}`);
    if (c.type !== TYPE) p.push(`type is not ${TYPE}`);
    if (c.version !== VERSION) p.push(`version is not ${VERSION}`);
    if (!Object.prototype.hasOwnProperty.call(ENVIRONMENTS, env)) p.push(`there is no environment ${env}`);
    else {
        if (c.issuer !== `grapevine-social-${env}`) p.push(`issuer is not grapevine-social-${env}: this credential is not one of ${env}'s`);
        if (c.status !== `https://${ENVIRONMENTS[env]}/verify`) p.push(`status is not https://${ENVIRONMENTS[env]}/verify`);
    }
    if (typeof c.credentialId !== 'string' || !UUID_URN.test(c.credentialId)) p.push('credentialId is not urn:uuid:<uuid>');
    if (typeof c.subject !== 'string' || !HEX32.test(c.subject)) p.push('subject is not 0x + 64 hex');
    if (typeof c.keyId !== 'string' || !HEX32.test(c.keyId)) p.push('keyId is not 0x + 64 hex');
    if (!isIso(c.issued)) p.push('issued is not an ISO time');
    if (!isIso(c.expires)) p.push('expires is not an ISO time');
    if (isIso(c.issued) && isIso(c.expires)) {
        if (new Date(c.expires) <= new Date(c.issued)) p.push('expires is not after issued');
        if (new Date(c.expires) > oneYearAfter(c.issued)) p.push('expires is more than one year after issued');
        if (c.statement !== statementFor(c.issued)) p.push('statement is not the published sentence for its issue date');
    }
    if (!Array.isArray(c.checks) || c.checks.length !== CHECKS.length || c.checks.some((x, i) => x !== CHECKS[i])) p.push(`checks are not exactly ${CHECKS.join(', ')}`);
    return p;
}

// ── the signature ───────────────────────────────────────────────────────────────────────────
/**
 * The proof of a credential against ONE public key. -> { ok: true } | { ok: false, reason }.
 * Refused: a proof with any other field, another proof type, a signature that is not 64 bytes,
 * a high-s signature (the same signature written a second way), and a bad signature.
 */
function checkSignature(credential, key) {
    const proof = credential && credential.proof;
    if (!proof || typeof proof !== 'object' || Array.isArray(proof)) return { ok: false, reason: 'it has no proof' };
    if (Object.keys(proof).sort().join(',') !== 'signature,type') return { ok: false, reason: 'the proof does not hold exactly type and signature' };
    if (proof.type !== PROOF_TYPE) return { ok: false, reason: `the proof type is not ${PROOF_TYPE}` };
    if (typeof proof.signature !== 'string' || !/^[A-Za-z0-9_-]{86}$/.test(proof.signature)) return { ok: false, reason: 'the signature is not 64 bytes in base64url' };
    const sig = Buffer.from(proof.signature, 'base64url');
    const s = BigInt('0x' + sig.subarray(32).toString('hex'));
    if (s > HALF_N) return { ok: false, reason: 'the signature is high-s (only the low-s form is accepted)' };
    let good;
    try { good = crypto.verify('sha256', signingInput(credential), { key, dsaEncoding: 'ieee-p1363' }, sig); } catch (e) { good = false; }
    return good ? { ok: true } : { ok: false, reason: 'the signature does not verify with this key' };
}

module.exports = {
    TYPE, VERSION, SIGNATURE_PURPOSE, PROOF_TYPE, ENTRY_DOMAIN, LINK_DOMAIN, CHECKS, FIELDS, ENVIRONMENTS, P256_N,
    jcs, canonicalBytes, signingInput, publicKeyOf, keyIdOf, saltOf, entryOf, linkEntryOf,
    statementFor, contentProblems, checkSignature,
};

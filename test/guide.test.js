'use strict';
// Every example in guide/GUIDE.md is run exactly as written and must give the answer the guide states.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const REPO = path.join(__dirname, '..');
const VERIFY = require(process.env.GVS_PUBLIC_VERIFIER_UNDER_TEST || '../verifier/verify.js');
const { examplesOf } = require('../tools/guide-examples');

const guide = fs.readFileSync(path.join(REPO, 'guide', 'GUIDE.md'), 'utf8');
const examples = examplesOf(guide);

async function run(argv) {
    const lines = [];
    const code = await VERIFY.main(argv, { out: (l) => lines.push(l) });
    return { code, lines, last: lines[lines.length - 1] };
}

test('the guide holds its examples: a good credential, and every way one is refused', () => {
    assert.ok(examples.length >= 9, `${examples.length} examples`);
    for (const name of ['valid', 'credential-file', 'revoked', 'edited', 'other-environment', 'other-key', 'wrong-purpose', 'expired', 'no-salt']) {
        assert.ok(examples.some((e) => e.name === name), `the guide has the example ${name}`);
    }
});

for (const ex of examples) {
    test(`the guide's example "${ex.name}" gives exit ${ex.exit} and "${ex.expect}"`, async () => {
        const { code, lines, last } = await run(ex.argv);
        assert.strictEqual(code, ex.exit, lines.join('\n'));
        assert.ok(last.startsWith(ex.expect), last);
    });
}

test('the good example shows the later correction of its day, and the note is the one whose hash the record holds', async () => {
    const { lines } = await run(examples.find((e) => e.name === 'valid').argv);
    const note = '0x' + crypto.createHash('sha256').update(fs.readFileSync(path.join(REPO, 'examples', 'notes', '2035-01-03.txt'))).digest('hex');
    assert.strictEqual(lines.filter((l) => l.includes(`CORRECTION: the record of 2035-01-03 corrects 2035-01-01 (note hash ${note})`)).length, 2);
    assert.strictEqual(lines.filter((l) => l.includes('not revoked (records up to 2035-01-03)')).length, 2);
});

test('a marked example that is not one verifier command is refused, not skipped', () => {
    assert.throws(() => examplesOf('<!-- example x: exit 0, last line starts "VALID" -->\n```sh\nnode other.js --a b\n```'), /not one verifier command/);
    assert.throws(() => examplesOf('<!-- example x: exit 0, last line starts "VALID" -->\nno block here'), /marks 1 examples, 0 of them/);
});

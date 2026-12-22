'use strict';
/**
 * The guide's examples, as data, so that they are run as tests and cannot drift from what the
 * verifier does. An example in guide/GUIDE.md is a comment line naming it and what it must give,
 * followed at once by a shell block holding ONE verifier command:
 *
 *   <!-- example valid: exit 0, last line starts "VALID: recorded on 2035-01-01" -->
 *   ```sh
 *   node verifier/verify.js --env dev ... \
 *     --credential examples/credential-a.json ...
 *   ```
 *
 * Paths in a command are relative to this repository's root; examplesOf() makes them absolute.
 */

const path = require('path');

const REPO = path.join(__dirname, '..');
const PATH_FLAGS = new Set(['--credential', '--salt-file', '--batch-dir', '--key', '--pins', '--chain-answers']);
const BLOCK = /<!-- example ([a-z0-9-]+): exit ([0-2]), last line starts "([^"]+)" -->\n```sh\n([\s\S]*?)\n```/g;

/** -> [{ name, exit, expect, argv }] in the order the guide gives them. Throws on a malformed one. */
function examplesOf(guideText, repo = REPO) {
    const out = [];
    const names = new Set();
    for (const m of guideText.matchAll(BLOCK)) {
        const [, name, exit, expect, body] = m;
        if (names.has(name)) throw new Error(`the guide has two examples named ${name}`);
        names.add(name);
        const words = body.replace(/\\\n/g, ' ').trim().split(/\s+/);
        if (words[0] !== 'node' || words[1] !== 'verifier/verify.js') throw new Error(`example ${name} is not one verifier command`);
        const argv = words.slice(2);
        for (let i = 0; i < argv.length; i++) if (PATH_FLAGS.has(argv[i])) argv[i + 1] = path.resolve(repo, argv[i + 1]);
        out.push({ name, exit: Number(exit), expect, argv });
    }
    const marked = (guideText.match(/<!-- example /g) || []).length;
    if (marked !== out.length) throw new Error(`the guide marks ${marked} examples, ${out.length} of them are well formed`);
    return out;
}

/** The same command without the replayed chain answers: what is run against a live chain. */
function liveArgv(argv) {
    const out = [];
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--chain-answers') { i++; continue; }
        out.push(argv[i]);
    }
    return out;
}

module.exports = { examplesOf, liveArgv, PATH_FLAGS };

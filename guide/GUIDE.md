# Checking a GrapeVine Social credential yourself

A Verified Human credential is a small signed file that GrapeVine Social gives a person after its
checks pass. This guide shows how anyone can check one without a GrapeVine Social account and
without asking GrapeVine Social's servers anything. The only questions asked are reads of two
public blockchains, through public endpoints run by different operators.

Everything here runs with Node.js 20 or later and nothing else: no packages to install.

## What a credential says, and what it does not

A credential states what GrapeVine Social's server observed when it was issued, as four named
checks:

| check | meaning |
|---|---|
| `app-attest-passed` | Apple's App Attest service vouched that the request came from the GrapeVine Social app on a genuine Apple device |
| `app-asked-face-id-or-touch-id` | the app asked for Face ID or Touch ID on that device |
| `apple-or-google-identity-linked` | the account was linked to an Apple or Google identity |
| `device-flag-clear` | the device was not flagged |

It also carries the same in one signed sentence (`statement`). It says nothing else about the
person: no name, no account id, no public ID. The `subject` field is a salted hash; without the
salt, which only the holder has (it is in the credential file the holder exports), it names nobody.

What a credential does not show:

- It does not check who the person is: no name, document or government ID is checked.
- It does not show that a person holds only one account: someone with two Apple devices and two
  Apple or Google identities can verify two accounts.
- Not ban-evasion resistance. A new device with a different Apple or Google identity produces a
  new, independently valid credential.
- Face ID or Touch ID runs on the device. No face or fingerprint data is captured, sent or stored
  by GrapeVine Social.
- If you need one account per person (voting, airdrops, sanctions screening, ban enforcement),
  this credential alone is not enough.

A credential is good for at most one year (`expires`).

## What is checked

`verifier/verify.js` runs these steps in order and stops at the first one that fails.

1. **FORMAT.** Every field of a credential v1, and no other field. The environment you ask about
   (`--env`, default `prd`) must be the credential's own: a credential of a test environment is
   never accepted as a real one.
2. **KEY.** The credential names the signing key pinned for that environment in
   `pinned/keys.json`, and the public key used (`keys/<env>.pem`, or `--key`) is that key: its
   SHA-256 fingerprint is the pinned one. A key that was replaced stays listed there, under
   `retiredSigningKeys`, with the last day whose record may hold a credential it signed; its public
   key is `keys/<env>-<fingerprint without 0x>.pem`. A credential signed by a retired key is
   accepted only if its entry is in the record of a day up to that last day (step 7).
3. **SIGNATURE.** ECDSA P-256 over SHA-256 of
   `"gvs-credential-signature-v1" || 0x00 || canonical JSON of the credential without its proof`
   (RFC 8785). The prefix means the key signs nothing else that could be passed off as a
   credential. Only the low-s form of a signature is accepted, so one signature has one spelling.
4. **EXPIRY.** Not expired, and not issued after the time checked (`--at` checks as of another
   time and says so).
5. **ENTRY.** The credential's entry is worked out from the credential and its salt:
   `SHA-256("gvs-cred-v1" || canonical JSON || keyId || salt)`. It is never taken from anywhere
   else, so a value from a record (an entry, a root, a step of a proof) can never stand in for a
   credential. Without the salt this step, and everything after it, cannot be done.
6. **BATCH FILE.** The day's published batch file lists the entry. A batch file holds a fixed set
   of fields and nothing else: entries, link entries, revoked entries, badge serials and their
   counts. Its SHA-256 is in that day's record, so a file that was changed is caught.
7. **CHAINS.** On each of the two chains, through the pinned contract only (`pinned/contracts.json`):
   the record of that day holds the batch file's hash and names the credential's signing key, or a
   key published after it, and the
   contract itself says the entry is part of the record (`verifyCredential`; the contract builds
   the tree's leaf itself). An endpoint is believed only when it serves the pinned chain and at
   least one other endpoint gives the same answer, and they are more than half of those that
   answered. One endpoint alone decides nothing.
8. **REVOKED.** The revocation lists come from the published batch files. The contract holds a
   running hash of them: after each day, `SHA-256(the hash before || that day's revoked entries,
   ascending)`. The lists are believed only if, chained day by day from the contract's first day,
   they give the hash the NEWEST record holds. A list can therefore only grow: a revocation cannot
   be taken back without the newest hash showing it.
9. **CORRECTIONS.** Records are never changed. A later record can carry a note that it corrects an
   earlier day; every such note about the credential's day is shown, with its date.

The answer is the last line, and the exit code:

| answer | exit | meaning |
|---|---|---|
| `VALID` | 0 | every step passed on both chains |
| `INVALID` | 1 | the credential is not good: forged, edited, another key or environment, expired, not in the record, or revoked |
| `INCOMPLETE` | 2 | something needed is missing or could not be asked. Never a pass. |

## What it trusts

- the files in `pinned/`: which contracts, which endpoints, which key fingerprint;
- SHA-256 and ECDSA as Node.js provides them;
- `verify-page/checker.js`, for every chain read. It is the same file the public check page runs
  in the browser.

`--pins <dir>` uses another set of pins and `--chain-answers <file>` replays answers recorded
earlier instead of asking the chains. Both are for the examples below and for tests, and both say
so on every run.

## Running it on a real credential

You need the holder's credential file, and the published batch files of every day from the
contract's first day to today in one folder.

The credential file is what the holder exports from the GrapeVine Social app ("Export credential
file", on the Public record screen): one `.json` file, a proof bundle, that holds the credential,
its salt, and Apple's App Attest evidence for the device it was made on. This verifier checks the
credential in it. It does not check the Apple evidence.

```
node verifier/verify.js --credential verified-human.json --batch-dir batches/
```

A credential on its own (a `.json` file without its salt) needs its salt beside it, 64 hex
characters: `--salt <64 hex>` or `--salt-file <file>`. A salt given this way is used in place of
the one in the file.

Add `--public-id <id> --link-salt <64 hex>` to also check that a public link belongs to the
credential.

## Examples

These run offline, on example files recorded on a local copy of the real contract. The commands
are run exactly as written, as tests, in this repository's CI: if the verifier and this guide ever
disagree, the build fails.

A good credential:

<!-- example valid: exit 0, last line starts "VALID: recorded on 2035-01-01 on Example A and Example B, not revoked" -->
```sh
node verifier/verify.js --env dev --pins examples/pins --chain-answers examples/chain-answers.json \
  --key examples/keys/dev.pem --at 2035-01-04T00:00:00.000Z --batch-dir examples/batches \
  --credential examples/credential-a.json --salt-file examples/credential-a.salt
```

The same credential as the file a holder exports: the credential and its salt in one file, so no
salt is given. (The example file carries no Apple evidence: the examples are not from a phone.)

<!-- example credential-file: exit 0, last line starts "VALID: recorded on 2035-01-01 on Example A and Example B, not revoked" -->
```sh
node verifier/verify.js --env dev --pins examples/pins --chain-answers examples/chain-answers.json \
  --key examples/keys/dev.pem --at 2035-01-04T00:00:00.000Z --batch-dir examples/batches \
  --credential examples/credential-file-a.json
```

A credential that was revoked two days after it was recorded:

<!-- example revoked: exit 1, last line starts "INVALID: REVOKED on 2035-01-03" -->
```sh
node verifier/verify.js --env dev --pins examples/pins --chain-answers examples/chain-answers.json \
  --key examples/keys/dev.pem --at 2035-01-04T00:00:00.000Z --batch-dir examples/batches \
  --credential examples/credential-b.json --salt-file examples/credential-b.salt
```

The good credential with one field changed after it was signed:

<!-- example edited: exit 1, last line starts "INVALID: SIGNATURE: the signature does not verify with this key" -->
```sh
node verifier/verify.js --env dev --pins examples/pins --chain-answers examples/chain-answers.json \
  --key examples/keys/dev.pem --at 2035-01-04T00:00:00.000Z --batch-dir examples/batches \
  --credential examples/credential-a-edited.json --salt-file examples/credential-a.salt
```

The good credential, asked about as a credential of another environment:

<!-- example other-environment: exit 1, last line starts "INVALID: FORMAT: issuer is not grapevine-social-prd" -->
```sh
node verifier/verify.js --env prd --pins examples/pins --chain-answers examples/chain-answers.json \
  --key examples/keys/dev.pem --at 2035-01-04T00:00:00.000Z --batch-dir examples/batches \
  --credential examples/credential-a.json --salt-file examples/credential-a.salt
```

A credential signed with another key:

<!-- example other-key: exit 1, last line starts "INVALID: KEY: the credential names a signing key that is not dev's published key" -->
```sh
node verifier/verify.js --env dev --pins examples/pins --chain-answers examples/chain-answers.json \
  --key examples/keys/dev.pem --at 2035-01-04T00:00:00.000Z --batch-dir examples/batches \
  --credential examples/credential-other-key.json --salt-file examples/credential-other-key.salt
```

A credential whose signature was made without the purpose prefix:

<!-- example wrong-purpose: exit 1, last line starts "INVALID: SIGNATURE: the signature does not verify with this key" -->
```sh
node verifier/verify.js --env dev --pins examples/pins --chain-answers examples/chain-answers.json \
  --key examples/keys/dev.pem --at 2035-01-04T00:00:00.000Z --batch-dir examples/batches \
  --credential examples/credential-wrong-purpose.json --salt-file examples/credential-wrong-purpose.salt
```

The good credential, checked after it expired:

<!-- example expired: exit 1, last line starts "INVALID: EXPIRY: it expired at 2036-01-01T09:00:00.000Z" -->
```sh
node verifier/verify.js --env dev --pins examples/pins --chain-answers examples/chain-answers.json \
  --key examples/keys/dev.pem --at 2036-02-01T00:00:00.000Z --batch-dir examples/batches \
  --credential examples/credential-a.json --salt-file examples/credential-a.salt
```

The good credential without its salt: the record cannot be checked, and that is never a pass.

<!-- example no-salt: exit 2, last line starts "INCOMPLETE: without the credential's salt" -->
```sh
node verifier/verify.js --env dev --pins examples/pins --chain-answers examples/chain-answers.json \
  --key examples/keys/dev.pem --at 2035-01-04T00:00:00.000Z --batch-dir examples/batches \
  --credential examples/credential-a.json
```

In the examples, the record of 2035-01-03 also carries a correction note about 2035-01-01; the
first example shows it. The note's text is `examples/notes/2035-01-03.txt` and its SHA-256 is the
note hash the record holds.

# GrapeVine Social: check a Verified Human credential yourself

This repository holds everything needed to check a GrapeVine Social Verified Human credential
without a GrapeVine Social account and without asking GrapeVine Social's servers anything. The
only questions asked are reads of two public blockchains, through public endpoints run by
different operators.

Start with [guide/GUIDE.md](guide/GUIDE.md): what a credential says, every step of the check, and
examples you can run.

```
node verifier/verify.js --credential verified-human.json --batch-dir batches/
```

`verified-human.json` is the credential file a holder exports from the GrapeVine Social app. It
holds the credential and its salt. A credential without its salt in the file needs
`--salt <64 hex>` as well.

Node.js 20 or later, and nothing else: no packages to install.

## What is here

| folder | what it holds |
|---|---|
| `verifier/` | the verifier: `verify.js` (the command), `credential.js` (the credential's rules), `record.js` (the batch file and the tree) |
| `guide/` | the guide. Its examples are run as tests on every change. |
| `claims/` | `CLAIMS.md`: what GrapeVine Social says to people in its app, on its website, on the pages and in the messages its servers send, and in this repository, sentence by sentence, each with the place it is shown and a way to check it. A program writes it from GrapeVine Social's register of its public sentences. |
| `pinned/` | what the verifier trusts: the contracts on each chain (`contracts.json`), the public endpoints (`endpoints.json`), and the fingerprint of each environment's signing key (`keys.json`); and the address each environment's batch files are copied from (`record-source.json`) |
| `keys/` | the public signing key of each environment, `<env>.pem`, and of each key it replaced, `<env>-<fingerprint>.pem`. Each must have the fingerprint pinned or listed as retired in `pinned/keys.json`; the repository check refuses one that does not. |
| `contracts/` | the source of the contract that holds the daily records, and the compiler settings it is built with |
| `verify-page/` | the source of the public check page; `checker.js` is also what the verifier uses for every chain read |
| `policy/` | the policy set: the list of this repository's files, by SHA-256, that each daily record names (today the verifier: `verifier/` and `verify-page/checker.js`) |
| `examples/` | example credentials, batch files and recorded chain answers for the guide's examples. Not real people's. |
| `tools/` | `check-repo.js`, the repository's own check; `guide-examples.js`, which reads the guide's examples; `mirror.js` and `mirror-run.sh`, the job that copies the batch files to the `records` branch |
| `test/` | the tests CI runs |

## The batch files: the `records` branch

A check needs the published batch files of every day (see the guide). They are on this
repository's `records` branch, one file a day, `records/<date>.json`:

```
git clone --branch records --single-branch --depth 1 <this repository's address> records-branch
node verifier/verify.js --credential verified-human.json --batch-dir records-branch/records/
```

The job in `.github/workflows/mirror.yml` adds them, four times a day. For each day both chains
hold and the branch does not, oldest first, it downloads that day's file from the address pinned in
`pinned/record-source.json` and keeps it only if its SHA-256 is the hash both chains hold for the
day. A file that is not is not written, and the run ends red. A file once written is never
changed.

The job is a convenience, not something to trust: the verifier checks the files it relies on
against both chains itself.

## Checks on every change

`npm test` runs every test, the guide's examples included; `npm run check` runs the repository
check. CI runs both.

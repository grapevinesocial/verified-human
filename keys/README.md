# Public signing keys

One file per environment, `<env>.pem`: the public key (SPKI, PEM) that signs that environment's
credentials. Its SHA-256 fingerprint must be the one in `pinned/keys.json`; `tools/check-repo.js`
refuses a key that does not match. The verifier checks the same fingerprint again on every run.

A key that was replaced keeps its file, renamed `<env>-<fingerprint without 0x>.pem`, so that the
credentials it signed before it was replaced can still be checked. `pinned/keys.json` lists it under
`retiredSigningKeys` with the last day whose record may hold a credential it signed;
`tools/check-repo.js` refuses a file whose key is not listed there, or whose fingerprint is not the
one its name gives.

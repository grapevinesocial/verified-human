# What GrapeVine Social says, and how to check it

Each sentence below is shown to people by GrapeVine Social: in its app, on its website, on the
pages and in the messages its servers send, or in this repository. Under each one is a way to
check it yourself. Where that cannot be done from outside, the page says so.

A program writes this page from the register GrapeVine Social keeps of its public sentences, and
a check refuses any change that leaves the two different.

Where a place shows several short texts, they are given together, separated by " / ". A value
that changes from case to case is written in angle brackets, like &lt;date&gt;.

## In the app

> Verified Human

- Where: post card (feed layout)
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs) for the author: the state (recorded, or not yet recorded) with the issue date; after the expiry date the label is gone from cards and /verify says Expired

> Verified Human

- Where: post card (detail layout)
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs) for the author: the state (recorded, or not yet recorded) with the issue date; after the expiry date the label is gone from cards and /verify says Expired

> Verified Human

- Where: comment card
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs) for the author: the state (recorded, or not yet recorded) with the issue date; after the expiry date the label is gone from cards and /verify says Expired

> Verified Human

- Where: own profile (Settings &gt; Account), opens the account's public record
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs) for the author: the state (recorded, or not yet recorded) with the issue date; after the expiry date the label is gone from cards and /verify says Expired

> Verified Human

- Where: another user's profile
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs) for the author: the state (recorded, or not yet recorded) with the issue date; after the expiry date the label is gone from cards and /verify says Expired

> Verified Human

- Where: private grapevine: the owner's member list (each member's card)
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs) for the author: the state (recorded, or not yet recorded) with the issue date; after the expiry date the label is gone from cards and /verify says Expired

> Not yet in a daily record. Records are written to Base and Polygon once a day.

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): under the server's lines while the answer is "not-yet-recorded"
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs) the day after verifying: state moves from 'not yet recorded' to 'recorded on Base and Polygon'

> Get the Verified Human label: Apple confirms our app is running on a genuine iPhone or iPad, the app asks for Face ID or Touch ID, and your account is linked to Apple or Google.

- Where: Account screen, verification card
- Check: Export your credential file in the app and run verifier/verify.js from the public repository on it, as guide/GUIDE.md shows (the signature against the pinned key, the expiry, the entry in the day's record on Base and on Polygon, no revocation); open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs)

> Get the Verified Human label

- Where: Account screen, verification card button
- Check: Export your credential file in the app and run verifier/verify.js from the public repository on it, as guide/GUIDE.md shows (the signature against the pinned key, the expiry, the entry in the day's record on Base and on Polygon, no revocation); open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs)

> This account can verify again in N day(s). Your credential is valid until &lt;date&gt;.

- Where: Account screen, verification card
- Check: Compare the date in the app with /verify and with the public verifier's expiry line

> This account can verify again now. Your credential is valid until &lt;date&gt;.

- Where: Account screen, verification card
- Check: Compare the date in the app with /verify and with the public verifier's expiry line

> Verification is optional.

- Where: Account screen, verification card
- Check: From an account without the label, post and comment in any grapevine you are a member of, also one whose owner asks for Face ID or Touch ID: nothing asks for verification

> Get the Verified Human label

- Where: Device verification screen title
- Check: Export your credential file in the app and run verifier/verify.js from the public repository on it, as guide/GUIDE.md shows (the signature against the pinned key, the expiry, the entry in the day's record on Base and on Polygon, no revocation); open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs)

> GrapeVine Social issues a Verified Human credential when Apple confirms our app is running on a genuine iPhone or iPad, the app has asked for Face ID or Touch ID, and your account is linked to Apple or Google.

- Where: Device verification screen subtitle
- Check: Export your credential file in the app and run verifier/verify.js from the public repository on it, as guide/GUIDE.md shows (the signature against the pinned key, the expiry, the entry in the day's record on Base and on Polygon, no revocation); open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs)

> Asks for Face ID or Touch ID on your iPhone or iPad. They run on your device; GrapeVine Social never receives your face or fingerprint.

- Where: Device verification screen bullet
- Check: Cancel the Face ID/Touch ID prompt during verification: no credential issued and /verify unchanged; after verifying, export the credential file and read the checks it names

> No photos, phone numbers, or government IDs

- Where: Device verification screen bullet
- Check: Proxy your own phone's traffic during verification and read the request that completes it; compare with the public guide

> Verification is optional.

- Where: Device verification screen footer
- Check: From an account without the label, post and comment in any grapevine you are a member of, also one whose owner asks for Face ID or Touch ID: nothing asks for verification

> Face ID or Touch ID is required to verify.

- Where: Device verification snackbar
- Check: Cancel the Face ID/Touch ID prompt during verification: no credential issued and /verify unchanged; after verifying, export the credential file and read the checks it names

> Verification needs an iPhone or iPad with Face ID or Touch ID.

- Where: Device verification snackbar
- Check: Start verification on a device without Face ID/Touch ID (or Android): refused

> Confirm with Face ID or Touch ID to get Verified Human

- Where: system Face ID/Touch ID prompt during verification
- Check: Verify on an iPhone: exactly one Face ID or Touch ID prompt, with this text; cancel it: no credential is issued and nothing is sent

> Face ID is disabled or unavailable. Please enable it in Settings &gt; Face ID &amp; Passcode.

- Where: Device verification snackbar
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Face ID or Touch ID didn't succeed. Please try again.

- Where: Device verification snackbar
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Verified Human means that, when this account verified, Apple's App Attest service vouched that the request came from our app on a genuine Apple device, our app asked for Face ID or Touch ID on that device, and the account was linked to an Apple or Google identity. It doesn't say who the person is, that each person has only one account, or that a human wrote each post. We cannot see the face or finger, and a phone whose system has been modified could fake the app's checks.

- Where: Device verification 'Why verify?' sheet
- Check: Export your credential file in the app and run verifier/verify.js from the public repository on it, as guide/GUIDE.md shows (the signature against the pinned key, the expiry, the entry in the day's record on Base and on Polygon, no revocation); open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs)

> Face ID and Touch ID run on your device. GrapeVine Social never receives your face or fingerprint. It receives a one-way fingerprint of the device's Face ID or Touch ID enrolment, used to limit how many accounts one device can verify.

- Where: Device verification 'Why verify?' sheet
- Check: Proxy your own phone's traffic during verification and read the request that completes it: a proof, a device token and an enrolment hash; no image

> Verified accounts show the Verified Human label on their posts and comments. Verification is optional.

- Where: Device verification 'Why verify?' sheet
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs) for the author: the state (recorded, or not yet recorded) with the issue date; after the expiry date the label is gone from cards and /verify says Expired

> Each iPhone can verify one account about every 6 months, even if the first account is deleted. While an account exists, its Apple or Google identity can't verify a different account for 180 days; deleting the account ends that wait, the phone's wait does not end. This limits how many accounts one person can verify; one person can still have more than one verified account.

- Where: Device verification 'Why verify?' sheet
- Check: Verify one account on an iPhone, then try a second account on the same iPhone: refused ('Device Recently Used')

> After about 6 months you can verify again, on the same device or a new one, for the same account or a different one.

- Where: Device verification 'Why verify?' sheet
- Check: Verify one account on an iPhone, then try a second account on the same iPhone: refused ('Device Recently Used')

> Sharing a phone? Once one account verifies on it, no other account can verify on that phone for about 6 months, even if the first account is deleted. Everyone can still use GrapeVine Social without verifying.

- Where: Device verification 'Why verify?' sheet
- Check: Verify one account on an iPhone, then try a second account on the same iPhone: refused ('Device Recently Used')

> Once a day GrapeVine Social writes one record to two public blockchains, Base and Polygon, with a fingerprint of each credential it issued since the previous record. Nobody, including GrapeVine Social, can change a record once it's written.

- Where: Device verification 'Why verify?' sheet
- Check: On basescan.org and polygonscan.com open the record contract (addresses in the public repo): verified source has no overwrite/admin/pause/upgrade; read the record for the date and compare it with the batch file in the public repo; or open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs), which reads both chains from the browser

> Your check link opens the public check for your credential, which reads Base and Polygon from the browser. To copy or reset it, tap your Verified Human label in Settings &gt; Account.

- Where: Device verification 'Why verify?' sheet
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs)

> Other apps and websites can use the same public check. It shows the credential's status and dates, not your name, email or Apple or Google identity.

- Where: Device verification 'Why verify?' sheet
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs) and read every field returned

> A credential expires one year after it was issued. It is revoked earlier if you verify again, if you delete your account, or if another account later verifies on the phone it was made on. Revoked credentials are added to the public revocation list in the next daily record.

- Where: Device verification 'Why verify?' sheet warning
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs) for an expired or re-verified credential: EXPIRED/REVOKED; revocation list in the public repo

> You're Verified!

- Where: Verification success screen
- Check: Export your credential file in the app and run verifier/verify.js from the public repository on it, as guide/GUIDE.md shows (the signature against the pinned key, the expiry, the entry in the day's record on Base and on Polygon, no revocation); open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs)

> Your Verified Human credential is valid until &lt;date&gt;.

- Where: Verification success screen
- Check: Compare the date in the app with /verify and with the public verifier's expiry line

> The Verified Human label now shows on your posts and comments.

- Where: Verification success screen
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs) for the author: the state (recorded, or not yet recorded) with the issue date; after the expiry date the label is gone from cards and /verify says Expired

> Your credential goes into the next daily record. Each day's record is written to Base and Polygon shortly after 00:00 UTC, and the public check says Recorded once both chains hold it.

- Where: Verification success screen
- Check: On basescan.org and polygonscan.com open the record contract (addresses in the public repo): verified source has no overwrite/admin/pause/upgrade; read the record for the date and compare it with the batch file in the public repo; or open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs), which reads both chains from the browser

> Verification Failed / Please try again in a moment.

- Where: Verification error screen
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Link Apple or Google — Verification requires your account to be linked to an Apple or Google account. Sign in with Apple or Google once, then verify again.

- Where: Verification error screen
- Check: Verify from an email-only account: refused with this screen

> Verification In Progress — Another verification is already running for this device. Please wait a moment and try again.

- Where: Verification error screen
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> Try Again Shortly — We could not confirm this device right now. Please try again in a few minutes.

- Where: Verification error screen
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Account Recently Used / &lt;the server's message&gt;

- Where: Verification error screen
- Check: Verify a second account with the same Apple/Google identity: refused

> Device Recently Used / &lt;the server's message&gt;

- Where: Verification error screen
- Check: Verify one account on an iPhone, then try a second account on the same iPhone: refused ('Device Recently Used')

> Device Already Used / &lt;the server's message&gt;

- Where: Verification error screen
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> Recently Verified / &lt;the server's message&gt;

- Where: Verification error screen
- Check: Verify twice within the window: second refused

> Verification Timed Out — The verification request expired. Please try again.

- Where: Verification error screen
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> This account was already linked. You can verify now. / Linked successfully. You can verify now.

- Where: Verification error screen snackbars
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Verification was rejected.

- Where: fallback message for an uncoded server rejection
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Face ID or Touch ID is not set up on this device. Add one in Settings, then try verifying again.

- Where: biometric error dialog/snackbar (verification and grapevine posting)
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Face ID or Touch ID is unavailable. Check that it is enabled for GrapeVine Social in Settings.

- Where: biometric error dialog/snackbar (verification and grapevine posting)
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Too many failed attempts. Unlock your device with your passcode first, then try again.

- Where: biometric error dialog/snackbar (verification and grapevine posting)
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Verification cancelled.

- Where: biometric error dialog/snackbar (verification and grapevine posting)
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Biometric authentication failed. Please try again.

- Where: biometric error dialog/snackbar (verification and grapevine posting)
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Could not read this device's biometric state. Please try again in a moment.

- Where: biometric error dialog/snackbar (verification and grapevine posting)
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Biometric authentication is not available on this device. Check your Face ID or Touch ID settings.

- Where: biometric error dialog/snackbar (verification and grapevine posting)
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Couldn't complete the Face ID or Touch ID check. Please try again.

- Where: biometric error snackbar
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Face ID or Touch ID is required

- Where: biometric error dialog title
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Face ID or Touch ID for each post and comment

- Where: private grapevine join dialog
- Check: In a grapevine whose owner switched this on, post and comment from an account WITHOUT the Verified Human label: cancel Face ID or Touch ID and nothing is sent; confirm it and the post or comment is accepted. The same from an account with the label

> To post or comment here you currently need Face ID or Touch ID for each post and each comment.

- Where: private grapevine join dialog
- Check: In a grapevine whose owner switched this on, post and comment from an account WITHOUT the Verified Human label: cancel Face ID or Touch ID and nothing is sent; confirm it and the post or comment is accepted. The same from an account with the label

> Face ID or Touch ID for each post and comment

- Where: private grapevine join dialog (from a profile)
- Check: In a grapevine whose owner switched this on, post and comment from an account WITHOUT the Verified Human label: cancel Face ID or Touch ID and nothing is sent; confirm it and the post or comment is accepted. The same from an account with the label

> To post or comment here you currently need Face ID or Touch ID for each post and each comment.

- Where: private grapevine join dialog (from a profile)
- Check: In a grapevine whose owner switched this on, post and comment from an account WITHOUT the Verified Human label: cancel Face ID or Touch ID and nothing is sent; confirm it and the post or comment is accepted. The same from an account with the label

> Ask for Face ID or Touch ID for each new post and comment while this is on

- Where: owner's private grapevine settings toggle
- Check: In a grapevine whose owner switched this on, post and comment from an account WITHOUT the Verified Human label: cancel Face ID or Touch ID and nothing is sent; confirm it and the post or comment is accepted. The same from an account with the label

> Posts and comments cannot leave this grapevine

- Where: owner's private grapevine settings toggle: under "Allow sharing" while it is off
- Check: As the owner of a private grapevine with "Allow sharing" off: a post's and a comment's share button is absent; a post made there with a network selected is sent to no network

> Face ID or Touch ID is required for each post and comment in this grapevine.

- Where: snackbar when Face ID or Touch ID was cancelled or refused before a post or a comment
- Check: In a grapevine whose owner asks for Face ID or Touch ID, tap Send on a post and on a comment, from an account without the Verified Human label: the Face ID or Touch ID prompt appears before the sheet closes; cancel it and nothing is sent

> Posting here needs an iPhone or iPad with Face ID or Touch ID.

- Where: snackbar on a device that cannot ask for Face ID or Touch ID
- Check: In a grapevine whose owner asks for Face ID or Touch ID, tap Send on a post and on a comment, from an account without the Verified Human label: the Face ID or Touch ID prompt appears before the sheet closes; cancel it and nothing is sent

> Confirm with Face ID or Touch ID to post here / Confirm with Face ID or Touch ID to comment here

- Where: system Face ID/Touch ID prompt reason before a post and before a comment
- Check: In a grapevine whose owner asks for Face ID or Touch ID, tap Send on a post and on a comment, from an account without the Verified Human label: the Face ID or Touch ID prompt appears before the sheet closes; cancel it and nothing is sent

> Face ID is disabled or unavailable. Please enable it in Settings &gt; Face ID &amp; Passcode. / Biometric authentication failed. Please try again.

- Where: snackbars when Face ID or Touch ID could not be asked
- Check: Trigger the condition in the app (e.g. disable Face ID for the app in Settings) and read the message

> Create private GrapeVines where you can ask for Face ID or Touch ID for each post and comment

- Where: subscription benefits list (paywall)
- Check: In a grapevine whose owner switched this on, post and comment from an account WITHOUT the Verified Human label: cancel Face ID or Touch ID and nothing is sent; confirm it and the post or comment is accepted. The same from an account with the label

> A star next to your name

- Where: subscription benefits list (paywall)
- Check: With a subscribed account, open one of your posts and its share page: a star follows your name in both, and no ✓ appears next to it

> Couldn't load the public record. Try again, or open the public check. / Try again

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): when no answer can be read
- Check: Turn on airplane mode and open the screen: error, never 'recorded'

> See the record on Base / See the record on Polygon

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): one button for each chain whose transaction the answer names
- Check: On basescan.org and polygonscan.com open the record contract (addresses in the public repo): verified source has no overwrite/admin/pause/upgrade; read the record for the date and compare it with the batch file in the public repo; or open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs), which reads both chains from the browser

> Check it yourself

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): heading over the public check
- Check: On basescan.org and polygonscan.com open the record contract (addresses in the public repo): verified source has no overwrite/admin/pause/upgrade; read the record for the date and compare it with the batch file in the public repo; or open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs), which reads both chains from the browser

> Open public check

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): button
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs)

> Opens api.grapevine-social.com/verify for your public ID. The page reads Base and Polygon directly from your browser.

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): under "Check it yourself"
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs)

> Once a day GrapeVine Social puts a fingerprint of each credential it issued since the previous record into one record, and writes that record to Base and Polygon. Each record builds on the one before it. Nobody, including GrapeVine Social, can change a record once it's written. The record shows what GrapeVine Social issued and when, not who you are.

- Where: Blockchain verification screen footer
- Check: On basescan.org and polygonscan.com open the record contract (addresses in the public repo): verified source has no overwrite/admin/pause/upgrade; read the record for the date and compare it with the batch file in the public repo; or open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs), which reads both chains from the browser

> A credential expires one year after it was issued. It is revoked earlier if you verify again, if you delete your account, or if another account later verifies on the phone it was made on. Revoked credentials are added to the public revocation list in the next daily record.

- Where: Blockchain verification screen warning
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs) for an expired or re-verified credential

> Not yet in a daily record. Records are written to Base and Polygon once a day.

- Where: badge card action line
- Check: Read the award type's cap and the day's award root on basescan/polygonscan; find the award's type+serial in that day's batch file in the public repo

> Get the Verified Human label to claim

- Where: badge card action line (links to verification on own profile)
- Check: Read the award type's cap and the day's award root on basescan/polygonscan; find the award's type+serial in that day's batch file in the public repo

> View record

- Where: badge card action line
- Check: Read the award type's cap and the day's award root on basescan/polygonscan; find the award's type+serial in that day's batch file in the public repo

> Badge unlocked!

- Where: badge reveal sheet
- Check: Read the award type's cap and the day's award root on basescan/polygonscan; find the award's type+serial in that day's batch file in the public repo

> Badge unlocked

- Where: badge reveal sheet (label fallback)
- Check: Read the award type's cap and the day's award root on basescan/polygonscan; find the award's type+serial in that day's batch file in the public repo

> Not yet in a daily record. Records are written to Base and Polygon once a day.

- Where: badge reveal sheet status
- Check: Read the award type's cap and the day's award root on basescan/polygonscan; find the award's type+serial in that day's batch file in the public repo

> Badge added to your account

- Where: badge reveal sheet status
- Check: Read the award type's cap and the day's award root on basescan/polygonscan; find the award's type+serial in that day's batch file in the public repo

> Get the Verified Human label in Settings &gt; Account to claim this badge. Claimed badges go into the next daily record on Base and Polygon.

- Where: badge reveal sheet
- Check: Read the award type's cap and the day's award root on basescan/polygonscan; find the award's type+serial in that day's batch file in the public repo

> Limited to 1,000 badges. The cap is set in the public record with the first one recorded, and can never be raised.

- Where: badge tagline (reveal sheet, badge card, badge screen)
- Check: Read the award type's cap and the day's award root on basescan/polygonscan; find the award's type+serial in that day's batch file in the public repo

> Badge record

- Where: Badge blockchain screen title
- Check: Read the award type's cap and the day's award root on basescan/polygonscan; find the award's type+serial in that day's batch file in the public repo

> Recorded on Base and Polygon on &lt;YYYY-MM-DD&gt;.

- Where: Badge blockchain screen header
- Check: Read the award type's cap and the day's award root on basescan/polygonscan; find the award's type+serial in that day's batch file in the public repo

> Badge holder / Badge details / Badge ID / Badge type

- Where: Badge blockchain screen
- Check: Read the award type's cap and the day's award root on basescan/polygonscan; find the award's type+serial in that day's batch file in the public repo

> This badge is in the daily record of &lt;YYYY-MM-DD&gt; on Base and Polygon. Nobody, including GrapeVine Social, can change that record.

- Where: Badge blockchain screen footer
- Check: Read the award type's cap and the day's award root on basescan/polygonscan; find the award's type+serial in that day's batch file in the public repo

> Number / No. &lt;n&gt; of &lt;cap&gt;

- Where: Badge record screen: the badge's number
- Check: Open api.grapevine-social.com/verify/badges: the given-out count and the cap read from both chains; find the badge's type and serial in that day's file of the daily record

> Image fingerprint / 0x&lt;SHA-256 of the badge image&gt;

- Where: Badge record screen: the image fingerprint
- Check: Open api.grapevine-social.com/verify/badges: the page checks the badge image against the fingerprint the contract holds

> No daily record lists this badge.

- Where: Badge record screen: a badge no daily record lists
- Check: Open api.grapevine-social.com/verify/badges: the given-out count and the cap read from both chains; find the badge's type and serial in that day's file of the daily record

> Check the badges yourself / Opens the badge check in this app. It reads how many badges of each type have been given out, and the cap, from Base and Polygon on your phone, and checks the badge image against the fingerprint the contract holds. / Open badge check

- Where: Badge record screen: the way to the app's badge check
- Check: Tap the button: the screen "GrapeVine Social badges" opens; its numbers match badgeType(nameHash) read on each chain's explorer

> GrapeVine Social badges / How many of each badge have been given out, read from two public blockchains by this app.

- Where: Settings &gt; Account: the row "GrapeVine Social badges", and the screen it opens
- Check: Open Settings &gt; Account &gt; GrapeVine Social badges: the numbers match badgeType(nameHash) read on each chain's explorer, and the public page api.grapevine-social.com/verify/badges

> The numbers on this screen are read from two public blockchains by this app, on your phone. They do not come from our servers.

- Where: GrapeVine Social badges screen: the introduction
- Check: With the phone behind a proxy, open the screen: the only requests are JSON-RPC posts to the pinned public endpoints of the two chains

> &lt;N&gt; of &lt;cap&gt; given out / &lt;chain&gt;: &lt;N&gt; / Both chains agree.

- Where: GrapeVine Social badges screen: a badge type both chains hold and agree on
- Check: Read badgeType(nameHash) of each pinned contract on its explorer: cap and nextSerial - 1 are the numbers shown

> Limited to &lt;cap&gt; badges. The cap is fixed in the public record contract and can never be raised.

- Where: GrapeVine Social badges screen: the cap of a badge type both chains hold
- Check: Read badgeType(nameHash) on each explorer: the cap is the one shown; the contract's source has no function that sets a cap again

> This image matches the fingerprint the contract holds. / This image does NOT match the fingerprint the contract holds.

- Where: GrapeVine Social badges screen: the badge image against the contract's fingerprint
- Check: Compute the SHA-256 of verify-page/The\_1K\_badge\_white.png in the public repository and compare it with the third word of badgeType(nameHash) on each explorer

> None recorded yet: neither chain holds this badge type.

- Where: GrapeVine Social badges screen: a badge type neither chain holds
- Check: Open the screen before the first badge of a type is recorded: its name, its image and this sentence, never a number; badgeType(nameHash) on each explorer says it does not exist

> Can't check right now.

- Where: GrapeVine Social badges screen: a chain that could not be asked
- Check: Open the screen with no network: this sentence and no number

> The two chains do not agree. Do not rely on this number. / &lt;chain&gt;: &lt;N&gt; of &lt;cap&gt;

- Where: GrapeVine Social badges screen: the two chains answer differently
- Check: Read badgeType(nameHash) on each explorer: the two answers differ as shown

> Asking the two chains… / The contract on each chain: / Check again

- Where: GrapeVine Social badges screen: while it asks, the contract links, the button
- Check: Open the screen: the line shows until the answers are in; each link opens the contract whose badgeType() was read

> The public badge check / Opens api.grapevine-social.com/verify/badges. The page reads how many badges of each type have been given out, and the cap, from Base and Polygon in your browser, and checks the badge image against the fingerprint the contract holds. / Open public badge check

- Where: GrapeVine Social badges screen: the link to the public badge page
- Check: Open api.grapevine-social.com/verify/badges: the numbers match badgeType(nameHash) read on each chain's explorer, and the app's screen

> What happens to my data if I delete my account? — When you delete your account we delete your content and account data. This can't be undone. Your Verified Human credential is revoked, and a few records stay, such as your credential's fingerprint in the public daily record; see the Privacy Policy. Each iPhone can verify one account about every 6 months, even if the first account is deleted. While an account exists, its Apple or Google identity can't verify a different account for 180 days; deleting the account ends that wait, the phone's wait does not end.

- Where: FAQ
- Check: Delete an account of your own that holds the label: its old check link answers "No current credential uses this link.", and after the next daily record its credential's fingerprint is in the public revocation list (api.grapevine-social.com/verify/revocations, and that day's batch file in the public repository); the Privacy Policy lists what remains

> Clicking Yes deletes your account and your data. This can't be undone. A few records stay, such as your credential's fingerprint in the public daily record; see the Privacy Policy. Each iPhone can verify one account about every 6 months, even if the first account is deleted. While an account exists, its Apple or Google identity can't verify a different account for 180 days; deleting the account ends that wait, the phone's wait does not end. For a verified account, also: The iPhone you verified with can't verify another account until about 6 months after you verified; deleting your account does not end that wait.

- Where: Delete account dialog
- Check: Delete an account of your own that holds the label: its old check link answers "No current credential uses this link.", and after the next daily record its credential's fingerprint is in the public revocation list (api.grapevine-social.com/verify/revocations, and that day's batch file in the public repository); the Privacy Policy lists what remains

> How does GrapeVine Social use blockchains? — Once a day GrapeVine Social writes one record to two public blockchains, Base and Polygon, holding a fingerprint of each credential it issued since the previous record. Nobody, including GrapeVine Social, can change a record once it's written. The record holds fingerprints, not your name, email or Apple or Google identity.

- Where: FAQ
- Check: On basescan.org and polygonscan.com open the record contract (addresses in the public repo): verified source has no overwrite/admin/pause/upgrade; read the record for the date and compare it with the batch file in the public repo; or open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs), which reads both chains from the browser

> How can others check my verification? — Share your check link: it opens the public check for your credential. The page reads Base and Polygon directly from the browser, and it shows the credential's status and dates, not your name or email. To copy or reset your check link, tap your Verified Human label in Settings &gt; Account.

- Where: FAQ
- Check: Open api.grapevine-social.com/verify/&lt;public ID&gt; (browser page; add ?format=json for programs): the page's checker, verify-page/checker.js in the public repository, reads Base and Polygon from your browser through the public endpoints pinned in pinned/endpoints.json

> GrapeVine Social asks for Face ID when you get or renew Verified Human, and before you post or comment in grapevines that require it.

- Where: iOS Face ID permission prompt
- Check: Install the app and read the system prompt

> This post was made after our app asked for Face ID or Touch ID.

- Where: post card: the mark on a post made while its grapevine asked for Face ID or Touch ID
- Check: From an account without the Verified Human label, post in a grapevine while its switch is on, confirming Face ID or Touch ID: the mark shows with this sentence. Switch it off, post again, switch it on again: that post shows no mark

> This comment was made after our app asked for Face ID or Touch ID.

- Where: comment card: the mark on a comment made while its grapevine asked for Face ID or Touch ID
- Check: Comment in a grapevine while its switch is on: the mark shows with this sentence. A comment made while the switch was off shows no mark

> Face ID or Touch ID

- Where: post card (the feed's card and the detail view) and comment card: the words beside the mark's icon, under the author's name
- Check: Post and comment in a grapevine while its switch is on: under the author's name stand the icon and these words, and a tap on them shows the full sentence. A post or comment made while the switch was off shows neither

> Which devices can post and comment? — Posts and comments are accepted only from our app on a genuine Apple device. A phone whose system has been modified can still automate the app.

- Where: FAQ
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> The Verified Human label disappears within an hour of the credential's expiry. To get it back, verify again.

- Where: FAQ
- Check: With a credential whose expiry is a few minutes away: the label is gone within an hour of that time, and /verify shows the credential as expired

> What our server says

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): heading
- Check: On the account's own profile (Settings &gt; Account) tap the Verified Human label: the lines under "What our server says" are the lines under the same heading on api.grapevine-social.com/verify/&lt;public ID&gt;; on the day of a new verification "State: Not yet recorded.", after the next daily record "State: Recorded on &lt;day&gt;." and "In the daily record of &lt;day&gt;."

> State: Recorded on &lt;day&gt;. / State: Not yet recorded. / State: Revoked on &lt;date&gt;. / State: Expired on &lt;date&gt;.

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): the first of the server's lines
- Check: On the account's own profile (Settings &gt; Account) tap the Verified Human label: the lines under "What our server says" are the lines under the same heading on api.grapevine-social.com/verify/&lt;public ID&gt;; on the day of a new verification "State: Not yet recorded.", after the next daily record "State: Recorded on &lt;day&gt;." and "In the daily record of &lt;day&gt;."

> Issued on &lt;date&gt;. / Expires on &lt;date&gt;. / In the daily record of &lt;day&gt;. / The revocation is in the daily record of &lt;day&gt;.

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): the server's lines after the state
- Check: On the account's own profile (Settings &gt; Account) tap the Verified Human label: the lines under "What our server says" are the lines under the same heading on api.grapevine-social.com/verify/&lt;public ID&gt;; on the day of a new verification "State: Not yet recorded.", after the next daily record "State: Recorded on &lt;day&gt;." and "In the daily record of &lt;day&gt;."

> Your public ID / Your check link opens the public check for your credential. The check does not show your name, your email or who is sharing the link.

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): the public ID section
- Check: Open your check link in a browser where you are not signed in: the page shows the state and dates and nothing that names the account

> This account has no public ID yet.

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): the public ID section, for an account without one
- Check: On an account that never verified, open the screen: no public ID, and this sentence

> Copy check link / Check link copied.

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): button and snackbar
- Check: Copy the check link and paste it in a browser: it opens the public check for the credential

> Reset public ID / Reset your public ID? / Your check link stops working at once, and a new one takes its place. Links you shared before will no longer open your record. / Reset / Cancel

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): button and its confirmation
- Check: Copy the check link, reset the public ID, open the copied link: "No current credential uses this link."; copy the link again: it opens the public check for the credential

> Your public ID was reset. Links you shared before no longer open your record.

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): snackbar after a reset
- Check: Copy the check link, reset the public ID, open the copied link: "No current credential uses this link."; copy the link again: it opens the public check for the credential

> This account has no public ID to reset. / Your account changed while this was being done. Please try again. / This could not be done right now. Please try again.

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): snackbar after a reset that was not done
- Check: Reset on an account that never verified: the first sentence, and nothing changes

> Your credential file / A file with your credential, for someone who wants to check it themselves with our public verifier and the records on Base and Polygon. It does not hold your name, your email or your public ID. Whoever has the file can present it, and someone who knows your account's internal ID can tell it is yours. Share it only with someone you want to check it. / Export credential file / Export your credential file

- Where: Public record screen (Settings &gt; Account: the account's own Verified Human label opens it): the section "Your credential file", its button and the Face ID prompt
- Check: On the phone, as a verified account: Settings &gt; Account &gt; the Verified Human label &gt; Export credential file, confirm with Face ID, save the file; then \`node verifier/verify.js --credential verified-human.json --batch-dir &lt;the day's files&gt;\` in a copy of the public repository answers VALID

## On the website

> Verified Human: When you ask for the Verified Human label, Apple's App Attest service vouches that the request comes from our app on a genuine Apple device, our app asks for Face ID or Touch ID, and your account must be linked to an Apple or Google identity. We store the credential we issue, which names your account only by a salted fingerprint and carries its dates, the checks performed and our signature; a keyed one-way hash of the linked Apple or Google identity; a one-way hash of the device's Face ID or Touch ID enrolment; the public half of a key your phone makes for this purpose; and the evidence Apple's service returned. These are kept apart from your other account data. No face or fingerprint data leaves your device.

- Where: Privacy Policy
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> Device Limit: We ask Apple's DeviceCheck service to flag the iPhone when it is used for Verified Human. Apple keeps that flag.

- Where: Privacy Policy
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> Each iPhone can verify one account about every 6 months, even if the first account is deleted. While an account exists, its Apple or Google identity can't verify a different account for 180 days; deleting the account ends that wait, the phone's wait does not end.

- Where: Privacy Policy
- Check: Verify one account on an iPhone, then try a second account on the same iPhone: refused ('Device Recently Used'). Try to verify a second account with the same Apple or Google identity: refused

> We cannot see the face or finger, and a phone whose system has been modified could fake the app's checks.

- Where: Privacy Policy
- Check: Proxy your own phone's traffic during verification and read the request that completes it: a proof, a device token and an enrolment hash; no image

> The label says these checks were made when the account verified. It does not say who you are, that a person has only one account, or that a human wrote each post.

- Where: Privacy Policy
- Check: Read the credential your own account holds (export the credential file in the app): it lists the checks and dates only

> App Check: Posts and comments are accepted only from our app on a genuine Apple device. For this, your phone makes a key that Apple's App Attest service vouches for, and we store its public half and Apple's attestation with your account, whether or not you ask for Verified Human. A phone whose system has been modified can still automate the app.

- Where: Privacy Policy
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> Face ID for Posting: The owner of a private grapevine can have our app ask for Face ID or Touch ID for each post and comment there. When you post or comment in such a grapevine, your phone makes a key that it lets our app use only after a Face ID or Touch ID match, and we store its public half with your account, whether or not you ask for Verified Human. No face or fingerprint data leaves your device. We cannot see the face or finger, and a phone whose system has been modified could fake the app's checks.

- Where: Privacy Policy
- Check: In the app, post in such a grapevine from an account without the Verified Human label: Face ID or Touch ID is asked and the post is accepted

> Public Records: A fingerprint of your credential, any revocation of it, and any badge you receive are included in our daily records on Base and Polygon (see Section 2).

- Where: Privacy Policy
- Check: Open your check link: it shows the day the credential was recorded

> The daily records we write to Base and Polygon cannot be changed or removed by anyone, including GrapeVine Social: our contract has no function that can change or remove a record. If our publishing key were stolen, false new records could be added until we retire the contract; past records stay as written.

- Where: Privacy Policy
- Check: Read contracts/HVSRegistry.sol in the public repository, and the verified source of the contracts pinned in pinned/contracts.json on the chain explorers: no function changes or removes a record

> Your Check Link: A person who opens your check link sees your credential's state, when it was issued and expires, the day it was recorded, and links to that record on Base and Polygon. The page does not show your name or email address, or who is sharing the link.

- Where: Privacy Policy
- Check: Open a check link: the page shows the state, the dates and the record links, and no name or email

> Your profile: Only you can create a Share Page of your profile. It shows your avatar and display name, the Verified Human label with its day and "Check status" link if you hold a current credential, and, for subscribers, your bio, website and links and the names and descriptions of the private grapevines you own.

- Where: Privacy Policy
- Check: Create a Share Page of your own profile and open it: it shows what this sentence lists

> What is sent: The text of the Post, its photo or video or a link to it, depending on the platform, a short attribution line ("via GrapeVine Social" and, if your account holds a current Verified Human credential, "✓ Verified Human" with the day that credential was issued), and a link to a Share Page of the Post, which we create for this purpose.

- Where: Privacy Policy
- Check: Cross-post from an account with a current credential and from one without: the first footer names the day the credential was issued, the second says only "via GrapeVine Social", and each leads to the post's share page and nowhere else. On that share page, "Check status" shows the credential's state today

> Apple App Attest and DeviceCheck: Used to confirm a genuine Apple device when you post or comment and during human verification, and to flag the device, as described in Section 1.

- Where: Privacy Policy
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> The provider keeps its own record of sign-ins, with the IP address, for 90 days.

- Where: Privacy Policy
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> Blockchain networks: Our daily records of issued and revoked credentials and of badges are written to Base and Polygon, as described in Sections 2 and 3. When you open the badge check in the App, or the public check page in a browser, your device asks public Base and Polygon access points directly, and their operators can see your IP address.

- Where: Privacy Policy
- Check: Open the badge check with a network inspector: the requests go to the pinned endpoints

> Other apps and websites that check a credential use our public check page or the public blockchain records; they receive the credential's state and dates and nothing else about your account unless you give them your credential file, never your posts, comments or account data.

- Where: Privacy Policy
- Check: Open a check link: the page shows the state, the dates and the record links, and no name or email

> Your Credential File: In the App you can export your credential as a file, after Face ID or Touch ID. The file holds your credential, the value that lets it be found in our public daily records, and Apple's App Attest evidence for the device it was made on. It does not hold your name, your email address or your check link. Whoever has the file can present it and find its fingerprint in the public records, and someone who knows your account's internal ID can tell that it belongs to your account. The file leaves your phone only when you share it.

- Where: Privacy Policy
- Check: In the app: Settings &gt; Account &gt; the Verified Human label &gt; Export credential file, after Face ID or Touch ID. Read the file: no name, no email address and no check link; verifier/verify.js from the public repository answers VALID for it

> We revoke your Verified Human credential: its fingerprint joins the public revocation list in the next daily record, and your check link then answers that no current credential uses it.

- Where: Privacy Policy
- Check: Delete an account of your own that holds the label: its old check link answers "No current credential uses this link.", and after the next daily record its credential's fingerprint is in the public revocation list (api.grapevine-social.com/verify/revocations, and that day's batch file in the public repository)

> Our hosting provider's own record of sign-ins and administrative actions, which can include your account's internal ID and your IP address: 90 days.

- Where: Privacy Policy
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> Reports about your content, with the reported text: 7 days.

- Where: Privacy Policy
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> It also shows a subscriber's star and, if the author holds a current Verified Human credential when the page is made, the Verified Human label with the day that credential was issued and a "Check status" link to its public check.

- Where: Privacy Policy
- Check: Open the page's "Check status" link: the check page shows the same issue date and the credential's state today (recorded on both chains / one chain / not yet / revoked / expired). Make a share page for an account without a current credential: no label, no date and no link

> Under a Post or Comment made while its grapevine asked for Face ID or Touch ID for each post and comment, the page says so.

- Where: Privacy Policy
- Check: Share a post made in a grapevine while its switch was on: the page shows 'This post was made after our app asked for Face ID or Touch ID.' under it; one made while the switch was off shows no such sentence

> When a Share Page is removed: A Share Page is removed when the Post or Comment it shows is deleted, whether by its author, by a moderator, or with the author's account. Its link then shows a page saying the content is no longer shared. For up to 6 hours after that, a copy can still be served from our delivery network. Every Share Page is automatically deleted no later than 90 days after it is created.

- Where: Privacy Policy
- Check: Share a test post, delete the post, open the link

> Sharing is off for a private grapevine unless its owner turns it on. While it is off, no Post or Comment in it can be turned into a Share Page, and no Post in it can be cross-posted, by anyone, including the author.

- Where: Privacy Policy
- Check: Cross-post a post from a private grapevine with sharing off: nothing may be published

> Supported platforms: Bluesky, Mastodon, LinkedIn, Tumblr, Telegram, Discord, and Nostr.

- Where: Privacy Policy
- Check: Open Settings &gt; Account &gt; Connected Accounts

> Deleting a cross-posted Post: When you delete a Post that was cross-posted, or delete your account, we ask each platform to remove the corresponding publication. Removal depends on that platform accepting the request, and we cannot guarantee it. On Nostr we can only publish a deletion request. Copies made before the removal remain.

- Where: Privacy Policy
- Check: Cross-post a test post to a connected test account, delete the post, look on the platform

> Post and Comment Locations: Whenever you create a Post or Comment, we save where it was written: the coordinates, and the country, region, city, neighborhood, street and house number your phone reports for that position. Other users see only what your location setting allows. The setting changes what others see, not what is stored.

- Where: Privacy Policy
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> Error monitoring: We use an error-monitoring service to receive reports of errors on our servers and timing samples of about one request in ten. Before a report is sent we remove request contents, tokens, hashes, IP addresses and headers. A report can contain an account's internal ID.

- Where: Privacy Policy
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> Links and link previews: Before a Post, a Comment or a profile's Website is shown to others, our servers ask two safety services whether its links lead to a harmful or adult website. One receives the link, the other only the website's name; neither is told who wrote it. For a subscriber's link our servers also make the preview that the App and Share Pages show: a title, a description and our own copy of the picture. When they cannot read the page themselves, a preview service reads it for us and receives only the link. A website does not see you until you open its link.

- Where: Privacy Policy
- Check: With your phone behind a proxy, read the feed: no request goes to a linked site

> Apart from the services above, the App does not include third-party advertising or analytics software.

- Where: Privacy Policy
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> If you delete your account, we delete your content and account data from our live systems. This can't be undone. A few records stay, such as your credential's fingerprint in the public daily record; see the Privacy Policy. What stays, and for how long, is listed in Section 8 of the Privacy Policy.

- Where: User Agreement
- Check: Delete an account of your own that holds the label: its old check link answers "No current credential uses this link.", and after the next daily record its credential's fingerprint is in the public revocation list (api.grapevine-social.com/verify/revocations, and that day's batch file in the public repository); the Privacy Policy lists what remains

> Each iPhone can verify one account about every 6 months, even if the first account is deleted. While an account exists, its Apple or Google identity can't verify a different account for 180 days; deleting the account ends that wait, the phone's wait does not end.

- Where: User Agreement
- Check: Verify one account on an iPhone, then try a second account on the same iPhone: refused ('Device Recently Used'). Try to verify a second account with the same Apple or Google identity: refused

## On the pages and in the messages GrapeVine Social's servers send

> Verified Human / by GrapeVine Social on &lt;YYYY-MM-DD&gt; Check status (a link to the account's check page), under a fingerprint icon

- Where: share page (profile)
- Check: Open the page's "Check status" link: the check page shows the same issue date and the credential's state today (recorded on both chains / one chain / not yet / revoked / expired). Make a share page for an account without a current credential: no label, no date and no link

> Verified Human on &lt;YYYY-MM-DD&gt; Check status (a link to the author's check page), after a fingerprint icon

- Where: share page (post author)
- Check: Open the page's "Check status" link: the check page shows the same issue date and the credential's state today (recorded on both chains / one chain / not yet / revoked / expired). Make a share page for an account without a current credential: no label, no date and no link

> Verified Human on &lt;YYYY-MM-DD&gt; Check status (a link to the post author's check page), after a fingerprint icon; the post above a shared comment

- Where: share page (comment share, parent post author, client-rendered)
- Check: Open the page's "Check status" link: the check page shows the same issue date and the credential's state today (recorded on both chains / one chain / not yet / revoked / expired). Make a share page for an account without a current credential: no label, no date and no link

> Verified Human on &lt;YYYY-MM-DD&gt; Check status (a link to the comment author's check page), after a fingerprint icon

- Where: share page (comment author)
- Check: Open the page's "Check status" link: the check page shows the same issue date and the credential's state today (recorded on both chains / one chain / not yet / revoked / expired). Make a share page for an account without a current credential: no label, no date and no link

> This post was made after our app asked for Face ID or Touch ID.

- Where: share page: under a shared post made while its grapevine asked for Face ID or Touch ID
- Check: Share a post made in a grapevine while its switch was on: the page shows the sentence under it. Share one made while the switch was off: no sentence

> This comment was made after our app asked for Face ID or Touch ID.

- Where: share page: under a shared comment made while its grapevine asked for Face ID or Touch ID
- Check: Share a comment made in a grapevine while its switch was on: the page shows the sentence under it. Share one made while the switch was off: no sentence

> ★, a plain blue star after every nickname, the same as in the app; not a badge

- Where: share page (next to every nickname)
- Check: Open a share page for a subscribed, unverified account: a star follows the name, and no ✓ appears anywhere on the page

> og:description / twitter:description = first 200 chars of the post, or "Check out @&lt;name&gt;'s profile on GrapeVine Social"

- Where: share page (og:/twitter: meta)
- Check: Fetch a share URL and read the meta tags

> ✓ Verified Human on &lt;YYYY-MM-DD&gt; · via GrapeVine Social

- Where: cross-post footer: the words, for all seven networks
- Check: Cross-post from an account with a current credential and from one without: the first footer names the day the credential was issued, the second says only "via GrapeVine Social", and each leads to the post's share page and nowhere else. On that share page, "Check status" shows the credential's state today

> ✓ Verified Human on &lt;YYYY-MM-DD&gt; · via GrapeVine Social ('GrapeVine Social' is the link to the post's share page)

- Where: cross-post footer (bluesky)
- Check: Cross-post from an account with a current credential and from one without: the first footer names the day the credential was issued, the second says only "via GrapeVine Social", and each leads to the post's share page and nowhere else. On that share page, "Check status" shows the credential's state today

> ✓ Verified Human on &lt;YYYY-MM-DD&gt; · via \[GrapeVine Social\](&lt;the post's share link&gt;)

- Where: cross-post footer (discord)
- Check: Cross-post from an account with a current credential and from one without: the first footer names the day the credential was issued, the second says only "via GrapeVine Social", and each leads to the post's share page and nowhere else. On that share page, "Check status" shows the credential's state today

> ✓ Verified Human on &lt;YYYY-MM-DD&gt; · via GrapeVine Social, then the post's share link on its own line

- Where: cross-post footer (linkedin)
- Check: Cross-post from an account with a current credential and from one without: the first footer names the day the credential was issued, the second says only "via GrapeVine Social", and each leads to the post's share page and nowhere else. On that share page, "Check status" shows the credential's state today

> ✓ Verified Human on &lt;YYYY-MM-DD&gt; · via GrapeVine Social, then the post's share link on its own line

- Where: cross-post footer (mastodon)
- Check: Cross-post from an account with a current credential and from one without: the first footer names the day the credential was issued, the second says only "via GrapeVine Social", and each leads to the post's share page and nowhere else. On that share page, "Check status" shows the credential's state today

> ✓ Verified Human on &lt;YYYY-MM-DD&gt; · via GrapeVine Social, then the post's share link on its own line

- Where: cross-post footer (nostr)
- Check: Cross-post from an account with a current credential and from one without: the first footer names the day the credential was issued, the second says only "via GrapeVine Social", and each leads to the post's share page and nowhere else. On that share page, "Check status" shows the credential's state today

> ✓ Verified Human on &lt;YYYY-MM-DD&gt; · via &lt;a href="&lt;the post's share link&gt;"&gt;GrapeVine Social&lt;/a&gt;

- Where: cross-post footer (telegram)
- Check: Cross-post from an account with a current credential and from one without: the first footer names the day the credential was issued, the second says only "via GrapeVine Social", and each leads to the post's share page and nowhere else. On that share page, "Check status" shows the credential's state today

> ✓ Verified Human on &lt;YYYY-MM-DD&gt; · via GrapeVine Social ('GrapeVine Social' is the link to the post's share page)

- Where: cross-post footer (tumblr)
- Check: Cross-post from an account with a current credential and from one without: the first footer names the day the credential was issued, the second says only "via GrapeVine Social", and each leads to the post's share page and nowhere else. On that share page, "Check status" shows the credential's state today

> Missing credential ID. Use the link shown on the share page or cross-post (…/verify/&lt;publicId&gt;).

- Where: /verify JSON and page (400)
- Check: curl api.grapevine-social.com/verify answers this message with status 400

> That is not a GrapeVine Social credential ID.

- Where: /verify JSON and page (400)
- Check: curl /verify/&lt;garbage&gt; returns this message

> Revoked on &lt;YYYY-MM-DD&gt;. The revocation is in the daily record of &lt;YYYY-MM-DD&gt;. (and, per chain, as the page reads it: "&lt;chain&gt;: REVOKED in the record of &lt;date&gt;.")

- Where: /verify page and JSON (state revoked)
- Check: Open the link of a revoked credential: the page leads with "Revoked on &lt;date&gt;." and each chain line says REVOKED once the revocation is in a daily record

> Expired on &lt;YYYY-MM-DD&gt;.

- Where: /verify page and JSON (state expired)
- Check: Open the check link of a credential past its expiry date: the page says "Expired on &lt;date&gt;."; verifier/verify.js from the public repository answers INVALID for an expired credential (the guide's example 'expired')

> State unavailable right now. Try again later.

- Where: /verify page and JSON (503)
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> Recorded on &lt;chain&gt; and &lt;chain&gt; on &lt;YYYY-MM-DD&gt;. \| Recorded on &lt;chain&gt; only. \| Not recorded on either chain. \| Not yet recorded. \| Revoked on &lt;date&gt;. \| Expired on &lt;date&gt;. \| Can't check right now.

- Where: /verify page (the lead line)
- Check: Open a link; compare the lead line with verifyCredential(day, entry, proof) asked of each pinned contract on a block explorer

> The signed sentence: GrapeVine Social issued this credential on &lt;date&gt; after Apple's App Attest service vouched that the request came from our app on a genuine Apple device, our app asked for Face ID or Touch ID on that device, and the account was linked to an Apple or Google identity. With the four signed checks.

- Where: the credential, in the file the app exports
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one

> checks: \['app-attest-passed', 'app-asked-face-id-or-touch-id', 'apple-or-google-identity-linked', 'device-flag-clear'\] (signed)

- Where: the credential, in the file the app exports
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one, then read the checks list

> subject: SHA-256("gvs-subject-v1" \|\| salt \|\| account id); the salt is in the credential file the holder exports, and GrapeVine Social keeps it too

- Where: the credential, in the file the app exports
- Check: Export your credential file and read it: the subject is a hash, and it is not your public ID

> expires = issue + 1 year, inside the signature

- Where: the credential, in the file the app exports
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one

> Link your Apple or Google account to verify. While a verified account exists, its Apple or Google account can't verify a different GrapeVine Social account for 180 days.

- Where: verification refusal message
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> This Apple or Google account was recently used to verify another account. You can verify this account in &lt;N&gt; day(s).

- Where: verification refusal message
- Check: Verify a second account with the same Apple or Google identity within the wait: refused, and the screen shows this message with the days that remain

> This device was recently used to verify another account. You can verify this account in &lt;N&gt; day(s).

- Where: verification refusal message
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

> This page does not show who is sharing this link.

- Where: verification page
- Check: Open any verification link: the page shows the state and dates and this sentence, and nothing that names an account

> No current credential uses this link.

- Where: verification page: deleted, reset or unknown link
- Check: Open a reset link and a made-up link: the two answers are identical, byte for byte in the JSON form

> None recorded yet: neither chain holds this badge type.

- Where: /verify/badges page: a badge type neither chain holds
- Check: Open api.grapevine-social.com/verify/badges before the first badge of a type is recorded: the type shows its name, its image and this sentence, never a number; badgeType(nameHash) read on each chain's explorer says it does not exist

> Posting and commenting here currently require Face ID or Touch ID for each post and comment. Please send it again.

- Where: refusal shown by the post composer and the comment sheets (code FACE\_ID\_REQUIRED)
- Check: This cannot be checked from outside. It rests on GrapeVine Social's own code, which is not public.

## In this repository

> Checking a GrapeVine Social credential yourself

- Where: public guide
- Check: Open guide/GUIDE.md in the public repository

> This guide shows how anyone can check one without a GrapeVine Social account and without asking GrapeVine Social's servers anything. The only questions asked are reads of two public blockchains, through public endpoints run by different operators.

- Where: public guide
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one

> SIGNATURE. ECDSA P-256 over SHA-256 of "gvs-credential-signature-v1" \|\| 0x00 \|\| canonical JSON of the credential without its proof (RFC 8785).

- Where: public guide
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one

> KEY. The credential names the signing key pinned for that environment in pinned/keys.json, and the public key used (keys/&lt;env&gt;.pem, or --key) is that key: its SHA-256 fingerprint is the pinned one.

- Where: public guide
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one

> CHAINS. On each of the two chains, through the pinned contract only (pinned/contracts.json): the record of that day holds the batch file's hash and names the credential's signing key, or a key published after it, and the contract itself says the entry is part of the record.

- Where: public guide
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one

> It says nothing else about the person: no name, no account id, no public ID. The \`subject\` field is a salted hash; without the salt, which only the holder has (it is in the credential file the holder exports), it names nobody.

- Where: public guide
- Check: Open a credential file and read it: no name, no account id, no public ID. Run verifier/verify.js from the public repository on it: a credential with any other field is refused at FORMAT

> "gvs-credential-signature-v1" \|\| 0x00 \|\| canonical JSON of the credential without its proof (RFC 8785). The prefix means the key signs nothing else that could be passed off as a credential.

- Where: public guide
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one

> EXPIRY. Not expired, and not issued after the time checked. REVOKED. The revocation lists come from the published batch files.

- Where: public guide
- Check: Run the guide's examples 'revoked' and 'expired' from the public repository: each ends INVALID with exit 1

> CORRECTIONS. Records are never changed. A later record can carry a note that it corrects an earlier day; every such note about the credential's day is shown, with its date.

- Where: public guide
- Check: Read the verified source of the contracts pinned in pinned/contracts.json; run the guide's first example from the public repository: it shows the correction note about 2035-01-01

> The \`subject\` field is a salted hash; without the salt, which only the holder has (it is in the credential file the holder exports), it names nobody.

- Where: public guide
- Check: Run the guide's example 'no-salt' from the public repository: INCOMPLETE, exit 2

> app-attest-passed: Apple's App Attest service vouched that the request came from the GrapeVine Social app on a genuine Apple device

- Where: public guide
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one, then read the checks list

> app-asked-face-id-or-touch-id: the app asked for Face ID or Touch ID on that device

- Where: public guide
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one, then read the checks list

> device-flag-clear: the device was not flagged. apple-or-google-identity-linked: the account was linked to an Apple or Google identity.

- Where: public guide
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one, then read the checks list

> It does not show that a person holds only one account: someone with two Apple devices and two Apple or Google identities can verify two accounts.

- Where: public guide
- Check: With two Apple devices and two Apple or Google identities, verify two accounts: both are accepted

> Face ID or Touch ID runs on the device. No face or fingerprint data is captured, sent or stored by GrapeVine Social.

- Where: public guide
- Check: Proxy your own phone's traffic during verification and read the request that completes it: a proof, a device token and an enrolment hash; no image

> Not ban-evasion resistance. A new device with a different Apple or Google identity produces a new, independently valid credential.

- Where: public guide
- Check: With a second Apple device and a second Apple or Google identity, verify a second account: it is accepted, and verifier/verify.js from the public repository answers VALID for its credential

> It does not check who the person is: no name, document or government ID is checked.

- Where: public guide
- Check: Verify an account: nothing asks for a name, a document or a government ID. Export the credential file and read it: it holds none

> If you need one account per person (voting, airdrops, sanctions screening, ban enforcement), this credential alone is not enough.

- Where: public guide
- Check: Follows from the two sentences on accounts before it in the guide: two devices with two identities give two valid credentials

> What it trusts: the files in pinned/: which contracts, which endpoints, which key fingerprint

- Where: public guide
- Check: Compare pinned/keys.json of the public repository with the key the records on Base and Polygon name: verifier/verify.js does both

> SIGNATURE ok

- Where: public verifier output
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one

> &lt;chain&gt; CANNOT CHECK: &lt;date&gt; is not recorded on this chain yet

- Where: public verifier output
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one

> &lt;chain&gt; NOT in the record of &lt;date&gt;

- Where: public verifier output
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one

> VALID: recorded on &lt;date&gt; on &lt;chain&gt; and &lt;chain&gt;, not revoked

- Where: public verifier output
- Check: Run verifier/verify.js from the public repository on the credential, as guide/GUIDE.md shows; it must answer VALID: the key is the one pinned in pinned/keys.json, and the record of the credential's day on Base and on Polygon names that key or a later one

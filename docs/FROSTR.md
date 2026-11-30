# FROSTR in Glowstr

Glowstr connects to an external FROSTR / Igloo NIP-46 signer. The signer performs
threshold signing; Glowstr does not split or reconstruct your account key and
never imports a FROSTR share or group package. This is a remote signer integration,
not an in-app Shamir backup generator.

## Set up and connect

1. Set up a FROSTR group outside Glowstr, for example 2 of 3. Keep shares on
   separate signer devices, with an offline backup and a copy of the group package.
   Do not put enough shares to meet the threshold on the client device.
2. If using [Igloo Server](https://github.com/FROSTR-ORG/igloo-server), set it up
   with one share, enable NIP-46, and bring another group signer online. Use an Igloo
   release with NIP-46 `connect`, `get_public_key`, `sign_event`, and NIP-44 support.
3. In Glowstr, open **Keys / Signer → Frost Fed Bunker / FROSTR** and enter the
   group's account npub. With Frost Fed Bunker, paste its `bunker://` link and
   press **Connect FROSTR**. With Igloo Server, leave the link blank and press the same button. Copy
   Glowstr's `nostrconnect://` link (relay `wss://relay.primal.net`) into
   Igloo's NIP-46 **Connect** box, or scan its QR. The signer's transport key can
   differ from the account npub.
4. Igloo acknowledges with Glowstr's one-time secret. Glowstr then checks the returned
   account against your npub. Igloo auto-approves `get_public_key` and NIP-44 from the
   link's permissions; each `sign_event` waits for approval in Igloo.
   Approve individual requests or narrowly scoped permissions in your signers.
5. Use gift-wrapped NIP-17 messages. The FROSTR mode does not use legacy NIP-04.

The initial permissions cover profile updates, notes, contacts, deletion, reposts,
reactions, NIP-17 seals, mute/relay/inbox lists, and relay authentication. Additional
features may require a separate signer approval. No wildcard `sign_event`
permission is requested.

## Signer, activity and DM relays

The NIP-46 relay carries requests to the signer and its responses. It does not
control where Glowstr receives mentions, replies, reactions, reposts or zaps.
To subscribe to those events on another relay, add it under **Relays** and
choose it in **Activity notification relay**. **Automatic** uses the two
fastest connected relays. A fixed selection does not fall back if it goes
offline. The setting changes the activity subscription, not the feed, and
does not enable Android push when the app is stopped.

Gift-wrapped DMs use the recipient's published NIP-17 inbox relay list (kind
10050), not the activity or NIP-46 relay.

## Sessions and logout

Signing and encryption follow the selected signer. If FROSTR loses its connection
or quorum, requests fail; they never use a previously imported nsec. Returned events
must match the requested body and account and pass NIP-01/BIP-340 verification.

Android's **Stay logged in** option encrypts only the disposable NIP-46 client key
and connection metadata with an Android Keystore key. The record is bound to the
account and signer method. Browser clients keep transport material in session
storage and reconnect after their browser session ends. Connection secrets are
removed after the handshake; account keys and shares are never stored by this mode.

Swiping Glowstr away does not disconnect the account. If the Bunker is offline,
Glowstr still opens the remembered account and uses the same pairing when it can
reach the signer again. If Android cannot read the pairing, switching back to
Glowstr after unlocking retries the read without deleting the pairing. If saving
fails, **Keys / Signer** shows a warning; the current connection remains usable.

Switching signing accounts in Frost Fed Bunker stops the bunker and invalidates
the old pairing. Turn the bunker back on under the selected account and copy its
new link. In Glowstr, choose **Keys / Signer → Disconnect**, then enter the
selected account's npub and the new link under **Frost Fed Bunker / FROSTR**.
A timeout alone does not remove your saved pairing.

If the saved signer relay cannot connect, Glowstr can try another relay listed
by the signer. Once Glowstr sends a request, it does not retry it on another
relay: the signer might already be waiting for your approval.

Logout immediately deletes local session records, cancels pending operations, and
attempts NIP-46 `logout`. If the signer is offline or does not support revocation,
Glowstr reports that you should revoke its connection in Igloo. Deleting the local
client key cannot guarantee deletion of a copy stolen before logout.

## Custody and testing limits

Threshold custody does not make a compromised client trustworthy. An automatically
approving quorum can still authorize a malicious request. Review requests on the
signers and keep devices and shares independent. An old full nsec continues to
control the same identity; splitting that key does not revoke old copies.

The automated client tests use disposable keys and an in-memory NIP-46 signer with
real Schnorr signatures and NIP-44 messages. They cover forged responses, request
binding, denied operations, disconnects, timeouts, account changes, logout, native
session restoration, and account mismatches. Before a production release, also
exercise the complete Igloo/Glowstr flow on separate devices: posting, relay auth,
NIP-17 send/receive, quorum loss, restart, and signer-side revocation. These tests
are not a third-party cryptographic audit of FROSTR or Glowstr.


## Optional Bifrost interoperability check

`tests/frostr-interop.ts` verifies that Glowstr accepts a real Bifrost 2-of-3
signature with only two nodes online and that one remaining node cannot sign.
It uses a disposable group and a loopback relay. This check passed against Bifrost
commit `5c8348e5d597df459ce0b6960293289a2aabdc60` (package version 2.0.2).
It also closes the underlying transports explicitly to work around that checkout's
SDK cleanup API mismatch; it does not change threshold signing code.

Clone that Bifrost revision into a separate directory and run `npm ci --ignore-scripts`.
From that checkout, run the following with absolute paths to Glowstr:

```sh
TSX_TSCONFIG_PATH=test/tsconfig.json node --import tsx \
  /path/to/Glowstar/tests/frostr-interop.ts \
  /path/to/Glowstar/glowstr-v5.3-bluetooth-direct.html
```

This checks BIP-340 signature interoperability; it does not replace the separate
Igloo NIP-46 and Android device acceptance checks above. Igloo Server currently
pins the Bifrost 1.x API family; do not substitute Bifrost 2.x into its deployment
without following upstream compatibility guidance.

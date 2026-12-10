# Berlin event identity migration

The numeric source ID is unstable and is never a public identity. Existing legacy Berlin links are deliberately rejected in both languages: earlier snapshots outside the two audited versions may also have reused IDs. Do not infer a redirect from the latest source ID.

The local 128-bit fingerprint identifies exact normalized date/time/title/postal code/venue/route. Persistent `data/berlin-identities.json` retains historical aliases and never allocates a previously reserved ID to an unrelated fingerprint. A unique same-date/title match can retain its ID if exactly one field changes and an independently matching venue or route exists. Ambiguous changes are not merged. Entirely changed records cannot reliably be identified without a persistent official identifier. Missing records are not cancellations. Identical source records are indistinguishable and deduplicated.

Historical comparison: fbbcbad093deaeb3519147b5d1af28f0afac1459 to 37df879df636bdda088c8e72f4716ac04d9b3cce. Berlin: 1097 to 1161; 1092 exact fingerprints plus one conservative time edit; 68 additions, four disappearances. Legacy Berlin change-log entries are excluded because they may identify the wrong event. The historical time edit is restored. Reviewed stream, recording, press and contact data must never be reassigned from a legacy ID without individual evidence. The checked-in stream queue's legacy candidate was removed; discovery may recompute it. Other sources and the Berlin civil-date fix are retained.

Tests: `node scripts/test-berlin-identity.mjs --historical` (full Git history); `node scripts/test-berlin-feed.mjs`; `node scripts/test-frontend.mjs`.

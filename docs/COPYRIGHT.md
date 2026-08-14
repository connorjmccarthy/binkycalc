# Copyright position on the Standards

The brief was explicit: *"do not simply scrape or reproduce AS/NZS 3000:2018
without checking licensing/copyright requirements."* This document records what
was done and what is left to decide.

## The position taken

AS/NZS Standards are copyright Standards Australia and Standards New Zealand.
Reproducing their text without a licence is infringement.

**This app reproduces no text from any Standard.** The offline reference in
`src/engine/reference/asnzs3000.ts` contains, for each entry:

- **the clause or table number** — a factual reference, not protected expression
- **a short factual title**
- **a plain-English summary written independently for this app** — original
  explanatory prose, deliberately paraphrased, describing what the clause is
  *about* so an electrician knows where to look
- **search keywords** — the terms an electrician would actually type
- **cross-references** to related clauses

The summaries are navigation aids. They tell you *where to look*, not what the
Standard says verbatim. A user still needs their own licensed copy to read the
actual requirement, and every reference screen says so.

There is a `licensedText` field on each entry, deliberately left `undefined`. A
test asserts it is empty everywhere:

```
it('ships no reproduced Standard text', () => {
  for (const e of REFERENCE_ENTRIES) expect(e.licensedText).toBeUndefined();
});
```

That test is the guard. If someone later pastes clause text into the index, the
suite fails.

## Numeric values

Some entries carry a `numericValues` array — figures like "30 mA", "5%",
"500 V DC", "1 MΩ". These are widely published outside the Standards themselves,
in regulator guidance, training material, manufacturer literature and trade
press.

Each is flagged `verify: true`, and the UI renders a "verify" marker next to it,
because *widely published* is not the same as *correct for your situation*.

Short factual figures are generally not protectable as expression, but the
safest position is that they are prompts to check, not authority — which is how
the app presents them.

## What is still to decide

### 1. A licensing arrangement for full text

If the app is to show actual clause text, Standards Australia (or a reseller
such as SAI Global / Intertek) must license it. The data model already supports
this: populate `licensedText` from a purchased feed and the reference screens
will render it with no other code change. The `licensedText` guard test would
need to be replaced with a check that a licence is recorded.

### 2. "Open your own copy"

The brief suggests a "link/open option to the user's legally obtained copy of
the Standard". This is not yet implemented. Options:

- deep-link to a subscription reader app if one exposes a URL scheme
- let the user attach their own PDF and open it at a bookmark
- link out to the Standards Australia store page for the clause

The third is trivially safe. The second needs care — do not upload the user's
PDF anywhere.

### 3. The name and positioning

The app must not be marketed as a replacement for the Standards (brief §14).
Every calculation result already carries:

> This calculation is a design aid only. Verify the final installation against
> the current applicable Australian Standards, manufacturer requirements and
> regulatory requirements.

Keep that in store listings and marketing copy too, not just in the app.

### 4. Legal review

None of the above is legal advice. Before publishing, have the position reviewed
by someone qualified, particularly the summary-writing approach in the reference
index.

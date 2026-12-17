# iban-mod97-bulk-validator

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/fsrx123/iban-mod97-bulk-validator/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/fsrx123/iban-mod97-bulk-validator/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Fastest bulk IBAN checksum validator in Node: one pass over the raw
input bytes, no per-line strings, no regular expressions.

For each line it strips spaces, upper-cases, and answers
`<CC> VALID` or `<CC> INVALID` (`XX INVALID` when the first two
non-space characters are not both ASCII letters). An IBAN is valid
when it is 15–34 characters, matches `[A-Z]{2}[0-9]{2}[A-Z0-9]+`,
and the ISO 13616 mod-97 check (first four characters moved to the
end, letters expanded to 10–35) is congruent to 1.

Speed comes from:

- scanning the input `Buffer` byte by byte, skipping spaces and
  folding case on the fly;
- abandoning a line as soon as its answer is decided (fewer than two
  leading ASCII letters, a letter among the check digits,
  punctuation or a non-ASCII byte, or a 35th character) and jumping
  straight to its line feed;
- accumulating the mod-97 remainder over the body only, reducing it
  just often enough to stay in fast 32-bit integer arithmetic, and
  folding the rotated first four characters in at the end as one
  precomputed suffix;
- writing answers byte by byte into a single preallocated output
  buffer (sized to the bulk case, doubling only if a test full of
  empty lines ever needs more).

## Run

Graded mode reads the single file in `/input/<id>.in` and writes
`/output/<id>.out`:

```sh
node main.ts
```

Sample mode (no `/input`) reads stdin and writes stdout:

```sh
printf 'GB82 WEST 1234 5698 7654 32\nDE89 3704 0044 0532 0130 01\n12345\n' | node main.ts
# GB VALID
# DE INVALID
# XX INVALID
```

Plain JavaScript in `main.ts`, Node.js 22 standard library only.

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

// Fastest bulk IBAN validator: one pass over the raw input bytes.
// - Spaces are skipped and a-z is upper-cased on the fly; no string is
//   ever built for a line and no regular expression is used.
// - A line whose fate is already decided (fewer than two leading ASCII
//   letters, a letter among the check digits, punctuation / a non-ASCII
//   byte, or a 35th character) is skipped straight to its LF.
// - The mod-97 remainder is accumulated over the body (characters from
//   the fifth on) and only reduced when it grows large; the first four
//   characters, which ISO 13616 moves to the end, are folded in at the
//   end of the line as one precomputed suffix.
// - Answers are written byte by byte into one preallocated buffer.

let buf;
let outPath = null;
try {
  const name = readdirSync('/input')[0];
  buf = readFileSync('/input/' + name);
  outPath = '/output/' + name.replace(/\.in$/, '.out');
} catch {
  buf = readFileSync(0); // sample mode: read stdin, write stdout
}

const n = buf.length;
// Answers run to about a third of the input size on bulk tests, so
// start with half the input size and grow (doubling) only if a test
// full of empty or very short lines ever needs more. Allocating the
// theoretical worst case (11 bytes per input byte) costs far more
// time in the allocator than the scan itself.
let cap = (n >> 1) + 64;
let out = Buffer.allocUnsafe(cap);
let o = 0;
let i = 0;

while (i < n) {
  let c0 = 88; // 'X'
  let c1 = 88;
  let valid = 0;

  // First non-space character.
  let b = buf[i++];
  while (b === 32 && i < n) b = buf[i++];
  // b is now a non-space byte, or the last byte of the file.
  if (b !== 10 && !(b === 32)) {
    // Anything that is not an ASCII letter (digit, punctuation, a
    // byte of a non-ASCII letter) means XX INVALID. (b | 32) folds
    // A-Z onto a-z, so one unsigned range check covers both cases,
    // and b & ~32 is the upper-case letter.
    if ((((b | 32) - 97) >>> 0) < 26) {
      c0 = b & ~32;
      // Second non-space character.
      let done = 0;
      if (i >= n) done = 1;
      else {
        b = buf[i++];
        while (b === 32 && i < n) b = buf[i++];
        if (b === 10 || b === 32) done = 1;
      }
      if (!done) {
        if ((((b | 32) - 97) >>> 0) < 26) {
          c1 = b & ~32;
          // Check digits: third and fourth non-space characters.
          let d2 = -1;
          let d3 = -1;
          let bad = 0;
          for (let k = 0; k < 2; k++) {
            if (i >= n) { bad = 1; break; }
            b = buf[i++];
            while (b === 32 && i < n) b = buf[i++];
            if (b < 48 || b > 57) { bad = 1; break; }
            if (k === 0) d2 = b - 48; else d3 = b - 48;
          }
          if (!bad) {
            // Body: fifth character on. Length so far is 4. Digits
            // are tested first (they are most of the bytes), with a
            // single unsigned range check each for digits and for
            // letters of either case. The remainder is reduced only
            // past 20,000,000: the next step multiplies by at most
            // 100, so it stays inside signed 32-bit range and the
            // arithmetic never leaves V8's fast integer path.
            let len = 4;
            let rem = 0;
            while (i < n) {
              b = buf[i++];
              const d = b - 48;
              if ((d >>> 0) < 10) {
                len++;
                if (len > 34) { bad = 1; break; }
                rem = rem * 10 + d;
                if (rem > 20000000) rem %= 97;
                continue;
              }
              if (b === 32) continue;
              if (b === 10) break;
              const u = (b | 32) - 97; // a-z and A-Z both map to 0..25
              if ((u >>> 0) < 26) {
                len++;
                if (len > 34) { bad = 1; break; }
                rem = rem * 100 + u + 10; // letter value 10..35
                if (rem > 20000000) rem %= 97;
                continue;
              }
              bad = 1; // punctuation or a non-ASCII byte
              break;
            }
            if (!bad && len >= 15) {
              // Fold in the rotated first four characters:
              // CCdd expands to six digits, value v0 v1 d2 d3 where
              // v = letter value 10..35.
              const suffix = (c0 - 55) * 10000 + (c1 - 55) * 100 + d2 * 10 + d3;
              if (((rem % 97) * 1000000 + suffix) % 97 === 1) valid = 1;
            }
            if (bad) {
              // Skip the rest of this line.
              const j = buf.indexOf(10, i);
              i = j < 0 ? n : j + 1;
            }
          } else if (b !== 10) {
            const j = buf.indexOf(10, i);
            i = j < 0 ? n : j + 1;
          }
        } else {
          // Second character is not an ASCII letter: XX INVALID.
          c0 = 88;
          const j = buf.indexOf(10, i);
          i = j < 0 ? n : j + 1;
        }
      } else {
        // Fewer than two leading letters.
        c0 = 88;
      }
    } else {
      // First character is not an ASCII letter: XX INVALID.
      const j = buf.indexOf(10, i);
      i = j < 0 ? n : j + 1;
    }
  }
  // Empty line / spaces only falls through as XX INVALID.

  if (o + 11 > cap) {
    const bigger = Buffer.allocUnsafe(cap * 2 + 64);
    out.copy(bigger, 0, 0, o);
    out = bigger;
    cap = bigger.length;
  }
  out[o] = c0;
  out[o + 1] = c1;
  out[o + 2] = 32;
  if (valid) {
    out[o + 3] = 86; // V
    out[o + 4] = 65; // A
    out[o + 5] = 76; // L
    out[o + 6] = 73; // I
    out[o + 7] = 68; // D
    out[o + 8] = 10;
    o += 9;
  } else {
    out[o + 3] = 73; // I
    out[o + 4] = 78; // N
    out[o + 5] = 86; // V
    out[o + 6] = 65; // A
    out[o + 7] = 76; // L
    out[o + 8] = 73; // I
    out[o + 9] = 68; // D
    out[o + 10] = 10;
    o += 11;
  }
}

if (outPath) writeFileSync(outPath, out.subarray(0, o));
else process.stdout.write(out.subarray(0, o));

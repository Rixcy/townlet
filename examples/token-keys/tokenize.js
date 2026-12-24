import { encode } from 'gpt-tokenizer/encoding/o200k_base';
import ranks from 'gpt-tokenizer/bpeRanks/o200k_base';

const utf8 = new TextEncoder();
const hex = (bytes) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(' ').toUpperCase();

// A token can end halfway through a character. Show those bytes rather than a
// replacement glyph, and let either island select the whole character in the chat.
export function tokenize(text) {
  const spans = [];
  let offset = 0;
  for (const char of text) {
    const end = offset + char.length;
    spans.push(...Array(utf8.encode(char).length).fill({ start: offset, end }));
    offset = end;
  }

  let byte = 0;
  return encode(text, { disallowedSpecial: new Set() }).map((id) => {
    const piece = ranks[id];
    const literal = typeof piece === 'string';
    const bytes = literal ? utf8.encode(piece) : piece;
    const start = spans[byte].start;
    byte += bytes.length;
    const visible = literal && piece.replaceAll(' ', '·').replaceAll('\n', '↵').replaceAll('\t', '⇥');
    const label = visible && /[\p{L}\p{N}\p{P}\p{S}]/u.test(visible) ? visible : hex(bytes);
    return { id, label, start, end: spans[byte - 1].end };
  });
}

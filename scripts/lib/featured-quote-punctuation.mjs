import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Reviewed display edits only. The original assessment and evidence stay intact.
export const quoteEdits = JSON.parse(readFileSync(new URL('./featured-quote-punctuation.json', import.meta.url), 'utf8'));
const words = text => text.toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu);

export function readerQuotes({id, quotes}) {
  const edits = quoteEdits[id];
  if (!edits) return quotes;
  const result = {...quotes};
  for (const [side, [before, after]] of Object.entries(edits)) {
    assert(['pro', 'con'].includes(side));
    assert.equal(quotes[side].text, before, id + ': review stale quote edit for ' + side);
    assert.deepEqual(words(after), words(before), id + ': quotation wording changed');
    result[side] = {...quotes[side], text: after};
  }
  return result;
}

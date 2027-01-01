import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Reviewed display edits only. The original assessment and evidence stay intact.
export const quoteEdits = JSON.parse(readFileSync(new URL('./featured-quote-punctuation.json', import.meta.url), 'utf8'));
export const quoteExcerpts = JSON.parse(readFileSync(new URL('./featured-quote-excerpts.json', import.meta.url), 'utf8'));
const words = text => text.toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu);

export function readerQuotes({id, quotes, sides}) {
  const edits = quoteEdits[id];
  const selections = quoteExcerpts[id];
  if (!edits && !selections) return quotes;
  const result = {...quotes};
  for (const [side, [before, after]] of Object.entries(edits ?? {})) {
    assert(['pro', 'con'].includes(side));
    assert.equal(quotes[side].text, before, id + ': review stale quote edit for ' + side);
    assert.deepEqual(words(after), words(before), id + ': quotation wording changed');
    result[side] = {...quotes[side], text: after};
  }
  // New excerpts have their own transcript evidence. Check the earlier display
  // text as well, so a later source correction cannot be silently overwritten.
  for (const [side, entry] of Object.entries(selections ?? {})) {
    const {before, speaker, text, excerpt, context} = entry;
    assert(['pro', 'con'].includes(side));
    assert.equal(sides[side].speaker, speaker, id + ': speaker mismatch');
    assert.equal(result[side].text, before, id + ': stale excerpt selection');
    assert.deepEqual(words(text), words(excerpt), id + ': changed transcript wording');
    assert(text.split(/\s+/u).length <= 18 && /[.!?][”’]?$/u.test(text) && !/…|\.\.\./u.test(text));
    result[side] = {...result[side], text, context: context ?? result[side].context};
  }
  return result;
}

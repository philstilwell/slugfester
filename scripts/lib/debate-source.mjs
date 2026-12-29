import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

// Keep the historical videoId field for portable ledger and cache paths.
// A podcast key can never be confused with an eleven-character YouTube ID.
export function premierEpisode(input) {
  if (!URL.canParse(input)) return null;
  const u = new URL(input);
  if (!['www.premier.plus','premier.plus'].includes(u.hostname)) return null;
  assert(u.protocol === 'https:' && !u.port && !u.username && !u.password &&
    /^\/[a-z0-9]+(?:-[a-z0-9]+)*\/podcasts\/episodes\/[a-z0-9]+(?:-[a-z0-9]+)*\/?$/.test(u.pathname),
    'Expected a secure Premier Plus episode link');
  const canonicalUrl = 'https://www.premier.plus' + u.pathname.replace(/\/$/, '');
  const videoId = 'premier-' + createHash('sha256').update('premier:' + canonicalUrl).digest('hex').slice(0,24);
  return {sourceType:'premier', canonicalUrl, videoId};
}

export function sourceId(d) {
  if (!Object.hasOwn(d,'podcast')) return new URL(d.youtubeUrl).searchParams.get('v');
  assert(!Object.hasOwn(d,'youtubeUrl') && !Object.hasOwn(d,'transcriptSourceUrl'), 'Ambiguous podcast source');
  const p = d.podcast;
  const episode = premierEpisode(p.episodeUrl);
  assert(episode && episode.canonicalUrl === p.episodeUrl, 'Expected canonical Premier episode URL');
  const audio = new URL(p.audioUrl);
  assert(audio.origin === 'https://pcr-od.streamguys1.com' && !audio.username && !audio.password &&
    !audio.hash && /^\/[\w-]+\/[\w.%-]+\.mp3$/i.test(audio.pathname) && audio.href === p.audioUrl,
    'Expected original Premier audio enclosure');
  return episode.videoId;
}

export function sourceFields(identity) {
  if (!identity.podcast) return {youtubeUrl:identity.canonicalUrl};
  assert.equal(identity.podcast.episodeUrl,identity.canonicalUrl);
  const fields = {podcast:identity.podcast};
  assert.equal(sourceId(fields),identity.videoId);
  return fields;
}

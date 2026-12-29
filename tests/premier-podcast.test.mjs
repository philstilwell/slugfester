import {test} from 'node:test';
import assert from 'node:assert/strict';
import {intake} from '../scripts/lib/standalone-release.mjs';
import {sourceId, premierEpisode, sourceFields} from '../scripts/lib/debate-source.mjs';
import {publishedDebates} from '../src/data/debates.js';

const url='https://www.premier.plus/unbelievable/podcasts/episodes/an-example';
const podcast={episodeUrl:url,audioUrl:'https://pcr-od.streamguys1.com/the-unbelievable/123-An_example.mp3?awEpisodeId=123'};
const candidate={number:'999',id:'example',podcast};
const id=sourceId(candidate);
test('Premier identity is independent of sharing parameters and separate from YouTube',()=>{
  const got=intake(url.replace('www.','')+'/?utm_source=email#t=90',[],{debates:[]});
  assert.equal(got.status,'new-source-review-needed');
  assert.equal(got.canonicalUrl,url);
  assert.equal(got.videoId,id);
  assert.match(id,/^premier-[a-f0-9]{24}$/);
  assert.notEqual(id,premierEpisode(url+'-two').videoId);
  assert.deepEqual(sourceFields({...got,podcast}),{podcast});
  assert.throws(()=>sourceFields({...got,podcast:{...podcast,episodeUrl:url+'-two'}}));
  assert.throws(()=>sourceId({...candidate,youtubeUrl:'https://www.youtube.com/watch?v=aaaaaaaaaaa'}));
});
test('published episodes remain read-only and incomplete runs resume',()=>{
  const record={videoId:id,debateNumber:'999',root:'test',status:'in-progress'};
  const check=(rows,entry)=>intake(url,rows,{debates:[entry]}).status;
  assert.equal(check([],record),'resume-existing-run');
  assert.equal(check([candidate],record),'resume-existing-run');
  const frozen={...record,status:'published-and-frozen'};
  assert.equal(check([candidate],frozen),'published-no-op');
  assert.equal(check([],frozen),'registry-catalogue-conflict');
});
test('reject untrusted origins and non-episode links',()=>{
  for(const bad of [url.replace('https:','http:'),url.replace('www.','bad@www.'),url.replace('.plus/','.plus.bad/'),url.replace('/episodes/','/'),url+'/more',url+'%2Fmore']){
    assert.throws(()=>intake(bad,[],{debates:[]}));
  }
  for(const bad of ['http://pcr-od.streamguys1.com/a/b.mp3','https://example.org/a/b.mp3',podcast.audioUrl+'#t=50',url]) {
    assert.throws(()=>sourceId({podcast:{...podcast,audioUrl:bad}}));
  }
});
test('all existing source links still resolve to their own catalogue entry',()=>{
  for(const row of publishedDebates) {
    const result=intake(row.podcast?.episodeUrl ?? row.youtubeUrl,[row],{debates:[]});
    assert.equal(result.status,'published-no-op');
    assert.equal(result.videoId,sourceId(row));
    assert.equal(result.debates[0].id,row.id);
  }
});

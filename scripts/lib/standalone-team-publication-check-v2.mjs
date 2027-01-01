import { readerQuotes } from './featured-quote-punctuation.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {inside,writeOnce} from './standalone-workflow.mjs';
import {scopeCases,reconcileGraph,replayStaticScope} from './standalone-publication-check.mjs';
import {replayTeamPublication} from './standalone-team-browser-replay-v2.mjs';
import {critiqueLabels,readerCritiqueText,readerArgumentRole} from '../../src/data/critique-format.js';
import {readerScopeLanguage} from './reader-scope-language.mjs';
export async function teamV2BrowserConfig(run,{origin,prefix=`debate-${run.entry.debateNumber}-team`,screenshots=true,screenshotDirectory='output/playwright'}={}) {
  assert(/^https?:\/\//.test(origin));assert(/^[a-z0-9-]+$/.test(prefix));assert.equal(run.entry.workflowProfile,'standalone-team-v2');
  const candidate=run.read(run.local('publication/output.json')).candidate;assert.equal(candidate.assessmentFormat,'team');assert.equal(candidate.interlocutorRankingEligible,false);
  const {debates,publishedDebates}=await import(pathToFileURL(inside(run.root,'src/data/debates.js')).href);assert.deepEqual(debates.find(d=>d.id===candidate.id),candidate);
  const {avatarsForSpeakerText}=await import(pathToFileURL(inside(run.root,'src/data/interlocutors.js')).href),{interlocutorSlug,debateSeo}=await import(pathToFileURL(inside(run.root,'src/seo.js')).href);
  const eligible=publishedDebates.filter(d=>d.interlocutorRankingEligible!==false&&['pro','con'].every(side=>avatarsForSpeakerText(d.sides[side].speaker).length===1));
  assert(!eligible.some(d=>d.id===candidate.id),'Team score entered individual population');
  const people=['pro','con'].flatMap(side=>candidate.sides[side].speakers).map(name=>{const matches=avatarsForSpeakerText(name);assert.equal(matches.length,1,`Missing unique profile identity: ${name}`);assert.equal(matches[0].name,name);const appearances=eligible.flatMap(d=>['pro','con'].filter(side=>avatarsForSpeakerText(d.sides[side].speaker)[0].name===name).map(side=>({score:d.score[side],opponent:d.score[side==='pro'?'con':'pro']})));return {name,slug:interlocutorSlug(name),eligibleCount:appearances.length,averageScore:appearances.length?appearances.reduce((n,r)=>n+r.score,0)/appearances.length:null,averageOpponentScore:appearances.length?appearances.reduce((n,r)=>n+r.opponent,0)/appearances.length:null};});
  const cases=await scopeCases(run),notice=readerScopeLanguage(candidate.sourceNote);if(!cases.some(c=>c.id===candidate.id))cases.push({id:candidate.id,number:candidate.number,notice});
  const readerSections=candidate.sections.map(section=>({title:section.title,scores:[section.score.pro,section.score.con],cards:section.exchanges.flatMap(row=>['pro','con'].filter(side=>row[side]).map(side=>{const card=row[side];let critique=readerCritiqueText(card.critique);for(const [old,label] of Object.entries(critiqueLabels))critique=critique.replaceAll(old,label);return {side,speaker:card.speaker,words:card.words,critique:critique.trim().replace(/\s+/g,' '),time:card.time,score:card.score,role:readerArgumentRole(card.role),tags:card.tags.map(t=>({label:t.label,context:t.context}))};}))}));
  const recentRoutes = [...publishedDebates]
    .sort((left, right) => Number(right.number) - Number(left.number))
    .slice(0, 8)
    .map(debate => '/debate/' + debate.id + '/');
  return {recentRoutes,candidate:{...candidate,quotes:readerQuotes(candidate)},readerSections,expectedDocumentTitle:debateSeo(candidate).title,critiqueLabels:Object.values(critiqueLabels),origin:origin.replace(/\/$/,''),prefix,screenshots,screenshotDirectory,requiredReaderDisclosure:cases.find(c=>c.id===candidate.id).notice,scopeCases:cases,year:candidate.title.match(/\((\d{4})\)\s*$/)?.[1]||'',videoId:run.entry.videoId,modelLabel:run.manifest.modelSettings.modelLabel,tagCount:candidate.sections.flatMap(s=>s.exchanges.flatMap(r=>[r.pro,r.con].filter(Boolean))).reduce((n,c)=>n+c.tags.length,0),people,graph:await reconcileGraph(run)};
}
export async function prepareTeamV2BrowserReplay(run,args){assert(args.output?.startsWith('.assessment-cache/'));const cfg=await teamV2BrowserConfig(run,args);fs.mkdirSync(inside(run.root,cfg.screenshotDirectory),{recursive:true});const source=`async (page) => {\nconst cfg=${JSON.stringify(cfg)};\nconst staticReplay=${replayStaticScope.toString()};\nconst replay=${replayTeamPublication.toString()};\nreturn {static:await staticReplay(page,cfg),interactive:await replay(page,cfg)};\n}\n`;return {status:'prepared-identical-local-and-live-team-replay',adapter:writeOnce(run.root,args.output,source),graph:cfg.graph,profiles:cfg.people};}

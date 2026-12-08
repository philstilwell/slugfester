import {test} from '@playwright/test';
import {readJson,REGISTRY} from '../../scripts/lib/standalone-workflow.mjs';
import {openTeamV2Run} from '../../scripts/lib/standalone-team-v2-core.mjs';
import {teamV2BrowserConfig} from '../../scripts/lib/standalone-team-publication-check-v2.mjs';
import {replayTeamPublication} from '../../scripts/lib/standalone-team-browser-replay-v2.mjs';
import {replayStaticScope} from '../../scripts/lib/standalone-publication-check.mjs';
import {publishedDebates} from '../../src/data/debates.js';

test('checks new-team publication, scope, every member and ranking exclusion',async({page,baseURL})=>{
  test.setTimeout(240_000);
  const entries=readJson(REGISTRY).debates.filter(r=>r.workflowProfile==='standalone-team-v2'&&publishedDebates.some(d=>d.id===r.debateId));
  test.skip(!entries.length,'No new-team publication has been integrated yet');
  const entry=entries.sort((a,b)=>Number(b.debateNumber)-Number(a.debateNumber))[0];
  const cfg=await teamV2BrowserConfig(openTeamV2Run(entry.debateNumber),{origin:baseURL,screenshots:false});
  await replayStaticScope(page,cfg);await replayTeamPublication(page,cfg);
});

export async function replayPublication(page, cfg) {
  const d = cfg.candidate;
  const fail = (message) => { throw new Error(message); };
  const same = (a,b,label) => { if(JSON.stringify(a)!==JSON.stringify(b))fail(label+': '+JSON.stringify({actual:a,expected:b})); };
  const ok = (value,label) => { if(!value)fail(label); };
  const errors=[],resources=[],observations=[],screenshots=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  page.on('requestfailed',r=>resources.push({url:r.url(),failure:r.failure()}));
  page.on('response',r=>{if(r.status()>=400)resources.push({url:r.url(),status:r.status()});});
  const route='/debate/'+d.id+'/';
  // Linked reference pages may render their text before portraits finish loading.
  // Let the current navigation settle before leaving it; retain every failure.
  const go=async path=>{await page.waitForLoadState('networkidle');const response=await page.goto(cfg.origin+path);ok(response.status()===200,'route status '+path);await page.waitForLoadState('networkidle');};
  const shot=async name=>{
    if(cfg.screenshots===false)return;
    // Scrolling and search updates can expose portraits between the last load event and capture.
    await page.evaluate(async () => {
      const visibleImages = [...document.images].filter(image => {
        const {width,height,top,bottom,left,right} = image.getBoundingClientRect();
        // A closed search filter can still give its hidden lazy images layout boxes.
        return image.checkVisibility() && width && height && bottom > 0 && top < innerHeight && right > 0 && left < innerWidth;
      });
      await Promise.all(visibleImages.map(image => image.decode()));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const path=cfg.screenshotDirectory+'/'+cfg.prefix+'-'+name+'.png';
    await page.screenshot({path});
    screenshots.push(path);
  };
  const overflow=async label=>{await page.waitForLoadState('networkidle');const value=await page.evaluate(()=>({viewport:innerWidth,width:document.documentElement.scrollWidth,broken:[...document.images].filter(i=>i.complete&&i.naturalWidth===0).map(i=>i.src)}));ok(value.width<=value.viewport+1,label+' horizontal overflow');same(value.broken,[],label+' broken images');return value;};
  const visible=async locator=>{await locator.waitFor({state:'visible'});await page.waitForFunction(el=>{const s=getComputedStyle(el);return s.visibility!=='hidden'&&Number(s.opacity)>0.95;},await locator.elementHandle());};
  const expectedSections=cfg.readerSections || d.sections.map(s=>({title:s.title,scores:[s.score.pro,s.score.con],cards:s.exchanges.flatMap(e=>['pro','con'].filter(k=>e[k]).map(k=>({side:k,words:e[k].words,critique:e[k].critique,time:e[k].time,score:e[k].score,role:e[k].role,tags:e[k].tags.map(t=>({label:t.label,context:t.context}))})))}));
  for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
    const name=viewport.width===1440?'desktop':'mobile';await page.setViewportSize(viewport);await go(route);await page.locator('.debate-section').first().waitFor();
    const observed=await page.evaluate(()=>({
      title:[...document.querySelector('h1').childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim(),
      year:document.querySelector('.debate-title-year')?.textContent || '',
      body:document.querySelector('main').innerText,
      source:document.querySelector('a[href^="https://www.youtube.com/watch"],a[href^="https://www.premier.plus/"]').getAttribute('href'),
      sections:[...document.querySelectorAll('.debate-section')].map(s=>({title:s.querySelector('h2').textContent.trim(),scores:[...s.querySelectorAll('.section-score strong')].map(e=>Number(e.textContent)),cards:[...s.querySelectorAll('.argument')].map(c=>({side:c.classList.contains('side-pro')?'pro':'con',words:c.querySelector(':scope > p').textContent.trim(),critique:c.querySelector('.critique-text').textContent.trim().replace(/\s+/g,' '),time:c.querySelector('.timestamp-link').textContent.trim(),score:Number(c.querySelector('.argument-meta strong').textContent),role:c.querySelector('.argument-meta > span:nth-child(2)').textContent.trim(),tags:[...c.querySelectorAll('.tag-wrap')].map(t=>({label:t.querySelector('a.tag').textContent.trim(),context:t.querySelector('.tag-context').textContent.trim()}))}))})),
      overall:[...document.querySelectorAll('.overall-score strong')].map(x=>Number(x.textContent)),
      quotes:[...document.querySelectorAll('.quote-card blockquote')].map(x=>x.textContent.trim()),
      timestampLinks:[...document.querySelectorAll('.argument .timestamp-link')].map(a=>({text:a.textContent.trim(),href:a.href})),
      ai:[...document.querySelectorAll('.logical-extension-side')].map(e=>({finalArgument:{thesis:e.querySelector('.extension-thesis').textContent.trim(),premises:[...e.querySelectorAll('.extension-premises li p')].map(p=>p.textContent.trim()),conclusion:e.querySelector('.extension-conclusion p').textContent.trim()},newArguments:[...e.querySelectorAll('.new-argument')].map(a=>({title:a.querySelector('h5').textContent.trim(),text:a.querySelector('p').textContent.trim()}))}))
    }));
    same(observed.title,d.title.replace(/\s*\(\d{4}\)\s*$/,''),'title');same(observed.year,String(cfg.year),'year');same(observed.sections,expectedSections,'all section and argument text');same(observed.overall,[d.overall.pro.score,d.overall.con.score],'overall scores');same(observed.quotes,['pro','con'].map(s=>'"'+d.quotes[s].text+'"'),'exact quotes');same(observed.ai,[d.logicalExtension.pro,d.logicalExtension.con],'complete AI text');same(observed.source,d.podcast?.episodeUrl ?? d.youtubeUrl,'source');
    for(const s of ['pro','con']){ok(observed.body.includes(d.sides[s].speaker),'speaker');ok(observed.body.includes(d.sides[s].name),'position');}ok(observed.body.includes(d.motion),'motion');if(cfg.requiredReaderDisclosure)ok(observed.body.includes(cfg.requiredReaderDisclosure),'complete authorized source scope disclosure');ok(observed.body.includes(cfg.modelLabel),'assessment byline');
    for(const a of observed.timestampLinks){const parts=a.text.split(':').map(Number);const seconds=parts.reduce((n,x)=>n*60+x,0);if(d.podcast){same(a.href,d.podcast.audioUrl+'#t='+seconds,'podcast source and offset');continue;}const u=new URL(a.href);same(u.searchParams.get('v'),cfg.videoId,'timestamp video');same(u.searchParams.get('t'),seconds+'s','timestamp offset');}
    const renderedLabels=await page.locator('.argument .critique-text').evaluateAll(els=>els.map(e=>[...e.querySelectorAll('.critique-section > strong')].map(s=>s.textContent)));same(renderedLabels,expectedSections.flatMap(s=>s.cards.map(()=>cfg.critiqueLabels || ['Strongest feature:','Principal limitation:','Live burden:','Locked score:'])),'four independently rendered bold critique labels');
    let scopeEvidence=null;
    if(cfg.requiredReaderDisclosure){const disclosure=page.locator('.source-context');await visible(disclosure);same((await disclosure.locator('span').innerText()).trim(),cfg.requiredReaderDisclosure,'verbatim visible scope disclosure');
    const scopeBox=await disclosure.boundingBox(),firstScoreBox=await page.locator('.scoreboard').first().boundingBox();ok(scopeBox&&firstScoreBox&&scopeBox.y+scopeBox.height<=firstScoreBox.y+2,'scope disclosure before top score summary');
    scopeEvidence={text:(await disclosure.innerText()),box:scopeBox,firstScoreBox,beforeScores:true};
    }
    const size=await overflow(name);await shot(name+'-header');if(cfg.requiredReaderDisclosure){await page.locator('.source-context').scrollIntoViewIfNeeded();await shot(name+'-source-scope');}
    const critique=page.locator('.critique button').first(),popover=page.locator('.critique-popover').first();await critique.hover();await visible(popover);await critique.focus();await critique.press('Enter');await visible(popover);await critique.press('Space');await visible(popover);await shot(name+'-critique');
    const summary=page.locator('.ai-extension-accordion > summary');await summary.click();same(await page.locator('.ai-extension-accordion').getAttribute('open'),'','immediate distant control after critique');await visible(page.locator('.logical-extension-grid'));await summary.focus();await summary.press('Enter');same(await page.locator('.ai-extension-accordion').getAttribute('open'),null,'Enter collapse');await summary.press('Space');same(await page.locator('.ai-extension-accordion').getAttribute('open'),'','Space expand');
    // Opening and closing the accordion can expose lazy portraits after networkidle.
    // Wait for the actual images before a reload can cancel their requests.
    await page.locator('.related-debates img').evaluateAll(async images => {
      for (const image of images) {
        image.scrollIntoView({block:'center',behavior:'instant'});
        await image.decode();
      }
    });
    // A fresh navigation removes the focused critique for unobscured visual evidence.
    await go(route);await summary.scrollIntoViewIfNeeded();await shot(name+'-ai-closed');await summary.click();await page.locator('.logical-extension').evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-220));await shot(name+'-ai-open');await page.locator('.new-arguments').first().evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-220));await shot(name+'-reinforcements');await overflow(name+' AI open');
    const tags=page.locator('a.tag');const count=await tags.count();same(count,cfg.tagCount,'all accepted tags rendered');
    if(count){await go(route);const tag=page.locator('a.tag').first();const wrap=page.locator('.tag-wrap').first();await tag.hover();await tag.focus();await visible(wrap.locator('.tag-popover'));await shot(name+'-tag');const href=await tag.getAttribute('href');await tag.press('Enter');await page.waitForURL(cfg.origin+href);await page.locator('[id="'+decodeURIComponent(new URL(cfg.origin+href).hash.slice(1))+'"]').waitFor();await page.waitForFunction(([pro,con])=>{const text=document.querySelector('main')?.innerText||'';return text.includes(pro)||text.includes(con);},[d.sides.pro.speaker,d.sides.con.speaker]);ok((await page.locator('main').innerText()).includes(d.sides.pro.speaker)|| (await page.locator('main').innerText()).includes(d.sides.con.speaker),'tag reference occurrence');}
    await go('/backend/');await page.locator('.section-score-bucket').first().waitFor();const graph=await page.evaluate(()=>({summary:Object.fromEntries([...document.querySelectorAll('.section-score-distribution-summary > div')].map(x=>[x.querySelector('dt').textContent.trim(),x.querySelector('dd').textContent.trim()])),buckets:[...document.querySelectorAll('.section-score-bucket')].map(x=>({range:x.querySelector('strong').textContent.trim(),count:Number(x.querySelector('.section-score-bar-column > span').textContent),aria:x.getAttribute('aria-label')}))}));
    same(Number(graph.summary['Section-side scores'].replaceAll(',','')),cfg.graph.sectionSideScores,'graph total');same(graph.summary['Observed range'],cfg.graph.minimum+'–'+cfg.graph.maximum,'graph range');same(graph.buckets.map(({range,count})=>({range,count})),cfg.graph.buckets,'every graph bucket');for(const b of graph.buckets)same(b.aria,`${b.range} percent: ${b.count} section-side score${b.count===1?'':'s'}`,'graph accessible count');await page.locator('#rubric-quality-check').scrollIntoViewIfNeeded();await shot(name+'-backend');await overflow(name+' backend');
    const profiles=[];for(const person of cfg.people){await go('/interlocutor/'+person.slug+'/');await page.locator('.profile-bio-chart').waitFor();const bio=page.locator('.profile-biography').first(),chart=page.locator('.profile-bio-chart .profile-score-histogram');const bb=await bio.boundingBox(),cb=await chart.boundingBox();ok(bb&&cb,'profile biography and graph');if(name==='desktop')ok(bb.x+bb.width<=cb.x+2,'bio left of graph');else ok(bb.y+bb.height<=cb.y+2,'bio above graph');ok(await page.locator('a[href="'+route+'"]').count()>0,'profile debate presence');await page.locator('.profile-bio-chart').scrollIntoViewIfNeeded();await shot(name+'-'+person.slug+'-profile');await overflow(name+' profile');profiles.push({name:person.name,bio:bb,chart:cb});}
    observations.push({viewport,size,scopeDisclosure:scopeEvidence,sections:observed.sections.length,cards:observed.sections.reduce((n,s)=>n+s.cards.length,0),exactPublicationText:true,exactAiText:true,exactTimestampLinks:true,acceptedTags:count,critiquePointerEnterSpace:true,accordionPointerEnterSpace:true,immediateDistantControlAfterCritique:true,graph,profiles});
  }
  await page.setViewportSize({width:1440,height:1000});const routes=[];
  for(const path of ['/','/topics/'+d.topicCategory+'/']){await go(path);await page.locator('a[href="'+route+'"]').first().waitFor();routes.push(path);}
  await go('/search/');const search=page.locator('input[type="search"]');await search.fill(d.sides.con.speaker);await search.press('Enter');await page.waitForLoadState('networkidle');
  const searchedPages=new Set();
  while(await page.locator('a[href="'+route+'"]').count()===0){
    ok(!searchedPages.has(page.url()),'search pagination cycle');searchedPages.add(page.url());
    const next=page.getByRole('link',{name:'Next',exact:true}).first();ok(await next.count()>0,'debate absent from search results');
    const href=await next.getAttribute('href');ok(href?.startsWith('/search/?'),'search pagination route');await go(href);
  }
  await page.locator('a[href="'+route+'"]').first().waitFor();await page.locator('a[href="'+route+'"]').first().scrollIntoViewIfNeeded();await shot('search');routes.push('/search/');
  await go('/rankings/?'+new URLSearchParams({'compare-a':cfg.people[0].name,'compare-b':cfg.people[1].name}));for(const person of cfg.people)await page.locator('a[href="/interlocutor/'+person.slug+'/"]').first().waitFor();await shot('rankings');routes.push('/rankings/');
  const sitemap=await page.request.get(cfg.origin+'/sitemap.xml');same(sitemap.status(),200,'sitemap status');ok((await sitemap.text()).includes('https://slugfester.com'+route),'canonical sitemap');
  same(errors,[],'browser runtime errors');same(resources,[],'failed resources');
  return {status:'passed-exact-publication-browser-replay',debateNumber:d.number,debateId:d.id,origin:cfg.origin,observations,routes,sitemap:true,errors,resources,screenshots};
}

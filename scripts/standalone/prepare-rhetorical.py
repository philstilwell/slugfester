import argparse, hashlib, json, re
from pathlib import Path

p=argparse.ArgumentParser()
p.add_argument('--debate',required=True)
p.add_argument('--phase',choices=['blind','adjudication'],required=True)
p.add_argument('--check-only',action='store_true')
a=p.parse_args();root=Path.cwd()
read=lambda p:json.loads(Path(p).read_text())
entry=next(x for x in read('docs/assessment-production/standalone-debates-v1/registry.json')['debates'] if x['debateNumber']==a.debate)
assert a.check_only or entry['status']!='published-and-frozen', 'Published evidence is immutable'
base=Path(entry['root']);folder=base/'publication/rhetorical-tag-review-1';manifest=read(base/'manifest.json')
def record(p):
    p=Path(p);assert not p.is_absolute() and p.resolve().is_relative_to(root)
    d=p.read_bytes();return {'path':str(p),'sha256':hashlib.sha256(d).hexdigest(),'bytes':len(d)}
def write(p,o):
    assert not p.exists(),p;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(o,indent=2,ensure_ascii=False)+'\n')
sourcepath=folder/'source-packet.json';catalogpath=folder/'catalog.json'
catalog=read(catalogpath);assert record(catalog['source']['path'])==catalog['source']
if a.phase=='blind':
    inv=read(base/'inventory/inventory.json');pub=read(base/'publication/output.json');candidate=pub['candidate']
    byid={m['moveId']:m for m in inv['moves']};moves=[]
    for section in candidate['sections']:
        for row in section['exchanges']:
            for side in ['pro','con']:
                if side not in row:continue
                card=row[side];m=byid[card['ledgerMoveId']];assert m['side']==side and m['sectionId']==section['sectionId']
                # Historical and current writing contracts use different final
                # headings; neither score explanation belongs in blind review.
                score_sections=list(re.finditer(r'\b(?:Locked score|Why this score):',card['critique']))
                assert len(score_sections)==1, 'Expected exactly one score explanation'
                critique=card['critique'][:score_sections[0].start()].strip()
                assert not re.search(r'\b(?:locked score|why this score|overall score|winner)\b',critique,re.I)
                moves.append({**m,'description':card['words'],'critique':critique,'sectionTitle':section['title']})
    assert len(moves)==len(byid) and len({m['moveId'] for m in moves})==len(byid)
    source={'schemaVersion':'1.0-source-grounded-rhetorical-source-packet','debateNumber':a.debate,'debateId':entry['debateId'],'motion':inv['motion'],'sourceRestrictions':(base/'source/assessment-source-notes.md').read_text(),'moves':moves,'evidenceBoundary':'Follow the identical frozen assessed window and source restrictions in the inventory/source notes. Neither speaker receives credit, penalty or an absence-based inference from any excluded material. Follow all specific restrictions recorded in sourceRestrictions. Moderator and audience premises are unscored context, not automatically primary-speaker commitments. Scores, tag frequencies and existing tags are unavailable. Only defects already reflected in the frozen critique may receive catalog labels.'}
    if a.check_only:
        prior=read(sourcepath);assert {k:v for k,v in source.items() if k!='evidenceBoundary'}=={k:v for k,v in prior.items() if k!='evidenceBoundary'},'Source extraction differs from fixture';print('Read-only fixture extraction matches exactly.');raise SystemExit
    write(sourcepath,source)
    write(folder/'controller-initialization.json',{'debateNumber':a.debate,'debateId':entry['debateId'],'status':'initialized-before-blind-reviews','acceptanceOverrides':[],'rejectionOverrides':[],'relabelingOverrides':[],'contextOverrides':[],'catalog':record(catalogpath),'policy':'Any later deterministic correction must name a current locked move and exact current catalog definition with separate authenticated evidence. No inherited overrides or tag quotas.'})
    targets=[folder/'pass-a',folder/'pass-b'];mode='blind-review';extra={'expectedMoveIds':[m['moveId'] for m in moves]}
else:
    source=read(sourcepath);ids=[m['moveId'] for m in source['moves']];union={}
    for name in ['pass-a','pass-b']:
        review=read(folder/name/'output.json');assert review['reviewedMoveIds']==ids
        for c in review['candidateReviews']:
            key=(c['moveId'],c['type'],c['label']);assert key[0] in ids
            union.setdefault(key,[]).append({k:v for k,v in c.items() if k not in ['moveId','type','label']})
    keys=sorted(union,key=lambda k:(ids.index(k[0]),k[1],k[2]))
    candidates=[{'moveId':k[0],'type':k[1],'label':k[2],'anonymousReviews':union[k]} for k in keys]
    extra={'candidates':candidates,'expectedCandidateCount':len(candidates),'outputSchemaBounds':{'decisions':{'minItems':len(candidates),'maxItems':len(candidates)}}}
    if a.check_only:print(json.dumps({'candidateCount':len(candidates),'keys':keys}));raise SystemExit
    targets=[folder/'adjudication'];mode='anonymous-adjudication'
for target in targets:
    packet={'mode':mode,'debateNumber':a.debate,'debateId':entry['debateId'],'sourcePacket':record(sourcepath),'catalogSnapshot':record(catalogpath),**extra}
    packetpath=target/'packet.json';write(packetpath,packet)
    print(json.dumps({'packet':str(packetpath),'mode':mode}))

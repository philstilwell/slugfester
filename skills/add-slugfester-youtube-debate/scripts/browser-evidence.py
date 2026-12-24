"""Controller only. Preserve the maintained replay before a separate visual review."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess as sp
import uuid
import zipfile

ROOT = Path("docs/assessment-production/standalone-debates-v1")
LIVE = "https://slugfester.com"
VIEWS = [{"width": 1440, "height": 1000}, {"width": 390, "height": 844}]
CLI = Path.home()/".codex/skills/playwright/scripts/playwright_cli.sh"


def check(condition, why):
    if not condition:
        raise ValueError(why)


def now():
    return datetime.now(timezone.utc).isoformat()


def load(path):
    return json.loads(path.read_bytes())


def record(path):
    check(path.resolve() == path.absolute() and not path.is_absolute() and
          ".." not in path.parts, "Evidence must remain in this checkout")
    data = path.read_bytes()
    return dict(path=str(path), bytes=len(data), sha256=hashlib.sha256(data).hexdigest())


def save(path, data):
    check(path.resolve() == path.absolute(), "Check evidence location")
    path.parent.mkdir(parents=True, exist_ok=True)
    if not isinstance(data, bytes):
        data = (json.dumps(data, ensure_ascii=False, indent=2)+"\n").encode()
    if path.exists():
        check(path.read_bytes() == data, "Preserve prior evidence "+str(path))
    else:
        with path.open("xb") as f:
            f.write(data)
    return record(path)


def identity(entry):
    return {k: entry[k] for k in ["debateNumber", "debateId", "videoId"]}


def inputs(base, entry):
    paths = {"publication": "publication/output.json", "tagReview": "publication/rhetorical-tag-review-1/audit.json",
             "scope": "source/reader-scope-disclosure.json", "skeleton": "publication/skeleton.json",
             "ledger": "final-ledger/final-ledger.json", "scores": "score-pass/output.json",
             "attestation": "score-pass/attestation.json", "manifest": "manifest.json"}
    docs = {k: load(base/name) for k, name in paths.items()}
    refs = {k: record(base/name) for k, name in paths.items()}
    check(identity(docs["manifest"]) == identity(entry), "Manifest mismatch")
    for key in ["publication", "tagReview", "ledger"]:
        check(all(docs[key][k] == entry[k] for k in ("debateId", "debateNumber")), "Wrong "+key)
    att = docs["attestation"]
    check(att["status"] == "single-score-pass-complete-and-frozen" and att["ordinal"] == att["maximumPermitted"] == 1
          and att["manualScoreOverrides"] == att["modelAuthoredTotals"] == 0 and att["rerunPermitted"] is False
          and all(att["output"][k] == refs["scores"][k] for k in ("path", "sha256"))
          and all(att["input"][k] == record(base/"score-pass/input.json")[k] for k in ("path", "sha256")),
          "Check the original score pass")
    pub, tags = docs["publication"], docs["tagReview"]
    check(pub["status"] == "complete-and-schema-valid" and tags["status"] == "passed-rhetorical-tag-review",
          "Publication or tag review incomplete")
    d, skeleton = pub["candidate"], docs["skeleton"]
    check(d["id"] == entry["debateId"] and d["number"] == entry["debateNumber"] and
          all(d[k] == skeleton[k] for k in ["id", "number", "motion", "score"]), "Check locked identity and scores")

    def cards(doc):
        return [e[s] for section in doc["sections"] for e in section["exchanges"] for s in ("pro", "con") if e.get(s)]

    rows = cards(d)
    ids = [m["ledgerMoveId"] for m in rows]
    check(ids == tags["reviewedMoveIds"] and len(ids) == len(set(ids)) and
          sorted(ids) == sorted(m["moveId"] for m in docs["ledger"]["moves"]), "Missing or reordered card")
    check([s["score"] for s in d["sections"]] == [s["score"] for s in skeleton["sections"]] and
          [[c[k] for k in ("ledgerMoveId", "time", "score")] for c in rows] ==
          [[c[k] for k in ("ledgerMoveId", "time", "score")] for c in cards(skeleton)], "Check skeleton")
    exact = lambda m: tuple(m[k] for k in ("type", "label", "url", "context"))
    check(sorted((c["ledgerMoveId"], exact(t)) for c in rows for t in c["tags"]) ==
          sorted((t["moveId"], exact(t)) for t in tags["acceptedTags"]), "Different published tags")
    return refs, d, len(ids), len(tags["acceptedTags"])


def validate(info, result, prepared, d, count, tags):
    s, j = result["static"], result["interactive"]
    check(s["status"] == "passed-static-source-scope" and
          j["status"] == "passed-exact-publication-browser-replay" and
          j["debateNumber"] == d["number"] and j["debateId"] == d["id"] and
          j["origin"] == info["origin"] and j["errors"] == j["resources"] == [] and j["sitemap"] is True,
          "Check replay, routes and resources")
    check({"/", "/rankings/", "/search/"} <= set(j["routes"]) and
          any(r.startswith("/topics/") for r in j["routes"]), "Missing discovery routes")
    check([o["viewport"] for o in j["observations"]] == VIEWS, "Wrong viewports")
    graph = prepared["graph"]
    scores = [section["score"][side] for section in d["sections"] for side in ("pro", "con")]
    check(graph["eachDebateMatched"] and graph["noScoreCalculation"] and graph["debateNumber"] == d["number"]
          and graph["contribution"] == scores and sum(b["count"] for b in graph["buckets"]) == graph["sectionSideScores"],
          "Reconcile the full distribution")
    seen = None
    for o in j["observations"]:
        cases = [v for v in s["observations"] if v["viewport"] == o["viewport"]]
        numbers = {v["debateNumber"] for v in cases}
        check(len(numbers) == len(cases) == prepared["scopeCases"] and d["number"] in numbers and
              (seen is None or numbers == seen) and all(v["noticeBeforeScores"] and v["noticeExact"] for v in cases),
              "Check every static notice")
        seen = numbers
        size = o["size"]
        check(size["viewport"] == o["viewport"]["width"] and size["width"] <= size["viewport"]+1
              and not size["broken"] and o["scopeDisclosure"]["beforeScores"] and o["cards"] == count
              and o["sections"] == len(d["sections"]) and o["acceptedTags"] == tags and len(o["profiles"]) == 2
              and all(o[k] is True for k in ("exactPublicationText", "exactAiText", "exactTimestampLinks",
                  "critiquePointerEnterSpace", "accordionPointerEnterSpace", "immediateDistantControlAfterCritique")),
              "Incomplete browser evidence")
        check([{"range": b["range"], "count": b["count"]} for b in o["graph"]["buckets"]] == graph["buckets"],
              "Graph mismatch")
    files = s["screenshots"] + j["screenshots"]
    names = [Path(f).name.removeprefix(info["prefix"]+"-") for f in files]
    required = {"static-1440.png", "static-390.png", "search.png", "rankings.png"}
    for device in ("desktop", "mobile"):
        for state in ["header", "source-scope", "critique", "ai-closed", "ai-open", "reinforcements", "backend"] + (["tag"] if tags else []):
            required.add(device+"-"+state+".png")
        check(len([n for n in names if n.startswith(device+"-") and n.endswith("-profile.png")]) == 2,
              "Missing profile screenshot")
    check(required <= set(names) and len(files) == len(set(names)) and all(
        f == "output/playwright/"+info["prefix"]+"-"+n and re.fullmatch(r"[a-z0-9-]+\.png", n)
        for f, n in zip(files, names)), "Wrong screenshot paths or states")
    return files


def replay(base, entry, cache, mode):
    refs, candidate, count, tags = inputs(base, entry)
    key = mode+"-"+uuid.uuid4().hex[:12]
    folder = cache/key
    folder.mkdir(parents=True, exist_ok=False)
    info = dict(**identity(entry), mode=mode, start=now(), prefix="debate-"+entry["debateNumber"]+"-"+key,
                browserSession="sf-"+key, sources=refs)
    adapter = folder/"replay.js"
    log = folder/"browser.log"
    server = None
    env = dict(os.environ, PLAYWRIGHT_CLI_SESSION=info["browserSession"], npm_config_offline="true")
    with log.open("xb") as stream:
        try:
            if mode == "local":
                server = sp.Popen(["python3", "scripts/serve-site.py", "--port", "0"], stdout=sp.PIPE,
                                  stderr=stream, text=True)
                line = server.stdout.readline().strip()
                match = re.fullmatch("Serving "+re.escape(str(Path.cwd()))+r" at (http://127\.0\.0\.1:\d+)", line)
                check(match, "Verify local server")
                info["origin"] = match[1]
            else:
                info["origin"] = LIVE
            cmd = ["node", "scripts/standalone-workflow.mjs", "browser", "--debate", entry["debateNumber"],
                   "--origin", info["origin"], "--output", str(adapter), "--prefix", info["prefix"]]
            prep = json.loads(sp.check_output(cmd, stderr=stream))
            save(folder/"prepared.json", prep)
            check(prep["adapter"] == record(adapter) and prep["status"] == "prepared-identical-local-and-live-replay",
                  "Wrong replay")
            info.update(adapter=prep["adapter"], scopeCases=prep["scopeCases"])
            check(not list(Path("output/playwright").glob(info["prefix"]+"-*")), "Existing captures")
            try:
                sp.run([CLI, "open", "about:blank", "--browser", "chrome"], env=env, check=True, stdout=stream, stderr=stream)
                raw = sp.check_output([CLI, "run-code", "--filename="+str(adapter), "--raw"], env=env, stderr=stream)
                save(folder/"result.json", raw)
            finally:
                sp.run([CLI, "close"], env=env, check=True, stdout=stream, stderr=stream)
        finally:
            if server is not None:
                server.terminate()
                server.wait(timeout=15)
    result = load(folder/"result.json")
    files = validate(info, result, prep, candidate, count, tags)
    check(record(adapter) == prep["adapter"] and inputs(base, entry)[0] == refs, "Inputs changed during replay")
    receipts = []
    for filename in files:
        path = Path(filename)
        rec = record(path)
        check(path.read_bytes().startswith(b"\x89PNG\r\n\x1a\n"), "Invalid PNG")
        receipts.append(rec)
    info.update(status="passed", closed=True, finish=now(), log=record(log),
                observations=record(folder/"result.json"), screenshots=receipts, prepared=record(folder/"prepared.json"))
    save(folder/"execution.json", info)
    archive = folder/"evidence.zip"
    members = [folder/f for f in ("execution.json", "browser.log", "prepared.json", "result.json", "replay.js")]
    members.extend(Path(f) for f in files)
    with zipfile.ZipFile(archive, "x", zipfile.ZIP_DEFLATED) as z:
        for path in members:
            z.write(path, path.name)
    with zipfile.ZipFile(archive) as z:
        check(z.testzip() is None and all(z.read(p.name) == p.read_bytes() for p in members), "Archive mismatch")
    save(folder/"archive.json", record(archive))
    if record(adapter) == prep["adapter"]:
        adapter.unlink()
    print(json.dumps({"run": key, "archive": record(archive), "captures": len(files), "review": str(folder/"execution.json")}))


def assemble(base, entry, cache, run, notes):
    check(re.fullmatch(r"(?:local|live)-[a-f0-9]{12}", run), "Wrong replay ID")
    folder = cache/run
    archive = folder/"evidence.zip"
    check(record(archive) == load(folder/"archive.json"), "Changed archive")
    refs, d, count, tags = inputs(base, entry)
    with zipfile.ZipFile(archive) as z:
        info = json.loads(z.read("execution.json"))
        check(info["sources"] == refs and info["closed"] and info["status"] == "passed" and
              identity(info) == identity(entry) and run.startswith(info["mode"]+"-"), "Check inputs or browser cleanup")
        result, prep = [json.loads(z.read(f)) for f in ("result.json", "prepared.json")]
        files = validate(info, result, prep, d, count, tags)
        check(files == [s["path"] for s in info["screenshots"]], "Wrong screenshot list")
        images = [(Path(f), z.read(Path(f).name)) for f in files]
    for (_, data), rec in zip(images, info["screenshots"]):
        check(hashlib.sha256(data).hexdigest() == rec["sha256"], "Changed screenshot")
    if info["mode"] == "local":
        check(entry["status"] != "published-and-frozen", "Published records are immutable")
        target = base/"rendering"
    else:
        check(info["origin"] == LIVE, "Wrong live URL")
        target = folder/"review"
    notes = notes.read_text().strip()
    check(notes, "Record visual inspection before assembly")
    graph = prep["graph"]
    current = json.loads(sp.check_output(["node", "scripts/standalone-workflow.mjs", "graph", "--debate", entry["debateNumber"]]))
    check(current == graph, "Published distribution changed")
    buckets = []
    for b in graph["buckets"]:
        low = int(b["range"].split("–")[0])
        added = sum(low <= n < low+2 for n in graph["contribution"])
        check(b["count"] >= added, "Check contribution")
        buckets.append(dict(range=b["range"], prior=b["count"]-added, added=added, current=b["count"]))
    check(sum(b["added"] for b in buckets) == len(graph["contribution"]), "Incomplete score range")
    delta = dict(**identity(entry), total=graph["sectionSideScores"], contribution=graph["contribution"],
                 prior=graph["sectionSideScores"]-len(graph["contribution"]), range=[graph["minimum"], graph["maximum"]],
                 buckets=buckets, matched=True)
    execution = {**info, "observations": save(target/("browser-"+info["mode"]+"-results.json"), result),
                 "screenshots": save(target/"screenshots.json", [save(target/"screenshots"/p.name, data) for p, data in images])}
    sources = dict(**refs, rendering=save(target/"execution.json", execution),
                   distribution=save(target/"score-distribution.json", graph), delta=save(target/"distribution-change.json", delta))
    summary = dict(**identity(entry), at=info["finish"], sources=sources, viewports=VIEWS, notes=notes,
                   audit=dict(viewports=len(VIEWS), screenshots=len(files), runtimeFailures=0, emptyArgumentCards=0,
                              horizontalOverflowFailures=0, acceptedTagsRendered=tags, temporaryBrowsersRemaining=0,
                              temporaryServersRemaining=0))
    for filename, status in (("rendering-audit", "passed-standalone-production-rendering"),
                             ("post-rhetorical-tag-audit", "passed-post-rhetorical-tag-rendering-audit")):
        save(target/(filename+".json"), dict(**summary, status=status))
    for (path, data), rec in zip(images, info["screenshots"]):
        if path.exists() and record(path) == rec and (target/"screenshots"/path.name).read_bytes() == data:
            path.unlink()
    print(json.dumps({"preserved": str(target), "screenshots": len(files), "tags": tags}))


def summary(base, entry, notes):
    check(entry["status"] != "published-and-frozen", "Preserve frozen records")
    refs, _, _, _ = inputs(base, entry)
    required = {
        "rendering/rendering-audit.json": "passed-standalone-production-rendering",
        "rendering/post-rhetorical-tag-audit.json": "passed-post-rhetorical-tag-rendering-audit",
        "publication/content-parity-audit.json": "passed-content-parity-audit",
        "publication/description-depth-review.json": "passed",
        "publication/biography-review.json": "passed",
        "publication/rhetorical-tag-review-1/audit.json": "passed-rhetorical-tag-review",
        "score-pass/attestation.json": "single-score-pass-complete-and-frozen",
        "judgments/execution.json": "complete-and-schema-valid",
        "audio/audio-verification.json": "complete"}
    evidence = []
    for path, status in required.items():
        item = load(base/path)
        check(item["status"] == status and str(item["debateNumber"]) == entry["debateNumber"] and
              item["debateId"] == entry["debateId"] and item.get("videoId", entry["videoId"]) == entry["videoId"],
              "Check "+path)
        if path.startswith("rendering/"):
            for name, rec in item["sources"].items():
                check(record(Path(rec["path"])) == rec and rec == refs.get(name, rec), "Changed rendering input")
        evidence.append(record(base/path))
    for name in ("inventory", "resolved"):
        path = base/"source"/(name+"-source-review.json")
        receipt = path.with_suffix(".json.receipt.json")
        check(identity(load(path)) == identity(entry) and load(receipt)["record"] == record(path), "Source review seal changed")
        evidence.extend([record(path), record(receipt)])
    timing = base/"validation/timing-at-freeze.json"
    focused = base/"validation/focused-checks.json"
    checks = load(focused)
    check(not load(timing)["openIntervals"] and identity(checks) == identity(entry) and checks["entries"],
          "Check open timers and focused checks")
    for item in checks["entries"]:
        log = Path(item["log"]["path"])
        check(log.is_relative_to(base/"validation") and item["exitCode"] == 0 and
              record(log) == item["log"], "Check focused logs and return codes")
    evidence.append(record(focused))
    cost = load(base/"audio/audio-verification.json")["cost"]
    total = cost.get("knownSuccessfulCallCostUsd")
    if total is None:
        total = cost["directCostUsd"]
    note = notes.read_text().strip()
    check(note and isinstance(total, (float, int)) and total >= 0, "Check scope and cost")
    return dict(**identity(entry), status="passed", at=now(), directCostUsd=total,
                scope=refs["scope"], coverage=note, timing=record(timing), evidence=evidence)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["local", "live", "assemble", "summary"])
    parser.add_argument("--debate", required=True)
    parser.add_argument("--run")
    parser.add_argument("--reviewed-notes", type=Path)
    args = parser.parse_args()
    entry, = [e for e in load(ROOT/"registry.json")["debates"] if e["debateNumber"] == args.debate]
    check(re.fullmatch(r"\d{3,}", args.debate) and re.fullmatch(r"[\w-]{11}", entry["videoId"], re.ASCII), "Wrong identity")
    base = ROOT/("debate-"+args.debate)
    check(entry["root"] == str(base), "Registry location")
    cache = Path(".assessment-cache")/("intake-"+entry["videoId"])
    check(cache.absolute() == cache.resolve(), "Use the current checkout")
    if args.action == "summary":
        check(args.reviewed_notes, "Review the required validation evidence first")
        print(json.dumps(save(base/"validation-summary.json", summary(base, entry, args.reviewed_notes))))
    elif args.action == "assemble":
        check(args.run and args.reviewed_notes, "Supply the replay ID and visual review")
        assemble(base, entry, cache, args.run, args.reviewed_notes)
    else:
        replay(base, entry, cache, args.action)


if __name__ == "__main__":
    main()

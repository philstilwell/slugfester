"""Check a publication number transfer against the unmodified assessment snapshot."""
import hashlib
import json
from pathlib import Path

identity = Path(__file__).resolve().parent
target = identity.parent
archive = identity / "original"
read = lambda p: json.loads(p.read_bytes())
digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
report = read(identity / "transfer.json")
first = read(identity / "original-entry.json")
before = first["root"]
after = before.rsplit("-", 1)[0] + "-" + report["debateNumber"]
assert target.name == after.split("/")[-1]
assert first["debateId"] == report["debateId"] and first["videoId"] == report["videoId"]
assert first["debateNumber"] == report["originalNumber"] == report["occupied"]["debateNumber"]
assert first["videoId"] != report["occupied"]["videoId"]
assert digest(identity / "original-ledger.json") == first["productionLedger"]["sha256"]
private = {x["path"].removeprefix(before + "/") for x in read(archive / "workflow/private-reading-packets.json")["privateFiles"]}
files = sorted(str(p.relative_to(archive)) for p in archive.rglob("*") if p.is_file() and str(p.relative_to(archive)) not in private)
fingerprint = "".join(s + " " + digest(archive / s) + "\n" for s in files)
assert len(files) == report["archivedFiles"]
assert hashlib.sha256(fingerprint.encode()).hexdigest() == report["originalFilesDigest"]
records = report["numberedCopies"] + report["exactTimingAndStageCopies"]
mapping = {r["relativePath"] for r in records}
hashes = {}
for pair in records:
    path = pair["relativePath"]
    assert path in files
    original = digest(archive / path)
    current = digest(target / path)
    assert original == pair["originalSha256"] and current == pair["publishedCopySha256"]
    if pair in report["exactTimingAndStageCopies"]:
        assert original == current
    if original != current:
        hashes[original] = (current, (target / path).stat().st_size)


def expected(value, key=""):
    if isinstance(value, dict):
        result = {k: expected(v, k) for k, v in value.items()}
        if "bytes" in value and value.get("sha256") in hashes:
            result["bytes"] = hashes[value["sha256"]][1]
        return result
    if isinstance(value, list):
        return [expected(v) for v in value]
    if key in ("debateNumber", "number") and str(value) == report["originalNumber"]:
        return type(value)(report["debateNumber"])
    if isinstance(value, str):
        if value in hashes:
            return hashes[value][0]
        if value == before:
            return after
        if value.startswith(before + "/"):
            rel = value[len(before) + 1:]
            return after + ("/" if rel in mapping else "/identity/original/") + rel
    return value


for item in report["numberedCopies"]:
    path = item["relativePath"]
    if path.endswith(".json"):
        assert read(target / path) == expected(read(archive / path)), path
    else:
        assert digest(target / path) == digest(archive / path), path
for name in ["pass-a", "pass-b", "adjudication"]:
    path = "publication/rhetorical-tag-review-1/" + name + "/output.json"
    assert digest(target / path) == digest(archive / path)
for base in [archive, target]:
    score = read(base / "score-pass/attestation.json")
    assert score["ordinal"] == score["maximumPermitted"] == 1
    assert not score["rerunPermitted"] and not score["manualScoreOverrides"]
    for name in ("input", "output"):
        assert digest(base / ("score-pass/" + name + ".json")) == score[name]["sha256"]
    assert read(base / "score-pass/input.json")["finalLedger"]["sha256"] == digest(base / "final-ledger/final-ledger.json")
original = read(archive / "score-pass/output.json")
assert original == read(identity / "original-ledger.json")["calculated"]
assert dict(original, debateNumber=report["debateNumber"]) == read(target / "score-pass/output.json")
assert dict(read(archive / "publication/output.json")["candidate"], number=report["debateNumber"]) == read(target / "publication/output.json")["candidate"]
print("Verified original evidence, authorized identity transfer, single score record and unchanged publication.")

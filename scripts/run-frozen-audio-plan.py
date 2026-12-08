#!/usr/bin/env python3
"""Execute an explicitly approved, frozen audio plan once; never retry a request."""
import argparse
import datetime
import hashlib
import json
import pathlib
import subprocess
import sys


def stamp():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def read(path):
    return json.loads(pathlib.Path(path).read_text())


def record(path):
    p = pathlib.Path(path)
    return {"path": str(p), "sha256": hashlib.sha256(p.read_bytes()).hexdigest(), "bytes": p.stat().st_size}


def check(lock):
    actual = record(lock["path"])
    assert actual["sha256"] == lock["sha256"] and actual["bytes"] == lock["bytes"], lock["path"]


def once(path, value):
    p = pathlib.Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    with p.open("x") as f:
        json.dump(value, f, indent=2, ensure_ascii=False)
        f.write("\n")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--plan", required=True)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    plan = read(args.plan)
    assert plan["status"] == "frozen-before-paid-verification"
    assert plan["model"] == "gpt-4o-transcribe-diarize"
    assert plan["automaticRetries"] == 0 and plan["attemptsPerInput"] == 1
    assert plan["approval"]["maximumCumulativeUsd"] >= plan["projectedTotalUsd"]
    for lock in [plan["runner"], plan["cli"], plan["inventory"], *plan["references"], *plan["clips"]]:
        check(lock)
    assert pathlib.Path(plan["runner"]["path"]).resolve() == pathlib.Path(__file__).resolve()
    assert len({c["clipId"] for c in plan["clips"]}) == len(plan["clips"])
    for ref in plan["references"]:
        assert 2 <= ref["durationSeconds"] <= 10
    cap = plan["approval"]["maximumCumulativeUsd"]
    known = plan["priorSuccessfulCostUsd"]
    rate = plan["projectedUsdPerSourceSecond"]
    pending = []
    outputs = pathlib.Path(plan["outputDirectory"])
    for clip in plan["clips"]:
        start = outputs / (clip["clipId"] + ".request.json")
        result = outputs / (clip["clipId"] + ".result.json")
        if result.exists():
            done = read(result)
            assert done["status"] == "successful-transcription-requires-source-review"
            check(done["output"])
            assert done["input"]["sha256"] == clip["sha256"]
            known += done["estimatedUsageCostUsd"]
            rate = max(rate, done["estimatedUsageCostUsd"] / clip["durationSeconds"] * plan["observedCostSafetyFactor"])
        else:
            assert not start.exists(), "An attempted input lacks an authenticated success; preserve it and stop."
            pending.append(clip)
    seconds = sum(c["durationSeconds"] for c in pending)
    projection = known + seconds * rate
    assert projection <= cap, "Projected total exceeds the approved cumulative cap."
    if pending:
        assert known + plan["perRequestReserveUsd"] <= cap, "Remaining cap is below the per-request reserve."
    if args.dry_run:
        print(json.dumps({"status": "validated-no-paid-calls", "pendingClips": len(pending), "knownUsd": known, "projectedUsd": projection, "capUsd": cap}))
        return
    launcher = "import functools,openai,runpy,sys; openai.OpenAI=functools.partial(openai.OpenAI,max_retries=0,timeout=180); sys.argv=sys.argv[1:]; runpy.run_path(sys.argv[0],run_name='__main__')"
    for index, clip in enumerate(pending):
        remaining_seconds = sum(c["durationSeconds"] for c in pending[index:])
        projection = known + remaining_seconds * rate
        assert projection <= cap, "Updated projection exceeds the cap; no further requests authorized."
        assert known + plan["perRequestReserveUsd"] <= cap, "Remaining cap is below the per-request reserve."
        for lock in [clip, plan["cli"], *plan["references"]]:
            check(lock)
        output = outputs / (clip["clipId"] + ".transcript.json")
        assert not output.exists()
        start = outputs / (clip["clipId"] + ".request.json")
        once(start, {"status": "request-started", "at": stamp(), "plan": record(args.plan), "input": clip, "sdkMaxRetries": 0, "estimatedCumulativeBeforeUsd": known, "projectedTotalUsd": projection})
        command = [sys.executable, "-c", launcher, plan["cli"]["path"], clip["path"], "--model", plan["model"], "--response-format", "diarized_json", "--language", "en", "--chunking-strategy", "auto", "--out", str(output)]
        for ref in plan["references"]:
            command.extend(["--known-speaker", ref["speaker"] + "=" + ref["path"]])
        result = subprocess.run(command, capture_output=True, text=True)
        if result.returncode or not output.exists():
            # Keep credentials, signed media URLs, and reference payloads out of logs.
            once(outputs / (clip["clipId"] + ".failure.json"), {"status": "failed-or-transport-uncertain", "at": stamp(), "returnCode": result.returncode, "input": clip, "usageUnknown": True, "costReserveUsd": plan["perRequestReserveUsd"], "retryAuthorized": False})
            raise RuntimeError("Audio request failed or returned no output; evidence preserved, no retry.")
        response = read(output)
        usage = response.get("usage", {})
        assert usage.get("type") == "tokens", "Unknown billing basis; stop before further requests."
        cost = usage["input_tokens"] * plan["pricing"]["inputPerMillionUsd"] / 1_000_000 + usage["output_tokens"] * plan["pricing"]["outputPerMillionUsd"] / 1_000_000
        known += cost
        rate = max(rate, cost / clip["durationSeconds"] * plan["observedCostSafetyFactor"])
        once(outputs / (clip["clipId"] + ".result.json"), {"status": "successful-transcription-requires-source-review", "at": stamp(), "input": clip, "request": record(start), "output": record(output), "usage": usage, "estimatedUsageCostUsd": cost, "estimatedCumulativeUsd": known, "automaticRetries": 0})
        print(json.dumps({"clipId": clip["clipId"], "status": "transcribed-not-yet-verified", "costUsd": round(cost, 6), "cumulativeUsd": round(known, 6)}), flush=True)
        assert known <= cap, "Reported usage exceeded cap; stop and report."
    print(json.dumps({"status": "all-planned-transcriptions-complete-source-review-still-required", "estimatedCumulativeUsd": known}), flush=True)


if __name__ == "__main__":
    main()

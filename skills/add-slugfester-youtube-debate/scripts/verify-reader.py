"""Private controller precheck for a single isolated worker. Never copy raw logs."""
import argparse
import json
from pathlib import Path
import re
import subprocess

ROOT = Path("docs/assessment-production/standalone-debates-v1")
ROLES = {"inventory": "inventory", "publication": "publication", "adjudication": "adjudication",
         "judgments/pass-a": "primary", "judgments/pass-b": "primary"}
for suffix in ("pass-a", "pass-b", "adjudication"):
    ROLES["publication/rhetorical-tag-review-1/"+suffix] = (
        "rhetorical-adjudication" if suffix == "adjudication" else "rhetorical")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def strings(value):
    if isinstance(value, str):
        yield value
        if value.strip().startswith(("[", "{")):
            try:
                parsed = json.loads(value)
            except ValueError:
                return
            yield from strings(parsed)
    elif isinstance(value, list):
        for part in value:
            yield from strings(part)
    elif isinstance(value, dict):
        for key in ("text", "output", "content", "value"):
            yield from strings(value.get(key))


def ranges(numbers):
    result = []
    for n in sorted(numbers):
        if result and n == result[-1][1]+1:
            result[-1][1] = n
        else:
            result.append([n, n])
    return result


def inspect(rows, planpath, plan, source, agent, parent):
    meta, = [r["payload"] for r in rows if r["type"] == "session_meta"]
    require(meta["agent_path"] == agent and meta["parent_thread_id"] == parent
            and meta["id"] != parent, "Verify the worker and parent chat")
    models = {(r["payload"]["model"], r["payload"].get("effort")) for r in rows if r["type"] == "turn_context"}
    require(models == {(plan["model"]["model"], plan["model"]["reasoningEffort"])}, "Wrong model or effort")
    packet, = plan["allowedInputs"]
    lines = source.split("\n")
    missing = set(range(1, len(lines)+1))
    calls, tools = {}, []
    for row in rows:
        q = row["payload"]
        if row["type"] != "response_item":
            continue
        if q.get("type") in ("function_call", "custom_tool_call"):
            require(q["call_id"] not in calls, "Duplicate call ID")
            args = q.get("arguments", q.get("input", ""))
            calls[q["call_id"]] = args
            tools.append([q["call_id"], q["name"]])
        elif q.get("type") in ("function_call_output", "custom_tool_call_output"):
            args = calls.get(q["call_id"], "")
            if str(planpath) not in args or "standalone-workflow.mjs read" not in args:
                continue
            for part in strings(q["output"]):
                batch = set()
                for line in part.split("\n"):
                    numbered = re.fullmatch(r"(\d+)\t(.*)", line)
                    if numbered:
                        n = int(numbered[1])
                        if 1 <= n <= len(lines) and numbered[2] == lines[n-1]:
                            batch.add(n)
                    footer = re.fullmatch(r"Lines (\d+)–(\d+) of (\d+); input (.+)", line)
                    if footer:
                        a, b, count = map(int, footer.groups()[:3])
                        if (footer[4] == packet["path"] and count == len(lines)
                                and 1 <= a <= b <= count and b-a < 300):
                            missing.difference_update(batch.intersection(range(a, b+1)))
                        batch.clear()
    return {"worker": meta["id"], "tools": tools, "numberedLines": len(lines),
            "missingRanges": ranges(missing)}


def main():
    parser = argparse.ArgumentParser()
    for field in ("debate", "session", "agent", "parent"):
        parser.add_argument("--"+field, required=True)
    parser.add_argument("--role", choices=ROLES, required=True)
    parser.add_argument("--stage", choices=["inspect", "reading", "complete"], default="inspect")
    args = parser.parse_args()
    require(re.fullmatch(r"\d{3,}", args.debate), "Check debate number")
    base = ROOT/("debate-"+args.debate)
    folder = base/args.role
    planpath = folder/"execution-plan.json"
    require(planpath.resolve() == planpath.absolute(), "Check plan location")
    plan = json.loads(planpath.read_text())
    require(plan["debateNumber"] == args.debate and plan["phase"] == ROLES[args.role] and
            Path(plan["portableOutputPath"]).parent == folder and plan["fullReadRequiredForAllAllowedInputs"],
            "Check the role and plan")
    reader = base/"workflow"/plan["phase"]/"reader.txt"
    require(plan["allowedInputs"][0]["path"] == str(reader), "Unexpected input")
    session = Path(args.session).resolve(strict=True)
    require(session.is_relative_to((Path.home()/".codex/sessions").resolve()) and session.suffix == ".jsonl",
            "Use a genuine local Codex worker record")
    rows = [json.loads(line) for line in session.read_bytes().splitlines()]
    info = inspect(rows, planpath, plan, reader.read_text(), args.agent, args.parent)
    if args.stage == "inspect":
        print(json.dumps(info))
        return
    require(not info["missingRanges"], "Read missing numbered lines with their footers before authentication")
    reading = folder/"reading-release.json"
    output = reading if args.stage == "reading" else folder/"execution.json"
    require(not output.exists() and not output.is_symlink(), "Preserve the existing receipt")
    if args.stage == "complete":
        original = json.loads(reading.read_text())
        require(original["sessionSnapshot"]["sessionId"] == info["worker"] and
                original["agentPath"] == args.agent, "Worker changed after release")
    subprocess.run(["node", "scripts/standalone-workflow.mjs", "authenticate", "--debate", args.debate,
                    "--plan", str(planpath), "--session", str(session), "--agent", args.agent,
                    "--stage", args.stage, "--output", str(output)], check=True)


if __name__ == "__main__":
    main()

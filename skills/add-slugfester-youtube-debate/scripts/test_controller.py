"""Disposable fixtures only. No production access, disk images, browsers or releases."""
from pathlib import Path
import hashlib
import json
import os
import runpy
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

HERE = Path(__file__).parent
reader = runpy.run_path(str(HERE/"verify-reader.py"))
package = runpy.run_path(str(HERE/"package-audit.py"))
browser = runpy.run_path(str(HERE/"browser-evidence.py"))


class ControllerTools(unittest.TestCase):
    def test_repeated_lines_require_distinct_positions_and_matching_footer(self):
        plan = {"model": {"model": "fixture", "reasoningEffort": "low"}, "allowedInputs": [{"path": "reader"}]}
        rows = [{"type": "session_meta", "payload": {"agent_path": "/worker", "parent_thread_id": "root", "id": "child"}},
                {"type": "turn_context", "payload": {"model": "fixture", "effort": "low"}},
                {"type": "response_item", "payload": {"type": "custom_tool_call", "name": "exec",
                 "call_id": "1", "input": "node scripts/standalone-workflow.mjs read --plan plan"}},
                {"type": "response_item", "payload": {"type": "custom_tool_call_output", "call_id": "1"}}]

        def missing(text):
            rows[-1]["payload"]["output"] = [{"text": json.dumps({"output": text})}]
            return reader["inspect"](rows, "plan", plan, "same\nsame\n", "/worker", "root")["missingRanges"]

        self.assertEqual(missing("1\tsame\n3\t\nLines 1–3 of 3; input reader"), [[2, 2]])
        self.assertEqual(missing("1\tsame\n2\tsame\n3\t\nLines 1–3 of 3; input reader"), [])
        self.assertEqual(missing("1\tsame\n2\tsame\n3\t\nLines 1–3 of 3; input other"), [[1, 3]])
        rows[0]["payload"]["parent_thread_id"] = "wrong"
        with self.assertRaises(ValueError):
            missing("")

    def test_storage_reserve_and_concurrent_exports(self):
        unit, select = package["GIB"], package["select"]
        self.assertEqual(select(2*unit, 55*unit), "internal")
        self.assertEqual(select(2*unit, 54*unit, 100*unit), "SANDISK-APFS")
        self.assertEqual(select(2*unit, 65*unit, 100*unit, True), "SANDISK-APFS")
        with self.assertRaises(ValueError):
            select(2*unit, 51*unit, 52*unit)

    def test_export_rejects_changed_tree_log_and_caches(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            (root/"01.log").write_bytes(b"ok")
            data = dict(source="index", tree="expected", commit=None)
            inputs = dict(data, copiedUntrackedFiles=0, committedOrStagedFilesOnly=True, localCachesPresent=False)
            result = dict(status="passed", exitCode=0, log=dict(bytes=2, sha256=hashlib.sha256(b"ok").hexdigest()),
                          command=["node", "scripts/audit-assessment-production-standalone-v1.mjs", "--audit", "--repository-only"])
            report = dict(inputs=inputs, status="passed", results=[result], commandsSkipped=0, startedAt="t1", finishedAt="t2")
            path = root/"run.json"
            path.write_text(json.dumps(report))
            verify = package["verify"]
            with patch.dict(verify.__globals__, git=lambda *_: "expected"):
                verify(data, root)
                with self.assertRaises(ValueError):
                    verify({**data, "tree": "wrong"}, root)
                (root/"01.log").write_bytes(b"no")
                with self.assertRaises(ValueError):
                    verify(data, root)
                (root/"01.log").write_bytes(b"ok")
                inputs["localCachesPresent"] = True
                path.write_text(json.dumps(report))
                with self.assertRaises(ValueError):
                    verify(data, root)

    def test_missing_capture_wrong_score_or_failed_interaction(self):
        d = {"number": "123", "id": "sample", "sections": [{"score": {"pro": 74, "con": 75}}]}
        cfg = {"prefix": "test", "origin": "local"}
        graph = dict(eachDebateMatched=True, noScoreCalculation=True, debateNumber="123", contribution=[74, 75],
                     buckets=[{"range": "74–75", "count": 2}], sectionSideScores=2)
        prep = dict(graph=graph, scopeCases=1)
        views = browser["VIEWS"]
        static = dict(status="passed-static-source-scope", observations=[
            dict(debateNumber="123", viewport=v, noticeBeforeScores=True, noticeExact=True) for v in views],
            screenshots=["output/playwright/test-static-"+str(v["width"])+".png" for v in views])
        files = ["search", "rankings"]
        for device in ["desktop", "mobile"]:
            files += [device+"-"+state for state in ["header", "source-scope", "critique", "ai-closed", "ai-open",
                                                      "reinforcements", "backend", "one-profile", "two-profile"]]
        obs = [dict(viewport=v, size=dict(viewport=v["width"], width=v["width"], broken=[]),
                    scopeDisclosure={"beforeScores": True}, cards=1, sections=1, acceptedTags=0, profiles=[1, 2],
                    graph=graph, exactPublicationText=True, exactAiText=True, exactTimestampLinks=True,
                    critiquePointerEnterSpace=True, accordionPointerEnterSpace=True, immediateDistantControlAfterCritique=True)
               for v in views]
        interactive = dict(status="passed-exact-publication-browser-replay", debateNumber="123", debateId="sample",
                           origin="local", errors=[], resources=[], sitemap=True, observations=obs,
                           routes=["/", "/rankings/", "/search/", "/topics/test/"],
                           screenshots=["output/playwright/test-"+n+".png" for n in files])
        result = dict(static=static, interactive=interactive)

        def validate():
            return browser["validate"](cfg, result, prep, d, 1, 0)

        self.assertEqual(len(validate()), 22)
        d["sections"][0]["score"]["con"] = 74
        with self.assertRaises(ValueError):
            validate()
        d["sections"][0]["score"]["con"] = 75
        obs[1]["exactPublicationText"] = False
        with self.assertRaises(ValueError):
            validate()
        obs[1]["exactPublicationText"] = True
        interactive["screenshots"].pop()
        with self.assertRaises(ValueError):
            validate()

    def test_write_once_and_symlink_protection(self):
        with TemporaryDirectory() as temp:
            original = Path.cwd()
            try:
                os.chdir(temp)
                path = Path("evidence")
                browser["save"](path, b"original")
                with self.assertRaises(ValueError):
                    browser["save"](path, b"different")
                Path("link").symlink_to(path)
                with self.assertRaises(ValueError):
                    browser["save"](Path("link"), b"original")
                self.assertEqual(path.read_bytes(), b"original")
            finally:
                os.chdir(original)


if __name__ == "__main__":
    unittest.main()

"""Choose temporary storage. Only the maintained release runner audits the package."""
import argparse
from datetime import datetime, timezone
import fcntl
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import shutil
import subprocess as sp
import tempfile
import uuid

GIB = 2**30
INTERNAL = Path("/private/tmp")
EXTERNAL = Path("/Volumes/SANDISK SSD")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def now():
    return datetime.now(timezone.utc).isoformat()


def store(file, value):
    with file.open("x") as f:
        json.dump(value, f, indent=2)
        f.write("\n")


def git(*args):
    return sp.check_output(["git", *args]).decode().strip()


def volume(path):
    info = plistlib.loads(sp.check_output(["diskutil", "info", "-plist", str(path)]))
    require(path.is_mount() and path.resolve() == path and info["MountPoint"] == str(path)
            and info["VolumeUUID"], "Unverified mount")
    return info


def select(size, internal_free, external_free=0, busy=False):
    # Allow tar headers, file-system allocation and concurrent local work.
    needed = 50*GIB + 2*size + GIB
    if internal_free >= needed and not busy:
        return "internal"
    require(external_free >= needed, "Insufficient reserved export space")
    return "SANDISK-APFS"


def plan(source, busy=False):
    tree = git("write-tree") if source == "index" else git("rev-parse", "HEAD^{tree}")
    listing = git("ls-tree", "-rl", tree)
    size = sum(map(int, re.findall(r"^\d+ \w+ \w+\s+(\d+)\t", listing, re.M)))
    require(size > 0, "Expected a nonempty package")
    free = shutil.disk_usage(INTERNAL).free
    data = dict(tree=tree, source=source, bytes=size, internalFree=free,
                commit=git("rev-parse", "HEAD") if source == "HEAD" else None)
    if busy or free < 51*GIB + 2*size:
        require(EXTERNAL.is_mount(), "Internal reserve too low or busy. Mount the SANDISK SSD for clean exports.")
        data.update(externalUUID=volume(EXTERNAL)["VolumeUUID"], externalFree=shutil.disk_usage(EXTERNAL).free)
    data["storage"] = select(size, free, data.get("externalFree", 0), busy)
    return data


def mounts(image):
    images = plistlib.loads(sp.check_output(["hdiutil", "info", "-plist"]))["images"]
    return [item for item in images if Path(item["image-path"]).resolve() == image]


def owned(image, mp, name):
    items = mounts(image)
    require(len(items) == 1 and [entity.get("mount-point") for entity in items[0]["system-entities"]
            if entity.get("mount-point")] == [str(mp)], "Cannot verify image ownership")
    info = volume(mp)
    require(info["FilesystemType"].lower() == "apfs" and info["VolumeName"] == name, "Wrong scratch volume")
    return info["VolumeUUID"]


def external(data, journal, run):
    drive_id = data["externalUUID"]
    require(volume(EXTERNAL)["VolumeUUID"] == drive_id, "Drive changed")
    name = "sf-" + uuid.uuid4().hex[:16]
    work = Path(tempfile.mkdtemp(dir=EXTERNAL, prefix=name+"-"))
    mp = Path(tempfile.mkdtemp(dir=INTERNAL, prefix=name+"-"))
    image = work / "export.sparseimage"
    store(journal, {**data, "name": name, "image": str(image), "mount": str(mp)})
    capacity = max(64, 54 + (2*data["bytes"])//GIB)
    sp.run(["hdiutil", "create", "-quiet", "-type", "SPARSE", "-size", str(capacity)+"g",
            "-volname", name, "-fs", "APFS", str(image)], check=True)
    inode = image.lstat().st_ino
    sp.run(["hdiutil", "attach", "-quiet", "-nobrowse", "-noautoopen", "-mountpoint",
            str(mp), str(image)], check=True)
    mounted = owned(image, mp, name)
    data["scratchUUID"] = mounted
    try:
        require(shutil.disk_usage(mp).free >= 50*GIB+2*data["bytes"], "Image reserve too low")
        run(mp)
    finally:
        require(owned(image, mp, name) == mounted, "Mount changed. Preserve the image.")
        sp.run(["hdiutil", "detach", str(mp), "-quiet"], check=True)
        require(not mp.is_mount() and not mounts(image) and volume(EXTERNAL)["VolumeUUID"] == drive_id
                and image.resolve() == image and image.lstat().st_ino == inode, "Check image before cleanup")
        if mp.exists():
            mp.rmdir()
        image.unlink()
        work.rmdir()
        data["cleaned"] = not image.exists() and not work.exists() and not mp.exists()


def verify(data, out):
    report = json.loads((out/"run.json").read_text())
    require(report["status"] == "passed" and report["commandsSkipped"] == 0, "Package audit failed")
    expected = {k: data[k] for k in ("tree", "source", "commit")}
    expected.update(committedOrStagedFilesOnly=True, copiedUntrackedFiles=0, localCachesPresent=False)
    require(report["inputs"] == expected, "Package identity changed")
    result, = report["results"]
    log = (out/"01.log").read_bytes()
    require(result["command"] == ["node", "scripts/audit-assessment-production-standalone-v1.mjs",
                                  "--audit", "--repository-only"] and result["status"] == "passed"
            and result["exitCode"] == 0 and len(log) == result["log"]["bytes"]
            and hashlib.sha256(log).hexdigest() == result["log"]["sha256"], "Registry audit or log mismatch")
    tree = git("write-tree") if data["source"] == "index" else git("rev-parse", "HEAD^{tree}")
    require(tree == data["tree"] and (not data["commit"] or git("rev-parse", "HEAD") == data["commit"]),
            "Source changed during package audit")
    data.update(auditAt=report["startedAt"], auditEnd=report["finishedAt"], logSha256=result["log"]["sha256"])


def execute(video, source, busy):
    start = now()
    data = plan(source, busy)
    root = Path.cwd()/".assessment-cache"/("intake-"+video)/"exports"
    require(root.resolve() == root, "Expected a private local cache")
    root.mkdir(parents=True, exist_ok=True)
    key = source+"-"+uuid.uuid4().hex
    out = root/key
    data.update(startedAt=start, output=str(out), status="incomplete", cleaned=False)
    journal = root/(key+".scratch.json")
    receipt = root/(key+".receipt.json")

    def run(directory):
        sp.run(["node", "scripts/standalone-release.mjs", "package", "--source", source,
                "--output", str(out)], env={**os.environ, "TMPDIR": str(directory)}, check=True)
        verify(data, out)

    try:
        if data["storage"] == "internal":
            path = Path(tempfile.mkdtemp(dir=INTERNAL, prefix="slugfester-export-"))
            store(journal, {**data, "scratch": str(path)})
            try:
                run(path)
            finally:
                path.rmdir()
                data["cleaned"] = not path.exists()
        else:
            external(data, journal, run)
        require(data["cleaned"], "Unverified cleanup")
        data["status"] = "passed"
    finally:
        data["finishedAt"] = now()
        store(receipt, data)
        print(json.dumps({"receipt": str(receipt), **data}))


def reconcile(number, source):
    """Compare the staged/committed tree with checkout evidence without staging anything."""
    require(re.fullmatch(r"\d{3,}", number or ""), "Supply --debate NNN")
    base = "docs/assessment-production/standalone-debates-v1"
    root = base+"/debate-"+number
    tree = git("write-tree") if source == "index" else git("rev-parse", "HEAD^{tree}")
    listing = git("ls-tree", "-r", "-z", tree)
    files = {}
    private = []
    for line in listing.rstrip("\0").split("\0"):
        meta, path = line.split("\t", 1)
        if path.startswith((".assessment-cache/", "node_modules/", "output/transcribe/")):
            private.append(path)
        if path.startswith(root+"/") or path == base+"/registry.json":
            mode, kind, digest = meta.split()
            require(mode in ("100644", "100755") and kind == "blob", "Check evidence file type")
            files[path] = digest
    require(root+"/manifest.json" in files and base+"/registry.json" in files, "Missing manifest or registry")
    changed, references, verified = [], set(), {}
    def collect(item):
        if isinstance(item, list):
            for obj in item:
                collect(obj)
        if not isinstance(item, dict):
            return
        path, sha = item.get("path"), item.get("sha256")
        if isinstance(path, str) and (path.startswith(root+"/") or path == base+"/registry.json") and isinstance(sha, str):
            references.add((path, sha))
        for obj in item.values():
            collect(obj)

    for name, digest in files.items():
        path = Path(name)
        if not path.is_file() or path.resolve() != path.absolute():
            changed.append(name)
            continue
        data = path.read_bytes()
        blob = b"blob "+str(len(data)).encode()+b"\0"+data
        if hashlib.new("sha1" if len(digest) == 40 else "sha256", blob).hexdigest() != digest:
            changed.append(name)
            continue
        verified[name] = hashlib.sha256(data).hexdigest()
        if name.endswith(".json") and name != base+"/registry.json":
            collect(json.loads(data))
    manifest = json.loads((Path(root)/"manifest.json").read_bytes())
    registry = json.loads((Path(base)/"registry.json").read_bytes())
    entry, = [e for e in registry["debates"] if e["debateNumber"] == number]
    require(entry["root"] == root and all(entry[k] == manifest[k] for k in ("debateNumber", "debateId", "videoId")),
            "Registry mismatch")
    missing = sorted({p for p, _ in references if p not in files})
    other_versions = sorted({p for p, sha in references if p in verified and verified[p] != sha})
    unlisted = sorted(str(p) for p in Path(root).rglob("*") if (p.is_file() or p.is_symlink()) and str(p) not in files)
    require(tree == (git("write-tree") if source == "index" else git("rev-parse", "HEAD^{tree}")), "Tree changed")
    return dict(tree=tree, source=source, debateNumber=number, filesCompared=len(verified), references=len(references),
                omittedReferences=missing, changed=changed, checkPreservedVersions=other_versions,
                reviewUnlisted=unlisted, privatePaths=private)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["plan", "package", "reconcile"])
    parser.add_argument("--source", choices=["index", "HEAD"])
    parser.add_argument("--video")
    parser.add_argument("--debate")
    args = parser.parse_args()
    if args.action == "reconcile":
        require(args.source, "Supply --source index|HEAD")
        result = reconcile(args.debate, args.source)
        print(json.dumps(result))
        require(not any(result[k] for k in ("changed", "omittedReferences", "privatePaths")),
                "Inspect staged evidence before exporting")
        return
    if args.action == "plan":
        print(json.dumps(plan(args.source or "HEAD")))
        return
    require(args.source and re.fullmatch(r"[\w-]{11}", args.video or "", re.ASCII), "Use --video ID --source index|HEAD")
    # One local export at a time. Concurrent runs can use independent external images.
    folder = Path.home()/"Library"/"Application Support"/"SlugfesterTiming"
    folder.mkdir(parents=True, exist_ok=True)
    with (folder/"internal-export.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            busy = False
        except BlockingIOError:
            busy = True
        execute(args.video, args.source, busy)


if __name__ == "__main__":
    main()

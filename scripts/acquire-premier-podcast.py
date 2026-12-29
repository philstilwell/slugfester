"""Resolve Premier Plus episode metadata. Keep the publisher recording private."""
import argparse
import datetime
import hashlib
import html
import json
from pathlib import Path
import re
import subprocess
import urllib.parse
import xml.etree.ElementTree as ET


def get(url, destination=None):
    cmd = ["curl", "-fsSL", "--max-redirs", "5", "--max-time", "150",
           "--proto", "=https", "--proto-redir", "=https"]
    if destination:
        cmd += ["--output", str(destination), "--max-filesize", "300000000"]
    return subprocess.check_output(cmd + [url])


def identify(page, canonical):
    title = re.search(r'<meta property="og:title" content="([^"]+)"', page)
    date = re.search(r"Released on (\d+ \w+ \d{4})", page)
    match = re.search(r"""src:\s*'(https:[^']+?\.mp3[^']*)'""", page)
    if not (title and date and match):
        raise ValueError("Missing Premier title, date or original MP3")
    audio = html.unescape(json.loads('"' + match[1] + '"'))
    parsed = urllib.parse.urlsplit(audio)
    if parsed.scheme != "https" or parsed.netloc != "pcr-od.streamguys1.com" or parsed.fragment:
        raise ValueError("Unexpected publisher enclosure")
    if not re.fullmatch(r"/[a-zA-Z0-9_-]+/[a-zA-Z0-9_.%-]+\.mp3", parsed.path):
        raise ValueError("Unexpected publisher audio path")
    return dict(pageTitle=html.unescape(title[1]), released=date[1],
                podcast=dict(episodeUrl=canonical, audioUrl=audio))


def verify_feed(meta, feed):
    items = [i for i in ET.fromstring(feed).findall("./channel/item")
             if any(e.get("url") == meta["podcast"]["audioUrl"] for e in i.findall("enclosure"))]
    if len(items) != 1:
        raise ValueError("Expected exactly one publisher feed match")
    item = items[0]
    title = item.findtext("title")
    if not title or not meta["pageTitle"].startswith(title):
        raise ValueError("Page and feed titles differ")
    meta.update(title=title, guid=item.findtext("guid"), published=item.findtext("pubDate"),
                duration=item.findtext("{*}duration"), transcripts=[x.get("url") for x in item.findall("{*}transcript")])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("episode")
    parser.add_argument("--recording", action="store_true", help="Save original audio once after reviewing metadata")
    args = parser.parse_args()
    intake = json.loads(subprocess.check_output(["node", "scripts/standalone-release.mjs",
                                                 "intake", "--url", args.episode]))
    if intake.get("sourceType") != "premier" or intake["status"] != "new-source-review-needed":
        raise SystemExit("Only use for new Premier episodes. Inspect intake to resume existing work.")
    canonical, key = intake["canonicalUrl"], intake["videoId"]
    folder = Path(".assessment-cache") / ("intake-" + key)
    folder.mkdir(parents=True, exist_ok=True)
    receipt = folder / "premier.json"
    if not args.recording:
        raw = get(canonical)
        meta = identify(raw.decode(), canonical)
        meta.update(videoId=key, pageSha256=hashlib.sha256(raw).hexdigest(),
                    retrievedAt=datetime.datetime.now(datetime.timezone.utc).isoformat())
        if canonical.startswith("https://www.premier.plus/unbelievable/"):
            meta["feed"] = "https://pcr-rss.streamguys1.com/the-unbelievable/unbelievable.xml"
            verify_feed(meta, get(meta["feed"]))
        with receipt.open("x") as f:
            json.dump(meta, f, indent=2, ensure_ascii=False)
        print(json.dumps(meta))
        return
    meta = json.loads(receipt.read_text())
    current = identify(get(canonical).decode(), canonical)
    if meta["videoId"] != key or any(meta[k] != v for k, v in current.items()):
        raise ValueError("Episode changed since review")
    target = folder / "original.mp3"
    part = target.with_suffix(".mp3.part")
    if target.exists() or (folder / "recording.json").exists():
        raise FileExistsError("Preserve and authenticate the prior recording")
    part.touch(exist_ok=False)
    get(meta["podcast"]["audioUrl"], part)
    info = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries",
                      "format=duration,size:stream=codec_type,codec_name", "-of", "json", str(part)]))
    if not any(s["codec_name"] == "mp3" for s in info["streams"]) or float(info["format"]["duration"]) <= 0:
        raise ValueError("Expected a playable MP3 recording")
    info.update(videoId=key, sha256=hashlib.sha256(part.read_bytes()).hexdigest(),
                metadataSha256=hashlib.sha256(receipt.read_bytes()).hexdigest(),
                retrievedAt=datetime.datetime.now(datetime.timezone.utc).isoformat())
    part.rename(target)
    with (folder / "recording.json").open("x") as f:
        json.dump(info, f, indent=2)
    print(json.dumps(info))


if __name__ == "__main__":
    main()

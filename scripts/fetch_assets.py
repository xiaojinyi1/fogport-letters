"""Download the CC0 Kenney asset packs listed in the design document.

Only plain GET requests are used. Each pack page exposes a `download-link`
endpoint that hands out a signed URL; the signed URL is fetched right away.
"""
import json
import os
import sys
import urllib.request
import http.cookiejar
import zipfile

UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0 Safari/537.36"
)

PACKS = [
    "tiny-town",
    "rpg-urban-pack",
    "tiny-dungeon",
    "pirate-pack",
    "monochrome-pirates",
    "pixel-ui-pack",
    "ui-pack-rpg-expansion",
    "fantasy-ui-borders",
    "board-game-icons",
    "rpg-audio",
    "interface-sounds",
    "music-jingles",
]

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, ".tmp", "kenney")
os.makedirs(CACHE, exist_ok=True)

jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
opener.addheaders = [("User-Agent", UA), ("Accept-Language", "en-US,en;q=0.9")]


def get(url, referer=None):
    req = urllib.request.Request(url)
    if referer:
        req.add_header("Referer", referer)
    with opener.open(req, timeout=90) as r:
        return r.read()


def fetch(slug):
    page = f"https://kenney.nl/assets/{slug}"
    get(page)
    ident = ("assets/" + slug).encode("utf-8").hex()
    raw = get(f"https://kenney.nl/download-link/{ident}", referer=page)
    data = json.loads(raw.decode("utf-8"))
    url = data["url"]
    blob = get(url, referer=page)
    if not blob.startswith(b"PK"):
        raise RuntimeError(f"{slug}: downloaded payload is not a zip")
    zip_path = os.path.join(CACHE, f"{slug}.zip")
    with open(zip_path, "wb") as f:
        f.write(blob)
    out = os.path.join(CACHE, slug)
    os.makedirs(out, exist_ok=True)
    with zipfile.ZipFile(zip_path) as z:
        z.extractall(out)
    print(f"{slug}: {len(blob)/1024/1024:.1f} MB", flush=True)
    return zip_path


if __name__ == "__main__":
    wanted = sys.argv[1:] or PACKS
    for slug in wanted:
        try:
            fetch(slug)
        except Exception as exc:  # noqa: BLE001 - keep going, report at the end
            print(f"FAILED {slug}: {exc}", flush=True)

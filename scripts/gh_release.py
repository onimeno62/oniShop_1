#!/usr/bin/env python3
"""Create/update a GitHub prerelease and upload the APK asset.

Env:
  GH_TOKEN    (required)
  TAG         release tag, default v1.0.0-beta.3
  NAME        release title, default "oniShop1 <TAG>"
  BODY_FILE   markdown body file, default /home/z/my-project/.release-body.md
  APK_FILE    APK to upload, default apk/out/oniShop1-<tag-without-v>.apk
  DEPRECATE   "1" -> only PATCH the release body (mark superseded), no asset upload
"""
import json
import os
import pathlib
import urllib.request

T = os.environ["GH_TOKEN"]
REPO = "onimeno62/oniShop_1"
TAG = os.environ.get("TAG", "v1.0.0-beta.3")
NAME = os.environ.get("NAME", f"oniShop1 {TAG}")
BODY = pathlib.Path(os.environ.get("BODY_FILE",
        "/home/z/my-project/.release-body.md")).read_text(encoding="utf-8")
DEPRECATE = os.environ.get("DEPRECATE") == "1"


def api(url, data=None, headers=None, method=None):
    req = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    req.add_header("Authorization", f"Bearer {T}")
    req.add_header("Accept", "application/vnd.github+json")
    with urllib.request.urlopen(req) as r:
        raw = r.read()
        return json.loads(raw.decode()) if raw else None


payload = json.dumps({
    "tag_name": TAG,
    "target_commitish": "main",
    "name": NAME,
    "prerelease": True,
    "body": BODY,
}).encode()

try:
    rel = api(f"https://api.github.com/repos/{REPO}/releases/tags/{TAG}")
    rel = api(f"https://api.github.com/repos/{REPO}/releases/{rel['id']}",
              data=payload, headers={"Content-Type": "application/json"},
              method="PATCH")
    print("updated existing release:", rel["id"])
except Exception:
    rel = api(f"https://api.github.com/repos/{REPO}/releases",
              data=payload, headers={"Content-Type": "application/json"},
              method="POST")
    print("created release:", rel["id"])

if DEPRECATE:
    print("body patched (deprecated). html_url:", rel.get("html_url"))
    raise SystemExit(0)

rid = rel["id"]
apk_name = "oniShop1-" + TAG.lstrip("v") + ".apk"

try:
    for a in api(f"https://api.github.com/repos/{REPO}/releases/{rid}/assets") or []:
        if a["name"] == apk_name:
            api(f"https://api.github.com/repos/{REPO}/releases/assets/{a['id']}",
                method="DELETE")
            print("removed stale asset:", a["name"])
except Exception as e:
    print("asset pre-clean note:", e)

apk = pathlib.Path(os.environ.get("APK_FILE",
        f"/home/z/my-project/apk/out/{apk_name}")).read_bytes()
req = urllib.request.Request(
    f"https://uploads.github.com/repos/{REPO}/releases/{rid}/assets?name={apk_name}",
    data=apk,
    headers={"Authorization": f"Bearer {T}",
             "Content-Type": "application/vnd.android.package-archive"},
    method="POST",
)
with urllib.request.urlopen(req) as r:
    asset = json.loads(r.read().decode())
print("asset:", asset.get("browser_download_url"))
print("asset size:", asset.get("size"), "state:", asset.get("state"))
print("html_url:", rel.get("html_url"))

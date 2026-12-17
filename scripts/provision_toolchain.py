#!/usr/bin/env python3
"""Re-provision the Android build toolchain under analysis/android-sdk.

The sandbox may wipe analysis/ between sessions (large binaries); app source,
node_modules and apk/oniisho.keystore survive. This rebuilds the exact layout
apk/build.sh expects:
  analysis/android-sdk/bt/android-14/{aapt2,d8,zipalign,apksigner,lib/}
  analysis/android-sdk/plat/android-34/android.jar
  analysis/android-sdk/ecj.jar
  analysis/android-sdk/webkit-jars/{classes.jar,annotation-jvm.jar}
  analysis/android-sdk/core-jars/core-1.13.1.aar  (+ core-pair.jar subset)
"""
import io
import os
import shutil
import stat
import urllib.request
import zipfile

SDK = "/home/z/my-project/analysis/android-sdk"


def fetch(url, dest=None):
    print("GET", url, flush=True)
    req = urllib.request.Request(url, headers={"User-Agent": "oniShop1-build/1.0"})
    with urllib.request.urlopen(req, timeout=300) as r:
        data = r.read()
    if dest:
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, "wb") as f:
            f.write(data)
        print("   saved:", dest, len(data), "bytes")
    return data


def chmodx(path):
    st = os.stat(path)
    os.chmod(path, st.st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)


# 1) build-tools r34 (zip inner dir is android-14 -> keep that name)
BT = f"{SDK}/bt/android-14"
NEEDED = ["aapt2", "d8", "zipalign", "apksigner"]
if all(os.path.isfile(f"{BT}/{x}") for x in NEEDED):
    print("build-tools: present")
else:
    data = None
    for u in ("https://dl.google.com/android/repository/build-tools_r34-linux.zip",
              "https://dl.google.com/android/repository/build-tools_r33-linux.zip",
              "https://dl.google.com/android/repository/build-tools_r35-linux.zip"):
        try:
            data = fetch(u)
            break
        except Exception as e:
            print("   failed:", e)
    if data is None:
        raise SystemExit("build-tools download failed")
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        z.extractall(f"{SDK}/bt")
    inner = [d for d in os.listdir(f"{SDK}/bt")
             if os.path.isdir(f"{SDK}/bt/{d}")]
    if inner and inner[0] != "android-14":
        os.rename(f"{SDK}/bt/{inner[0]}", BT)
    for x in NEEDED:
        chmodx(f"{BT}/{x}")
    print("build-tools ready:", sorted(os.listdir(BT))[:10])

# 2) platform android-34 (android.jar)
PJ = f"{SDK}/plat/android-34/android.jar"
if os.path.isfile(PJ):
    print("platform: present")
else:
    import re
    cands = []
    try:
        idx = fetch("https://dl.google.com/android/repository/repository2-3.xml")
        cands = sorted(set(m.decode() for m in
                           re.findall(rb"[A-Za-z0-9._-]*platform-34[A-Za-z0-9._-]*\.zip", idx)))
        print("   index candidates:", cands)
    except Exception as e:
        print("   index fetch failed:", e)
    if not cands:
        cands = ["platform-34-ext7_r03.zip", "platform-34-ext7_r02.zip",
                 "platform-34-ext7_r01.zip"]
    data = None
    for name in cands:
        try:
            data = fetch(f"https://dl.google.com/android/repository/{name}")
            break
        except Exception as e:
            print("   failed:", e)
    if data is None:
        raise SystemExit("platform download failed")
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        z.extractall(f"{SDK}/plat")
    hits = []
    for root, _, files in os.walk(f"{SDK}/plat"):
        if "android.jar" in files:
            hits.append(os.path.join(root, "android.jar"))
    if not hits:
        raise SystemExit("android.jar not found in platform zip")
    os.makedirs(os.path.dirname(PJ), exist_ok=True)
    shutil.copy2(hits[0], PJ)
    print("platform ready:", os.path.getsize(PJ), "bytes")

# 3) ecj compiler
if not os.path.isfile(f"{SDK}/ecj.jar"):
    fetch("https://repo1.maven.org/maven2/org/eclipse/jdt/ecj/3.33.0/ecj-3.33.0.jar",
          f"{SDK}/ecj.jar")
else:
    print("ecj: present")

# 4) androidx.webkit classes + androidx.annotation
WJ = f"{SDK}/webkit-jars"
os.makedirs(WJ, exist_ok=True)
if not os.path.isfile(f"{WJ}/classes.jar"):
    aar = fetch("https://maven.google.com/androidx/webkit/webkit/1.11.0/webkit-1.11.0.aar")
    with zipfile.ZipFile(io.BytesIO(aar)) as z:
        with open(f"{WJ}/classes.jar", "wb") as f:
            f.write(z.read("classes.jar"))
    print("webkit classes.jar extracted")
else:
    print("webkit: present")
if not os.path.isfile(f"{WJ}/annotation-jvm.jar"):
    fetch("https://maven.google.com/androidx/annotation/annotation-jvm/1.6.0/"
          "annotation-jvm-1.6.0.jar", f"{WJ}/annotation-jvm.jar")
else:
    print("annotation: present")

# 5) androidx.core (for core-pair.jar subset)
CJ = f"{SDK}/core-jars"
os.makedirs(CJ, exist_ok=True)
if not os.path.isfile(f"{CJ}/core-1.13.1.aar"):
    fetch("https://maven.google.com/androidx/core/core/1.13.1/core-1.13.1.aar",
          f"{CJ}/core-1.13.1.aar")
else:
    print("core aar: present")

print("== running make_core_pair_jar ==")
os.system("python3 /home/z/my-project/scripts/make_core_pair_jar.py")
print("TOOLCHAIN READY")

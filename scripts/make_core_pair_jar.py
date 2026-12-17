#!/usr/bin/env python3
"""Extract androidx/core/util/* from the core AAR into a small runtime jar.

WebViewAssetLoader (androidx.webkit) references androidx.core.util.Pair at
runtime; the previous APK dexed only webkit + annotation, so the class was
missing → NoClassDefFoundError on launch. We ship just the small core/util
package (no other deps beyond androidx.annotation, which is already dexed).
"""
import zipfile

SRC = "/home/z/my-project/analysis/android-sdk/core-jars/core-1.13.1.aar"
OUT = "/home/z/my-project/analysis/android-sdk/core-jars/core-pair.jar"

with zipfile.ZipFile(SRC) as aar:
    inner = zipfile.ZipFile(aar.open("classes.jar"))
    names = sorted(
        n for n in inner.namelist()
        if n.startswith("androidx/core/util/") and not n.endswith("/")
    )
    print("core/util entries:")
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as out:
        for n in names:
            out.writestr(n, inner.read(n))
            print("  +" + n)
print("wrote", OUT)

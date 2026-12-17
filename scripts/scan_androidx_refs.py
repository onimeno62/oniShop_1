#!/usr/bin/env python3
"""Scan a JAR for referenced androidx.* classes (constant-pool UTF8 strings)."""
import zipfile, re, sys

jar = sys.argv[1]
prefix = sys.argv[2] if len(sys.argv) > 2 else "androidx/"
refs = {}
with zipfile.ZipFile(jar) as z:
    for n in z.namelist():
        if not n.endswith(".class"):
            continue
        data = z.read(n)
        found = set()
        for m in re.finditer(rb"Landroidx/[A-Za-z0-9/_$]+;", data):
            found.add(m.group(0).decode())
        for m in re.finditer(rb"androidx/[A-Za-z0-9/_$]+", data):
            found.add(m.group(0).decode())
        if found:
            refs[n] = found

interesting = {k: v for k, v in refs.items() if prefix.rstrip("/") in " ".join(v) or True}
print("=== classes referencing androidx/ ===")
for n in sorted(refs):
    ax = sorted(x for x in refs[n] if x.startswith("androidx/") and "/R" not in x)
    # only show classes that reference something beyond annotation
    non_ann = [x for x in ax if not x.startswith("androidx/annotation")]
    if non_ann:
        print(f"{n}:")
        for x in ax:
            print(f"   {x}")

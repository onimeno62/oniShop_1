#!/usr/bin/env python3
"""Mirror the local tracked tree into the gh-sync worktree and push.

The remote (onimeno62/oniShop_1) has an independent clean-snapshot history, so
we cannot push local branches directly. Instead: create a branch at the remote
HEAD, copy the exact local tracked file set over it (minus .env), commit and
fast-forward push. Result: remote tree == local tracked tree.
"""
import os
import shutil
import subprocess

LOCAL = "/home/z/my-project"
WT = "/tmp/ghsync"

files = subprocess.run(["git", "ls-files"], cwd=LOCAL, capture_output=True, text=True).stdout.split()

copied, skipped = 0, 0
for rel in files:
    if rel == ".env":
        skipped += 1
        continue  # never push secrets
    src = os.path.join(LOCAL, rel)
    if not os.path.isfile(src):
        skipped += 1
        continue
    dst = os.path.join(WT, rel)
    os.makedirs(os.path.dirname(dst) or dst, exist_ok=True)
    shutil.copy2(src, dst)
    copied += 1

wt_files = set(subprocess.run(["git", "ls-files"], cwd=WT, capture_output=True, text=True).stdout.split())
removed = 0
for rel in sorted(wt_files):
    if rel not in set(files):
        p = os.path.join(WT, rel)
        if os.path.exists(p):
            os.remove(p)
            removed += 1

print(f"copied {copied} files, removed {removed} stale files, skipped {skipped}")

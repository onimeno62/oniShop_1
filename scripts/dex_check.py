#!/usr/bin/env python3
"""Verify a classes.dex: every androidx/* or com/oniisho/* type referenced in the
dex's type table must also be defined in the dex's class_def table — except
framework-provided ones. Catches missing-library crashes BEFORE installing.

Usage: python3 dex_check.py <classes.dex> [<classes2.dex> ...]
Exit code 1 if any referenced-but-undefined app/library classes are found.
"""
import struct
import sys

# Types provided by the Android framework / boot classpath at runtime.
FRAMEWORK_PREFIXES = ("Landroid/", "Ljava/", "Ljavax/", "Landroidx/databinding/")


def parse_dex(path):
    with open(path, "rb") as f:
        data = f.read()
    if data[:4] not in (b"dex\n", b"dex\n"):
        raise SystemExit(f"{path}: not a dex file")

    def u32(off):
        return struct.unpack_from("<I", data, off)[0]

    string_ids_size, string_ids_off = u32(0x38), u32(0x3C)
    type_ids_size, type_ids_off = u32(0x40), u32(0x44)
    class_defs_size, class_defs_off = u32(0x60), u32(0x64)

    # string_data_item: uleb128 utf16 length, then MUTF-8 bytes (descriptors are ASCII)
    def get_string(idx):
        off = u32(string_ids_off + 4 * idx)
        # skip uleb128 length
        p = off
        while data[p] & 0x80:
            p += 1
        p += 1
        end = data.index(b"\x00", p)
        return data[p:end].decode("latin-1")

    types = [get_string(u32(type_ids_off + 4 * i)) for i in range(type_ids_size)]

    defined = set()
    for i in range(class_defs_size):
        off = class_defs_off + 32 * i
        defined.add(types[u32(off)])

    return set(types), defined


def main():
    all_types, defined = set(), set()
    for path in sys.argv[1:]:
        types, defs = parse_dex(path)
        all_types |= types
        defined |= defs

    missing = {}
    for t in sorted(all_types):
        if t in defined:
            continue
        if t.startswith(FRAMEWORK_PREFIXES):
            continue  # resolved from boot classpath at runtime
        missing.setdefault(t.split("/", 2)[0] + "/", []).append(t)

    print(f"defined classes: {len(defined)}")
    ok = True
    for prefix in ("Landroidx/", "Lcom/oniisho/", "Lorg/"):
        bad = [t for t in missing.get(prefix, [])]
        if bad:
            ok = False
            print(f"MISSING ({len(bad)}) referenced but not defined:")
            for t in bad[:40]:
                print("   -", t)
            if len(bad) > 40:
                print(f"   … and {len(bad)-40} more")
    sanity = "Landroidx/core/util/Pair;"
    print("Pair defined:", sanity in defined)
    print("MainActivity defined:", "Lcom/oniisho/app/MainActivity;" in defined)
    if not ok:
        raise SystemExit(1)
    print("DEX OK — no referenced-but-undefined androidx/com classes.")


if __name__ == "__main__":
    main()

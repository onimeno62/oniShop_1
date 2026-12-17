#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# oniShop1 v1.0.0-beta.2 APK build — no Gradle
# (aapt2 + ecj + d8 + zipalign + apksigner)
# Shell serves assets/www through androidx.webkit.WebViewAssetLoader at the
# stable origin https://localhost (localStorage survives app updates).
# Same package (com.oniisho.app) + same keystore as previous builds → in-place upgrade.
# ---------------------------------------------------------------------------
set -euo pipefail

ROOT=/home/z/my-project
SDK=$ROOT/analysis/android-sdk
BT=$SDK/bt/android-14
PLAT=$SDK/plat/android-34/android.jar
ECJ=$SDK/ecj.jar
WK=$SDK/webkit-jars
CORE=$SDK/core-jars/core-pair.jar
VER=1.0.0-beta.3

cd "$ROOT/apk"

echo "[1/7] compiling resources…"
rm -rf out gen classes sources.txt dexlist.txt
mkdir -p out gen classes
"$BT/aapt2" compile --dir res -o res.zip

echo "[2/7] linking resources + packaging assets…"
"$BT/aapt2" link -o out/unsigned.apk -I "$PLAT" \
  --manifest AndroidManifest.xml -R res.zip -A assets --java gen \
  --auto-add-overlay \
  --min-sdk-version 24 --target-sdk-version 34

echo "[3/7] compiling java…"
find java gen -name '*.java' > sources.txt
java -jar "$ECJ" -source 8 -target 8 -nowarn \
  -classpath "$PLAT:$WK/classes.jar:$WK/annotation-jvm.jar:$CORE" -d classes @sources.txt

echo "[4/7] dexing…"
find classes -name '*.class' > dexlist.txt
"$BT/d8" --release --lib "$PLAT" --min-api 24 --output out \
  "$WK/classes.jar" "$WK/annotation-jvm.jar" "$CORE" $(cat dexlist.txt)

echo "[5/7] packing classes.dex…"
(cd out && zip -q -u unsigned.apk classes.dex)

echo "[6/7] zipalign…"
"$BT/zipalign" -f 4 out/unsigned.apk out/aligned.apk

echo "[7/7] signing…"
"$BT/apksigner" sign \
  --ks oniisho.keystore --ks-pass pass:oniisho123 --ks-key-alias oniisho \
  --out "out/oniShop1-v$VER.apk" out/aligned.apk

"$BT/apksigner" verify --print-certs "out/oniShop1-v$VER.apk" | head -4
echo "BUILD OK → apk/out/oniShop1-v$VER.apk"

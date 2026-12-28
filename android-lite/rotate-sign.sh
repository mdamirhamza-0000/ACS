#!/usr/bin/env bash
# Re-signs the APK with the new private key, with proof (lineage) that the old key
# approved it, so installed apps update without being uninstalled.
# Needs: APK, OLD_KS, OLD_PASS, OLD_ALIAS, NEW_KS, NEW_PASS (alias of the new key: avrok).
set -euo pipefail
export OLD_PASS NEW_PASS
SIGNER=$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -n 1)apksigner
OLD=(--ks "$OLD_KS" --ks-key-alias "$OLD_ALIAS" --ks-pass env:OLD_PASS)
NEW=(--ks "$NEW_KS" --ks-key-alias avrok --ks-pass env:NEW_PASS)
LINEAGE=$(mktemp -u)
"$SIGNER" rotate --out "$LINEAGE" --old-signer "${OLD[@]}" --new-signer "${NEW[@]}"
"$SIGNER" sign "${OLD[@]}" --next-signer "${NEW[@]}" --lineage "$LINEAGE" --rotation-min-sdk-version 28 "$APK"
"$SIGNER" verify --verbose --print-certs "$APK"
# Stop the release if the secret holds any key other than the expected one.
if [ -n "${EXPECT_SHA256-7c557ee66c8dae20424823ce9dc4011ef082b30cc19d395f4beb02476199407d}" ]; then
  "$SIGNER" lineage --in "$APK" --print-certs | grep -qi "${EXPECT_SHA256-7c557ee66c8dae20424823ce9dc4011ef082b30cc19d395f4beb02476199407d}" || { echo "Wrong new key"; exit 1; }
fi

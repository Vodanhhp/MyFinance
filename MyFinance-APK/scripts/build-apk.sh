#!/usr/bin/env bash
# Build the MyFinance Android APK locally (Windows + Git Bash).
# Needs: Node.js, JDK 21 (set JAVA_HOME or edit JDK_DIR), Android SDK (ANDROID_HOME).
set -e
cd "$(dirname "$0")/.."

JAVA_HOME="${JAVA_HOME:-/c/Users/Dell 5010/AppData/Local/Temp/mfapk/jdk-21.0.13.1+2}"
ANDROID_HOME="${ANDROID_HOME:-/c/Users/Dell 5010/AppData/Local/Android/Sdk}"
export JAVA_HOME ANDROID_HOME
export PATH="$JAVA_HOME/bin:$PATH"
export VITE_SUPABASE_URL="${VITE_SUPABASE_URL:-https://dwugmvuzmsclqxqlsldz.supabase.co}"
export VITE_SUPABASE_PUBLISHABLE_KEY="${VITE_SUPABASE_PUBLISHABLE_KEY:-sb_publishable_iDAzLmHQC4wOVBFWoelfwA_ERQgGjrJ}"

npm run build
npx cap sync android
node scripts/prepare-android.mjs

WIN_SDK="$(cygpath -m "$ANDROID_HOME" 2>/dev/null || echo "$ANDROID_HOME")"
printf 'sdk.dir=%s\n' "$WIN_SDK" > android/local.properties

cd android
./gradlew assembleDebug
echo "APK: android/app/build/outputs/apk/debug/app-debug.apk"

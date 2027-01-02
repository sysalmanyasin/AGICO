# Needs: aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 default-jdk npm python3-pil
set -e
cd "$(dirname "$0")"
J=/usr/lib/android-sdk/platforms/android-23/android.jar
npm pack -q xlsx@0.18.5 >/dev/null && tar xzf xlsx-0.18.5.tgz && cp package/dist/xlsx.full.min.js assets/
sed -n '/^export function fromPortal/,$p' ../claims.js | sed 's/^export //' > assets/parser.js
python3 icon.py
rm -rf obj && mkdir obj
javac --release 8 -nowarn -cp $J -d obj src/com/salman/agicobot/*.java
dalvik-exchange --dex --output=classes.dex obj
aapt package -f -M AndroidManifest.xml -A assets -S res -I $J -F u.apk
aapt add u.apk classes.dex >/dev/null
zipalign -f 4 u.apk a.apk
# k.jks signs the app. Keep it private; an update must be signed with the same one.
[ -f k.jks ] || keytool -genkeypair -keystore k.jks -storepass android -keypass android -alias k -keyalg RSA -validity 10000 -dname CN=AgicoBot
apksigner sign --ks k.jks --ks-pass pass:android --out agico-bot.apk a.apk
rm u.apk a.apk

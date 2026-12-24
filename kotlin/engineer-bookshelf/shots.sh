P=io.github.nitesh123nits.bookshelf; mkdir -p shots
snap(){ sleep 2; adb exec-out screencap -p > shots/$1.png; }
tap(){
  adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb pull /sdcard/u.xml u.xml >/dev/null 2>&1
  xy=$(python3 - "$1" <<'P'
import re,sys
for m in re.finditer(r'<node [^>]*>',open('u.xml').read()):
    if re.search(r'(text|content-desc)="'+re.escape(sys.argv[1])+'"',m[0]):
        b=list(map(int,re.findall(r'\d+',re.search(r'bounds="([^"]*)"',m[0])[1]))); print((b[0]+b[2])//2,(b[1]+b[3])//2); break
P
); echo "tap $1 -> $xy"; [ -n "$xy" ] && adb shell input tap $xy; sleep 2; }
adb install -r kotlin/engineer-bookshelf/app/build/outputs/apk/debug/app-debug.apk
adb logcat -c; adb shell am start -W -n $P/.MainActivity; sleep 6; snap 01-light
tap "Use dark mode"; snap 02-dark; tap "Start reading"; snap 03-dark-chapter; tap "Use light mode"; snap 04-light-chapter; tap "Use dark mode"
adb shell am force-stop $P; adb shell am start -W -n $P/.MainActivity; sleep 4; snap 05-restarted-dark
adb shell input swipe 500 1800 500 400 700; snap 06-dark-grid
adb logcat -d | grep "FATAL EXCEPTION" -A12 > shots/crash.txt; true

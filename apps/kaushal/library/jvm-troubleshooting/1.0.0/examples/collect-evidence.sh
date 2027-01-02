#!/usr/bin/env bash
# Usage: collect-evidence.sh <pid> [output-dir]     Run it before restarting the service.
set -euo pipefail
PID=${1:?usage: collect-evidence.sh <pid> [output-dir]}
OUT=${2:-/tmp/jvm-evidence-$(date -u +%Y%m%dT%H%M%SZ)}
umask 077   # the output can contain personal data
mkdir -p "$OUT"

jcmd "$PID" VM.flags                > "$OUT/flags.txt"
jcmd "$PID" GC.heap_info            > "$OUT/heap.txt"
jcmd "$PID" GC.class_histogram      > "$OUT/histogram.txt"
jcmd "$PID" VM.native_memory summary > "$OUT/native.txt" 2>&1 || true   # needs NativeMemoryTracking
top -H -b -n 1 -p "$PID"            > "$OUT/threads-cpu.txt" || true

# Three dumps show which threads are stuck and which are merely busy.
for i in 1 2 3; do
  jcmd "$PID" Thread.print -l > "$OUT/threads-$i.txt"
  [ "$i" -lt 3 ] && sleep 5
done

jcmd "$PID" JFR.start name=evidence duration=60s filename="$OUT/recording.jfr"
echo "Recording for 60 seconds. Evidence is in $OUT"

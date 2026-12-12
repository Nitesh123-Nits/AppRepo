#!/usr/bin/env bash
# Compiles and tests the web server with the JDK alone (21+).
set -euo pipefail
cd "$(dirname "$0")"
rm -rf out
javac --release 21 -Xlint:all -Werror -d out core/*.java server/*.java
java -cp out io.github.nitesh123nits.savedesk.ServerTest

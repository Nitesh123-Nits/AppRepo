#!/usr/bin/env bash
# Run Go tests where only GitHub is reachable (golang.org and gopkg.in blocked).
# Maps those modules to their official GitHub repos in a temporary go.mod,
# so the project's own go.mod and go.sum are never changed.
# Usage: go-test.sh <module dir> [go test args...]
set -euo pipefail
dir=$1; shift
cd "$dir"
export GOPROXY=direct GONOSUMDB='*' GOFLAGS=-mod=mod GOTOOLCHAIN=local
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
cp go.mod "$tmp/go.mod"; [ -f go.sum ] && cp go.sum "$tmp/go.sum"
{ sed -nE 's#^(require)?[[:space:]]*(golang\.org/x/[a-z0-9]+|gopkg\.in/yaml\.v[0-9]+)[[:space:]]+(v[^[:space:]]+).*#\2 \3#p' go.mod
  [ -f go.sum ] && awk '$1 ~ /^(golang\.org\/x\/|gopkg\.in\/yaml\.)/ {v=$2; sub(/\/go\.mod$/,"",v); print $1, v}' go.sum; } | sort -u |
while read -r mod ver; do
  case $mod in
    golang.org/x/*) to="github.com/golang/${mod##*/}" ;;
    gopkg.in/yaml.v3) to="github.com/go-yaml/yaml/v3" ;;
    gopkg.in/yaml.v2) to="github.com/go-yaml/yaml/v2" ;;
    *) continue ;;
  esac
  echo "replace $mod $ver => $to $ver"
done >> "$tmp/go.mod"
go test -modfile="$tmp/go.mod" "$@"

#!/bin/sh
# Usage: make-site.sh <output folder> <version>
set -eu
site=$1
version=$2

release=$(sed -n "s/.*VERSION = '\(.*\)'.*/\1/p" js/version.js)
if ! grep -q "^## $release " RELEASELOG.md; then
  echo "RELEASELOG.md has no entry for version $release" >&2
  exit 1
fi

mkdir -p "$site"
cp -r index.html RELEASELOG.md manifest.webmanifest sw.js css js icons screenshots "$site/"
cd "$site"
files=$(find index.html RELEASELOG.md manifest.webmanifest css js icons -type f | sort | sed 's/.*/"&"/' | paste -sd, -)
echo "self.SITE = { version: '$version', files: [$files] };" > site-files.js

#!/bin/sh
# Usage: make-site.sh <output folder> <version>
set -eu
site=$1
version=$2

mkdir -p "$site"
cp -r index.html manifest.webmanifest sw.js css js icons screenshots "$site/"
cd "$site"
files=$(find index.html manifest.webmanifest css js icons -type f | sort | sed 's/.*/"&"/' | paste -sd, -)
echo "self.SITE = { version: '$version', files: [$files] };" > site-files.js

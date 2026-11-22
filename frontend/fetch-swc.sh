#!/bin/sh
# Download the linux SWC binary that next build needs (host node_modules only has win32).
# Flaky network: retry until the tarball verifies; npm registry serves deterministic bytes.
set -e
mkdir -p /root/.cache/next-swc
cd /root/.cache/next-swc
i=0
while [ $i -lt 10 ]; do
  wget -qO swc.tgz "https://registry.npmjs.org/@next/swc-linux-x64-musl/-/swc-linux-x64-musl-16.4.6.tgz" && \
    tar -xzf swc.tgz && rm swc.tgz && echo "SWC_OK" && exit 0
  i=$((i+1))
  echo "retry $i"
  sleep 3
done
echo "SWC_FAILED" && exit 1

#!/bin/sh
set -e

# Unpack local SWC tarballs directly into node_modules/@next and cache
if [ -f /app/swc.tgz ]; then
  mkdir -p /app/node_modules/@next/swc-linux-x64-musl
  tar -xzf /app/swc.tgz --strip-components=1 -C /app/node_modules/@next/swc-linux-x64-musl
  mkdir -p /root/.cache/next-swc
  tar -xzf /app/swc.tgz -C /root/.cache/next-swc
fi

if [ -f /app/swc-gnu.tgz ]; then
  mkdir -p /app/node_modules/@next/swc-linux-x64-gnu
  tar -xzf /app/swc-gnu.tgz --strip-components=1 -C /app/node_modules/@next/swc-linux-x64-gnu
  mkdir -p /root/.cache/next-swc
  tar -xzf /app/swc-gnu.tgz -C /root/.cache/next-swc
fi

echo "SWC_INSTALLED_OK" && exit 0

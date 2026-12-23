#!/usr/bin/env bash

set -e

if [ "$#" -eq 0 ]; then
    echo "Usage: $0 <markdown-file-or-directory>..." >&2
    exit 1
fi

set -- --incremental "$@"
. "$(dirname "$0")/sync-bg3-wiki-images.sh"

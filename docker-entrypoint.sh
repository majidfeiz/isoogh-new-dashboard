#!/bin/sh
set -eu

api_base_url="${VITE_API_BASE_URL:-}"
if printf '%s' "$api_base_url" | LC_ALL=C grep -q '[[:cntrl:]]' || [ "$(printf '%s' "$api_base_url" | wc -l)" -gt 0 ]; then
  echo 'Invalid VITE_API_BASE_URL' >&2
  exit 1
fi
escaped_api_base_url=$(printf "%s" "$api_base_url" | sed 's/\\/\\\\/g; s/"/\\"/g')

cat > /usr/share/nginx/html/env.js <<EOF
window.__ENV__ = window.__ENV__ || {};
window.__ENV__.VITE_API_BASE_URL = "$escaped_api_base_url";
EOF

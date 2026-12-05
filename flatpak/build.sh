#!/usr/bin/env bash
#
# Build Stremio Enhanced Shell as a Flatpak bundle.
#
# Usage:
#   ./flatpak/build.sh [--devel]
#

set -euo pipefail

APP_ID="io.github.revenge977.StremioLinuxShellEnhanced"
if [[ "${1:-}" == "--devel" ]]; then
    APP_ID="io.github.revenge977.StremioLinuxShellEnhanced.Devel"
fi

CWD="flatpak"

python3 "$CWD/flatpak-builder-tools/cargo/flatpak-cargo-generator.py" Cargo.lock -o "$CWD/cargo-sources.json"

server_version=$(sed -n '/package.metadata.server/,$p' Cargo.toml | grep -m 1 'version =' | awk -F'"' '{print $2}')
server_file_url="https://dl.strem.io/server/$server_version/desktop/server.js"
sha256_checksum=$(curl -fsSL "$server_file_url" | sha256sum | awk '{print $1}')
cat > "$CWD/server-source.json" <<EOF
{
  "type": "file",
  "url": "$server_file_url",
  "sha256": "$sha256_checksum"
}
EOF

flatpak-builder --repo="$CWD/repo" --force-clean "$CWD/build" "$CWD/$APP_ID.json"
flatpak build-bundle "$CWD/repo" "$CWD/$APP_ID.flatpak" "$APP_ID"

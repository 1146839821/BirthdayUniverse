#!/usr/bin/env bash
set -euo pipefail

fail() { printf '%s\n' "$*" >&2; exit 1; }

safe_id() {
  [[ "$1" =~ ^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$ ]] && [[ "$1" != *..* ]]
}

safe_remote_root() {
  [[ "$1" =~ ^/([A-Za-z0-9_][A-Za-z0-9._-]*/){2,}[A-Za-z0-9_][A-Za-z0-9._-]*$ ]]
}

safe_host() {
  [[ "$1" =~ ^([A-Za-z0-9_][A-Za-z0-9_.-]*@)?[A-Za-z0-9][A-Za-z0-9.-]*$ ]]
}

safe_port() {
  [[ "$1" =~ ^[0-9]{1,5}$ ]] && ((10#$1 >= 1 && 10#$1 <= 65535))
}

verify_root() {
  [[ -d "$1" && -d "$1/releases" && ! -L "$1/releases" ]] || fail 'Prepare a dedicated release root and its releases directory first.'
  [[ "$(cd "$1" && pwd -P)" == "$1" ]] || fail 'Release root must be its canonical path.'
  [[ -f "$1/.birthday-release-root" && ! -L "$1/.birthday-release-root" ]] || fail 'Dedicated release root marker missing.'
  [[ "$(cat "$1/.birthday-release-root")" == 'BirthdayUniverse releases v1' ]] || fail 'Unknown release root marker.'
  if [[ -e "$1/current" || -L "$1/current" ]]; then
    [[ -L "$1/current" ]] || fail 'current exists and is not a symlink.'
    local previous
    previous="$(readlink "$1/current")"
    [[ "$previous" == releases/* ]] && safe_id "${previous#releases/}" || fail 'current points outside the release registry.'
  fi
}

verify_bundle() (
  cd "$1"
  [[ -f index.html && -f SHA256SUMS && -f birthday-release.json ]] || fail 'Incomplete build bundle.'
  [[ -z "$(find . -type l -print)" ]] || fail 'Build bundles may not contain symlinks.'
  grep -q '"testBuild": false' birthday-release.json || fail 'Diagnostic or unrecognized build bundle.'
  local mode
  mode="$(sed -E -n 's/^[[:space:]]*"mode": "(demo|private)",$/\1/p' birthday-release.json)"
  [[ "$mode" == demo || "$mode" == private ]] || fail 'Unknown build mode.'
  [[ "$mode" == "${2:-$mode}" ]] || fail 'Build mode differs from the requested release mode.'
  awk '
    length($1) != 64 || $1 !~ /^[a-f0-9]+$/ || NF != 2 ||
    $2 !~ /^[a-zA-Z0-9_][a-zA-Z0-9_.\/-]*$/ || $2 ~ /(^|\/)\./ || $2 ~ /\/\// { bad=1 }
    END { exit bad || NR == 0 }
  ' SHA256SUMS || fail 'Invalid asset manifest.'
  local manifest inventory
  manifest="$(awk '{print $2}' SHA256SUMS | LC_ALL=C sort)"
  inventory="$(find . -type f ! -path './SHA256SUMS' -print | sed 's|^\./||' | LC_ALL=C sort)"
  [[ "$manifest" == "$inventory" ]] || fail 'Bundle inventory differs from the checksum manifest.'
  if command -v sha256sum >/dev/null 2>&1; then sha256sum -c SHA256SUMS >/dev/null
  else shasum -a 256 -c SHA256SUMS >/dev/null
  fi
)

atomic_current() {
  local root="$1" version="$2" next="$1/.current-next-$$"
  [[ ! -e "$next" && ! -L "$next" ]] || fail 'Temporary pointer already exists.'
  ln -s "releases/$version" "$next"
  if mv --version >/dev/null 2>&1; then mv -Tf -- "$next" "$root/current"
  else mv -fh "$next" "$root/current"
  fi
  [[ "$(readlink "$root/current")" == "releases/$version" ]] || fail 'Release pointer verification failed.'
}

release_operation() {
  local operation="$1" root="$2" version="${3:-}" token="${4:-}" mode="${5:-}"
  verify_root "$root"
  if [[ "$operation" == list ]]; then
    printf 'current: %s\n' "$(readlink "$root/current" 2>/dev/null || printf 'none')"
    for dir in "$root"/releases/*; do
      [[ -d "$dir" && ! -L "$dir" ]] || continue
      safe_id "${dir##*/}" && printf '%s\n' "${dir##*/}"
    done
    return 0
  fi
  safe_id "$version" || fail 'Invalid release identifier.'
  local target="$root/releases/$version"
  case "$operation" in
    prepare|activate)
      safe_id "$token" || fail 'Invalid upload token.'
      [[ "$mode" == demo || "$mode" == private ]] || fail 'Invalid release mode.'
      local pending="$root/releases/.pending-$version-$token"
      [[ ! -e "$target" && ! -L "$target" ]] || fail 'Release already exists.'
      if [[ "$operation" == prepare ]]; then
        mkdir -m 0755 "$pending"
        return 0
      fi
      [[ -d "$pending" && ! -L "$pending" ]] || fail 'Verified upload location missing.'
      ;;
    check|rollback)
      [[ -d "$target" && ! -L "$target" ]] || fail 'Unknown release.'
      if [[ "$operation" == check ]]; then
        verify_bundle "$target"
        printf 'verified: %s\n' "$version"
        return 0
      fi
      ;;
    *) fail 'Unknown release operation.' ;;
  esac
  mkdir "$root/.publish-lock" || fail 'Another release switch holds the lock.'
  trap 'rmdir "$root/.publish-lock"' EXIT
  if [[ "$operation" == activate ]]; then
    [[ ! -e "$target" && ! -L "$target" ]] || fail 'Release already exists.'
    verify_bundle "$pending" "$mode"
    mv "$pending" "$target"
  else
    verify_bundle "$target"
  fi
  atomic_current "$root" "$version"
  printf 'current -> releases/%s\n' "$version"
}

if [[ "${1:-}" == remote-op ]]; then shift; release_operation "$@"; fi

#!/usr/bin/env bash
set -euo pipefail
scripts="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
source "$scripts/nginx-release-common.sh"

apply=false local_mode=false artifact='' host='' root='' version='' port=22 mode=demo access=''
while (($#)); do
  case "$1" in
    --apply) apply=true; shift ;;
    --local) local_mode=true; shift ;;
    --private) mode=private; shift ;;
    --artifact|--host|--root|--version|--port|--access)
      (($# >= 2)) || fail "Missing value for $1."
      case "$1" in
        --artifact) artifact="$2" ;; --host) host="$2" ;; --root) root="$2" ;;
        --version) version="$2" ;; --port) port="$2" ;; --access) access="$2" ;;
      esac
      shift 2 ;;
    *) fail "Unknown argument: $1" ;;
  esac
done
[[ -n "$artifact" ]] || fail 'Specify a build with --artifact.'
safe_id "$version" || fail 'Specify a safe version with --version.'
safe_remote_root "$root" || fail 'Specify a dedicated absolute --root with at least three segments.'
safe_port "$port" || fail 'Invalid SSH port.'
if $local_mode; then [[ -z "$host" ]] || fail '--local and --host are mutually exclusive.'
else safe_host "$host" || fail 'Specify an explicit SSH --host.'
fi
[[ "$mode" != private || "$access" == basic || "$access" == verified-open ]] || fail 'Private releases require --access basic or --access verified-open.'
artifact="$(cd "$artifact" && pwd -P)"
verify_bundle "$artifact" "$mode"
printf '%s artifact %s -> %s%s/releases/%s\n' "$(if $apply; then printf 'Apply'; else printf 'Dry run'; fi)" "$artifact" "${host:+$host:}" "$root" "$version"
if ! $apply; then
  if $local_mode; then verify_root "$root"; fi
  printf '%s\n' 'Plan: create a fresh upload directory, transfer, verify checksums, atomically switch current.'
  exit 0
fi
token="$(date -u +%Y%m%d%H%M%S)-$$"
if $local_mode; then
  release_operation prepare "$root" "$version" "$token" "$mode"
  cp -R "$artifact/." "$root/releases/.pending-$version-$token/"
  release_operation activate "$root" "$version" "$token" "$mode"
else
  ssh -p "$port" -- "$host" bash -s -- remote-op prepare "$root" "$version" "$token" "$mode" < "$scripts/nginx-release-common.sh"
  rsync -rt -e "ssh -p $port" -- "$artifact/" "$host:$root/releases/.pending-$version-$token/"
  ssh -p "$port" -- "$host" bash -s -- remote-op activate "$root" "$version" "$token" "$mode" < "$scripts/nginx-release-common.sh"
fi

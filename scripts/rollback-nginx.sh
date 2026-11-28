#!/usr/bin/env bash
set -euo pipefail
scripts="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
source "$scripts/nginx-release-common.sh"

apply=false local_mode=false list=false query=false host='' root='' version='' port=22
while (($#)); do
  case "$1" in
    --apply) apply=true; shift ;; --local) local_mode=true; shift ;;
    --list) list=true; shift ;; --query) query=true; shift ;;
    --host|--root|--version|--port)
      (($# >= 2)) || fail "Missing value for $1."
      case "$1" in --host) host="$2" ;; --root) root="$2" ;; --version) version="$2" ;; --port) port="$2" ;; esac
      shift 2 ;;
    *) fail "Unknown argument: $1" ;;
  esac
done
safe_remote_root "$root" || fail 'Specify a dedicated absolute --root with at least three segments.'
safe_port "$port" || fail 'Invalid SSH port.'
if $local_mode; then [[ -z "$host" ]] || fail '--local and --host are mutually exclusive.'
else safe_host "$host" || fail 'Specify an explicit SSH --host.'
fi
if $apply && ($list || $query); then fail '--apply requires an explicit version and cannot be used with --list or --query.'; fi
if ! $list; then safe_id "$version" || fail 'Specify a safe version with --version.'; fi

operation=check
if $list; then operation=list; fi
if $apply; then operation=rollback; fi
if ! $apply; then printf 'Dry run: %s %s%s %s\n' "$operation" "${host:+$host:}" "$root" "$version"; fi
if $local_mode; then release_operation "$operation" "$root" "$version"
elif $query || $apply; then ssh -p "$port" -- "$host" bash -s -- remote-op "$operation" "$root" "$version" < "$scripts/nginx-release-common.sh"
fi

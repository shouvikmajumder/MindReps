#!/bin/bash
set -euo pipefail
umask 077
if [[ "${1:-}" != "--i-understand-that-this-will-be-running-without-the-usual-guardrails" ]]; then
  echo 'Symphony can run unattended coding tasks without the usual guardrails.' >&2
  echo 'Review WORKFLOW.md and the upstream startup acknowledgement before launching.' >&2
  exit 2
fi
export MINDREPS_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export MINDREPS_WORKSPACES="$HOME/.local/share/mindreps/workspaces"
mkdir -p "$MINDREPS_WORKSPACES"
if [[ -z "${GITHUB_TOKEN:-}" ]]; then
  read -rsp 'MindReps GitHub token (hidden, this run only): ' GITHUB_TOKEN
  echo
fi
[[ -n "$GITHUB_TOKEN" ]] || exit 1
export GITHUB_TOKEN
exec "$HOME/.local/bin/mindreps-symphony" "$1" --logs-root "$HOME/.local/share/mindreps/logs" "$MINDREPS_ROOT/WORKFLOW.md"

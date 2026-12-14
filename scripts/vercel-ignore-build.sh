#!/usr/bin/env bash
# =============================================================================
# Vercel "Ignored Build Step" command.
#
# Point Project -> Settings -> Git -> "Ignored Build Step" at:
#     bash scripts/vercel-ignore-build.sh
#
# Vercel interprets the exit code:
#   exit 1  -> PROCEED with the build
#   exit 0  -> SKIP the build (no deploy)
#
# We skip only when a commit changed *nothing but* documentation (*.md / LICENSE).
# Anything else — app code, config, public assets — builds as normal. This stops
# the frequent docs-only commits in this repo from each consuming a full build on
# the shared Hobby team. When in any doubt, it builds (fail-safe).
# =============================================================================
set -uo pipefail

# Prefer the previously-deployed commit Vercel provides; fall back to HEAD^.
BASE="${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}"

if ! CHANGED=$(git diff --name-only "$BASE" HEAD 2>/dev/null); then
  echo "Could not resolve changed files against '$BASE' — building to be safe."
  exit 1
fi

if [ -z "$CHANGED" ]; then
  echo "No file changes detected — building to be safe."
  exit 1
fi

while IFS= read -r f; do
  [ -z "$f" ] && continue
  case "$f" in
    *.md | *.MD | LICENSE) : ;;  # documentation only — ignorable
    *)
      echo "Non-docs change detected ($f) — building."
      exit 1
      ;;
  esac
done <<< "$CHANGED"

echo "Only documentation (*.md / LICENSE) changed — skipping build."
exit 0

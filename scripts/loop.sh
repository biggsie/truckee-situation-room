#!/usr/bin/env bash
# Collects every 10 minutes for about 5.5 hours, then lets the next queued run take over.
# GitHub's own schedule is too irregular for this (see biggsie/drive-time).
# Each round pulls first, so changes to the collector take effect within 10 minutes.
set -uo pipefail
LOOP_MINUTES="${LOOP_MINUTES:-330}"
EVERY_MINUTES="${EVERY_MINUTES:-10}"
deadline=$(( $(date -u +%s) + LOOP_MINUTES * 60 ))
git config user.name "situation-room-bot"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

while :; do
  git pull -q --rebase || echo "Pull failed; using the copy at hand" >&2
  if python3 scripts/collect.py; then
    git add data
    git commit -q -m "data: $(TZ=America/Los_Angeles date '+%b %-d %-I:%M %p')" || true
    for i in 1 2 3 4; do
      git push -q && break
      sleep $((i * 4)); git pull -q --rebase || true
    done
  else
    echo "Every source failed this round" >&2
  fi
  now=$(date -u +%s)
  next=$(( now - now % (EVERY_MINUTES * 60) + EVERY_MINUTES * 60 ))
  (( next - now < 60 )) && next=$(( next + EVERY_MINUTES * 60 ))
  (( next > deadline )) && { echo "Handing over to the next run"; exit 0; }
  sleep $(( next - now ))
done

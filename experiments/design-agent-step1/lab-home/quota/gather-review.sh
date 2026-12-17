#!/usr/bin/env bash
# Gathers the reference review's material for a lab page: gather-review.sh <projectDir> <port> <outDir> <filmDir> <section>...
# Starts the project's vite on <port> when nothing answers there (and leaves it running: the page stays visible).
set -u
P="$1"; PORT="$2"; OUT="$3"; FILM="$4"; shift 4
LABDIR=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
export UDIXIO_DOCS_URL=http://localhost:4321
mkdir -p "$OUT" "$FILM"
cd "$P" || exit 2
if [ "$(curl -s -o /dev/null -m 4 -w '%{http_code}' http://localhost:$PORT/)" != "200" ]; then
  (node node_modules/vite/bin/vite.js --port "$PORT" --strictPort > "$FILM/vite.log" 2>&1 &)
  for i in $(seq 1 30); do sleep 1; [ "$(curl -s -o /dev/null -m 2 -w '%{http_code}' http://localhost:$PORT/)" = "200" ] && break; done
fi
npx @udixio/design-check look 2>&1 | tail -1
npx @udixio/design-check probe --motion --filmstrip --width 1440 2>&1 | grep -E "^(FAIL|WARN)|findings|motion-planned" | cut -c1-260 | head -30
cp .udixio/look/filmstrip-scroll.png "$OUT/filmstrip-scroll-1440.png"
cp .udixio/look/desktop-light.png "$OUT/page-1440-light.png"; cp .udixio/look/desktop-dark.png "$OUT/page-1440-dark.png"; cp .udixio/look/mobile-light.png "$OUT/page-390-light.png"
node /home/joel/udixio-design-lab/.quota/page-text.mjs "$P" "http://localhost:$PORT/" "$OUT/page-text.txt"
(cd "$LABDIR" && node scripts/capture-reference.mjs "http://localhost:$PORT" "$FILM" --widths 1440 --film 1440 2>&1 | tail -1)
cp "$FILM/first-screen-1440x900.png" "$OUT/"; cp "$FILM/film-load-1440.png" "$OUT/film-load-1440.png"
for S in "$@"; do
  for W in 1440 390; do npx @udixio/design-check shot --section "$S" --width "$W" --out "$OUT/section-$S-$W.png" 2>&1 | tail -1; done
  npx @udixio/design-check probe --motion --filmstrip --width 1440 --section "$S" > /dev/null 2>&1
  cp .udixio/look/filmstrip.png "$OUT/section-$S-load-1440.png"; cp .udixio/look/filmstrip-scroll.png "$OUT/section-$S-scroll-1440.png"
done
ls "$OUT" | tr '\n' ' '

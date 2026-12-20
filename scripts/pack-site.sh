#!/usr/bin/env bash
set -euo pipefail
site=$1
revision=$2
node scripts/validate-lemma-index.mjs
python3 -c 'import runpy; runpy.run_path("scripts/lexicon-distribution.py")["check_directory"]("lexicon-core")'
node scripts/refresh-lexicon-shell.mjs --check
mkdir -- "$site"
for asset in index.html offline.html latin-gloss-quantities.js greek-choice-{number,retroversion,etymology,groups}.js \
  lexicon-loader.js lexicon-c27.bin offline-lemmas.js exam-lexicon.js morphology-readers.js morphology-engine.js verification-review.js greek-review.js eulexis-local.js culture-lat4.js \
  lexicon-valenciano.js required-latin-units.js vocabulary-{quality,generator}.js exam-scoring.js \
  unified-backup.js exam-selection-summary.js pwa.js pdf-export.js export-workspace.js suite.js suite.css fonts.css sentence-bank.js sentence-bank-ui.js manifest.webmanifest; do
  cp -- "$asset" "$site/"
done
cp -R icons fonts data vendor lexicon-core THIRD_PARTY_LICENSES "$site/"
rm -- "$site"/data/review/*-audit-changes.json "$site"/data/review/*-lexical-audit.json
mkdir "$site/docs"
cp docs/lematizacion-{lectores,offline}.md docs/custodia-fuente-vocabula.md docs/lexicon-glosario.md "$site/docs/"
sed "s/__PWA_BUILD_VERSION__/$revision/g" sw.js > "$site/sw.js"
touch "$site/.nojekyll"

bank_tmp=$(mktemp)
trap 'rm -f "$bank_tmp"' EXIT
node scripts/preparar-banco.mjs "$bank_tmp" "$site/offline.html" "$site"
node scripts/test-banco-privado.mjs "$site/offline.html" "$bank_tmp" "$site"
# Los borradores de auditoría no se distribuyen con las actividades.
rm -f -- "$site"/data/greek1-{sentences,lexical-audit,glossary-coverage}-draft.json
node scripts/curso.mjs "$site"

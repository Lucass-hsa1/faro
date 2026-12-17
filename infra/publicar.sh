#!/bin/bash
# Monta o site. Uso:
#   infra/publicar.sh local   testa em http://127.0.0.1:4180/<slug>/, sem rede externa
#   infra/publicar.sh no-ar   publica no domínio (pasta em $PILHAS, padrão /root/stacks)
set -euo pipefail
R=$(cd "$(dirname "$0")/.." && pwd); ALVO=${1:?use local ou no-ar}
SLUG=$(node -p "JSON.parse(require('fs').readFileSync('$R/app/projeto.json')).slug")
case "$ALVO" in
  local) S="$R/.cache/pilha" ;;
  no-ar) S="${PILHAS:-/root/stacks}/$SLUG" ;;
  *) echo "use local ou no-ar"; exit 1 ;;
esac
npm --prefix "$R" run -s preparar
npm --prefix "$R" run -s build >/dev/null
find "$R/app/dist" -type f \( -name '*.html' -o -name '*.js' -o -name '*.mjs' -o -name '*.css' -o -name '*.wasm' -o -name '*.json' -o -name '*.svg' -o -name '*.webmanifest' \) -exec gzip -9kf {} +
mkdir -p "$S/site"
# arquivos antigos de assets ficam, para quem está com a página aberta
cp -r "$R/app/dist/." "$S/site/"
sed "s/__SLUG__/$SLUG/g" "$R/infra/nginx.conf.modelo" > "$S/nginx.conf"
if [ "$ALVO" = local ]; then
  docker rm -f "$SLUG-teste" >/dev/null 2>&1 || true
  docker run -d --name "$SLUG-teste" --memory 96m -p 127.0.0.1:4180:80 -v "$S/site:/srv/$SLUG:ro" -v "$S/nginx.conf:/etc/nginx/conf.d/default.conf:ro" nginx:alpine >/dev/null
  echo "http://127.0.0.1:4180/$SLUG/"
else
  sed "s/__SLUG__/$SLUG/g" "$R/infra/docker-compose.modelo.yml" > "$S/docker-compose.yml"
  docker compose -f "$S/docker-compose.yml" up -d
fi

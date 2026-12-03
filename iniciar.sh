#!/usr/bin/env bash
set -eu
cd -- "$(dirname -- "$(realpath -- "$0")")"
if ! command -v python3 >/dev/null; then
  echo 'Python 3 é necessário para iniciar o Rpg Music Controler.'
  read -r -p 'Pressione Enter para fechar.'
  exit 1
fi
echo 'Rpg Music Controler: http://localhost:8000'
echo 'Mantenha esta janela aberta. Pressione Ctrl+C para encerrar.'
python3 -m http.server 8000 --directory dist --bind 127.0.0.1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT INT TERM
sleep 1
if ! kill -0 "$server_pid" 2>/dev/null; then
  echo 'Não foi possível iniciar. Verifique se a porta 8000 já está em uso.'
  read -r -p 'Pressione Enter para fechar.'
  exit 1
fi
xdg-open http://localhost:8000 >/dev/null 2>&1 || echo 'Abra http://localhost:8000 no navegador.'
wait "$server_pid"

#!/usr/bin/env bash
# Démarre l'IA locale (Ollama) dans la machine GitHub : utilisée en secours si l'IA en ligne (Gemini) ne répond pas.
set -e
export OLLAMA_MODELS="${OLLAMA_MODELS:-$HOME/.ollama/models}"
command -v ollama >/dev/null || curl -fsSL https://ollama.com/install.sh | sh
sudo systemctl stop ollama 2>/dev/null || true
mkdir -p "$OLLAMA_MODELS"
curl -sf http://127.0.0.1:11434/api/tags >/dev/null || (nohup ollama serve > /tmp/ollama.log 2>&1 &)
for i in $(seq 1 30); do curl -sf http://127.0.0.1:11434/api/tags >/dev/null && break; sleep 1; done
ollama pull "$(node -p "require('./config.json').redaction.modele")"
ollama pull "$(node -p "require('./config.json').redaction.verificateur")"

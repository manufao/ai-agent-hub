# Codex CLI : agents TOML dans ~/.codex/agents (la persona devient la valeur
# de developer_instructions), skills dans ~/.agents/skills, règles de commandes
# dans ~/.codex/rules.

SRC="$ROOT/.codex/agents"
EXT="toml"
AGENTS_DST="$HOME/.codex/agents"
SKILLS_DST="$HOME/.agents/skills"
CHECK_DIR="$HOME/.codex"

RULES_SRC="$ROOT/.codex/rules"
RULES_DST="$HOME/.codex/rules"

after_sync() {
  install_rules
}

# Codex n'a pas de permissions de commandes par agent : les règles de ce dépôt
# (confirmation avant git push, gh pr create…) sont copiées dans la
# configuration globale et valent pour tous les agents. Les autres fichiers de
# ~/.codex/rules (default.rules, où Codex note vos approbations) ne sont pas
# touchés.
install_rules() {
  local file
  for file in "$RULES_SRC"/*.rules; do
    [ -f "$file" ] || continue
    say "rules  $RULES_DST/$(basename "$file")"
    if [ "$DRY_RUN" = 0 ]; then
      mkdir -p "$RULES_DST"
      cp "$file" "$RULES_DST/"
    fi
  done
}

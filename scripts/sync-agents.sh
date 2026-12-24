#!/usr/bin/env bash
#
# Installe les agents et les skills de ce dépôt pour un outil, afin de les
# utiliser depuis n'importe quel autre dépôt de la machine.
#
# Les wrappers du dépôt disent « lis .agents/<nom>.md », une indirection qu'un
# agent peut sauter ou mal suivre. Le script installe donc chaque wrapper avec
# son en-tête (modèle, effort, outils…) suivi du contenu de la persona, sans
# son front-matter : l'agent démarre avec sa persona, sans fichier à lire. Les
# chemins .agents/ restants sont réécrits en chemins absolus vers ce dépôt, et
# les skills sont reliés par des liens symboliques. À relancer après chaque
# modification d'un agent ou d'une persona (git pull compris), ou si ce dépôt
# change d'emplacement.
#
# La sync retient ce qu'elle installe dans un manifeste (voir common.sh) ;
# --prune supprime ce qu'elle a installé et que ce dépôt ne contient plus.
#
# Ce fichier ne fait qu'orchestrer :
#   scripts/sync-agents/common.sh   fonctions partagées (persona, agents, skills)
#   scripts/sync-agents/<outil>.sh  emplacements et étapes propres à l'outil

set -euo pipefail

usage() {
  cat <<'EOF'
Usage : scripts/sync-agents.sh [--dry-run] [--force] [--prune] <outil> [dossier-projet]

Outils :
  claude-code   agents dans ~/.claude/agents, skills dans ~/.claude/skills
  opencode      agents dans ~/.config/opencode/agents, skills dans ~/.agents/skills,
                fournisseurs de modèles fusionnés dans ~/.config/opencode/opencode.json
  codex         agents dans ~/.codex/agents, skills dans ~/.agents/skills
  antigravity   agents dans ~/.gemini/config/agents/<nom>/agent.md, skills dans ~/.gemini/config/skills
  cursor        pas d'emplacement global : indiquer le dossier du projet cible
                (règles dans <projet>/.cursor/rules, skills dans <projet>/.agents/skills)

Options :
  -n, --dry-run   affiche ce qui serait fait, sans rien écrire
  -f, --force     crée les dossiers même si le dossier racine de l'outil n'existe pas
  -p, --prune     supprime ce que la sync a installé et qui n'existe plus dans ce dépôt
  -h, --help      affiche cette aide
EOF
}

DRY_RUN=0
FORCE=0
PRUNE=0
while [ $# -gt 0 ]; do
  case "$1" in
    -h | --help)
      usage
      exit 0
      ;;
    -n | --dry-run)
      DRY_RUN=1
      shift
      ;;
    -f | --force)
      FORCE=1
      shift
      ;;
    -p | --prune)
      PRUNE=1
      shift
      ;;
    *)
      break
      ;;
  esac
done

TOOL="${1:-}"
PROJECT="${2:-}"

if [ -z "$TOOL" ]; then
  usage >&2
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ROOT_PHYS="$(cd "$ROOT" && pwd -P)"
TOOLS_DIR="$ROOT/scripts/sync-agents"

# Un nom d'outil sert de nom de fichier : on refuse tout ce qui n'est pas un outil connu
case "$TOOL" in
  */* | common | .*) TOOL_FILE="" ;;
  *) TOOL_FILE="$TOOLS_DIR/$TOOL.sh" ;;
esac
if [ -z "$TOOL_FILE" ] || [ ! -f "$TOOL_FILE" ]; then
  echo "Outil inconnu : $TOOL" >&2
  usage >&2
  exit 1
fi

if [ $# -gt 2 ]; then
  echo "Arguments en trop : $3" >&2
  usage >&2
  exit 1
fi
case "$PROJECT" in
  -*)
    echo "Option placée après l'outil : $PROJECT. Les options se placent avant l'outil." >&2
    usage >&2
    exit 1
    ;;
esac
if [ -n "$PROJECT" ] && [ "$TOOL" != cursor ]; then
  echo "Argument en trop pour $TOOL : $PROJECT" >&2
  usage >&2
  exit 1
fi

# shellcheck source=sync-agents/common.sh
. "$TOOLS_DIR/common.sh"
# shellcheck source=/dev/null
. "$TOOL_FILE"

if [ ! -d "$SRC" ]; then
  echo "Dossier d'agents introuvable : $SRC" >&2
  exit 1
fi

if [ ! -d "$CHECK_DIR" ] && [ "$FORCE" = 0 ]; then
  echo "Dossier racine introuvable pour $TOOL : $CHECK_DIR" >&2
  echo "L'outil ne semble pas installé ou configuré sur cette machine. Utilisez --force (-f) pour forcer." >&2
  exit 1
fi

agents=0
skills=0
skipped=0
pruned=0

[ "$DRY_RUN" = 1 ] || mkdir -p "$AGENTS_DST"
install_agents

[ "$DRY_RUN" = 1 ] || mkdir -p "$SKILLS_DST"
install_skills

repo_skills
if [ "$PRUNE" = 1 ]; then
  prune
else
  obsolete=$(($(count_lines "$(stale_skills)") + $(count_lines "$(stale_agents)")))
  if [ "$obsolete" -gt 0 ]; then
    echo "$obsolete élément(s) obsolète(s) : relancer avec --prune pour les supprimer" >&2
  fi
fi

[ "$DRY_RUN" = 1 ] || write_manifest

say "$agents agents et $skills skills pour $TOOL ($skipped ignorés, $pruned supprimés)"

after_sync

#!/bin/sh
#
# Hook PreToolUse de Claude Code, déclaré dans l'en-tête de courier-git
# uniquement (.claude/agents/courier-git.md) : il ne s'exécute que pendant que
# cet agent travaille. Il autorise sans confirmation les commandes de livraison
# (git push, gh pr create, glab mr create), que le classifieur du mode auto
# refuse à un sous-agent. Les autres agents et la session principale n'ont pas
# ce hook : leurs push restent soumis aux permissions habituelles.
#
# Pour toute autre commande, le hook ne décide rien (sortie vide) : les
# permissions habituelles s'appliquent. Il ne décide rien non plus quand la
# commande enchaîne d'autres commandes (; & | ` $ < > ou retour à la ligne),
# force ou supprime une branche distante, ou quand jq est absent.

command -v jq >/dev/null 2>&1 || exit 0

cmd="$(jq -r '.tool_input.command // empty' 2>/dev/null)" || exit 0

case "$cmd" in
  *[\;\&\|\`\$\<\>]* | *'
'*) exit 0 ;;
esac

case "$cmd" in
  'git push' | 'git push '* | 'gh pr create' | 'gh pr create '* | 'glab mr create' | 'glab mr create '*) ;;
  *) exit 0 ;;
esac

# Push forcé, suppression ou miroir : jamais autorisé d'office
for word in $cmd; do
  case "$word" in
    -f | --force | --force-* | -d | --delete | --mirror | --prune | +* | :*) exit 0 ;;
    -[a-zA-Z]*f* | -[a-zA-Z]*d*)
      case "$cmd" in 'git push'*) exit 0 ;; esac
      ;;
  esac
done

cat <<'EOF'
{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","permissionDecisionReason":"Commande de livraison autorisée pour courier-git"}}
EOF

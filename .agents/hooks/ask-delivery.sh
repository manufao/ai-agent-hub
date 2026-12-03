#!/bin/sh
#
# Hook beforeShellExecution de Cursor (.cursor/hooks.json). Son matcher le
# déclenche sur git push, gh pr create et glab mr create, même derrière une
# option globale ou un lanceur : il demande toujours confirmation.
# Cursor n'a pas de permissions de commandes par agent : cette confirmation
# vaut donc pour tous les agents.

cat >/dev/null

cat <<'EOF'
{"permission":"ask","user_message":"Commande de livraison (push, pull request ou merge request) : confirmez-la.","agent_message":"Les commandes de livraison demandent la confirmation de l'utilisateur. Seul courier-git livre : laissez-lui le push et la pull request."}
EOF

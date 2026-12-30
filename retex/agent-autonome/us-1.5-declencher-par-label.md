# US 1.5 · Déclencher sur le poste un travail par un label

## Objectif

Permettre au propriétaire d'un dépôt GitHub privé de lancer un travail sur son propre poste (macOS, Intel) par la pose d'un label sur une issue, sans ouvrir de conversation ni consommer de minutes GitHub Actions. Cette étape ne livre que le canal : un runner auto-hébergé, un workflow déclencheur à une seule étape inoffensive, un label déclencheur et la procédure d'installation. L'isolation, l'agent et le compte rendu viennent dans les US suivantes.

## Ce qui a été testé

- **Workflow déclencheur** : événement `issues` de type `labeled` seulement ; `if` de job sur le nom du label et sur l'auteur de l'événement ; `permissions: {}` ; `run-name` qui contient le numéro de l'issue et jamais son titre ; numéro passé à l'étape par une variable d'environnement, jamais interpolé dans `run` ; `runs-on` qui combine `self-hosted` et un label de runner dédié.
- **Installation du runner** : paquet `osx-x64` vérifié par `shasum -a 256 -c`, enregistrement au niveau du seul dépôt, service LaunchAgent (`svc.sh install && svc.sh start`), redémarrage contrôlé après fermeture et réouverture de session.
- **Recette sur une issue de test** dont le titre contient un mot témoin :
  - pose du label : run nommé par le numéro, job sur le runner du poste, mot témoin absent des noms du run, du job et des étapes ;
  - autre label posé : run créé mais `skipped`, sans runner attribué ;
  - label retiré : aucun run (`unlabeled` n'est pas dans les types) ;
  - runner arrêté (`svc.sh stop`, pour simuler un poste éteint) : run `queued`, puis exécuté dès la relance du service ;
  - pull requests ouvertes pendant que le runner était en ligne : aucun journal `Worker_*` dans `_diag/`, donc aucun job sur le poste.
- **Revue de la procédure** contre le code source du runner (`actions/runner`) et la documentation GitHub, avant toute exécution.

## Ce qui a échoué, et pourquoi

- **Résultats attendus écrits de mémoire.** La première version de la procédure annonçait « rien ne s'affiche » à l'invite du jeton, alors que le runner affiche un `*` par caractère. Elle renvoyait aussi un service `Stopped` vers `svc.sh install`, qui échoue tant que le `.plist` existe. La revue appuyée sur le code source du runner a repéré les deux erreurs ; la documentation seule ne suffisait pas.
- **Précondition fausse dans un plan.** Le plan listait de mémoire le contenu attendu d'un dossier et en oubliait un sous-dossier. L'agent d'exécution s'est arrêté net, comme prévu : c'est le bon réflexe, mais le plan aurait dû vérifier l'absence du fichier à créer plutôt que la liste complète.
- **`svc.sh stop` ne tient pas.** Le `.plist` est en `RunAtLoad` : le runner repart à la prochaine ouverture de session. Pour le garder arrêté, il faut retirer le service (`svc.sh uninstall`), sans désenregistrer le runner. Au-delà de 14 jours hors ligne, GitHub retire le runner et il faut le réenregistrer.
- **La page « New self-hosted runner » pousse aux mauvaises pratiques.** Elle propose `config.sh --token <jeton>` (le jeton reste dans l'historique du shell) puis `./run.sh` au premier plan au lieu du service. Elle peut aussi proposer une version plus ancienne que la dernière publiée.
- **Jeton collé dans la conversation.** Pour faire faire l'enregistrement par l'agent, le propriétaire a collé le jeton d'enregistrement dans la conversation. Il expire au bout d'une heure, mais il reste dans l'historique de la conversation.
- **Hook `pre-push` bloqué deux fois** : Docker non lancé (Semgrep tourne en conteneur), puis navigateurs Playwright absents après une montée de version par Dependabot.
- **Semgrep dans un worktree Git.** Dans un conteneur, le fichier `.git` d'un worktree pointe vers un chemin du dépôt principal qui n'est pas monté : Semgrep affiche une erreur `safe.directory` / « not a git repository ». L'analyse tourne quand même sur tous les fichiers, mais l'avertissement fait croire à un échec.
- **Scénario « aucune minute décomptée » non mesurable directement.** La limite de dépense des runners hébergés était atteinte (les jobs de CI sur la branche principale ne démarraient plus), et l'API d'usage de facturation demande la portée `user`, absente du jeton `gh`. Le scénario a été validé indirectement : chaque job du workflow porte le nom du runner auto-hébergé (`runner_name` dans l'API des jobs).

## Décisions prises

- Label de runner dédié, en plus des labels par défaut, que seul le workflow déclencheur demande ; vérification par `grep` dans `.github/workflows/`.
- `run-name` et noms de job et d'étapes sans aucune donnée de l'issue autre que son numéro.
- Condition de job sur le nom du label **et** l'auteur de l'événement : un label posé par un autre compte laisse le job `skipped`.
- Service LaunchAgent plutôt que `run.sh` ; dossier du runner hors des dossiers synchronisés, nommé d'après le dépôt.
- Enregistrement sans jeton dans la commande : invite masquée de `config.sh` pour un humain ; pour un agent, `read -rs ACTIONS_RUNNER_INPUT_TOKEN && export ACTIONS_RUNNER_INPUT_TOKEN`, puis `config.sh --unattended`, puis `unset`.
- La règle « pas de version tout juste publiée » vise les dépendances du gestionnaire de paquets, pas le runner, dont GitHub impose les mises à jour.
- Le runner reste actif en permanence (décision revue après la recette : la suspension hors recette coûtait une manipulation à chaque essai et un réenregistrement au-delà de 14 jours). Trois fonctions shell personnelles (`runner-on`, `runner-off`, `runner-status`) l'allument, l'éteignent durablement et montrent son état local et côté GitHub.
- Procédure : chaque étape se termine par un « Résultat attendu » visible à l'écran, contrôlé par `grep -c` ; aucun jeton, aucun numéro d'issue dans le document ; écarts constatés à l'installation corrigés par une pull request de suivi.

## Ce qui est réutilisable ailleurs

- Le squelette du workflow déclencheur (événement `labeled`, `if` sur label et auteur, `permissions: {}`, `run-name` sans titre, variable d'environnement intermédiaire).
- La procédure d'installation macOS en étapes avec résultat attendu, et sa revue contre le code source du runner.
- Le jeu de recette : issue de test au mot témoin, label posé, autre label, retrait, runner arrêté, pull request ; preuves par `gh api …/runs/<id>/jobs` (`runner_name`, `conclusion`) et par l'absence de `Worker_*` dans `_diag/`.
- Les trois fonctions shell on / off / status autour de `svc.sh` et de `gh api repos/<dépôt>/actions/runners`.
- L'enregistrement non interactif par `ACTIONS_RUNNER_INPUT_TOKEN` et `read -rs`.

## Questions pour la session qui en tirera un skill, un agent ou un script

- Faut-il un script d'installation et de réenregistrement du runner, qui lit le jeton par `read -rs` et enchaîne les vérifications, plutôt qu'une procédure manuelle ?
- Comment donner un jeton d'enregistrement à un agent sans qu'il passe par la conversation (trousseau, fichier temporaire lu puis supprimé) ?
- Le hook `pre-push` doit-il vérifier d'avance Docker et les navigateurs Playwright, et les installer, au lieu d'échouer après plusieurs minutes ?
- Semgrep en conteneur depuis un worktree : monter aussi le dossier `.git` du dépôt principal, ou ignorer l'avertissement ?
- Les runs `skipped` créés par chaque autre label encombrent l'onglet Actions : faut-il les accepter, ou filtrer autrement ?
- Pour le scénario des minutes, vaut-il mieux demander la portée `user` au jeton `gh`, ou s'en tenir à la preuve par `runner_name` ?

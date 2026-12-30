# Plan de tests : hooks Git du modèle Node dans `.githooks/`

> US : #129 (tâche #143)
> Specimen · 2026-12-30 · feat/143-hooks-git-githooks

Plan d'implémentation : `implementation.md`, dans ce dossier. Les numéros d'étape ci-dessous sont les siens.

## Stratégie

- **Aucun test unitaire ni fichier de test ajouté** : la tâche ne change rien dans `src/`.
- **e2e** : un scénario joué à la main sur des dépôts jetables, avec un vrai dépôt distant local, de vrais `git` et `pnpm`, et les trois hooks copiés depuis les références du skill. Jamais GitHub.
- **Relecture et contrôles statiques** : les textes des skills.
- **Tests existants** : `src/content/content-coherence.spec.ts` et `src/content/content-size.spec.ts` (skill de 100 lignes au plus), lancés par `pnpm run check:content` et `make check`. Rien à mettre à jour.

## Couverture des critères

| Critère ou risque | Niveau | Tests | Étape |
|---|---|---|---|
| Hooks versionnés, exécutables, `#!/bin/sh` | statique, e2e | S1, E1, E12 | 1, 5 |
| Worktree neuf sans `pnpm install` | e2e | E2, E3, E4 | 5 |
| Contrôles inchangés, dépôts publics et privés | statique, e2e | S1, E2, E5 à E9 | 1, 5 |
| Husky ni installé ni cité | statique | S2 | 2, 3, 4 |
| `prepare` règle `core.hooksPath` | e2e | E1, E10, E11, E13 | 2, 5 |
| `prepare` n'échoue pas hors d'un dépôt Git | e2e | E14 | 2, 5 |
| Premier push sans hooks | statique, e2e | S3, E2 | 3, 4, 5 |
| Textes des skills, étape 9 intacte, ce dépôt intact | statique | S4, S5 | 3, 4, 5 |

## Contrôles statiques

Depuis `/Users/manufao/Documents/IA/agent-training-feat-143/.agents/skills/ingenierie`.

- **S1 (étape 1), fichiers de référence**
  - `head -n 1 convention-project-setup/references/git-hooks/*` : `#!/bin/sh` pour les trois.
  - `git ls-files -s convention-project-setup/references/git-hooks` : trois fichiers en `100755` (après indexation).
  - `sh -n` réussit sur chacun.
  - `git diff` : une seule ligne ajoutée par hook.
  - Le shebang ne se prouve que par ce contrôle : sur macOS et Linux, Git relance par `sh` un hook sans shebang (repli sur `ENOEXEC`, [run-command.c](https://github.com/git/git/blob/master/run-command.c)). Aucun test e2e ne verrait son absence.
- **S2 (étapes 2 à 4)** : `grep -rni husky convention-project-setup convention-rust-setup` ne renvoie rien (couvre aussi `HUSKY=0`).
- **S3 (étapes 3 et 4)** : l'ouverture du skill Node donne `git -c core.hooksPath=/dev/null push -u origin main` après un `gh repo create` sans `--push` ; celle du skill Rust y renvoie.
- **S4 (étapes 2 à 4), relecture**
  - `install.md` n'exécute plus de commande propre à l'ancien outil, et lance `pnpm run prepare` à la main.
  - L'étape 8 du skill Node nomme `.githooks/` ; l'étape 14 contrôle `core.hooksPath`, le mode `100755`, le message invalide et le secret.
  - Aucune consigne ne distingue dépôt public et privé pour les hooks.
  - `git diff` ne touche l'étape 9 d'aucun des deux `SKILL.md`.
- **S5 (étapes 4 et 5)** : `make check` réussit. Dans le worktree, `git config core.hooksPath` vaut toujours `.husky/_`, et `git status` ne montre ni `.husky/`, ni `package.json`, ni `README.md`.

## Scénario e2e (étape 5)

Préparation : celle de l'étape 5 du plan, avec deux ajouts.

- Juste après `pnpm add -D`, avant `pnpm run prepare` : `git config --local --get core.hooksPath` ne renvoie rien (`pnpm add` de paquets précis ne lance pas `prepare`).
- La ligne testée est celle du skill : `diff <(grep -o '"prepare": .*' "$SKILL/references/install.md") <(grep -o '"prepare": .*' package.json)` ne renvoie rien.

Chaque refus se juge sur le **message attendu**, pas seulement sur le code de sortie : un outil introuvable refuse aussi.

### Nominal et worktree neuf

- **E1, installation** : après `pnpm run prepare`, `git config core.hooksPath` affiche `.githooks`, et `git ls-files -s .githooks` montre trois fichiers en `100755`.
- **E2, premier push et branches protégées**
  - `git push -u origin main` : « Direct push to main is not allowed ».
  - `git -c core.hooksPath=/dev/null push -u origin main` : accepté.
  - Dans le worktree neuf `$ESSAI/neuf` du plan, après le commit `feat: essai` : `git push origin HEAD:main` puis `HEAD:master` sont refusés, et `node_modules` n'existe pas.
- **E3, push d'une branche depuis le worktree neuf** : `git push -u origin feat/essai` affiche les quatre lignes (types, lint, dépendances, tests) et est accepté. Ensuite `node_modules` existe et `core.hooksPath` vaut encore `.githooks`.
- **E4, commit comme première action** : E3 ne prouve rien pour `pre-commit` et `commit-msg` sans dépendances. Créer un second worktree :

  ```bash
  cd "$ESSAI/projet"
  git worktree add -b feat/commit "$ESSAI/neuf-commit" main && cd "$ESSAI/neuf-commit"
  test ! -e node_modules
  git commit --allow-empty -m "message invalide"   # refusé par commitlint
  git commit --allow-empty -m "feat: essai valide" # accepté
  ```

### Refus (contrôles inchangés)

Husky lançait les hooks avec `sh -e`, Git les lance sans : chaque contrôle doit encore propager son échec.

- **E5, `pre-push`**, dans `$ESSAI/neuf`, après un commit `feat: suite`
  - `pnpm pkg set scripts.lint=false`, puis `git push` : « Lint failed: push blocked. »
  - `pnpm pkg set scripts.lint=true scripts.test=false`, puis `git push` : « Tests failed: push blocked. » (dernière instruction du hook).
  - `git checkout -- package.json`, puis `git push` : accepté.
- **E6, lint-staged** (dernière commande de `pre-commit`), dans `$ESSAI/neuf-commit` : `printf '{\n' > casse.json && git add casse.json && git commit -m "chore: json cassé"` est refusé par Prettier. Puis `git rm --cached -f casse.json && rm casse.json`.
- **E7, commitlint** : couvert par E4.
- **E8, Gitleaks** : la commande de faux secret du plan est refusée avec « Secrets detected in staged changes », sans afficher la clé. Puis `git rm --cached -f cle.txt && rm cle.txt`. La forme `AKIA` suivi de 16 caractères `A-Z2-7` correspond à la règle [`aws-access-token`](https://github.com/gitleaks/gitleaks/blob/master/config/gitleaks.toml). Si `command -v gitleaks` échoue, noter ce test comme non joué.
- **E9, outil introuvable** : `PATH=/usr/bin:/bin git commit --allow-empty -m "feat: sans pnpm"` est refusé avec `pnpm: command not found`, et `git log -1` ne montre pas ce message. Le hook ne doit pas être sauté en silence.

### `prepare`

- **E10, clone neuf**, avec un vrai `pnpm install` et non un appel manuel
  - `git clone -b main "$ESSAI/distant.git" "$ESSAI/clone"`, puis régler `user.name`, `user.email` et `commit.gpgsign false`.
  - Avant installation, `core.hooksPath` est vide.
  - Après `pnpm install`, il vaut `.githooks`, et un message invalide est refusé. Le mode des hooks a donc survécu au clonage.
- **E11, projet existant** : dans `$ESSAI/projet`, `git config core.hooksPath .husky/_ && pnpm run prepare` ramène la valeur à `.githooks`.
- **E13, projet sans dépôt rangé dans un autre dépôt** : protège la garde `[ ! -e .git ]`. E14 seul ne la prouve pas, puisque `|| exit 0` masquerait l'erreur.

  ```bash
  git init "$ESSAI/parent" && mkdir "$ESSAI/parent/sous"
  cd "$ESSAI/projet"
  cp package.json pnpm-lock.yaml "$ESSAI/parent/sous/"
  [ -f pnpm-workspace.yaml ] && cp pnpm-workspace.yaml "$ESSAI/parent/sous/"
  cd "$ESSAI/parent/sous" && pnpm install   # code 0
  git -C "$ESSAI/parent" config --local --get core.hooksPath   # rien
  ```

- **E14, hors dépôt Git** : les points 8 et 9 de l'étape 5 du plan (`pnpm install` sans `.git`, puis fichier `.git` cassé). Les deux renvoient 0.

### Preuve que les tests protègent (à jouer en dernier)

- **E2 et E4** : le témoin négatif est l'étape 0, déjà faite (avec Husky, un worktree neuf ne lance aucun hook).
- **E12, droit d'exécution** : dans `$ESSAI/neuf-commit`, `chmod -x .githooks/commit-msg`, puis `git commit --allow-empty -m "message invalide"` est **accepté**, avec l'avertissement de Git sur le hook ignoré ([githooks](https://git-scm.com/docs/githooks)). Puis `git reset --soft HEAD~1 && chmod +x .githooks/commit-msg`, et le même commit est de nouveau refusé.
- **E13** : dans `$ESSAI/parent/sous`, `pnpm pkg set scripts.prepare='git config core.hooksPath .githooks || exit 0'`, puis `pnpm run prepare` règle à tort le dépôt parent. La garde est donc bien ce qui le protège.

Fin : la fin de l'étape 5 du plan (S5, puis suppression de `$ESSAI`). `CI` doit être vide pendant tout le scénario (`unset CI`), sinon les hooks sortent sans rien contrôler.

## Données de test

- Un dossier temporaire : dépôt distant nu, projet Node minimal (scripts à `true`), deux worktrees, un clone, un dépôt parent, un dossier sans Git.
- Un faux secret généré à l'exécution, jamais écrit dans ce dépôt.
- Réseau ou magasin pnpm déjà rempli pour les installations.
- `gitleaks` installé pour E8.

## Non testable automatiquement

- `gh repo create` sans `--push` : demande GitHub. Seul le push qui suit est essayé, sur un dépôt local.
- Client Git graphique avec un `PATH` réduit : E9 simule l'absence de `pnpm`, pas un client précis.
- Windows : non essayé.
- Le suivi des consignes du skill par un agent : relecture (S4).
- La non-régression dans le temps : aucun test du dépôt ne rejoue ce scénario.

## Décisions

- **Pas de spec permanente sur les hooks de référence** : l'issue ne change aucun code, S1 et E1 vérifient les fichiers réels, et l'étape 14 du skill contrôle le mode dans chaque projet installé.
- **Pas de fichier `.feature`** : ni interface ni outil e2e pour un modèle de skill ; le scénario se joue en commandes.
- **E1 à E14 complètent l'étape 5 du plan** : ajouts E4, E5, E6, E9, E10, E11, E12, E13.

## Sources

- [githooks](https://git-scm.com/docs/githooks) : hook sans droit d'exécution ignoré, exécution à la racine du worktree.
- [core.hooksPath](https://github.com/git/git/blob/master/Documentation/config/core.adoc) : chemin relatif au dossier d'exécution des hooks, `/dev/null` les coupe.
- [pnpm, scripts](https://pnpm.io/scripts) : `prepare` non lancé à l'installation de paquets précis.
- [pnpm, `verifyDepsBeforeRun`](https://github.com/pnpm/pnpm.io/blob/main/docs/settings/build.md) : défaut `install` ; si l'installation échoue, la commande se lance quand même. Documentation courante, non propre à pnpm 12.

# Versionner les hooks Git du modèle Node dans `.githooks/`

> US : #129 (tâche #143)
> Forge · 2026-12-30 · feat/143-hooks-git-githooks

Architecture : `.docs/plans/2026-12-30-controles-securite-poste-ci/architecture.md`, option 2B et section « Nouvelle tâche, avant #137 ».

## Points ouverts

Aucun ne bloque le code.

- **Projets qui ont déjà Husky.** L'issue demande que Husky ne soit plus cité dans les skills, et #129 exclut les projets déjà installés. Or le skill sert aussi à remettre un projet existant aux standards, et le propriétaire compte le relancer sur tous ses dépôts. Sans consigne, l'ancienne installation resterait en place. Recommandation, appliquée par ce plan : une consigne générique dans `install.md` (« l'ancien gestionnaire de hooks »), sans nommer Husky. Si le propriétaire la refuse, retirer le paragraphe « Projet existant » de l'étape 2.

## Périmètre

Tous les chemins partent de `.agents/skills/ingenierie/`.

- Modifiés : `convention-project-setup/references/git-hooks/{commit-msg,pre-commit,pre-push}`, `convention-project-setup/references/install.md`, `convention-project-setup/SKILL.md`, `convention-rust-setup/SKILL.md`.
- Ne pas toucher : l'étape 9 des deux `SKILL.md` (#136, elle ne cite pas Husky), les hooks Rust, et l'installation de ce dépôt (`.husky/`, `package.json`, `README.md`).
- Ne jamais lancer `git config core.hooksPath` dans ce worktree : la configuration est partagée avec les autres.

## Étapes

### Étape 0 — Reproduire le défaut (faite)

- Fichiers : aucun.
- Constat transmis avec la demande : sur un dépôt jetable, avec `core.hooksPath=.husky/_`, un push depuis un worktree neuf ne lance aucun hook.

### Étape 1 — Rendre les trois hooks autonomes

- Fichiers : `convention-project-setup/references/git-hooks/commit-msg`, `pre-commit`, `pre-push` (modifiés).
- Changement : ajouter `#!/bin/sh` en première ligne, juste avant `[ -n "$CI" ] && exit 0`. Aucune autre ligne ne change. Puis `chmod +x` sur les trois fichiers, pour que Git enregistre le mode `100755`.
- Vérification :
  - `sh -n <fichier>` réussit pour chacun.
  - `git diff` montre une seule ligne ajoutée par fichier, et le passage au mode `100755` si le fichier ne l'avait pas.

### Étape 2 — Installer les hooks sans Husky

- Fichier : `convention-project-setup/references/install.md` (modifié).
- Section « Scripts », remplacer la ligne `prepare` :

  ```json
  "prepare": "[ ! -e .git ] || git config core.hooksPath .githooks || exit 0"
  ```

- Section « Hooks Git », remplacer le bloc `bash` et le paragraphe qui le suit par :

  ````markdown
  ```bash
  pnpm add -D lint-staged @commitlint/cli @commitlint/config-conventional
  mkdir -p .githooks
  cp <skill>/references/git-hooks/* .githooks/
  chmod +x .githooks/*
  pnpm run prepare
  git config core.hooksPath # doit afficher .githooks
  ```

  Les hooks sont versionnés, avec leur droit d'exécution : Git ignore sans bloquer un hook qui ne l'a pas. Le script `prepare` règle `core.hooksPath` au premier `pnpm install` de chaque clone, et ne fait rien hors d'un dépôt Git (image Docker, archive). Le lancer à la main ici : `pnpm add` ne l'exécute pas. Ce réglage vaut pour tous les worktrees du clone : un worktree neuf a ses hooks sans `pnpm install`.

  Projet existant : reprendre dans `.githooks/` les contrôles propres au projet, puis retirer l'ancien gestionnaire de hooks (dépendance et dossier). Son script `prepare` est remplacé par celui de la section « Scripts », pas supprimé. Tout autre clone déjà installé doit relancer `pnpm install` après avoir récupéré ce changement. Un worktree resté sur une branche sans `.githooks/` n'a plus de hook tant qu'il n'a pas repris la branche par défaut.

  Gitleaks se lance s'il est installé (`brew install gitleaks`). Le hook l'ignore sinon, et la CI le rattrape.
  ````

- La dernière phrase existe déjà : la garder telle quelle, #137 la modifiera. Le bloc `package.json` (`lint-staged`, `commitlint`) ne change pas.
- Vérification : `make check`.

### Étape 3 — Mettre à jour le skill Node

- Fichier : `convention-project-setup/SKILL.md` (modifié, même nombre de lignes).
- **Ouverture** : remplacer le passage qui va de « Après le premier commit : » à « y compris le tout premier. » par :

  > Après le premier commit : `gh repo create <nom> --private|--public --source . --remote origin`, sans `--push`, puis `git -c core.hooksPath=/dev/null push -u origin main`. Cette option coupe les hooks pour cette seule commande. Elle est indispensable s'ils sont déjà posés : le `pre-push` refuse tout push vers `main`, y compris le tout premier.

  La phrase « Ensuite, tout passe par une branche et une pull request. » reste.
- **Étape 8** : remplacer « Copier `references/git-hooks/` dans `.husky/` : » par « Copier `references/git-hooks/` vers `.githooks/`, les rendre exécutables, puis lancer `pnpm run prepare`, qui règle `core.hooksPath` (`references/install.md`, section Hooks Git) : ». La suite ne change pas.
- **Étape 14** : remplacer « puis tester qu'un message de commit invalide et un secret indexé sont bien bloqués. » par :

  > puis vérifier les hooks : `git config core.hooksPath` affiche `.githooks`, `git ls-files -s .githooks` donne le mode `100755` à chaque fichier, et un message de commit invalide comme un secret indexé sont bien bloqués.

- Vérification : `pnpm run check:content`, et `git diff` ne montre pas la ligne de l'étape 9.

### Étape 4 — Mettre à jour le skill Rust

- Fichier : `convention-rust-setup/SKILL.md` (modifié, ouverture seulement).
- Changement : remplacer tout le paragraphe « Avant tout, le dépôt Git » par :

  > **Avant tout, le dépôt Git** : appliquer le paragraphe d'ouverture de `convention-project-setup` (questions à poser, `gh repo create` sans `--push`, premier push vers `main` avec les hooks coupés). Ensuite, tout passe par une branche et une pull request.

- L'étape 8 ne change pas : sans `prepare`, chaque clone Rust règle `core.hooksPath` à la main.
- Vérification :
  - `grep -rni husky .agents/skills/ingenierie/convention-project-setup .agents/skills/ingenierie/convention-rust-setup` ne renvoie rien.
  - `make check` réussit.

### Étape 5 — Essayer sur un projet jetable

- Fichiers : aucun dans le dépôt. Tout se passe dans un dossier temporaire, avec un dépôt distant local.
- Préparation :

  ```bash
  unset CI
  SKILL=/Users/manufao/Documents/IA/agent-training-feat-143/.agents/skills/ingenierie/convention-project-setup
  ESSAI=$(mktemp -d)
  git init --bare "$ESSAI/distant.git"
  git init -b main "$ESSAI/projet" && cd "$ESSAI/projet"
  git config user.name Essai
  git config user.email essai@example.invalid
  git config commit.gpgsign false
  git remote add origin "$ESSAI/distant.git"
  printf 'node_modules/\n' > .gitignore
  cat > package.json <<'JSON'
  {
    "name": "essai",
    "private": true,
    "packageManager": "pnpm@12.29.0",
    "scripts": {
      "lint": "true",
      "lint:deps": "true",
      "test:types": "true",
      "test": "true",
      "prepare": "[ ! -e .git ] || git config core.hooksPath .githooks || exit 0"
    },
    "lint-staged": { "*.{json,md}": ["prettier --write"] },
    "commitlint": { "extends": ["@commitlint/config-conventional"] }
  }
  JSON
  pnpm add -D prettier lint-staged @commitlint/cli @commitlint/config-conventional
  mkdir -p .githooks && cp "$SKILL"/references/git-hooks/* .githooks/ && chmod +x .githooks/*
  pnpm run prepare
  git add . && git commit -m "chore: initialise le projet"
  ```

- Vérifications, dans l'ordre :
  1. `git config core.hooksPath` affiche `.githooks`, et `git ls-files -s .githooks` montre trois fichiers en `100755`.
  2. `git push -u origin main` est refusé avec « Direct push to main is not allowed ».
  3. `git -c core.hooksPath=/dev/null push -u origin main` est accepté.
  4. Worktree neuf : `git worktree add -b feat/essai "$ESSAI/neuf"`, puis `cd "$ESSAI/neuf"` et `git -c core.hooksPath=/dev/null commit --allow-empty -m "feat: essai"`. Ce commit est nécessaire : sans rien à pousser, le hook ne reçoit aucune référence. `git push origin HEAD:main` est refusé, et `node_modules` n'existe toujours pas.
  5. `git push -u origin feat/essai` affiche les quatre contrôles et est accepté. pnpm installe lui-même les dépendances au premier `pnpm run`.
  6. `git commit --allow-empty -m "message invalide"` est refusé par commitlint.
  7. Un faux secret, généré pour ne jamais l'écrire dans le dépôt, est refusé par Gitleaks :

     ```bash
     printf 'aws_key = "AKIA%s"\n' "$(LC_ALL=C tr -dc 'A-Z2-7' </dev/urandom | head -c 16)" > cle.txt
     git add cle.txt && git commit -m "feat: ajoute une clé"
     ```

  8. Hors dépôt Git : `mkdir "$ESSAI/sans-git"`, y copier `package.json`, `pnpm-lock.yaml` et, s'il existe, `pnpm-workspace.yaml` depuis `$ESSAI/projet`, puis `pnpm install` renvoie 0.
  9. Fichier `.git` d'un worktree copié seul : dans `$ESSAI/sans-git`, `printf 'gitdir: /nulle/part\n' > .git`, puis `pnpm run prepare` renvoie 0. Git affiche son erreur, ce qui est attendu.
- Fin : revenir dans `/Users/manufao/Documents/IA/agent-training-feat-143`, vérifier que `git config core.hooksPath` y vaut toujours `.husky/_`, puis supprimer `$ESSAI`.

## Tests

Pas de test automatisé ajouté : la tâche ne change aucun fichier de `src/`, et le comportement attendu est celui de Git et de pnpm sur un vrai projet, vérifié à l'étape 5. `make check` couvre la cohérence et la taille des skills.

## Risques

- **Conflit avec #136** : l'étape 8 touche l'étape 9, modifiée en parallèle sur la ligne suivante. Git peut signaler un conflit à la seconde fusion : garder les deux changements.
- **Hook sans droit d'exécution** : Git l'ignore. Le `chmod` et le contrôle du mode à l'étape 14 du skill le couvrent.
- **Clone neuf** : aucun hook avant le premier `pnpm install`, comme avec Husky. Seuls les worktrees d'un clone déjà installé sont couverts.
- **Client Git graphique** : Husky chargeait `~/.config/husky/init.sh`, parfois utilisé pour compléter le `PATH`. Ce chargement disparaît. Un `pnpm` introuvable fait échouer le hook, il ne le saute pas.
- **`HUSKY=0`** ne coupe plus rien : utiliser `git -c core.hooksPath=/dev/null`.

## Décisions

- **Où enregistrer ce plan ?** Dans son propre dossier : celui de l'ADR couvre plusieurs tâches, dont chacune aura son plan. Source : hypothèse, d'après la règle « un seul fichier par type et par sujet » de `plan-docs`.
- **Faut-il `set -e` ?** Non. Husky lance les hooks avec `sh -e` ([code](https://github.com/typicode/husky/blob/main/husky)), mais ici chaque échec est déjà traité par `|| { …; exit 1; }`, un `if`, ou le code de la dernière commande. Source : fait, lecture des trois hooks.
- **Faut-il remettre `node_modules/.bin` dans le `PATH` ?** Non : les hooks passent par `pnpm exec` et `pnpm run`. Source : fait, lecture des trois hooks.
- **Pourquoi tester `.git` dans `prepare` ?** Sans ce test, un projet sans dépôt, rangé dans un autre dépôt, réglerait les hooks de ce dernier. `-e` accepte aussi le fichier `.git` d'un worktree. Husky faisait le même test ([code](https://github.com/typicode/husky/blob/main/index.js)). Source : fait.
- **Pourquoi `|| exit 0` ?** Pour ne pas faire échouer l'installation si Git est absent ou si `.git` est inutilisable. L'erreur reste affichée, et l'étape 14 contrôle le réglage. Source : critère « n'échoue pas hors d'un dépôt Git ».
- **Pourquoi lancer `pnpm run prepare` à la main ?** pnpm n'exécute pas `prepare` quand il installe des paquets précis ([scripts](https://pnpm.io/scripts)). Source : fait.
- **Que fait un hook sans `node_modules` ?** `pnpm run` et `pnpm exec` installent d'abord les dépendances (`verifyDepsBeforeRun: install`, défaut depuis [pnpm 11](https://pnpm.io/blog/releases/11.0)). Si l'installation échoue, pnpm lance quand même la commande : elle échoue si son outil manque. Source : fait documenté, à confirmer à l'étape 5.
- **Un `core.hooksPath` relatif suit-il le worktree ?** Oui, il part du dossier où tourne le hook, la racine du worktree ([githooks](https://git-scm.com/docs/githooks)). Source : fait documenté, à confirmer à l'étape 5.
- **Que devient la consigne Rust ?** Elle renvoie au skill Node, les deux premiers pushs étant désormais identiques. Source : fait, comparaison des deux ouvertures.

## Hors plan

- Migrer ce dépôt lui-même vers `.githooks/`.
- Les hooks des dépôts privés et la phrase « la CI le rattrape » : #137.

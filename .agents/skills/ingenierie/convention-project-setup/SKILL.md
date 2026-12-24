---
name: convention-project-setup
description: "À utiliser au démarrage d'un nouveau projet front ou Node (React, Svelte, NestJS…), ou pour remettre un projet existant aux standards : dépôt Git, pnpm, structure, ESLint, Prettier, hooks Git, CI GitHub (qualité et sécurité), README, AGENTS.md."
---

# Démarrage de projet

Un projet démarre avec ses garde-fous en place, pas après le premier incident. Ce skill installe le socle commun. Les fichiers prêts à copier sont dans `references/`. Projet Rust : `convention-rust-setup`.

## Quand l'utiliser

- Création d'un projet, ou projet existant sans lint, sans formatage ou sans CI
- Après une mise à jour majeure de l'outillage, pour réaligner un projet

## Instructions

**Avant tout, le dépôt Git.** Si le projet n'a pas de `.git`, poser les questions à l'utilisateur, sans rien créer avant sa réponse : initialiser un dépôt (`git init -b main`), même sans publication prévue, puisque les hooks en dépendent ? Le publier sur GitHub ? Si oui, sous quel nom, en privé ou en public ? Public, le ruleset est gratuit (étape 10). Privé sans offre Pro, seul le hook protège la branche. Après le premier commit : `HUSKY=0 gh repo create <nom> --private|--public --source . --remote origin --push`. `HUSKY=0` est indispensable si les hooks sont déjà posés : le `pre-push` refuse tout push vers `main`, y compris le tout premier. Ensuite, tout passe par une branche et une pull request.

1. **Gestionnaire et dépendances.** pnpm uniquement, jamais npm ni yarn : l'installer s'il manque, migrer un projet npm, puis verrouiller son usage, ainsi que la version de Node avec `engines` (dans `package.json`) et `engineStrict` (dans `pnpm-workspace.yaml`) (`references/install.md`, section pnpm). Protéger la chaîne d'approvisionnement dans le même fichier (`minimumReleaseAge: 10080`, `trustPolicy: no-downgrade`, `blockExoticSubdeps: true`), puis lancer `pnpm install` et traiter chaque refus (même section). Dernières versions majeures, puis `pnpm audit` et `pnpm outdated` à zéro. Une dépendance bloquée sur une version plus ancienne est justifiée dans le README, avec le ticket à suivre.
2. **Structure.** Appliquer `convention-project-structure`, `convention-styling` et `convention-react` ou `convention-svelte`.
3. **Installation.** Paquets, scripts et hooks Git : `references/install.md`.
4. **Prettier.** Copier `references/lint/prettierrc.json` vers `.prettierrc` et `references/lint/prettierignore` vers `.prettierignore`. Ajouter le plugin du framework si besoin (`prettier-plugin-svelte`).
5. **ESLint.** Partir de `references/lint/eslint.config.example.js`. Socle commun : recommandés JS et TypeScript, tri des imports, `curly`, variables inutilisées préfixées `_`, règles de sécurité et détection de secrets. Règles de structure : sens des dépendances, nommage des fichiers, 150 lignes maximum, pas de style inline, classes Tailwind valides et non construites dynamiquement. Arborescence de `src/` décrite par `project-structure/folder-structure` (`eslint-plugin-project-structure`) : dossiers autorisés, nom de chaque fichier selon son dossier. Toute nouvelle couche s'y déclare, ce qui rend l'architecture explicite. Garder le bloc du framework concerné.
6. **dependency-cruiser.** Copier `references/lint/dependency-cruiser.example.cjs` vers `.dependency-cruiser.cjs` : cycles, fichiers orphelins, imports introuvables, paquets non déclarés. Adapter la règle de couches (`no-logic-to-views`) aux dossiers du projet et en ajouter une par frontière réelle (serveur, code partagé). Exclure les points d'entrée de `no-orphans` (routes, hooks du framework) et le code généré. Il remplace `import-x/no-cycle`, lent. À poser dès le départ, même sur un petit projet : il coûte quelques secondes et évite la dette.
7. **Scripts et couverture.** Garder les noms exacts de `references/install.md` : la CI les appelle. Fixer les seuils de couverture à 100 % sur les quatre métriques, pour chaque fichier `.ts` (`references/install.md`, section Tests) : `test:ci` échoue en dessous, et la CI avec lui.
8. **Hooks Git.** Copier `references/git-hooks/` dans `.husky/` : `pre-commit` (Gitleaks sur les fichiers indexés, puis lint-staged), `commit-msg` (commitlint), `pre-push` (refus d'un push direct vers `main` ou `master`, puis types, lint, `lint:deps` et les tests s'il y en a). Ce hook est la seule protection quand le dépôt n'a pas de ruleset.
9. **CI GitHub.** Copier `references/github/ci.yml` et `references/github/security-scan.yml` dans `.github/workflows/`. Copier `references/github/dependabot.yml` dans `.github/dependabot.yml` pour les mises à jour automatiques. Ce fichier n'active pas les alertes de sécurité, réglées dépôt par dépôt : `gh api -X PUT repos/<owner>/<repo>/vulnerability-alerts`, puis `gh api -X PUT repos/<owner>/<repo>/automated-security-fixes` pour les pull requests de correctif. Ne pas les activer par défaut sur le compte : elles tourneraient aussi sur les dépôts abandonnés. Adapter la commande qui démarre l'application pour le scan ZAP. Ce scan, le job le plus long, ne tourne que sur la branche par défaut, chaque semaine et à la demande (`if: github.event_name != 'pull_request'`) : sur un dépôt privé, chaque job est décompté du quota d'Actions, arrondi à la minute supérieure. Le fichier fourni vaut pour un dépôt public : Semgrep publie dans l'onglet Security, et ni gitleaks ni ZAP ne déposent de fichier. Un dépôt d'organisation demande le secret `GITLEAKS_LICENSE` (clé gratuite sur gitleaks.io), que le job Gitleaks lit déjà. Dépôt privé : appliquer la variante de `references/install.md` (section « Rapports de scan d'un dépôt privé »). À la copie, épingler chaque `uses:` sur le SHA de son tag, suivi du tag en commentaire (`@<sha> # v4.39.5`), que Dependabot sait mettre à jour : `gh api repos/<owner>/<repo>/git/ref/tags/<tag> --jq .object` donne le SHA, et un `type` `tag` (tag annoté) se déréférence avec `gh api repos/<owner>/<repo>/git/tags/<sha> --jq .object.sha`. Les références gardent des tags, sinon elles vieilliraient sans que personne ne les mette à jour. Sans tests, retirer l'étape `test:ci` et le signaler au lieu de la laisser échouer.
10. **Protéger la branche par défaut.** Si le dépôt est public ou l'offre GitHub le permet (Pro, Team) : `gh api -X POST repos/<owner>/<repo>/rulesets --input references/github/ruleset.json`. Il interdit le push forcé et la suppression, et exige une PR fusionnée en squash avec la CI verte. Adapter les noms des jobs requis. Sinon, le signaler : seul le hook protège la branche. Dans tous les cas, offre gratuite et dépôt privé compris, régler la fusion : squash seul, titre de la PR, message vide et branche supprimée après fusion (`gh api -X PATCH repos/<owner>/<repo> -F allow_squash_merge=true -F allow_merge_commit=false -F allow_rebase_merge=false -F delete_branch_on_merge=true -f squash_merge_commit_title=PR_TITLE -f squash_merge_commit_message=BLANK`), puis relire les six valeurs renvoyées.
11. **README.** Le README racine contient ces parties, dans cet ordre :
    1. **Bannière** : image large en tête, composée à partir des visuels du projet et versionnée dans `docs/images/` (`banner.webp`), avec un `alt` qui la décrit. Si ces visuels ont une licence propre, elle couvre aussi `docs/images/`.
    2. **Logo** : une image centrée sous la bannière ; la mascotte ou une image du projet suffit.
    3. **Titre animé**, à la place du titre `#` (pas de doublon) : une [readme-typing-svg](https://github.com/DenverCoder1/readme-typing-svg) dont la première ligne est le nom du projet et les suivantes ce qu'il fait, puis l'accroche d'une ou deux lignes. Une `<picture>` donne la couleur du texte de GitHub pour chaque thème, en police Inter, graisse 600, taille 32, comme un titre `h1` :
       ```html
       <picture>
         <source media="(prefers-color-scheme: dark)" srcset="https://readme-typing-svg.demolab.com?font=Inter&weight=600&size=32&center=true&vCenter=true&width=640&height=50&lines=<Nom>;<Ce+qu'il+fait>&color=F0F6FC">
         <img src="https://readme-typing-svg.demolab.com?font=Inter&weight=600&size=32&center=true&vCenter=true&width=640&height=50&lines=<Nom>;<Ce+qu'il+fait>&color=1F2328" alt="<Nom>. <Ce qu'il fait>.">
       </picture>
       ```
       Le `alt` reprend toutes les lignes : c'est le titre pour les lecteurs d'écran.
    4. **Badges** : statut des workflows CI et sécurité, couverture, langage, outils (build, lint, format, tests, types), conventions de commit, licence. Un badge ne décrit que ce qui est en place : pas de badge Dependabot sans `.github/dependabot.yml`.
    5. **Skill Icons** : `https://skillicons.dev/icons?i=<ids>` avec les technologies du projet. Vérifier chaque identifiant : un identifiant inconnu renvoie une image vide de 256 octets (`curl -s "https://skillicons.dev/icons?i=<id>" | wc -c`).
    6. **Documentation soignée** : ce que fait le projet, prérequis, démarrage, tableau des commandes, tests, déploiement, qualité et sécurité, licence. Ni arborescence ni règles d'architecture : elles évoluent et le README ne serait pas tenu à jour. Chaque affirmation vérifiée dans le code (`technical-documentation`).

    Le README d'un sous-projet (paquet, bibliothèque, outil) est court et fonctionnel : ce qu'il apporte au projet, en quelques lignes ou une liste. Ni détail technique (API, types, commandes, architecture), ni bannière, logo, titre animé, badges ou Skill Icons. Chaque affirmation reste vérifiée dans le code.
12. **Instructions des agents.** Un `AGENTS.md` à la racine, en français, plutôt qu'un `CLAUDE.md` : Claude Code (2.1.277 et plus), Codex, Cursor, opencode et Antigravity le lisent tous. Jamais de `CLAUDE.md`, `.claude/CLAUDE.md` ni `CLAUDE.local.md` à côté : leur seule présence fait ignorer `AGENTS.md` par Claude Code. Un projet existant renomme son `CLAUDE.md` en `AGENTS.md`. Contenu court : ce que fait le projet, sources de vérité, commandes (celles de l'étape 7), règles non négociables, langues, Git et pull requests, organisation du travail. Rien de propre à un seul outil, aucun secret ; les réglages locaux d'un outil (`.claude/`) restent hors du dépôt, par le `.gitignore`.
13. **Vérifier** en local : `pnpm format:check`, `pnpm lint`, `pnpm lint:deps`, `pnpm test:types`, `pnpm test:ci` (sauf si l'étape 9 l'a retiré faute de tests), `pnpm build`, `pnpm audit`, puis tester qu'un message de commit invalide et un secret indexé sont bien bloqués. Relire le README racine contre les six parties de l'étape 11, et celui de chaque sous-projet contre sa forme courte. Vérifier qu'aucun `CLAUDE.md` ne côtoie `AGENTS.md`. Puis pousser une branche et vérifier que les deux workflows passent sur la pull request (ZAP y apparaît ignoré : il se vérifie sur la branche par défaut après la fusion). À la publication, proposer à l'utilisateur la description et les topics de l'encart « About » du dépôt.

## Pièges connus

- typescript-eslint et dependency-cruiser n'acceptent pas encore TypeScript 7 : rester en TypeScript 6 tant que `npm view @typescript-eslint/parser peerDependencies.typescript` ne l'accepte pas.
- `import-x` en flat config demande `import-x/resolver-next`, sinon `no-restricted-paths` ne voit aucun import.
- SvelteKit 3 : la configuration passe dans `sveltekit({ … })` de `vite.config.ts` (`svelte.config.js` n'est plus lu) et `tsconfig.json` étend `$app/tsconfig`. Les alias `$lib` et `kit.alias` cèdent la place aux imports de sous-chemin (`"imports": { "#lib/*": "./src/lib/*" }` dans `package.json`, importés avec leur extension : `#lib/utils/index.js`), que TypeScript et dependency-cruiser résolvent sans configuration. Exclure seulement `$app/*` (modules virtuels) de `not-to-unresolvable` : `$env/*` est obsolète au profit de `$app/env`. Migration : `npx sv migrate sveltekit-3`.
- Pas de `not-to-dev-dep` dans une application bundlée (Vite, SvelteKit) : le framework y est en devDependencies par convention et le bundler l'embarque.
- Les badges de workflow GitHub (`…/actions/workflows/<fichier>.yml/badge.svg`) renvoient une 404, donc une image cassée, tant que le dépôt n'est pas publié ou que le workflow n'a jamais tourné sur la branche par défaut : le signaler plutôt que de chercher une erreur dans l'URL.
- `astral-sh/setup-uv` (outils Python gérés par uv) ne publie pas d'étiquette majeure : `@v10` est introuvable en CI, il faut la version complète (`@v10.3.3`, voir `gh api repos/astral-sh/setup-uv/releases/latest --jq .tag_name`).
- Un artefact de workflow est téléchargeable par tout compte GitHub qui lit le dépôt (donc n'importe lequel si le dépôt est public) et conservé 90 jours par défaut. Sur un dépôt public, les résultats vont dans l'onglet Security, pas dans un fichier. Un rapport ne contient jamais de secret en clair : `--redact` sur chaque commande gitleaks, hooks et scripts compris. `gitleaks-action` masque déjà les secrets, mais dépose son propre artefact sans `retention-days` : le couper avec `GITLEAKS_ENABLE_UPLOAD_ARTIFACT: 'false'`.
- `upload-sarif` échoue sur les pull requests de Dependabot et des forks, dont le jeton est en lecture seule : l'exclure par un `if`, comme dans `security-scan.yml`.
- Avec `upload-sarif`, Semgrep annote dans la pull request toute ligne `uses:` sur un tag, et le ruleset bloque la fusion tant que le fil n'est pas résolu : d'où l'épinglage de l'étape 9.
- `project-structure/folder-structure` : limiter `files` aux extensions du code (`src/**/*.{ts,tsx}`), jamais à `src/**/*` ni `**`, que ESLint ne traite pas comme du code et dont le parser fourni (`projectStructureParser`) remplacerait celui de TypeScript. Ainsi le plugin s'enregistre seul, sans parser. Il écrit `projectStructure.cache.json` à la racine : l'ajouter au `.gitignore`. Il ne dépend pas d'`eslint` en `peerDependencies` : tester l'installation après une montée de version majeure d'ESLint (vérifié avec ESLint 10.16).
- pnpm bloque les scripts d'installation inconnus : les autoriser ou les refuser explicitement avec `allowBuilds` dans `pnpm-workspace.yaml`, après avoir vérifié leur utilité.

## Format de sortie

```markdown
### Mis en place
- [élément] : [fichier créé ou modifié]

### Vérifications
- format:check / lint / test:types / build / audit : [résultat de chaque commande]
- README : [racine : bannière / logo / titre / badges / Skill Icons / documentation, présent ou manquant ; chaque sous-projet : court et fonctionnel, oui ou non]
- AGENTS.md : [racine : présent ou manquant ; en français et sans CLAUDE.md à côté, oui ou non]
- CI : [lien de la pull request, état des deux workflows]

### Écarts
- [ce qui n'a pas pu être appliqué et pourquoi]
```

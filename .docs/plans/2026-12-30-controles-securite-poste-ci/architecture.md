# Contrôler la sécurité des dépôts privés sur le poste, avant chaque push

> US : #129 (tâches #137 à #141), #130, #131, #133
> Blueprint · 2026-12-30

- Statut : acceptée
- Date : 2026-12-30
- Remplace l'étude de la pull request #126

## Contexte

Les modèles de `convention-project-setup` (Node) et de `convention-rust-setup` (Rust) lancent presque tous les contrôles sur GitHub, à chaque pull request. Sur un dépôt privé, ces minutes sont décomptées d'un quota. L'US #129 déplace les contrôles de sécurité sur le poste, avant le push, et ne laisse que la qualité sur les pull requests.

Le risque se déplace avec eux. Un contrôle local mal conçu peut analyser autre chose que ce qui part sur GitHub, gêner un autre push, ou ne pas tourner sans le dire. Cette ADR fixe la structure qui évite ces trois cas.

**Déjà décidé, non rediscuté ici**

- Nouveaux projets seulement, Node et Rust.
- Les nouveaux contrôles du poste concernent les dépôts privés. Un projet pas encore sur GitHub reçoit le modèle privé.
- Un outil absent ou en panne refuse le push.
- Les contrôles du poste (#137 à #139) sont livrés avant d'alléger GitHub (#140, #141).
- Tests unitaires et e2e seulement, jamais de test d'intégration, jamais en production.

### Faits établis

Relevés le 2026-12-30 dans la documentation ou le code source des outils. Rien n'a été exécuté sur le poste.

**Poste du propriétaire** : Mac Intel, avec Docker Desktop, Gitleaks, OSV-Scanner et cargo-deny. Semgrep n'est pas installé.

**Semgrep 1.190.0**

- Le seul binaire macOS est pour Apple Silicon ([PyPI](https://pypi.org/project/semgrep/1.190.0/#files), [Homebrew](https://formulae.brew.sh/formula/semgrep)). Linux est couvert en x86_64 et arm64.
- L'[image Docker](https://hub.docker.com/r/semgrep/semgrep/tags) existe en amd64 et arm64, pour environ 450 Mo à télécharger.
- `semgrep scan` renvoie 0 même avec des constats. Avec `--error`, il renvoie 1 pour un constat, 2 ou plus pour une panne ([codes de sortie](https://docs.semgrep.dev/cli-reference)).
- Il envoie des statistiques d'usage dès que les règles viennent du registre, sauf avec `--metrics=off`.

**Gitleaks 8.30.1**

- `gitleaks git` lit par défaut toutes les branches (`git log --full-history --all`, [code](https://github.com/gitleaks/gitleaks/blob/master/sources/git.go)). Les worktrees d'un dépôt partagent leurs branches : sans `--log-opts`, un push serait refusé pour le secret d'un autre worktree.
- Une erreur renvoie 1, un secret renvoie la valeur de `--exit-code`.
- Une exception `fichier:règle:ligne` vaut pour tous les commits, une exception `commit:fichier:règle:ligne` pour un seul ([code](https://github.com/gitleaks/gitleaks/blob/v8.30.1/detect/detect.go)).
- Sur un push, `gitleaks-action` ne lit que les commits de l'événement ([code](https://github.com/gitleaks/gitleaks-action/blob/master/src/index.js)).

**OSV-Scanner 2.8.1**

- 0 : aucune faille. 1 : faille trouvée. 127 à 130 : panne, dont 128 sans paquet trouvé et 129 pour l'API injoignable ([codes](https://github.com/google/osv-scanner/blob/main/docs/output.md)).
- Depuis la 2.7.1, la date d'expiration d'une exception s'écrit `effectiveUntil` ([configuration](https://google.github.io/osv-scanner/configuration/)).

**Git et Husky**

- Le hook `pre-push` reçoit sur son entrée standard chaque référence poussée et son commit ([githooks](https://git-scm.com/docs/githooks)).
- Un `core.hooksPath` relatif se résout dans chaque worktree. Husky le règle sur `.husky/_`, un dossier généré à l'installation et ignoré par Git ([code](https://github.com/typicode/husky/blob/main/index.js)) : un worktree neuf n'a donc aucun hook, sans avertissement.
- `git archive` omet les fichiers marqués `export-ignore` ([gitattributes](https://git-scm.com/docs/gitattributes)).
- `git log -p` n'affiche pas le contenu d'un commit de fusion.

**Docker Compose**

- Un chemin relatif part du dossier du fichier Compose ([spécification](https://docs.docker.com/reference/compose-file/container-spec/)).
- `docker compose up` renvoie 0 après une interruption, et 1 pour ses propres erreurs ([up](https://docs.docker.com/reference/cli/docker/compose/up/)).
- `--exit-code-from` arrête tous les conteneurs dès que l'un d'eux s'arrête.
- `down` ne touche que les ressources du projet nommé. Il ignore par défaut les conteneurs lancés par `docker compose run`.
- Un réseau `internal: true` n'a pas d'accès extérieur ([réseaux](https://docs.docker.com/reference/compose-file/networks/)).

**GitHub Actions**

- `cancel-in-progress: true` annule le passage en cours du même groupe. Il est incompatible avec `queue: max` ([concurrence](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)).
- Un job ignoré par une condition compte comme réussi, mais reste affiché. Un contrôle requis qui n'est jamais publié bloque la fusion ([contrôles requis](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks)).

## Options envisagées

### 1. Lancer Semgrep et OSV-Scanner

- **A. Tout en binaires.** Avantage : pas de Docker. Inconvénient : Semgrep est à compiler sur un Mac Intel, à chaque version.
- **B. Tout en conteneurs.** Avantage : une seule mécanique. Inconvénients : Gitleaks doit monter `.git`, et son binaire reste nécessaire au `pre-commit`.
- **C. Mixte (retenue).** Semgrep en conteneur, Gitleaks, OSV-Scanner et cargo-deny en binaires. Avantages : chaque outil est lancé de la façon la plus simple sur ce poste, et l'image Semgrep est la même dans la CI. Inconvénient : Docker doit tourner à chaque push d'un dépôt privé.

### 2. Installer les hooks Node dans chaque worktree

- **A. Garder Husky** et rappeler `pnpm install` dans `AGENTS.md`. Inconvénient : un worktree neuf reste sans contrôle.
- **B. Versionner les hooks dans `.githooks/` (retenue)**, comme le modèle Rust. Avantages : les hooks arrivent avec le worktree, et une dépendance en moins. Inconvénient : l'installation change aussi pour les dépôts publics.

### 3. Choisir ce qui est contrôlé

Portée de la recherche de secrets :

- **A. Tout l'historique du commit poussé (retenue).** Avantages : c'est le texte de #129, la même portée que le scan hebdomadaire, et aucun état à retenir. Inconvénients : la durée grandit avec l'historique, et un secret déjà sur `main` bloque les pushs tant qu'il n'est pas accepté.
- **B. Seulement les commits absents de GitHub.** Avantage : durée constante. Inconvénient : un secret poussé avec `--no-verify` n'est plus revu sur le poste.

Contrôles de qualité :

- **A. Les laisser sur le disque (retenue).** Avantage : les contrôles actuels ne changent pas. Inconvénient : un travail en cours peut fausser leur résultat, ce que GitHub corrige en les rejouant sur le commit poussé.
- **B. Refuser le push si le disque diffère du commit.** Inconvénient : impossible de pousser avec un travail en cours.

### 4. Séparer le modèle privé du modèle public

- **A. Deux hooks complets par langage.** Inconvénient : quatre copies à maintenir.
- **B. Un hook conditionnel** qui demande la visibilité à GitHub. Inconvénients : réseau requis à chaque push, et rien à lire pour un projet non publié.
- **C. Composition (retenue).** Le dépôt privé ajoute des fichiers au hook public, sans le modifier. Avantages : aucun code commun recopié, et un fichier manquant refuse le push. Inconvénient : trois fichiers au lieu d'un dans un dépôt privé.

### 5. Lancer les e2e avant un push

- **A. Playwright sur le poste, base en conteneur.** Avantage : pas d'image à construire. Inconvénients : un port à réserver, et des captures impossibles à comparer, car les références sont générées sous Linux (`convention-e2e-test`) et [le rendu diffère d'un système à l'autre](https://playwright.dev/docs/test-snapshots).
- **B. Tout dans Docker Compose (retenue pour Node).** Avantages : aucun port publié, même rendu que la CI, production inaccessible. Inconvénient : une image à construire à chaque push.
- **Rust : Testcontainers (retenue).** Les tests lancent eux-mêmes leur base, sur un port aléatoire. `cargo cov`, le hook et la CI ne changent pas.

### 6. Couvrir la fusion précédente

- **A. Repartir du dernier passage réussi.** Inconvénient : un état à retrouver par l'API GitHub, avec une permission de plus.
- **B. Relire tout l'historique à chaque passage (retenue).** Avantage : aucun état. Inconvénient : la durée grandit avec l'historique.

## Décision

**Un contrôle du poste travaille sur une copie exacte du commit poussé, avec des ressources qui n'appartiennent qu'à lui, et refuse le push dès qu'il ne peut pas conclure.**

### Fichiers des modèles

```text
convention-project-setup/references/
├── git-hooks/                  copiés dans .githooks/, public et privé
│   ├── commit-msg
│   ├── pre-commit
│   └── pre-push                en privé, copié sous le nom quality-checks
├── security/compose.yaml       Semgrep pour Node, copié dans security/
├── github/                     modèle public
│   ├── security-scan.yml
│   └── ruleset.json
└── private/                    dépôts privés seulement
    ├── git-hooks/              communs à Node et Rust, copiés dans .githooks/
    │   ├── pre-push            point d'entrée
    │   └── security-checks
    └── github/
        ├── security-scan.yml
        └── ruleset.json
convention-rust-setup/references/
├── git-hooks/                  inchangés
├── security/compose.yaml       Semgrep pour Rust (seules les règles changent)
├── github/security-scan.yml    modèle public
└── private/github/security-scan.yml
```

Le skill Rust renvoie aux fichiers communs du skill Node, comme il le fait déjà pour le ruleset et le README.

### Déroulé d'un push sur un dépôt privé

1. Le `pre-push` privé lit une seule fois la liste des références poussées.
2. Il lance `quality-checks` : refus de `main`, puis la qualité, sur le disque.
3. Il ignore les suppressions de branche et les références qui n'apportent aucun nouveau commit au dépôt distant.
4. Il extrait chaque commit poussé dans un dossier temporaire à lui, avec un index séparé (`GIT_INDEX_FILE`, `git read-tree`, `git checkout-index --all --prefix`). Le worktree n'est pas touché et rien n'est inscrit dans le dépôt.
5. Il lance `security-checks <commit> <dossier>`, puis `e2e-checks` à partir de #131.
6. Il nettoie ses propres ressources, y compris après une interruption, qui refuse toujours le push.

`security-checks` ne sait rien des hooks : il se lance aussi à la main.

### Contrat des contrôles

Chaque message distingue un constat d'une panne et nomme l'outil. Les exceptions sont lues dans la copie du commit : une exception non commitée ne compte pas.

- **Secrets.** Gitleaks tourne dans la copie, avec le `GIT_DIR` du dépôt : `gitleaks git --log-opts="<commit>" --redact --exit-code 2`. 2 : secret. Autre code : panne.
- **Dépendances Node**, si la copie contient `pnpm-lock.yaml` : `osv-scanner scan source --recursive .`. 1 : faille. Autre code : panne. Version 2.7.1 au minimum.
- **Dépendances Rust**, si la copie contient `Cargo.lock` : `cargo deny --locked check advisories`.
- **Aucun fichier de verrouillage** : le push est refusé.
- **Code.** Semgrep tourne par `security/compose.yaml`, pris dans la copie.

Exceptions acceptées, toujours avec leur raison :

- **Gitleaks** : `gitleaks:allow` sur la ligne d'un faux secret. Pour un secret révoqué qui reste dans l'historique, `.gitleaksignore` avec la forme `fichier:règle:ligne` et la raison en commentaire `#`. Jamais la forme avec commit : la fusion en squash change le commit, et l'exception ne vaudrait plus sur la branche par défaut.
- **OSV-Scanner** : `[[IgnoredVulns]]` dans `osv-scanner.toml`, avec `id`, `reason` et `effectiveUntil`.
- **cargo-deny** : `ignore` dans `[advisories]`, avec `id` et `reason`.
- **Semgrep** : `nosemgrep: <règle>` sur la ligne ou juste au-dessus, la raison dans un commentaire séparé. La documentation ne dit pas si du texte peut suivre la règle.

### Pushs simultanés

- Chaque passage a son dossier temporaire et son projet Compose, nommé `prepush-<pid>-<suffixe>`.
- Aucun nom de conteneur fixe, aucun port publié, aucun volume nommé.
- Chaque conteneur a une durée maximale, fixée dans le fichier Compose.
- Au démarrage, un passage supprime seulement les projets `prepush-*` dont le processus n'existe plus. Il ne touche à aucun autre conteneur.
- Les conteneurs se lancent par `docker compose up --exit-code-from`, jamais par `run`, que `down` ne nettoie pas.

### Fichier Compose de sécurité

`security/compose.yaml` décrit Semgrep une seule fois : image, règles et options. Le hook l'utilise dès #139, la CI à partir de #130.

- Image épinglée par version et digest : `1.190.0`, digest d'index `sha256:7addb2e70ff1a67e571b3b5ace219c6148b3cb0ba533008a6e1cf5d6ef164402`, à relire à l'implémentation (`docker buildx imagetools inspect`).
- Le dossier parent est monté en lecture seule : la copie du commit sur le poste, le dépôt dans la CI.
- Options : `--error` et `--metrics=off`. Pas de `--baseline-commit`.
- Le conteneur renvoie pour un constat un code différent de 1, que Compose utilise pour ses propres erreurs.

### Tests e2e

**Node**, dans `e2e/compose.yaml`, lancé de la même façon par le hook et par la CI :

- Un service `tests` réunit l'application construite depuis le commit poussé et le navigateur. Un service `db` porte la vraie base, du même moteur que la production, en mémoire (`tmpfs`).
- Le réseau est `internal: true`. Aucun port n'est publié, aucune variable du poste n'est transmise.
- Les migrations passent par `tests` : un service de migration séparé arrêterait tout en se terminant.
- Un projet a des tests e2e dès que le dossier `e2e/` existe dans le commit. S'il manque ensuite un élément, le contrôle échoue.

**Rust** : les tests de `crates/<crate>/tests/` lancent leur base avec Testcontainers (fonction `watchdog` activée) et lisent l'adresse du conteneur, jamais celle de l'environnement. Pour SQLite, un fichier temporaire suffit.

### Workflows et rulesets

- `security-scan.yml` et `ruleset.json` ont un fichier par visibilité. Un job conditionnel resterait affiché, alors que « Security Summary » ne doit pas exister sur un dépôt privé, et `github.event` change selon le déclencheur.
- Sur un dépôt privé, l'analyse des dépendances tourne sur une pull request seulement si `github.event.pull_request.user.login` vaut `dependabot[bot]`. Les autres scans n'y tournent pas.
- Le ruleset privé n'exige que « Lint, types and build » (Node) ou « Lint, tests and build » (Rust).

### Après une fusion

- Chaque contrôle relit le code entier : pas de filtre `paths`, pas de `--baseline-commit`. Le nouveau passage couvre donc la fusion précédente.
- Gitleaks est appelé directement sur tout l'historique depuis `HEAD` (`fetch-depth: 0`), à la place de `gitleaks-action`.
- Le groupe de concurrence devient `${{ github.workflow }}-${{ github.event_name }}-${{ github.ref }}`. Aujourd'hui, une fusion et le scan hebdomadaire partagent le même groupe et s'annulent.

## Décisions

Toutes confirmées par le propriétaire le 2026-12-30.

- **Q1, exécution des outils** : option C. La question du matériel est reportée à 2027, dans une issue de rappel.
- **Q2, hooks et worktrees** : option B, pour les dépôts publics aussi. Leurs contrôles ne changent pas, seule l'installation change.
- **Q3a, portée des secrets** : tout l'historique du commit poussé (texte de #129).
- **Q3b, qualité** : sur le disque. GitHub la rejoue sur le commit poussé, e2e Rust compris (#129, #131).
- **Q4, séparation** : composition pour les hooks, deux fichiers pour `security-scan.yml` et `ruleset.json` (#140).
- **Q5, e2e** : Compose pour Node, Testcontainers pour Rust.
- **Q6, fusions rapprochées** : tout l'historique, et le type d'événement dans le groupe de concurrence.
- **E2e d'un dépôt public Rust** : pas de contrôle séparé, « Lint, tests and build » les lance déjà (#131).
- **E2e après fusion** : portés par #130, pas par #131.
- **Dossiers ignorés par Semgrep** : limite acceptée, signalée dans les « Écarts » à l'installation.
- **Annoncé, sans objection** : exceptions Gitleaks sans commit, refus après une interruption, `--metrics=off`.

## Conséquences

**Durée ajoutée à chaque push privé (estimations)**

- Secrets : 1 à 3 s. Dépendances : 1 à 4 s. Semgrep : 10 à 20 s. Soit **15 à 30 s**.
- E2e Node : **30 à 90 s** de plus pour une petite suite, sans mesure à l'appui.
- Premier push : environ 450 Mo d'image Semgrep.
- Base : la CI de ce dépôt, où deux passages Semgrep prennent 11 à 13 s et OSV-Scanner 1 à 7 s (runs 52500280190 et 52641094606). Au-delà de 30 s sur le poste, lancer `security-checks` en parallèle de `quality-checks`.

**Contraintes acceptées**

- Docker Desktop et le réseau sont nécessaires à chaque push d'un dépôt privé.
- Les règles Semgrep viennent du registre à chaque passage : une nouvelle règle peut refuser un push sans changement de code.
- Une application qui appelle un service externe doit le simuler pendant les e2e, le réseau étant isolé.

**Limites connues**

- Un secret introduit seulement en résolvant un conflit de fusion échappe au poste. Il est vu après la fusion, le squash produisant un commit ordinaire.
- `git push --no-verify` contourne tout. Le passage après fusion le rattrape.
- Semgrep ignore par défaut `test/`, `tests/`, `vendor/`, `build/` et `dist/`, sur le poste comme dans la CI.
- Plusieurs pushs Rust simultanés s'attendent sur la base d'avis de cargo-deny, 60 s au plus.
- Un test Rust tué brutalement laisse un conteneur, sans effet sur le push suivant.

**Échéances du poste**

- Septembre 2027 au plus tôt : Homebrew [abandonne les Mac Intel](https://docs.brew.sh/Support-Tiers). OSV-Scanner publie toujours un binaire pour macOS Intel.
- À chaque nouvelle version de macOS, la plus ancienne quitte la liste de [Docker Desktop](https://docs.docker.com/desktop/setup/install/mac-install/), qui prend en charge la version actuelle et les deux précédentes. macOS 26 est la dernière version pour Mac Intel.

## Ce que l'ADR change pour les tâches

### Nouvelle tâche, avant #137 : versionner les hooks Git du modèle Node

- Remplacer Husky par `.githooks/`, pour les dépôts publics et privés, à contrôles identiques.
- Fichiers : `convention-project-setup/references/git-hooks/*` (ajouter `#!/bin/sh`, droits d'exécution), `install.md`, `SKILL.md` (ouverture, étapes 8 et 14).
- Le script `prepare` règle `core.hooksPath` sans échouer hors d'un dépôt Git, comme dans l'image e2e.
- Le premier push remplace `HUSKY=0` par `git -c core.hooksPath=/dev/null push`, comme en Rust.
- Vérifier d'abord le défaut : pousser depuis un worktree neuf, sans `pnpm install`.

### #137, secrets

- **Dépendance** : la nouvelle tâche ci-dessus.
- **Fichiers** : ajouter `private/git-hooks/pre-push` et `private/git-hooks/security-checks`. Retirer les deux `git-hooks/pre-push`, qui ne changent pas.
- **Critères à ajouter** : un fichier de contrôle manquant refuse le push ; une suppression de branche passe ; une exception non commitée ne compte pas ; une exception reste valable après une fusion en squash ; une interruption refuse le push.
- **Texte** : dans `install.md`, « la CI le rattrape » ne vaut plus que pour un dépôt public.

### #138, dépendances

- **Mode d'exécution tranché** : OSV-Scanner en binaire local, 2.7.1 au minimum.
- **Fichiers** : `private/git-hooks/security-checks` au lieu des deux `pre-push`.
- **Rust** : ajouter `cargo deny --locked check advisories` sur la copie du commit. `cargo lint-deps` reste sur le disque, sans changement.
- **Exceptions** : écrire `effectiveUntil` dans les consignes d'`osv-scanner.toml`.
- **Critère à ajouter** : un commit sans fichier de verrouillage est refusé.

### #139, Semgrep

- **Mode d'exécution tranché** : conteneur, décrit dans `security/compose.yaml`.
- **Fichiers** : ajouter les deux `references/security/compose.yaml` et compléter `security-checks`. Retirer les deux `pre-push`.
- **Prérequis à documenter** : Docker Desktop démarré, et un premier lancement à l'installation pour télécharger l'image.
- **Critères à ajouter** : Docker arrêté refuse le push et le message le nomme ; aucun port publié, aucun nom fixe.
- **Vérification** : mesurer la durée de chaque contrôle sur le poste.

### #140, pull requests d'un dépôt privé Node

- **Deux fichiers tranchés** : `private/github/security-scan.yml` et `private/github/ruleset.json`. Les fichiers actuels restent le modèle public, inchangé.
- **`install.md`** : la section « Rapports de scan d'un dépôt privé » disparaît, remplacée par la copie de la variante.
- **Dependabot** : le reconnaître par l'auteur de la pull request, pas par `github.actor`.
- **Hors de cette tâche** : Gitleaks direct, Semgrep par Compose et le groupe de concurrence viennent avec #130. ZAP reste hebdomadaire ici, et #130 le retirera.

### #141, pull requests d'un dépôt privé Rust

- **Fichiers** : ajouter `convention-rust-setup/references/private/github/security-scan.yml`.
- **Sens inversé** : le fichier Rust actuel est la variante privée. Il devient le modèle public (envoi SARIF et permission `security-events: write`), et la consigne de conversion de l'étape 9 disparaît.
- **Ruleset** : le fichier privé de #140, avec le nom « Lint, tests and build ».

## Pour le découpage de #130, #131 et #133

**#130, après fusion**

- Ajouter Gitleaks à `security/compose.yaml` et l'appeler sur tout l'historique. Sur les pull requests publiques, `gitleaks-action` reste.
- Faire passer Semgrep par `security/compose.yaml` dans les quatre workflows. Un seul passage suffit : `--sarif-output` écrit le SARIF en plus du texte.
- Changer le groupe de concurrence et retirer ZAP du passage hebdomadaire.
- Ajouter ZAP au modèle Rust, pour une application web.
- Installer ZAP seulement si le projet a une application web. Si elle utilise une base de données, démarrer une base jetable pour le passage.
- Lancer les e2e après chaque fusion, public et privé, une fois #131 livrée.

**#131, e2e avant la fusion**

- Mettre les e2e Node dans un workflow à part, `e2e.yml`, sur les pull requests publiques. `ci.yml` ne change pas. Le lancement après fusion, public et privé, vient avec #130.
- En Rust, pas de contrôle « E2E tests » séparé : ces tests restent dans « Lint, tests and build », déjà requis.
- Ajouter `private/git-hooks/e2e-checks`, et `compose.yaml` à l'arborescence de `convention-e2e-test`.
- Garder la même version de Playwright dans l'image et dans `package.json`, sinon [les navigateurs sont introuvables](https://playwright.dev/docs/docker).

**#133, Semgrep requis en public**

- Ajouter « SAST (Semgrep) » au `ruleset.json` public. Le ruleset privé ne change pas.
- Dépend du passage de Semgrep à `security/compose.yaml` (#130), ou l'apporte s'il est livré avant.

## Points ouverts

- **Version de Semgrep** : qui la monte, et à quel rythme ? Dependabot suit les fichiers Compose, mais sa documentation ne précise pas le cas des digests. À traiter dans l'US sur Dependabot.
- **À vérifier au début de l'implémentation** : le worktree neuf sans hook, Gitleaks lancé dans la copie avec `GIT_DIR`, le nettoyage d'un projet Compose dont le fichier a disparu, et la mémoire partagée de Chromium dans le conteneur.
- **Matériel** : choix de l'option 1 à revoir en 2027, selon l'issue de rappel.

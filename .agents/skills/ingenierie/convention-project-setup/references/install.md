# Installation

## pnpm

```bash
# Installer pnpm s'il manque (corepack est fourni avec Node)
corepack enable pnpm || npm install -g pnpm
# Projet existant sous npm : convertir le lockfile en gardant les versions, puis repartir de zéro
pnpm import && rm -rf package-lock.json node_modules && pnpm install
```

Dans `package.json`, déclarer `"packageManager": "pnpm@<version>"` (voir `pnpm -v`), exigé par `pnpm/action-setup` en CI, et le script `"preinstall": "npx only-allow pnpm"`, qui fait échouer `npm install` et `yarn` dans le projet. Ajouter `package-lock.json` et `yarn.lock` au `.gitignore`.

Imposer aussi les versions d'outils. `.nvmrc` porte la dernière version de sécurité de la ligne LTS de Node, en version complète (par exemple `24.24.0`, pas `24`), relevée sur <https://nodejs.org/en/blog/vulnerability> au moment de la mise en place : `"engines": { "node": ">=<version de .nvmrc>" }` dans `package.json`, et `engineStrict: true` dans `pnpm-workspace.yaml`. Sans ce réglage, pnpm n'applique pas le champ `engines` du projet, sans même un avertissement ; avec lui, `pnpm install` échoue sur une version de Node trop ancienne. pnpm 12 ne lit pas ce réglage dans `.npmrc` : `engine-strict=true` y reste sans effet. Garder `.nvmrc` et `engines` alignés, et faire lire `.nvmrc` à la CI (`node-version-file`) : avec `node-version: '24'`, le runner peut prendre une version en cache trop ancienne.

Protéger la chaîne d'approvisionnement, toujours dans `pnpm-workspace.yaml` :

```yaml
# Chaîne d'approvisionnement : 7 jours d'attente avant d'installer une nouvelle version
# (comme le `cooldown` de Dependabot), refus d'une version dont la preuve de publication
# s'affaiblit, refus des sous-dépendances tirées d'une URL git ou d'une archive.
minimumReleaseAge: 10080
trustPolicy: no-downgrade
blockExoticSubdeps: true
```

Par défaut, `minimumReleaseAge` ne vaut qu'un jour et `trustPolicy` est désactivé ; `blockExoticSubdeps` est actif depuis pnpm 11, l'écrire documente le choix. Le `cooldown` de `.github/dependabot.yml` reste à 7 jours au moins, sinon les pull requests de Dependabot échouent à l'installation.

pnpm revérifie chaque entrée du lockfile à chaque `pnpm install`, CI comprise (`trustLockfile` vaut `false`). Sur un projet existant, lancer `pnpm install` juste après l'ajout et traiter chaque refus :

- `MINIMUM_RELEASE_AGE_VIOLATION` : la version a moins de 7 jours ; attendre la date indiquée. Seule exception, un correctif de sécurité qui ne peut pas attendre : l'ajouter à `minimumReleaseAgeExclude` en version exacte (`'paquet@1.2.3'`), l'avis (GHSA) en commentaire, et retirer l'entrée après 7 jours. Les pull requests de sécurité de Dependabot ignorent le `cooldown` et tombent dans ce cas.
- `TRUST_DOWNGRADE` : une version publiée avant celle-ci avait une provenance ou un éditeur de confiance qu'elle n'a pas. Comparer sur le registre (`curl -s https://registry.npmjs.org/<paquet>`, champs `_npmUser.trustedPublisher` et `dist.attestations.provenance` de chaque version). Une version ancienne et très répandue, publiée à la main, est un faux positif (`chokidar@4.0.3`, `semver@6.3.1`) : l'ajouter à `trustPolicyExclude` en version exacte, la raison en commentaire. Une version récente dans ce cas est exactement ce que la règle doit arrêter : ne pas l'exclure, revenir à la version précédente.

## ESLint et Prettier

```bash
pnpm add -D eslint @eslint/js @eslint/compat typescript-eslint globals prettier \
  eslint-plugin-import-x eslint-import-resolver-typescript eslint-plugin-unicorn \
  eslint-plugin-simple-import-sort eslint-plugin-security eslint-plugin-no-secrets \
  eslint-plugin-project-structure dependency-cruiser
# React
pnpm add -D eslint-plugin-react-hooks eslint-plugin-react-refresh
# Svelte
pnpm add -D eslint-plugin-svelte prettier-plugin-svelte
# Tailwind
pnpm add -D eslint-plugin-better-tailwindcss
```

## Scripts

```json
{
  "format": "prettier --write .",
  "format:check": "prettier --check .",
  "lint": "eslint . --max-warnings 0",
  "lint:fix": "eslint . --fix",
  "lint:deps": "depcruise src",
  "test:types": "tsc -b",
  "test": "vitest",
  "test:ci": "vitest run --coverage",
  "security:audit": "pnpm audit --prod",
  "security:scan": "gitleaks detect --source . --redact -v",
  "prepare": "[ ! -e .git ] || git config core.hooksPath .githooks || exit 0"
}
```

Svelte : `"test:types": "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json"`.

## Tests

```bash
pnpm add -D vitest @vitest/coverage-v8
```

`vitest.config.ts`, sous la clé `test` de `defineConfig` :

```ts
test: {
  coverage: {
    provider: 'v8',
    include: ['src/**/*.ts'],
    exclude: ['src/**/*.{test,spec}.ts', 'src/**/*.d.ts'],
    thresholds: {
      perFile: true,
      statements: 100,
      branches: 100,
      functions: 100,
      lines: 100,
    },
  },
},
```

- `include` est obligatoire : sans lui, Vitest ne mesure que les fichiers importés par un test, et un fichier sans aucun test échappe au seuil.
- `perFile` applique le seuil à chaque fichier : une bonne moyenne ne cache plus un fichier non testé.
- Les composants (`.svelte`, `.tsx`) restent hors de la couverture : les tests e2e vérifient les parcours et les captures d'écran vérifient la structure des pages. Toute la logique vit donc dans des fichiers `.ts` (stores, utilitaires, services), comme le demande `convention-project-structure`.
- Exclure en plus le code généré (Paraglide…) et les barrels `index.ts` qui ne font que réexporter.

## Hooks Git

**Projet existant : lire ce paragraphe avant de copier quoi que ce soit**, les commandes ci-dessous écrasent les fichiers du même nom. Reprendre dans `.githooks/` les contrôles propres au projet, puis retirer l'ancien gestionnaire de hooks (dépendance et dossier). Son script `prepare` est remplacé par celui de la section « Scripts », pas supprimé. Tout autre clone déjà installé doit relancer `pnpm install` après avoir récupéré ce changement. Un worktree resté sur une branche sans `.githooks/` n'a plus de hook tant qu'il n'a pas repris la branche par défaut. Dépôt privé qui a déjà un `.githooks/pre-push` et pas de `quality-checks` : le renommer (`git mv .githooks/pre-push .githooks/quality-checks`) au lieu de copier le modèle, pour garder ses contrôles propres, puis copier `references/private/git-hooks/*`. Si `quality-checks` existe déjà, ne rien renommer : `pre-push` est alors le point d'entrée, et mettre à jour seulement les deux fichiers privés. Contrôles repris d'un ancien gestionnaire de hooks : ceux du push vont dans `quality-checks`, jamais dans `pre-push`. Un dépôt privé déjà installé ne reçoit un nouveau contrôle que si les fichiers sont recopiés : copier ensemble `references/private/git-hooks/*` vers `.githooks/` et `security/compose.yaml` vers `security/`, puis les commiter, en y remettant les règles Semgrep propres au projet. Sans `security/compose.yaml` dans le commit, le push est refusé. Une branche plus ancienne reprend d'abord la branche par défaut.

Dépôt public :

```bash
pnpm add -D lint-staged @commitlint/cli @commitlint/config-conventional
mkdir -p .githooks
cp <skill>/references/git-hooks/* .githooks/
chmod +x .githooks/*
pnpm run prepare
git config core.hooksPath # doit afficher .githooks
```

Dépôt privé, ou projet pas encore publié sur GitHub (`gh repo view --json visibility --jq .visibility` ne renvoie pas `PUBLIC`) : le `pre-push` commun est copié sous le nom `quality-checks`, et deux fichiers s'y ajoutent, ainsi que `security/compose.yaml`, qui décrit Semgrep. Un projet Rust prend celui de `convention-rust-setup`.

```bash
pnpm add -D lint-staged @commitlint/cli @commitlint/config-conventional
mkdir -p .githooks
cp <skill>/references/git-hooks/commit-msg <skill>/references/git-hooks/pre-commit .githooks/
cp <skill>/references/git-hooks/pre-push .githooks/quality-checks
cp <skill>/references/private/git-hooks/* .githooks/
mkdir -p security
cp <skill>/references/security/compose.yaml security/
chmod +x .githooks/*
pnpm run prepare
git config core.hooksPath # doit afficher .githooks
docker compose -f security/compose.yaml pull # premier téléchargement, environ 450 Mo
```

Les hooks sont versionnés, avec leur droit d'exécution : Git ignore sans bloquer un hook qui ne l'a pas. Le script `prepare` règle `core.hooksPath` au premier `pnpm install` de chaque clone, et ne fait rien hors d'un dépôt Git (image Docker, archive). Le lancer à la main ici : `pnpm add` ne l'exécute pas. Ce réglage vaut pour tous les worktrees du clone : un worktree neuf a ses hooks sans `pnpm install`.

Gitleaks s'installe avec `brew install gitleaks`. Dépôt public : le `pre-commit` l'ignore s'il manque, et la CI le rattrape. Dépôt privé : il est obligatoire, le push est refusé s'il manque ou ne peut pas terminer.

Dépôt privé avec un `pnpm-lock.yaml` : OSV-Scanner est obligatoire aussi, en version 2.7.1 au minimum (`brew install osv-scanner`, ou `brew upgrade osv-scanner`). Avec un `Cargo.lock`, c'est cargo-deny (`cargo install --locked cargo-deny`). Les deux ont besoin du réseau à chaque push.

Dépôt privé : Docker Desktop doit être démarré à chaque push. Semgrep tourne dans un conteneur, sans rien à installer d'autre. Docker absent ou arrêté, image ou règles impossibles à télécharger : le push est refusé.

### Contrôles d'un push sur un dépôt privé

`pre-push` lance `quality-checks` sur les fichiers du disque, puis `security-checks` sur une copie exacte de chaque commit poussé. `security-checks` cherche les secrets dans tout l'historique de ce commit, puis les failles connues de ses dépendances : OSV-Scanner si le commit contient un `pnpm-lock.yaml`, cargo-deny pour chaque `Cargo.lock`, sous-dossiers compris. Un commit sans aucun de ces fichiers est refusé. Semgrep, dernier contrôle, analyse enfin le code de la copie. Chaque passage a son propre conteneur, sans port ni nom fixe : les pushs simultanés sont indépendants, et un conteneur laissé par une interruption est supprimé au passage suivant, sans toucher aux autres. Un fichier de contrôle manquant ou non exécutable, un outil en panne ou une interruption refuse le push. Une suppression de branche ne passe que par `quality-checks`.

Juste après l'installation, une fois le fichier de verrouillage commité, lancer `.githooks/security-checks HEAD .` : sur un projet existant, un ancien secret, une dépendance vulnérable ou une faille du code bloquerait sinon le premier push. Ce lancement télécharge aussi l'image Semgrep si besoin. Lancé ainsi, il lit les fichiers de verrouillage, le code et les exceptions du disque ; au push, seuls ceux du commit comptent.

Un vrai secret se révoque d'abord, toujours. Ensuite, deux façons d'accepter un secret, avec sa raison :

- Faux secret : le commentaire `gitleaks:allow` sur sa ligne, la raison dans un commentaire juste au-dessus. Il ne vaut que pour les commits où la ligne porte déjà ce commentaire : si un commit plus ancien contient la ligne sans lui, réécrire ce commit avant de le pousser, ou utiliser `.gitleaksignore`.
- Secret révoqué resté dans l'historique : une ligne `fichier:règle:ligne` dans `.gitleaksignore`, à la racine, sous un commentaire `#` qui donne la raison. Gitleaks affiche ces trois valeurs (`File`, `RuleID`, `Line`). Ne pas recopier l'empreinte `Fingerprint`, qui commence par le commit : la fusion en squash change ce commit, et l'exception ne vaudrait plus sur la branche par défaut. Si le secret apparaît à plusieurs lignes au fil des commits, inscrire chaque ligne signalée.

```text
# Jeton de test révoqué le 2026-12-30, retiré du code depuis
src/config.ts:github-pat:12
```

Limite connue : le contenu d'un fichier marqué `-diff` n'est pas lu, dans `.gitattributes` comme dans les attributs Git propres au poste.

Projet existant : garder les exceptions déjà inscrites dans `osv-scanner.toml` ou `deny.toml`, et les revoir une par une.

Une dépendance vulnérable se met à jour d'abord. Si aucun correctif n'est installable, ou si la faille ne touche pas le projet, l'accepter avec sa raison, dans un fichier commité.

Node : `osv-scanner.toml`, dans le même dossier que le `pnpm-lock.yaml` concerné (il ne vaut pas pour les sous-dossiers). La date d'expiration s'écrit `effectiveUntil` : passée cette date, la faille bloque de nouveau.

```toml
[[IgnoredVulns]]
id = "GHSA-xxxx-xxxx-xxxx"
effectiveUntil = 2027-01-31T00:00:00Z
reason = "Outil de développement seulement, correctif attendu"
```

Rust : `ignore`, dans la section `[advisories]` de `deny.toml`.

```toml
ignore = [
    { id = "RUSTSEC-0000-0000", reason = "Fonction concernée jamais appelée" },
]
```

Projet avec un `pnpm-lock.yaml` et un `Cargo.lock` : OSV-Scanner lit aussi le `Cargo.lock`. Une faille Rust acceptée s'inscrit alors dans `deny.toml` et dans un `osv-scanner.toml` à côté du `Cargo.lock`.

Ne pas lister un fichier de verrouillage commité dans `.gitignore` : OSV-Scanner ne le lirait pas, et le push serait refusé.

`package.json` :

```json
{
  "lint-staged": {
    "*.{js,ts,tsx,svelte}": ["prettier --write", "eslint --fix"],
    "*.{css,scss,json,md,yaml,yml,html}": ["prettier --write"]
  },
  "commitlint": { "extends": ["@commitlint/config-conventional"] }
}
```

## Semgrep

`security/compose.yaml` décrit Semgrep une seule fois : image, règles et options. Le copier dans tous les dépôts, publics compris. Le hook d'un dépôt privé et `security-scan.yml` le lisent tous les deux : un constat accepté l'est donc partout, sur le poste, sur les pull requests, après une fusion et au scan hebdomadaire.

```bash
mkdir -p security
cp <skill>/references/security/compose.yaml security/
```

Un constat non accepté met le contrôle « SAST (Semgrep) » en échec. Sur un dépôt public, c'est aussi le cas sur une pull request, sans empêcher la fusion par lui-même : ce contrôle n'est pas requis. Pour lancer la même analyse sur le poste, Docker démarré :

```bash
docker compose -p semgrep-<projet> -f security/compose.yaml up --exit-code-from semgrep semgrep
docker compose -p semgrep-<projet> -f security/compose.yaml down
```

`<projet>` en minuscules, et différent pour chaque worktree : sous le même nom, deux analyses simultanées s'arrêteraient l'une l'autre.

La première commande renvoie 0 sans constat, 10 pour un constat, un autre code pour une panne.

Une faille du code signalée par Semgrep se corrige d'abord. Sinon, l'accepter avec `nosemgrep: <règle>` juste au-dessus de la ligne, avec le nom complet affiché par Semgrep, et la raison dans un commentaire séparé, au-dessus. Plusieurs règles : séparées par des virgules. Jamais `nosemgrep` seul, qui accepterait toutes les règles.

```ts
// Valeur comparée à une liste fermée avant cet appel
// nosemgrep: javascript.lang.security.detect-eval-with-expression.detect-eval-with-expression
eval(location.hash);
```

Dépôt public : un constat accepté est retiré du rapport envoyé à l'onglet Security, car GitHub ouvrirait une alerte pour lui. Dépôt privé : il reste dans l'artefact, marqué comme accepté.

Limites connues de Semgrep :

- Il ignore par défaut `test/`, `tests/`, `vendor/`, `build/` et `dist/`. Un `.semgrepignore` à la racine remplace toute la liste par défaut : la recopier avant de la réduire.
- Il ignore, sans refuser, les fichiers de plus de 1 000 000 octets.
- Un fichier qu'il ne sait pas lire en entier donne un avertissement, pas un refus.
- Dans une fonction de plusieurs centaines de lignes, il peut manquer une faille sans le signaler.
- En Rust, il n'analyse pas le code écrit dans les arguments d'une macro (`assert_eq!(unsafe { … }, 5)`, par exemple), sans le signaler.
- Un gros fichier généré peut allonger l'analyse de plusieurs minutes. Au-delà de 10 minutes, le contrôle échoue et le push d'un dépôt privé est refusé. Exclure ce fichier dans `.semgrepignore`, avec la raison en commentaire (`#`) au-dessus.
- Une nouvelle règle du registre peut faire échouer le contrôle, ou refuser un push, sans changement de code.

Projet avec un `pnpm-lock.yaml` et un `Cargo.lock` : prendre le `security/compose.yaml` de ce skill et y ajouter `--config=p/rust`, sinon le code Rust n'est pas analysé avec ses règles, sans aucun message, ni sur le poste ni dans la CI. Remettre cet ajout chaque fois que le fichier est recopié.

**Projet existant, public ou privé** : des constats déjà présents mettront le contrôle en échec, alors qu'ils ne le faisaient pas avant. Prévenir l'utilisateur, puis :

1. Copier ensemble `security/compose.yaml` et `security-scan.yml`. Avec un ancien `compose.yaml`, le job échoue sur un service introuvable (`semgrep-report`).
2. Garder les règles propres au projet : celles de l'ancien workflow (`--config`, `--exclude`) passent dans la commande de `security/compose.yaml`, et nulle part ailleurs.
3. Épingler chaque `uses:` sur un SHA (étape 9 du skill).
4. Lancer l'analyse sur le poste avec les commandes ci-dessus. Sans Docker, lire le journal du contrôle « SAST (Semgrep) » sur la pull request (dépôt public).
5. Corriger chaque constat, ou l'accepter avec sa raison, dans la même pull request que le nouveau workflow.

## CI d'un dépôt privé

Dépôt privé Node, ou projet Node pas encore publié sur GitHub (même test que pour les hooks) : `ci.yml` est commun, `security-scan.yml` vient de la variante privée. Projet Rust : étape 9 de `convention-rust-setup`.

```bash
mkdir -p .github/workflows
cp <skill>/references/github/ci.yml .github/workflows/
cp <skill>/references/private/github/security-scan.yml .github/workflows/
```

`security/compose.yaml`, copié avec les hooks, doit être commité : le workflow le lit.

Épingler ensuite chaque `uses:` sur un SHA (étape 9 du skill), avant de pousser : `security-checks` refuse une action qui reste sur un tag. Adapter la commande qui démarre l'application pour ZAP.

Ce qui tourne sur GitHub :

- Pull request ordinaire : « Lint, types and build » seulement. Les scans y apparaissent ignorés, sans consommer de minutes : le poste les a faits avant le push, sauf ZAP.
- Pull request ouverte par Dependabot, qui ne passe pas par le poste : l'analyse des dépendances en plus. Une faille met ce contrôle en échec sans empêcher la fusion.
- Après une fusion, chaque semaine et à la demande : secrets, dépendances, Semgrep et ZAP. Un constat de Semgrep non accepté met son contrôle en échec (section « Semgrep »).

L'onglet Security d'un dépôt privé demande l'offre payante GitHub Code Security : les rapports de Semgrep et de ZAP sont des artefacts gardés 3 jours, et celui des dépendances se lit dans le journal du job.

**Projet Node privé existant** : suivre cet ordre, pour qu'aucun contrôle ne manque à la fois sur le poste et sur GitHub.

1. Installer les contrôles du poste (section « Hooks Git »), vérifier que `.githooks/security-checks HEAD .` réussit, et les fusionner dans la branche par défaut. Ne pas passer à la suite avant.
2. Retirer les scans des contrôles requis. Modifier le ruleset en place, sans en créer un second : les autres réglages du projet sont gardés. Sans ruleset (liste vide ou accès refusé), passer au point suivant et le noter dans les « Écarts ».

   ```bash
   gh api repos/<owner>/<repo>/rulesets --jq '.[] | "\(.id) \(.name)"'
   ruleset=$(mktemp)
   gh api repos/<owner>/<repo>/rulesets/<id> --jq '
     {name, target, enforcement, bypass_actors, conditions, rules}
     | (.rules[] | select(.type == "required_status_checks") | .parameters.required_status_checks)
       |= map(select(.context | IN(
         "Secret Scanning (Gitleaks)", "Dependency Scanning (OSV-Scanner)",
         "SAST (Semgrep)", "OWASP ZAP Scan (DAST)", "Security Summary") | not))' > "$ruleset"
   cat "$ruleset" # relire : « Lint, types and build » est requis, les scans ne le sont plus
   gh api -X PUT repos/<owner>/<repo>/rulesets/<id> --input "$ruleset"
   ```

   Adapter ces noms si le projet a renommé ses jobs. Un job supprimé mais encore requis resterait en attente et bloquerait toute fusion : c'est pourquoi le ruleset passe avant le workflow.
3. Remplacer `security-scan.yml` par la variante, en reprenant les réglages propres au projet : branches, commande de démarrage et port pour ZAP, jobs ajoutés, SHA déjà épinglés. Un scan ajouté par le projet reçoit la même condition que les autres (`if: github.event_name != 'pull_request'`). Recopier `security/compose.yaml` en même temps et y mettre les règles Semgrep du projet (section « Semgrep », « Projet existant »). Relire le diff avant de commiter.

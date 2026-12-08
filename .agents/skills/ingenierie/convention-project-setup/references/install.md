# Installation

## pnpm

```bash
# Installer pnpm s'il manque (corepack est fourni avec Node)
corepack enable pnpm || npm install -g pnpm
# Projet existant sous npm : convertir le lockfile en gardant les versions, puis repartir de zéro
pnpm import && rm -rf package-lock.json node_modules && pnpm install
```

Dans `package.json`, déclarer `"packageManager": "pnpm@<version>"` (voir `pnpm -v`), exigé par `pnpm/action-setup` en CI, et le script `"preinstall": "npx only-allow pnpm"`, qui fait échouer `npm install` et `yarn` dans le projet. Ajouter `package-lock.json` et `yarn.lock` au `.gitignore`.

Imposer aussi les versions d'outils : `"engines": { "node": ">=<version de .nvmrc>" }` dans `package.json`, et `engineStrict: true` dans `pnpm-workspace.yaml`. Sans ce réglage, pnpm n'applique pas le champ `engines` du projet, sans même un avertissement ; avec lui, `pnpm install` échoue sur une version de Node trop ancienne. pnpm 12 ne lit pas ce réglage dans `.npmrc` : `engine-strict=true` y reste sans effet. Garder `.nvmrc` et `engines` alignés, et la version de la CI (`node-version`) sur eux.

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
  "prepare": "husky"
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

```bash
pnpm add -D husky lint-staged @commitlint/cli @commitlint/config-conventional
pnpm exec husky init
```

Puis remplacer le contenu de `.husky/` par les trois hooks de `git-hooks/`. Gitleaks se lance s'il est installé (`brew install gitleaks`). Le hook l'ignore sinon, et la CI le rattrape.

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

## Rapports de scan d'un dépôt privé

L'onglet Security d'un dépôt privé demande l'offre payante GitHub Code Security. Sans elle, `security-scan.yml` garde des artefacts, avec une rétention courte (`retention-days: 3`). Dans `sast-scan`, remplacer l'étape `upload-sarif` (et retirer `security-events: write` du job) :

```yaml
- name: Upload Semgrep SARIF Artifact
  uses: actions/upload-artifact@v7
  if: always()
  with:
    name: semgrep-results-${{ github.sha }}
    path: semgrep.sarif
    retention-days: 3
```

Dans `zap-scan`, remplacer l'étape du scan ZAP par celle-ci, suivie de l'envoi du rapport :

```yaml
- name: Run OWASP ZAP Baseline Scan
  run: |
    mkdir -p security-reports
    chmod 777 security-reports
    docker run --rm --network host \
      -v $(pwd)/security-reports:/zap/wrk:rw \
      ghcr.io/zaproxy/zaproxy:stable \
      zap-baseline.py -t http://localhost:3000 \
      -r zap-report.html -J zap-report.json -I || true
    chmod 755 security-reports

- name: Upload ZAP Reports
  uses: actions/upload-artifact@v7
  if: always()
  with:
    name: zap-security-reports-${{ github.sha }}
    path: security-reports/
    retention-days: 3
```

L'artefact de `gitleaks-action` reste coupé (`GITLEAKS_ENABLE_UPLOAD_ARTIFACT: 'false'`) : sa rétention ne se règle pas.

---
name: convention-rust-setup
description: "À utiliser au démarrage d'un nouveau projet Rust, ou pour remettre un projet Rust existant aux standards : dépôt Git, workspace Cargo, toolchain épinglée, rustfmt, clippy, cargo-deny, couverture, hooks Git, CI GitHub (qualité et sécurité), README, AGENTS.md."
---

# Démarrage de projet Rust

Le pendant Rust de `convention-project-setup` : mêmes garde-fous, outils de l'écosystème Cargo. Les fichiers prêts à copier sont dans `references/`. Ce qui ne dépend pas du langage (dépôt Git, ruleset, réglages de fusion, README) renvoie à `convention-project-setup` plutôt que d'être recopié.

## Quand l'utiliser

- Création d'un projet Rust (binaire, bibliothèque ou workspace), ou projet Rust sans lint, sans couverture ou sans CI
- Après une montée de version de Rust ou de l'outillage, pour réaligner un projet

## Instructions

**Avant tout, le dépôt Git** : appliquer le paragraphe d'ouverture de `convention-project-setup` (questions à poser, `gh repo create`). Les hooks étant posés par `core.hooksPath`, le tout premier push vers `main` les contourne avec `git -c core.hooksPath=/dev/null push -u origin main` ; ensuite, tout passe par une branche et une pull request.

1. **Toolchain.** Copier `references/cargo/rust-toolchain.toml` en épinglant la dernière version stable complète (`rustc --version`), avec `rustfmt`, `clippy` et `llvm-tools`. `rust-version` du workspace la reprend. `Cargo.lock` est versionné, binaire comme bibliothèque, et chaque commande de CI ou de hook passe `--locked`.
2. **Workspace.** Partir de `references/cargo/Cargo.toml` : membres sous `crates/`, métadonnées et lints partagés (`[workspace.lints]`), chaque crate déclarant `[lints] workspace = true` et héritant des métadonnées, dont `publish.workspace = true` : cargo-deny ne traite en crate privée (dépendances par chemin permises, licence propre non vérifiée) qu'une crate non publiée. Découpe en crates : `convention-project-structure`, partie Rust.
3. **Format et lint.** Copier `references/cargo/rustfmt.toml` et `references/cargo/clippy.toml`. Clippy tourne en `pedantic` avec avertissements bloquants ; `unwrap`, `expect` et `panic` refusés hors des tests, `unsafe` interdit. Toute exception locale porte un `#[expect(clippy::…, reason = "…")]`, jamais un `#[allow]` muet.
4. **Commandes.** Copier `references/cargo/cargo-config.toml` vers `.cargo/config.toml`. Les alias `lint`, `lint-deps`, `cov` et `docs` sont appelés par ces noms par la CI et le hook `pre-push` : garder les noms exacts.
5. **Dépendances.** Copier `references/cargo/deny.toml` : vulnérabilités RustSec, licences autorisées, sources limitées à crates.io, versions joker refusées. La section `bans` joue le rôle de dependency-cruiser : chaque crate de framework (CLI, HTTP, base de données) n'est permise que sous la crate qui la porte (`wrappers`), une règle par frontière réelle. Vérifier qu'elle mord : ajouter la crate interdite ailleurs, lancer `cargo update -w` (l'alias passe `--locked`, sinon il échoue sur le lockfile avant d'examiner `bans`), constater que `cargo lint-deps` échoue sur une erreur de `bans`, annuler. Dernières versions des crates, choisies dans leur documentation à jour.
6. **Chaîne d'approvisionnement.** Cargo n'a pas d'équivalent de `minimumReleaseAge` : pas de version publiée depuis moins de 7 jours (date sur crates.io), règle à écrire dans les instructions du projet, et `cooldown` de 7 jours dans Dependabot.
7. **Tests et couverture.** `cargo-llvm-cov` à 100 % des lignes, fonctions et régions (alias `cov`), `main.rs` exclu : il ne fait que câbler, sa logique vit dans la bibliothèque. Écrire les tests selon `convention-unit-test`, partie Rust.
8. **Hooks Git.** Copier `references/git-hooks/` vers `.githooks/`, les rendre exécutables, puis `git config core.hooksPath .githooks` (à rappeler dans le README, chaque clone doit le refaire) : `pre-commit` (Gitleaks sur les fichiers indexés, rustfmt), `commit-msg` (Conventional Commits, sans Node), `pre-push` (refus de `main` ou `master`, puis format, lint, dépendances, couverture, documentation et build release).
9. **CI GitHub.** Copier `references/github/ci.yml`, `references/github/security-scan.yml` et `references/github/dependabot.yml`. Le scan de sécurité est en variante dépôt privé (rapport Semgrep en artefact de 3 jours) ; pour un dépôt public, reprendre l'envoi SARIF de `convention-project-setup`. À la copie, épingler chaque `uses:` sur le SHA de son tag, comme à l'étape 9 de `convention-project-setup`. Pas de scan DAST tant que le projet n'expose pas de service HTTP. Activer les alertes Dependabot du dépôt (même étape).
10. **Branche par défaut et fusion.** Étape 10 de `convention-project-setup`, avec ces jobs requis : `Lint, tests and build`, `Secret Scanning (Gitleaks)`, `Dependency Scanning (cargo deny advisories)`.
11. **README.** Étape 11 de `convention-project-setup`. Badges : version de Rust et édition, clippy, rustfmt, cargo-deny, au lieu des outils Node ; identifiant Skill Icons `rust`.
12. **Instructions des agents.** Étape « Instructions des agents » de `convention-project-setup` : un `AGENTS.md` en français, jamais de `CLAUDE.md` à côté.
13. **Vérifier** en local : `cargo fmt --all --check`, `cargo lint`, `cargo lint-deps`, `cargo cov`, `RUSTDOCFLAGS="-D warnings" cargo docs`, `cargo build --workspace --release --locked`, puis tester qu'un message de commit invalide et un secret indexé sont bloqués. Pousser une branche et vérifier les deux workflows sur la pull request.

## Pièges connus

- Les alias et la CI passent `--locked` : après toute modification d'un `Cargo.toml` (dépendance ajoutée ou retirée), lancer `cargo update -w` ou un `cargo build` avant, sinon ils échouent avec `cannot update the lock file … because --locked was passed`.
- `gitleaks-action` échoue au tout premier push d'un dépôt (il scanne `<premier commit>^..HEAD`, et la racine n'a pas de parent) : relancer le workflow à la main (`gh workflow run security-scan.yml`), qui scanne tout l'historique. Les pushes suivants ne sont pas touchés.

## Format de sortie

Celui de `convention-project-setup` (Mis en place, Vérifications, Écarts), avec les commandes de l'étape 13.

# Structure d'un projet Rust

Les règles de `SKILL.md` valent telles quelles ; voici leur application à Cargo.

## Crates et workspace

- Un projet qui a plus d'une couche (cœur métier, adaptateurs, interfaces) est un workspace, ses crates sous `crates/`, nommées `<projet>-<rôle>` en kebab-case (`<projet>-core`, `<projet>-cli`).
- Une crate de plus seulement pour une frontière à faire respecter par l'outillage (le cœur ne doit pas tirer le framework HTTP ou CLI) ou pour des dépendances propres à isoler. Une simple responsabilité reste un module.
- Sens unique, de l'interface vers le cœur : le compilateur interdit les cycles entre crates, `deny.toml` (section `bans`, voir `convention-rust-setup`) n'autorise un framework qu'en dépendance directe de la crate qui le porte.
- Un binaire garde un `main.rs` minimal qui câble et appelle la bibliothèque de sa crate (`lib.rs`), seule testée.
- Chaque racine de crate (`lib.rs`, `main.rs`, fichiers de `tests/`, exemples) commence par un commentaire `//!` : `missing_docs` le demande, et `cargo lint` échoue sinon.

## Où ranger quoi

| Contenu | Emplacement |
|---|---|
| Logique métier pure | modules du cœur, un par concept (`ranking.rs`, `budget.rs`) |
| Contrat d'une dépendance externe | trait dans le cœur, à côté de ceux qui l'utilisent |
| Implémentation du contrat (HTTP, fichiers, base) | crate ou module d'adaptateurs |
| Types d'erreur | `error.rs` de la crate ou du module |
| Tests unitaires | module `#[cfg(test)] mod tests` du fichier testé |
| Tests d'intégration | `crates/<crate>/tests/` |

## Point d'entrée public (équivalent des barrels)

- `lib.rs` est le seul point d'entrée d'une crate : il déclare des modules privés (`mod ranking;`) et réexporte ce qui est public (`pub use ranking::Ranking;`). L'extérieur n'importe jamais `crate_name::ranking::…`.
- Un module à sous-modules s'écrit `ranking.rs` plus un dossier `ranking/`, et non `ranking/mod.rs` ; il réexporte ses sous-modules de la même façon.
- Visibilité : `pub(crate)` par défaut, `pub` seulement pour ce que `lib.rs` réexporte.
- À l'intérieur de la crate, chemins directs (`crate::ranking::…`, `super::…`), jamais par les réexports de `lib.rs`.

## Nommage

- Fichiers et modules en `snake_case`, d'après ce qu'ils contiennent (`borda_count.rs`). Pas de suffixe de rôle dans le nom de fichier : le rôle se lit dans le module parent (`adapters/openai.rs`).
- Types, traits et `enum` en `PascalCase`, fonctions et variables en `snake_case`, constantes en `UPPER_SNAKE_CASE`.
- Les suffixes TypeScript (`Interface`, `Dto`) ne s'appliquent pas. Un trait porte le nom de sa capacité (`Clock`) ; les erreurs finissent par `Error`, les sections de configuration par `Config`.
- Crates en kebab-case (`<projet>-core`), importées en `snake_case` (`projet_core`).

## Types et injection

- Les règles « Types qui portent un sens » et « Dépendances injectées » valent en Rust par les newtypes, les `enum`, `TryFrom` et les traits injectés : voir `convention-rust`.

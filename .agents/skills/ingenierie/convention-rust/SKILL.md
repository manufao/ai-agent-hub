---
name: convention-rust
description: "À utiliser pour écrire, relire ou refactorer du code Rust : types et newtypes, erreurs (thiserror, anyhow), propriété et emprunts, traits et injection, async Tokio (JoinSet, annulation, ordre déterministe), logs avec tracing, rustdoc. Complète convention-project-structure et convention-rust-setup."
---

# Conventions Rust

Ce qui est propre à l'écriture de Rust. Crates, modules et nommage des fichiers sont dans `convention-project-structure`, l'outillage dans `convention-rust-setup`, les tests dans `convention-unit-test`.

## Quand l'utiliser

- Écriture ou modification de code Rust
- Revue de code d'un projet Rust
- Plan de refactoring d'un module devenu trop gros

## Règles

### Types

- Un concept du domaine a son type : newtype (`struct ModelId(String)`) plutôt qu'une `String` ou un entier nu, `enum` plutôt que des booléens ou des `Option` combinés, pour rendre les états impossibles irreprésentables.
- Valider à l'entrée, une fois : `TryFrom` ou constructeur qui renvoie un `Result`. Un type à invariant qui se désérialise passe par cette validation (`#[serde(try_from = "String")]` ou un `Deserialize` écrit à la main), jamais par un `#[derive(Deserialize)]` qui construirait la valeur sans la vérifier. `deny_unknown_fields` sur une structure refuse les clés inconnues : une rigueur de plus, pas une validation. Au-delà, le type garantit la validité.
- Pas de conversion `as` qui tronque ou change de signe : `TryFrom` et son erreur.
- Une valeur secrète (clé, jeton) a un type dont le `Debug` la masque, et n'est jamais sérialisée ni journalisée.

### Erreurs

- Bibliothèque : une `enum` d'erreur par crate ou par module, avec `thiserror`, des variantes qui disent quoi et sur quelle donnée. Binaire : `anyhow`, avec `.context(…)` à chaque frontière.
- Propager avec `?`. Ni `unwrap`, ni `expect`, ni `panic!` hors des tests (clippy les refuse) ; un invariant vraiment impossible se prouve par le type plutôt que par un `expect`.
- Un échec partiel (un élément parmi plusieurs) est un résultat explicite (`Vec<Result<…>>`, variante dédiée), jamais ignoré ni avalé par un `filter_map(Result::ok)` muet.

### Propriété et API

- Paramètres empruntés quand la fonction ne garde pas la valeur : `&str`, `&[T]`, `&T` ; possédés (`String`, `Vec<T>`) quand elle la stocke.
- Un `.clone()` pour faire taire le vérificateur d'emprunts signale une structure à revoir : chercher d'abord à restructurer.
- `pub` seulement ce que l'extérieur utilise ; `pub(crate)` par défaut.

### Traits et injection

- Un trait par capacité, nommé d'après elle (`Clock`, `Notifier`), sans préfixe ni suffixe. Une dépendance externe (réseau, horloge, aléa, système de fichiers) passe par un trait injecté, pour qu'un test la remplace.
- Générique (`impl Trait`, `<T: Trait>`) par défaut ; `Box<dyn Trait>` ou `Arc<dyn Trait>` quand plusieurs implémentations coexistent dans une même collection.
- Méthode async d'un trait : un `async fn` rend le trait inutilisable derrière `dyn`, et le lint `async_fn_in_trait` signale sur un trait public que le futur n'est pas garanti `Send`. Trait utilisé en générique : déclarer `fn f(&self) -> impl Future<Output = T> + Send`. Trait utilisé en `dyn` : renvoyer `Pin<Box<dyn Future<Output = T> + Send + '_>>`.

### Async (Tokio)

- Aucun appel bloquant dans une tâche async (fichier synchrone, calcul long, `std::thread::sleep`) : `tokio::fs`, `spawn_blocking`, `tokio::time`.
- Tâches parallèles dans un `JoinSet` ou par `join_all`, jamais de `tokio::spawn` orphelin. Chaque appel externe a un délai maximal (`tokio::time::timeout`), et l'annulation se fait par abandon du futur ou par `CancellationToken`.
- Un résultat ne dépend jamais de l'ordre de terminaison des tâches ni de l'itération d'une `HashMap` : réordonner par un index d'origine, ou utiliser `BTreeMap` ou `IndexMap`.
- Ne pas garder un verrou (`Mutex`) à travers un `.await`.

### Logs et documentation

- Journaliser par `tracing` (événements et spans avec champs structurés), jamais `println!` ; seul le binaire écrit sur la sortie standard, par un writer explicite.
- Chaque élément public a sa rustdoc (`missing_docs`), avec une section `# Errors` pour une fonction qui renvoie un `Result`.
- Avant d'utiliser l'API d'une crate, lire sa documentation à jour (docs.rs) : ne pas deviner une signature.

## Instructions

1. Lire le module et ses appelants avant de le modifier.
2. Passer les règles ci-dessus et noter chaque écart avec le fichier et la ligne.
3. Appliquer aussi `convention-project-structure` pour l'emplacement des fichiers.
4. Vérifier avec `cargo fmt --all --check`, `cargo clippy --workspace --all-targets --all-features -- -D warnings` et `cargo test --workspace --all-features` (ou les alias du projet).

## Format de sortie

```markdown
### Constats
1. `chemin/module.rs:ligne` : [règle] — [constat] → [correction]

### Vérifications
- fmt / clippy / test : [résultat de chaque commande]
```

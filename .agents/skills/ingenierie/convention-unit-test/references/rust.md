# Tests unitaires en Rust

Les règles de `SKILL.md` valent en Rust (un test par chemin, `// Given`, `// When`, `// Then`, isolation, cartographie des chemins, interdits) ; seule leur écriture change.

## Emplacement et structure

- Tests unitaires dans un module `#[cfg(test)] mod tests` en bas du fichier testé, qui importe l'unité par `use super::…`. Au-delà d'un écran de tests, le module passe dans un fichier voisin (`ranking/tests.rs`, déclaré par `#[cfg(test)] mod tests;`).
- Tests e2e, qui lancent le vrai binaire ou envoient de vraies requêtes au serveur démarré, dans `crates/<crate>/tests/`.
- Les deux niveaux de `describe` deviennent des modules : `mod tests` pour l'unité, un sous-module par fonction testée (`mod next { … }`). Jamais de troisième niveau.

## Nom des tests

- En anglais, en `snake_case`, au format `should_<action>_when_<condition>` : `fn should_return_an_error_when_the_token_is_expired()`.

## Corps et assertions

- `assert_eq!` et `assert_ne!` plutôt que `assert!(a == b)`, pour que l'échec affiche les deux valeurs. `assert!(matches!(result, Err(MyError::Expired { .. })))` pour une variante d'erreur.
- `unwrap` et `expect` sont permis dans un test (`clippy.toml` : `allow-unwrap-in-tests`), un `expect("…")` dit ce qui était attendu. Cette permission ne vaut que dans les fonctions `#[test]` et le code sous `#[cfg(test)]` : une fonction d'aide d'un test e2e (`tests/`) va dans un module `#[cfg(test)]` (`#[cfg(test)] mod common;`).
- Un test renvoie `()`, pas `Result<(), E>` : un `?` masquerait la ligne qui échoue.
- Pas de `#[should_panic]` : le code testé ne panique pas, il renvoie une erreur, et c'est elle qu'on vérifie.

## Doubles de test

- Une dépendance injectée par un trait se remplace par une fausse implémentation écrite dans le module de tests (`struct ClockMock { now: … }`), qui enregistre ses appels si le test doit les vérifier (`RefCell<Vec<…>>`, `Mutex` en async). Nommage `<nom>Mock`, comme en TypeScript.
- Un double implémente toutes les méthodes du trait, et `cargo-llvm-cov` mesure aussi le code de test : une méthode qu'aucun test n'appelle laisse une fonction non couverte, sans moyen de l'exclure sur stable (`#[coverage(off)]` est réservé à nightly), et `todo!()` ou `unimplemented!()` restent refusés par les lints. Placer le module de tests qui porte des doubles dans un fichier voisin `tests.rs` (exclu par défaut de la couverture, comme `tests/` et `*_tests.rs`), ou appeler chaque méthode du double dans un test.
- Réutiliser les doubles partagés du projet plutôt que d'en réécrire un : module `test_support` derrière `#[cfg(test)]` dans une crate, crate de dev `<projet>-test-support` entre plusieurs crates. L'alias `cov` exclut les deux de la couverture, pour la même raison. La crate de dev n'est pas compilée sous `cfg(test)` : ses `unwrap` portent un `#[expect(clippy::unwrap_used, reason = "…")]`.
- HTTP : un serveur simulé local (`wiremock`), jamais l'API réelle ; c'est la seule exception à la règle « aucun réseau » de `SKILL.md`, et chaque test démarre son propre serveur.
- Temps : `#[tokio::test(start_paused = true)]` (fonctionnalité `test-util` de tokio dans les `dev-dependencies`) et `tokio::time::advance`, jamais d'attente réelle. Pas de `start_paused` dans un test qui fait de vraies entrées-sorties (wiremock, fichier, socket) : l'horloge en pause saute au prochain délai pendant l'attente et un `timeout` expire à tort. Le délai d'un adaptateur se teste avec un double du client. Aléa : générateur initialisé par une graine fixe, injecté.

## Couverture

- `cargo-llvm-cov` (alias `cargo cov`, voir `convention-rust-setup`) : 100 % des lignes, fonctions et régions. La couverture des branches demande la toolchain nightly : sur stable, trois métriques sur quatre.
- `main.rs` est exclu : il ne fait que câbler, sa logique vit dans `lib.rs`.
- Cartographier aussi, en plus des chemins de `SKILL.md` : chaque bras d'un `match`, chaque `?` qui propage une erreur, chaque `Option` à `None`.

## Vérification

`cargo fmt --all`, `cargo clippy --all-targets --all-features -- -D warnings`, `cargo test <module>::tests` pour le fichier seul, puis `cargo cov` et `cargo doctest` pour toute la suite.

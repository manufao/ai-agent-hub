# Arborescence e2e de référence

Inspirée de [france-connect/cypress-bdd](https://github.com/france-connect/cypress-bdd), qui range les features par type de test (`bdd`, `api`, `a11y`, `visual`) et le reste sous `support/` (`pages`, `steps`, `helpers`, `types`), avec `fixtures` et `snapshots`. Adaptée : sans API, avec un dossier par famille fonctionnelle et un dossier de hooks.

```
e2e/                        # à la racine, au même niveau que src/
├── features/
│   ├── <famille>/          # un fichier par fonctionnalité et par issue (nominal ou erreur)
│   ├── accessibilite/      # un scénario axe par page
│   └── visuel/             # une capture par page, état et appareil
├── fixtures/               # jeux de données nommés
├── snapshots/              # références visuelles générées dans Docker
├── support/
│   ├── pages/              # page objects : seul endroit des sélecteurs
│   ├── steps/
│   │   ├── <famille>/      # un fichier par page ou composant
│   │   └── common/         # navigation, captures, accessibilité
│   ├── hooks/              # remise à zéro de la base avant chaque scénario
│   ├── helpers/
│   └── types/
└── README.md
```

## Écarts avec cypress-bdd

- `features/<famille>/` remplace `bdd/`, car chaque famille a son tag.
- `hooks/` est ajouté pour la remise à zéro de la base.
- Le dossier d'outil (`cypress/`) disparaît : la structure ne dépend pas de l'outil.

## Exemple de nommage

- Feature : `features/comptes-bancaires/creation-erreur.feature`
- Steps : `support/steps/comptes-bancaires/formulaire-compte-steps.ts`
- Page object : `support/pages/formulaire-compte.page.ts`

# Tics du design généré

Un tic n'est pas une erreur : c'est un réglage par défaut, appliqué quel que soit le sujet. Chacun reste légitime quand le brief le demande ou que le sujet le justifie. La règle : ne pas dépenser une liberté sur un défaut. Synthèse d'après le skill `frontend-design` d'Anthropic, [Impeccable](https://github.com/pbakaus/impeccable) (Apache 2.0, qui recense 68 tics et un détecteur) et [taste-skill](https://github.com/leonxlnx/taste-skill) (MIT).

## Les grandes familles de rendu

- Fond crème (proche de `#F4F1EA`), titre en serif contrasté, accent terre cuite
- Fond quasi noir avec un unique accent vif (vert acide, vermillon)
- Mise en page de journal : filets fins, angles droits, colonnes denses
- Kit « SaaS » : contenu découpé en cartes identiques, un seul rayon partout, la même ombre grise douce, dégradés décoratifs
- Thème gris neutre de la bibliothèque de composants, laissé tel quel

## Typographie

- Un seul mot du titre en italique, en gras ou d'une autre couleur
- Étiquettes en capitales espacées au-dessus de chaque titre (« eyebrow »)
- Étiquettes en `MOT — fragment` avec tiret cadratin espacé ; textes séparés par des points médians
- Police monospace pour de petits libellés sans rapport avec le code
- Polices passe-partout : Inter, Roboto, Arial, polices système, sans choix délibéré
- Texte en dégradé, texte minuscule, niveaux de titres sautés, contraste insuffisant

## Structure

- Numérotation 01 / 02 / 03 sur un contenu qui n'est pas une séquence
- Cartes imbriquées, pastille d'icône au-dessus de chaque bloc, onglet coloré sur le bord d'une carte
- Gros chiffre, petit libellé et dégradé en héros, par défaut
- Flèche `→` ajoutée à chaque lien et bouton
- Noir « teinté » (`#0B0B0B`, `#111`) à la place d'un vrai choix de couleur sombre
- Verre dépoli (glassmorphism), point pulsant, bandeau défilant sans raison

## Mouvement

- Apparition en fondu avec glissement vers le haut sur chaque section
- Survol animé sur chaque carte
- Easing « rebond »
- Voir `mouvement.md` pour le budget

## Copie et contenu

- Texte d'exemple générique (« Révolutionnez votre quotidien »), slogans interchangeables
- Tirets cadratins en rafale, superlatifs sans preuve
- Images de banque sans rapport avec le sujet : préférer le contenu réel du client

## Comment s'en servir

1. En brouillon : lister les tics que le brief aurait pu produire par défaut et les remplacer par un choix lié au sujet.
2. En relecture : passer le rendu en revue, et noter chaque tic trouvé dans « Tics génériques repérés ».
3. Facultatif : `npx impeccable detect src/` applique ses règles automatiquement, sans agent ni clé. Il peut produire du SARIF pour la CI. Vérifier avant installation la télémétrie (active par défaut) et les scripts qu'il lance.

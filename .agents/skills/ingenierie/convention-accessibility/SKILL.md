---
name: convention-accessibility
description: "À utiliser pour écrire, relire ou tester une interface web accessible (WCAG 2.2 niveau AA) : structure sémantique, clavier et focus, contrastes, images, formulaires, contenu dynamique, motifs ARIA, et vérification avec axe, le clavier, le zoom et un lecteur d'écran. Complète convention-react, convention-svelte et convention-styling."
---

# Conventions d'accessibilité

Socle WCAG 2.2 niveau AA. Un projet peut viser plus haut (RGAA, AAA) : ses ADR l'emportent. Les règles propres à un framework restent dans `convention-react` ou `convention-svelte`, le style dans `convention-styling`.

## Quand l'utiliser

- Écriture ou revue d'un composant, d'une page ou d'un formulaire
- Choix ou ajout d'une couleur dans la charte
- Plan de tests d'une interface

## Règles

### Structure et sens

- `<html lang="…">` renseigné ; changement de langue dans le texte signalé par `lang`.
- Un seul `h1` par page, titres hiérarchisés sans saut de niveau.
- Zones `header`, `nav`, `main`, `footer` ; plusieurs `nav` portent chacune un nom distinct (`aria-label`).
- Lien d'évitement « Aller au contenu » en premier élément focalisable, vers `main`.
- HTML natif d'abord (`button`, `a`, `input`, `details`) ; ARIA seulement quand aucun élément natif ne convient, en suivant le motif de l'APG (ARIA Authoring Practices Guide).

### Clavier et focus

- Tout ce qui se fait à la souris se fait au clavier, dans un ordre logique ; pas de piège au clavier.
- Pas de `tabindex` positif. `tabindex="-1"` seulement pour donner le focus par script.
- Focus toujours visible : indicateur à 3:1 au moins avec ses fonds, jamais `outline: none` sans remplaçant ; jamais masqué par un header collant ou une bannière (`scroll-padding-top`).
- Un composant qui s'ouvre (menu, modale) se ferme avec Échap et rend le focus à l'élément qui l'a ouvert ; une modale garde le focus en son sein.

### Couleurs et affichage

- Contraste : texte 4,5:1, grand texte (24 px, ou 18,66 px en gras) 3:1, composants d'interface et éléments graphiques utiles 3:1.
- Vérifier chaque couple texte et fond de la charte ; un couple sous le seuil a son propre token de texte ou est refusé.
- Jamais la couleur seule pour porter une information : un lien dans un paragraphe est souligné, sauf s'il atteint 3:1 avec le texte voisin et change au focus ; une erreur a aussi un texte ou une icône.
- Zoom à 200 % et largeur de 320 px sans perte de contenu ni défilement horizontal ; tailles en `rem`, pas de hauteur fixe sur un bloc de texte.
- Cible cliquable de 24 × 24 px au moins, ou assez espacée.

### Images et médias

- `alt` qui décrit l'information ; `alt=""` pour une image décorative ; une icône seule dans un bouton donne son nom au bouton (`aria-label` ou texte masqué visuellement).
- SVG décoratif : `aria-hidden="true"` ; SVG porteur de sens : `role="img"` et un nom.
- Vidéo : sous-titres ; aucun son ni mouvement automatique de plus de 5 s sans moyen de l'arrêter.
- Animations réduites ou coupées sous `prefers-reduced-motion: reduce` ; jamais plus de 3 flashs par seconde.

### Formulaires et contenu dynamique

- Chaque champ a une étiquette visible liée (`label for`) ; les consignes et formats sont donnés avant la saisie.
- Une erreur est liée à son champ (`aria-describedby`, `aria-invalid`), décrite en texte et annoncée.
- Un résultat calculé, un compteur de résultats ou un message d'état est annoncé par une zone `aria-live="polite"` présente dès le chargement.
- Pas de changement de contexte (navigation, envoi) au seul changement de valeur d'un champ.

### Liens et composants

- Intitulé de lien ou de bouton compréhensible hors contexte ; « En savoir plus » répété est complété par un texte masqué visuellement.
- Lien vers la page courante : `aria-current="page"` ; ouverture dans un nouvel onglet signalée dans le nom du lien.
- États exposés : `aria-expanded` et `aria-controls` (bouton qui ouvre), `aria-pressed` (bascule), `aria-selected` (onglet), `aria-sort` (tri).
- Curseur, onglets, accordéon, modale, combobox : motif APG complet, touches comprises.

## Instructions

1. Lire les ADR et la charte du projet : référentiel visé, tokens de couleur, exigences propres.
2. Passer les règles ci-dessus sur le code ou la maquette, et noter chaque écart avec le fichier et la ligne.
3. Calculer les contrastes des couleurs ajoutées ou modifiées (formule de luminance relative des WCAG).
4. Vérifier :
   - automatiquement : axe (`@axe-core/playwright` ou `vitest-axe`) avec les règles `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` et `wcag22aa`, sur chaque type de page et chaque état d'un composant (ouvert, erreur, vide) ;
   - au clavier : parcours complet avec Tab, Maj+Tab, Entrée, Espace, Échap et flèches ;
   - au zoom : 200 % et 320 px de large ;
   - au lecteur d'écran (VoiceOver ou NVDA) sur les parcours principaux.
5. axe ne détecte qu'une partie des problèmes : un rapport axe vide ne suffit jamais à conclure.

## Format de sortie

```markdown
### Constats
1. `chemin/fichier:ligne` : [critère WCAG] — [constat] → [correction]

### Vérifications
- axe : [nombre de violations par page ou état]
- clavier / zoom / lecteur d'écran : [fait ou non, constat]
```

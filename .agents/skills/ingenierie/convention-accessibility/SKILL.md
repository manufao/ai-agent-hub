---
name: convention-accessibility
description: "À utiliser pour écrire, relire ou tester une interface web accessible selon le RGAA 4.1.2 (WCAG 2.1 AA) : images, couleurs, scripts et ARIA, structure, présentation, formulaires, navigation, puis vérification automatique et manuelle."
---

# Conventions d'accessibilité

Rend une interface web utilisable au clavier, au lecteur d'écran, au zoom et avec une vue réduite, selon le RGAA 4.1.2, le référentiel français qui traduit les WCAG 2.1 AA en 106 critères vérifiables. Le skill évite de redécouvrir à chaque composant les mêmes oublis (focus invisible, contraste insuffisant, erreur non annoncée), parle le langage des audits (un numéro de critère par constat) et impose une vérification manuelle, qu'aucun outil automatique ne remplace.

## Quand l'utiliser

- Écriture ou revue d'un composant, d'une page ou d'un formulaire
- Choix ou ajout d'une couleur dans la charte graphique
- Plan de tests d'une interface

## Instructions

1. Identifier le référentiel visé : RGAA 4.1.2 par défaut. Un projet qui n'est pas destiné à la France vise les WCAG 2.2 AA, et cite alors les critères WCAG au lieu des numéros RGAA. Si le projet fixe des exigences plus strictes, elles l'emportent.
2. Appliquer au code ou à la maquette les règles de `references/regles.md`, rangées selon les 13 thématiques du RGAA. Noter chaque écart avec le fichier, la ligne et le numéro du critère.
3. Calculer le contraste de chaque couleur ajoutée ou modifiée avec chacun de ses fonds (formule de luminance relative des WCAG) : 4,5:1 pour le texte, 3:1 pour le grand texte et les composants.
4. Vérifier automatiquement avec axe (par exemple `@axe-core/playwright` ou `vitest-axe`), règles `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` et `wcag22aa`, sur chaque type de page et chaque état d'un composant (ouvert, erreur, vide).
5. Vérifier à la main, car axe ne détecte qu'une partie des problèmes et un rapport vide ne suffit jamais à conclure :
   - au clavier : parcours complet avec Tab, Maj+Tab, Entrée, Espace, Échap et les flèches ;
   - au zoom : texte à 200 %, largeur de 320 px, espacement du texte augmenté ;
   - au lecteur d'écran, sur les parcours principaux, avec une combinaison de l'environnement de test du RGAA : NVDA ou JAWS avec Firefox, VoiceOver avec Safari ; sur mobile, VoiceOver sous iOS avec Safari ou TalkBack sous Android avec Chrome.

## Format de sortie

```markdown
### Constats
1. `chemin/fichier:ligne` : RGAA [critère] — [constat] → [correction]

### Vérifications
- axe : [nombre de violations par page ou état]
- clavier / zoom / lecteur d'écran : [fait ou non, combinaison utilisée, constat]
```

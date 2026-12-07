# Mouvement

Le mouvement sert à attirer l'attention ou à montrer ce qui change. Il n'est pas un décor. Les règles valent pour React, Svelte et HTML/CSS pur : on commence sans bibliothèque.

## Budget

- Un seul moment orchestré par page (séquence d'entrée du héros ou une révélation), ou aucun.
- Le reste répond à une action de la personne : ouverture, déploiement, confirmation, survol d'un élément interactif.
- Interdits : fondu avec glissement vers le haut sur chaque section, survol animé sur chaque carte, easing « rebond ».
- `prefers-reduced-motion` : le moment orchestré devient un état final fixe ; les transitions restent courtes ou disparaissent.

## Choix de l'outil, du plus léger au plus lourd

1. **CSS** (`transition`, `@keyframes`) : par défaut. Seulement `transform` et `opacity`.
2. **Motion en JavaScript pur** : pour un ressort, un enchaînement ou une animation liée au défilement. `animate` existe en version « mini » (environ 3 ko) et hybride (environ 22 ko) ; `scroll()` pèse environ 4 ko. Il fonctionne sans React (`import { animate } from "motion"`). `motion/react` n'est qu'un cas particulier.
3. **GSAP** : seulement pour un moment orchestré complexe (chronologie, texte découpé, SVG). Ses plugins (ScrollTrigger, SplitText…) s'importent à part. Vérifier la licence actuelle sur gsap.com avant de l'adopter dans un projet.

## Principes de mouvement fluide

D'après l'approche de Fluid Functionalism, sans reprendre sa bibliothèque :

- Des ressorts plutôt que des durées : trois vitesses tokenisées (rapide, modérée, lente), plus lentes pour les éléments plus grands. Pas de durée écrite à la main hors de ces tokens.
- Un seul surlignage qui glisse d'un élément à l'autre dans une liste ou un menu (position suivie par JavaScript), au lieu d'un `:hover` par ligne.
- Une graisse de police qui change à la sélection sans décaler la mise en page (réserver la largeur de la graisse la plus forte).
- Sortie plus courte que l'entrée.

## Vérification

- Le moment orchestré est unique et nommé dans le brief.
- Une animation qui ne change rien à la compréhension est retirée.
- Les captures ou la lecture en navigateur confirment l'absence de saut de mise en page et le respect de `prefers-reduced-motion`.

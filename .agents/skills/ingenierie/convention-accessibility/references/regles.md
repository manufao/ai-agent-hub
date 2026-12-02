# Règles d'accessibilité (RGAA 4.1.2)

Les 106 critères du RGAA 4.1.2, reformulés en règles courtes et rangés par thématique. Les numéros entre parenthèses renvoient aux critères officiels, à citer dans les constats. Les règles marquées « au-delà du RGAA » viennent des WCAG 2.2 : elles ne comptent pas dans un audit RGAA 4.1.2, mais restent appliquées.

Source : RGAA 4.1.2, DINUM, sous licence ouverte 2.0 (accessibilite.numerique.gouv.fr).

## 1. Images

- Image porteuse d'information : alternative textuelle pertinente (`alt`, ou `role="img"` et un nom pour `svg`, `canvas`, `object`, `embed`) (1.1, 1.3).
- Image décorative : `alt=""` sans autre attribut de nom, ou `aria-hidden="true"` ; un `svg` décoratif porte `aria-hidden="true"` (1.2).
- Icône seule dans un bouton ou un lien : elle donne son nom au bouton (`aria-label` ou texte masqué visuellement) (1.1).
- CAPTCHA : alternative qui en indique la nature, et une autre façon d'accéder au service (1.4, 1.5).
- Image complexe (graphique, schéma) : description détaillée pertinente, adjacente ou liée (1.6, 1.7).
- Pas d'image de texte quand du texte stylé suffit (1.8).
- Légende d'image reliée par `figure` et `figcaption` (1.9).

## 2. Cadres

- Chaque `iframe` a un attribut `title` qui décrit son contenu (2.1, 2.2).

## 3. Couleurs

- Jamais la couleur seule pour porter une information : une erreur a aussi un texte ou une icône (3.1).
- Contraste du texte : 4,5:1 ; grand texte (24 px, ou 18,5 px en gras) : 3:1 (3.2).
- Composants d'interface et éléments graphiques porteurs d'information : 3:1 avec leurs couleurs contiguës (3.3).
- Chaque couple texte et fond de la charte est vérifié ; un couple sous le seuil a son propre token de texte ou est refusé (3.2).

## 4. Multimédia

- Vidéo ou audio préenregistré : transcription textuelle, sous-titres synchronisés et audiodescription si nécessaire, tous pertinents (4.1 à 4.6).
- Chaque média est identifiable par un texte qui précède (titre, légende) (4.7).
- Média non temporel (animation, carte interactive) : alternative pertinente (4.8, 4.9).
- Son automatique : 3 s au plus, ou un moyen de l'arrêter ou d'en régler le volume (4.10).
- Lecteur contrôlable au clavier et à la souris, et restitué par les technologies d'assistance (4.11 à 4.13).

## 5. Tableaux

- Tableau de données : titre lié (`caption`), en-têtes déclarés (`th`, `scope`), cellules associées à leurs en-têtes (`headers` si le tableau est complexe), résumé pour un tableau complexe (5.1, 5.2, 5.4 à 5.7).
- Pas de tableau pour la mise en page ; sinon `role="presentation"`, aucun élément propre aux données, et une lecture linéaire compréhensible (5.3, 5.8).

## 6. Liens

- Chaque lien a un intitulé, compréhensible hors contexte ou par son contexte direct ; un « En savoir plus » répété est complété par un texte masqué visuellement (6.1, 6.2).
- Ouverture dans un nouvel onglet signalée dans le nom du lien ; lien vers la page courante avec `aria-current="page"`.

## 7. Scripts

- HTML natif d'abord (`button`, `a`, `input`, `details`) ; un composant scripté expose son nom, son rôle, sa valeur et ses états (`aria-expanded`, `aria-pressed`, `aria-selected`, `aria-sort`), en suivant le motif de l'APG (7.1, 7.2).
- Curseur, onglets, accordéon, modale, combobox : motif APG complet, touches comprises (7.1, 7.3).
- Tout ce qui se fait à la souris se fait au clavier ; un script ne retire jamais le focus (7.3).
- Pas de changement de contexte (navigation, envoi) au seul changement de valeur ou à la prise de focus : un bouton explicite le déclenche, ou un texte l'annonce (7.4).
- Message de statut (résultat, compteur, confirmation) annoncé par une zone `aria-live="polite"` ou `role="status"` présente dès le chargement (7.5).

## 8. Éléments obligatoires

- `<!DOCTYPE html>`, code valide, `<title>` pertinent et propre à chaque page (8.1, 8.2, 8.5, 8.6).
- `<html lang="…">` correct ; tout changement de langue ou de sens de lecture signalé (`lang`, `dir`) (8.3, 8.4, 8.7, 8.8, 8.10).
- Pas de balise sémantique utilisée pour sa seule apparence (8.9).

## 9. Structuration

- Titres `h1` à `h6` hiérarchisés, sans saut de niveau, un seul `h1` par page (9.1).
- Zones `header`, `nav`, `main` (unique et visible), `footer` ; plusieurs `nav` ont chacune un nom distinct (9.2).
- Listes en `ul`, `ol` ou `dl` ; citations en `blockquote` ou `q` (9.3, 9.4).

## 10. Présentation

- Présentation en CSS ; sans CSS, l'information reste présente et compréhensible (10.1 à 10.3).
- Texte agrandi à 200 % sans perte ; tailles en `rem`, pas de hauteur fixe sur un bloc de texte (10.4).
- Couleur de fond et couleur du texte déclarées ensemble (10.5).
- Lien dans un paragraphe souligné, sauf s'il atteint 3:1 avec le texte voisin et change au focus et au survol (10.6).
- Focus toujours visible, jamais `outline: none` sans remplaçant (10.7) ; indicateur à 3:1 avec ses fonds, jamais masqué par un en-tête collant (`scroll-padding-top`) : au-delà du RGAA.
- Contenu caché : `hidden` ou `display: none` s'il doit être ignoré ; masqué visuellement s'il doit être lu (10.8).
- Jamais la forme, la taille ou la position seule pour porter une information (10.9, 10.10).
- Largeur de 320 px sans défilement horizontal (10.11) ; espacement du texte redéfinissable (interligne 1,5, paragraphes 2, lettres 0,12, mots 0,16 fois la taille de police) sans perte (10.12).
- Infobulle ou contenu au survol : masquable sans bouger (Échap), survolable, persistant ; un contenu révélé en CSS l'est aussi au clavier (10.13, 10.14).

## 11. Formulaires

- Chaque champ a une étiquette visible, pertinente, accolée et liée (`label for`) ; une même fonction garde la même étiquette (11.1 à 11.4).
- Champs de même nature regroupés dans un `fieldset` avec une `legend` pertinente ; options d'une liste regroupées par `optgroup` (11.5 à 11.8).
- Bouton à l'intitulé explicite (11.9).
- Champ obligatoire indiqué visiblement dans l'étiquette, avec `required`, et le format attendu donné avant la saisie (11.10).
- Erreur liée à son champ (`aria-describedby`, `aria-invalid`), décrite en texte, annoncée, avec une suggestion de correction (11.10, 11.11).
- Action financière, juridique ou de suppression : vérification, confirmation ou annulation possible (11.12).
- Champ sur l'utilisateur : `autocomplete` avec la bonne valeur (11.13).

## 12. Navigation

- Au moins deux moyens de navigation parmi menu, plan du site et recherche, aux mêmes places sur toutes les pages (12.1 à 12.5).
- Lien d'évitement « Aller au contenu » en premier élément focalisable, vers `main` ; zones communes atteignables ou évitables (12.6, 12.7).
- Ordre de tabulation logique, aussi après insertion de contenu ; pas de `tabindex` positif, `tabindex="-1"` seulement pour un focus par script (12.8).
- Pas de piège au clavier ; un menu ou une modale se ferme avec Échap et rend le focus à l'élément qui l'a ouvert, une modale garde le focus en son sein (12.9, 12.11).
- Raccourci d'une seule touche désactivable ou modifiable (12.10).

## 13. Consultation

- Limite de temps contrôlable (arrêter, prolonger, être averti) ; pas de redirection ou de rafraîchissement automatique non maîtrisé (13.1).
- Pas d'ouverture de fenêtre sans action de l'utilisateur (13.2).
- Document téléchargeable accessible, ou une version accessible équivalente (13.3, 13.4).
- Art ASCII, émoticône, abréviation cryptique : une alternative (13.5, 13.6).
- Moins de 3 flashs par seconde (13.7) ; mouvement ou clignotement de plus de 5 s arrêtable (13.8) ; animations réduites sous `prefers-reduced-motion: reduce` : au-delà du RGAA.
- Contenu consultable en portrait et en paysage (13.9).
- Geste complexe (multipoint, trajectoire) doublé d'un geste simple ; action déclenchée au relâchement ou annulable ; fonction liée au mouvement de l'appareil disponible par un bouton et désactivable (13.10 à 13.12).
- Cible cliquable de 24 × 24 px au moins, ou assez espacée : au-delà du RGAA.

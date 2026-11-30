# Surface : application Forma (toutes les pages)

Mode : Operate. Navigation et organisation des pages inchangées.

## Direction contract

THESIS : la journée est un journal de quêtes de RPG. Chaque élément coché fait avancer le personnage, et ça se voit. On refuse la liste de tâches neutre avec une seule couleur d'accent.

OWN-WORLD : fond quasi noir neutre (#0B0B0D), surfaces graphite (#161618 / #212124), une seule couleur d'action bleue (#1F6FEB, texte #5AA9FF) pour le niveau, l'XP et la récompense, vert vie (#4ADE80) pour les réussites. Pas de mauve, pas de jaune (choix de David, 29/11). Clair neutre et rose (framboise #A8336A) gardés. Police Alegreya Sans, petites capitales (Alegreya Sans SC) pour les titres et les chiffres de jeu. Cases carrées aux coins adoucis qui se remplissent de bleu ; jauge du jour en bleu, un segment par élément. Pas de niveau global du personnage (jugé arbitraire par David) : série + XP du jour.

STORY : on ouvre, on voit son niveau, sa série et ce qui reste ; on coche ; l'XP et la jauge du jour avancent ; la tâche principale ressort.

FIRST VIEWPORT : date, titre « Aujourd'hui », bloc personnage (niveau dans un cadre bleu, rang, série), jauges XP et Jour, puis Programme, Tâches (tâche principale encadrée de bleu), Habitudes ; récompense « +N XP » à droite de chaque ligne ; bouton d'ajout bleu en bas à droite ; barre d'onglets translucide.

FORM : direction C « Journal de quêtes », choisie par l'utilisateur parmi trois aperçus (A Carte joueur, B Arcade). seed: none (pinned)

FINISH : unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Motion
- Moment signé : valider un élément. La case se remplit depuis ses bords (~150 ms), puis le segment correspondant de la jauge du jour se remplit de gauche à droite (départ +100 ms, ~400 ms), et l'XP du jour compte jusqu'à sa nouvelle valeur (~250 ms) en se soulevant à peine. Décocher vide plus vite que cocher.
- Rien ne s'anime au chargement de la page ; seules les transitions d'état bougent.
- Moins d'animations (réglage de l'appli ou du système) : aucun mouvement, mais les changements de couleur et d'opacité restent en fondu de 150 ms pour que l'état reste lisible.

## États vides
- Aujourd'hui : une simple ligne sous le titre de section, sans carte (la page reste légère ; on ajoute avec le bouton +).
- Partout ailleurs : une carte avec le message, éventuellement des exemples, puis « Ajouter » en bleu (Habitudes, Tâches, Calendrier, Objectifs, À ne pas oublier). Choix de David, nov. 2026.
- Cases à cocher : zone de toucher de 44 px, case dessinée de 1,35 rem.

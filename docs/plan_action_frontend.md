# Plan d'Implémentation Technique - Frontend "BEC Rugby"

**Rédigé par :** Sous-Manager Gestion & Sous-Manager Code Frontend
**Statut :** Mis à jour et implémenté en collaboration avec Adam

## 1. Initialisation de la Charte Graphique (CSS)
*   **Polices :** Nous importons les polices **Oswald** (Titres) et **Inter** (Textes) depuis Google Fonts.
*   **Variables CSS (`:root`) :** Nous définissons notre palette de couleurs identitaire :
    *   Bordeaux (Primary) : `#6a1e1e`
    *   Crème (Background UI) : `#f4f1ea`
    *   Vert Sauge (Bouton CTA & Accents) : `#8eb897`

## 2. Structuration du Layout Global et de la Page d'Accueil (`index.html`)
*   **Header Fixe :** Nous mettons en place la barre de navigation en haut de page (logo BEC, liens de navigation vers l'accueil et le suivi du championnat, et bouton d'action).
*   **Section Héro & Grand Titre :** Par-dessus le canvas 3D (`.scroll-zone`), nous centrons parfaitement le grand titre principal affichant **"BEC"** et **"130 ANS"**, en supprimant la mention "éternelle".
*   **Widget de Match Intelligent (JS/HTML) :** Nous développons la logique temporelle du widget de match sur la page d'accueil :
    *   Jusqu'au mardi à 12h00 (midi), nous affichons le résultat et le score du **dernier match**.
    *   À partir du mardi à 12h00, le script bascule automatiquement pour afficher les informations du **prochain match**.
*   **Player Live VEO à Flux Permanent :** Nous configurons le player Live VEO de la page d'accueil pour exploiter un flux permanent rattaché au compte du club (via relais RTMP / URL d'intégration permanente `live_stream_url`), nous évitant ainsi de devoir mettre à jour l'URL à chaque nouveau match.
*   **Encart de Présentation Officielle :** Nous intégrons dans le flux de défilement un bloc de présentation mettant en valeur l'identité du club (fondé en 1897, 130 ans d'histoire, équipe fanion en Régionale 1, école de rugby dès 4 ans, et infrastructures situées à Pessac).
*   **Grille Interactive des Sections Sportives :** En lieu et place de l'encart principal "Label Club Engagé", nous construisons une grille présentant les 4 catégories officielles du club : **Séniors** (`seniors`), **Juniors M19** (`m19`), **Cadets M16** (`m16`), et **École de Rugby** (`ecole-de-rugby`). Chaque carte est cliquable et renvoie vers `championnat.html?section=...`.
*   **Mention Institutionnelle & Footer :** Nous déplaçons le **"Label Club Engagé"** en bas de page avec un style plus discret et réduit, accompagné du bandeau des partenaires et sponsors.

## 3. Page de Suivi du Championnat (`championnat.html`)
*   **Système de Filtrage et Navigation par Section :** Nous implémentons une barre de sélection permettant de filtrer dynamiquement le contenu par catégorie sportive (`seniors`, `m19`, `m16`, `ecole-de-rugby`), avec lecture automatique du paramètre d'URL `?section=...` lors de l'arrivée depuis la page d'accueil.
*   **Encart de Présentation de la Section & Infos Pratiques :** Nous ajoutons un composant dédié en haut de vue pour détailler la section active, affichant systématiquement :
    *   Les **horaires d'entraînement** spécifiques (ex. Séniors : Mercredi et Vendredi à 19h30 ; créneaux types dédiés pour les Juniors M19, Cadets M16 et l'École de Rugby).
    *   L'adresse du complexe sportif : **Stade André Lasserre, Pessac**.

## 4. Stylisation Premium, Lisibilité et "Glassmorphism" (CSS)
*   **Effet de transparence :** Nous appliquons un effet moderne (`backdrop-filter: blur`, fond semi-transparent) sur les encarts de présentation, les cartes de sections et les tableaux de championnat pour préserver l'immersion visuelle.
*   **Harmonisation et Lisibilité des Cartes d'Actualités :**
    *   Sur `vie-du-club.html` (`vie-du-club.css`), nous créons et appliquons la classe dédiée `.news-card` dotée d'un fond crème opaque (`rgba(244, 241, 234, 0.95)`), d'un effet `backdrop-filter: blur(10px)`, d'une bordure gauche bordeaux (`5px solid var(--primary-burgundy)`) et d'une typographie sombre à fort contraste (`var(--text-dark)`), en remplacement de l'ancien fond sombre `rgba(0,0,0,0.4)` illisible.
    *   Sur `index.html`, nous renforçons l'opacité du fond des cartes `.post` (`rgba(255, 255, 255, 0.75)`) pour garantir une lecture confortable des actualités.
*   **Typographie et Alignements :** Nous assurons un centrage strict du titre héro ("BEC" / "130 ANS") et une hiérarchie visuelle claire entre les sections principales et les mentions administratives en pied de page.

## 5. Synchronisation GSAP et Défilement (JS)
*   **Animation au scroll :** Nous utilisons `ScrollTrigger` pour animer l'apparition (Fade In) et la disparition (Fade Out) des encarts HTML au fil du défilement, en parfaite synchronisation avec l'animation 3D du ballon et du terrain.

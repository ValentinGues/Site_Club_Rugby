# Plan d'Implémentation Technique - Frontend "BEC Rugby"

**Rédigé par :** Sous-Manager Gestion & Sous-Manager Code Frontend
**Statut :** En attente de validation

## 1. Initialisation de la Charte Graphique (CSS)
*   **Polices :** Importation de la police **Oswald** (Titres) et **Inter** (Textes) depuis Google Fonts.
*   **Variables CSS (`:root`) :** 
    *   Bordeaux (Primary) : `#6a1e1e` (référence maquette)
    *   Crème (Background UI) : `#f4f1ea`
    *   Vert Sauge (Bouton CTA) : `#8eb897`

## 2. Structuration du Layout Global (HTML)
*   **Header Fixe :** Création de la barre de navigation en haut de page (logo BEC, liens avec séparateurs `|`, et bouton "REJOINDRE").
*   **Encarts de Contenu :** Ajout des éléments HTML par-dessus le canvas 3D, dans la zone de défilement existante (`.scroll-zone`) :
    *   Widget "DERNIER MATCH".
    *   Grand titre principal "BEC, 130 ans, Inachevable".
    *   Texte incitatif "SCROLLER POUR EXPLORER".
*   **Footer Fixe :** Ajout du bandeau "PARTENAIRES & SPONSORS" en bas de l'écran avec les encarts pour les logos.

## 3. Stylisation Premium et "Glassmorphism" (CSS)
*   **Effet de transparence :** Application d'un effet moderne (`backdrop-filter: blur`, fond semi-transparent crème) sur les encarts (Score et Partenaires) pour qu'ils s'intègrent sans masquer l'animation 3D.
*   **Typographie :** Stylisation du grand titre avec des ombres portées pour garantir une lisibilité optimale sur le fond texturé.

## 4. Synchronisation GSAP et Défilement (JS)
*   **Animation au scroll :** Utilisation de `ScrollTrigger` (déjà initialisé dans le projet) pour animer l'apparition (Fade In) et la disparition (Fade Out) des différentes sections HTML au fur et à mesure que l'utilisateur défile, complétant ainsi l'animation 3D du terrain.

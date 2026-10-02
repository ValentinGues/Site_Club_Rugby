# Spécifications du Projet : Site Web du Club de Rugby

## Introduction
Nous documentons ici les objectifs et les spécifications initiales pour la création du site web de notre club de rugby. Ce document servira de base de travail pour la planification et l'implémentation par nos équipes spécialisées.

## Objectifs du site
- Présenter le club, son histoire et ses valeurs.
- Informer les joueurs, supporters et partenaires des actualités du club.
- Afficher les calendriers, les résultats et les classements des différentes équipes.

## Technologies envisagées (À valider)
- **Frontend** : HTML, CSS, JavaScript avec Three.js et GSAP (GreenSock) pour garantir un rendu "premium".
- **Backend / Données** : Pas d'API publique disponible via *Mon Club House* (FFR) à ce jour. Les scores et classements devront soit faire l'objet de liens de redirection vers la plateforme fédérale, soit être saisis manuellement via un mini-backend administrateur à définir.

## Composition Visuelle (Fond du site)
- **Fond 2D** : Utilisation de l'image de stade en arrière-plan (`Gemini_Generated_Image_ka58rqka58rqka58 (1).jpeg`).
- **Modèle 3D** : Intégration du ballon 3D (`old_rugby_ball (1).glb`) superposé au fond 2D.
- **Mise en scène** : Le ballon est positionné en premier plan, décalé vers la gauche et incliné pour correspondre dynamiquement à l'image de référence.
## Contraintes Techniques
- **Mobile First & Responsive** : L'intégration 3D et le design doivent s'adapter à l'appareil. Le ballon 3D s'ajustera (centré sur mobile, décalé sur ordinateur) selon la taille de l'écran.

## Prochaines étapes
1. Validation de ce cahier des charges simplifié.
2. Élaboration de la structure Frontend (maquette et composants).

# Spécifications du Projet : Site Web du Club de Rugby (BEC Rugby)

## Introduction
Nous documentons ici les objectifs et les spécifications fonctionnelles et techniques pour la création du site web de notre club de rugby, le Bordeaux Étudiants Club (BEC). Ce document sert de base de travail collaborative avec Adam pour la planification et l'implémentation par nos équipes spécialisées.

## Objectifs du site
- Présenter notre club, son histoire riche et ses valeurs.
- Informer nos joueurs, supporters et partenaires des actualités et des rencontres du club.
- Afficher les calendriers, les résultats, les classements et les informations pratiques des différentes sections sportives.

## Spécifications Fonctionnelles par Page

### 1. Page d'Accueil (`index.html`)
- **Grand Titre Principal** : Nous affichons désormais le grand titre avec les mentions **"BEC"** et **"130 ANS"** parfaitement centrées, en ayant retiré le mot "éternelle" pour plus de sobriété et d'impact visuel.
- **Encart de Présentation Officielle** : Nous intégrons un encart dédié à la présentation historique et actuelle du club (fondé en 1897, célébrant ses 130 ans d'histoire, évoluant en Régionale 1, disposant d'une école de rugby accueillant les jeunes dès 4 ans, et basé sur les infrastructures de Pessac).
- **Widget Dynamique de Match** : Sur la page d'accueil, nous mettons en place un widget intelligent qui affiche le **dernier match et son score** jusqu'au mardi midi (12h00), puis bascule automatiquement à partir du mardi midi (12h00) sur l'affichage du **prochain match et ses informations** (adversaire, date, heure, lieu).
- **Player Live VEO (Flux Permanent)** : Nous intégrons un lecteur vidéo Live VEO sur la page d'accueil qui utilise désormais un flux permanent lié au compte du club (via un relais RTMP / une URL d'intégration permanente configurée sous `live_stream_url`). Ce dispositif nous permet d'assurer une diffusion continue lors des rencontres sans avoir à modifier manuellement le lien à chaque match.
- **Mise en avant des Sections du Club** : En remplacement de l'ancien encart principal "Label Club Engagé", nous affichons les 4 catégories officielles du club :
  1. **Séniors** (`seniors`)
  2. **Juniors M19** (`m19`)
  3. **Cadets M16** (`m16`)
  4. **École de Rugby** (`ecole-de-rugby`)
  Chaque section est interactive (cliquable) et redirige directement l'utilisateur vers la page de suivi du championnat correspondante via un paramètre d'URL (`championnat.html?section=...`).
- **Mention "Label Club Engagé"** : Nous déplaçons le "Label Club Engagé" en bas de page dans un format plus compact, sous la forme d'une mention administrative et institutionnelle discrète.
- **Cartes d'Actualités (`.post`)** : Nous renforçons le fond des cartes d'actualités sur la page d'accueil (`rgba(255, 255, 255, 0.75)`) afin d'assurer un contraste optimal et une parfaite lisibilité par-dessus la scène 3D.

### 2. Page Suivi du Championnat (`championnat.html`)
- **Navigation et Filtrage par Section** : Nous permettons aux utilisateurs de naviguer et de filtrer dynamiquement les résultats, classements et informations selon la section sportive sélectionnée (via les onglets de la page ou le paramètre `?section=...` issu de l'accueil).
- **Encart de Présentation et Infos Pratiques de la Section** : Pour chaque section sélectionnée, nous affichons un encart de présentation dédié incluant :
  - Les **horaires d'entraînement** (notamment pour les Séniors : Mercredi et Vendredi à 19h30, ainsi que les horaires types adaptés pour les autres échelons du club).
  - L'**adresse officielle des entraînements et rencontres** : Stade André Lasserre, Pessac.

### 3. Page Vie du Club (`vie-du-club.html`)
- **Harmonisation Visuelle des Cartes d'Actualités (`.news-card`)** : Nous remplaçons l'ancien fond gris-noir (`rgba(0,0,0,0.4)`) peu lisible par une classe dédiée `.news-card` (définie dans `vie-du-club.css`). Nous y appliquons un fond crème lumineux (`rgba(244, 241, 234, 0.95)`), un flou d'arrière-plan (`backdrop-filter: blur(10px)`), une bordure gauche bordeaux (`5px solid var(--primary-burgundy)`) et un texte sombre à fort contraste (`var(--text-dark)`).

## Technologies utilisées
- **Frontend** : HTML5, CSS3, JavaScript avec Three.js et GSAP (GreenSock) pour garantir un rendu immersif et "premium".
- **Backend / Données** : En l'absence d'API publique officielle via *Mon Club House* (FFR) à ce jour, nous gérons les données sportives (scores, classements, détails des sections et bascule horaire du widget match) de manière structurée côté client, en prévision d'un éventuel mini-backend administrateur.

## Composition Visuelle (Fond du site)
- **Fond 2D** : Nous utilisons l'image de stade en arrière-plan (`Gemini_Generated_Image_ka58rqka58rqka58 (1).jpeg`).
- **Modèle 3D** : Nous intégrons le ballon 3D (`old_rugby_ball (1).glb`) superposé au fond 2D.
- **Mise en scène** : Nous positionnons le ballon en premier plan, décalé vers la gauche et incliné pour accompagner dynamiquement la lecture et le défilement.

## Contraintes Techniques
- **Mobile First & Responsive** : Nous veillons à ce que l'intégration 3D et le design des encarts s'adaptent parfaitement à tous les appareils (ajustement du ballon 3D et empilement fluide des grilles de sections sur mobile).

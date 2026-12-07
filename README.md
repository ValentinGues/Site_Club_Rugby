# BEC Rugby — Site Officiel du Bordeaux Étudiants Club

## 1. Présentation du projet

Nous développons le site web officiel du **Bordeaux Étudiants Club (BEC) — Section Rugby**, institution bordelaise fondée en **1897** et célébrant ses **130 ans** d'histoire sportive et universitaire. Implanté au **Stade André Lasserre à Pessac**, notre club rassemble l'ensemble des acteurs de la vie béciste — joueurs, joueuses, éducateurs, bénévoles, supporters, anciens et partenaires — de l'**École de Rugby** (dès 4 ans) jusqu'aux équipes **Séniors** engagées en Régionale 1.

À travers cette plateforme, nous associons une expérience visuelle immersive (scène 3D interactive sous Three.js et animations GSAP au défilement) à des outils pratiques pensés pour le quotidien du club : suivi des compétitions par catégorie, diffusion des rencontres en direct via VEO, bourse au covoiturage avec invitations calendrier, espace de support/FAQ et interface d'administration complète.

---

## 2. Architecture des dossiers

Nous organisons le projet selon la structure suivante :

```text
Site_Club_Rugby/
├── server.py                  # Serveur backend Flask (API REST, auth, import .ics, envoi d'e-mails SMTP)
├── requirements.txt           # Dépendances Python du projet
├── .env                       # Variables d'environnement (non versionné)
├── frontend/                  # Pages HTML et ressources statiques du site
│   ├── index.html             # Page d'accueil (scène 3D, widget match, Live VEO, sections)
│   ├── championnat.html       # Suivi des compétitions, calendriers et classements
│   ├── vie-du-club.html       # Actualités, Label Club Engagé, galerie et covoiturage
│   ├── covoiturage.html       # Publication d'offres et de demandes de covoiturage
│   ├── reserver-covoiturage.html # Réservation d'une place sur un trajet
│   ├── qui-sommes-nous.html   # Histoire du club, identité et organigramme
│   ├── anciens-du-bec.html    # Espace dédié à l'Amicale des Anciens du BEC
│   ├── support.html           # Formulaire de contact et FAQ publique
│   ├── admin.html             # Tableau de bord d'administration
│   ├── css/                   # Feuilles de style (style.css, championnat.css, vie-du-club.css, club-pages.css, support.css, admin.css)
│   └── js/                    # Scripts front-end (app.js, home.js, championnat.js, vie-du-club.js, qui-sommes-nous.js, admin.js, api-utils.js, calendar-utils.js, organigramme-utils.js)
├── data/                      # Persistance JSON (site_data.json, admins.json)
├── scripts/                   # Scripts utilitaires (hash_password.py, scrape_logos.py)
├── docs/                      # Documentation du projet (specifications.md, plan_action_frontend.md)
├── Logo/                      # Logos du BEC, des partenaires et des clubs adverses
├── uploads/                   # Images et médias téléversés via l'espace administrateur
├── Modèle3D/                  # Modèle 3D du ballon (.glb) et visuels d'arrière-plan
└── rtmp_server/               # Serveur de streaming RTMP/HLS MediaMTX (mediamtx.exe, mediamtx.yml)
```

---

## 3. Installation & Configuration

### Prérequis

Nous utilisons **Python 3** ainsi que son gestionnaire de paquets `pip`. Pour l'envoi des notifications par e-mail (covoiturage et support), nous nous appuyons sur un serveur SMTP (par exemple Gmail avec un mot de passe d'application).

### Installation des dépendances

Depuis la racine du dépôt, nous installons les bibliothèques Python requises :

```bash
pip install -r requirements.txt
```

### Configuration du fichier `.env`

Nous créons un fichier `.env` à la racine du projet contenant les variables suivantes :

```env
FLASK_SECRET_KEY=cle_secrete_flask_a_remplacer
SMTP_SERVER=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=votre_adresse_smtp@gmail.com
SMTP_PASS=votre_mot_de_passe_application
SUPPORT_EMAIL=becrugby33@gmail.com
```

Détail des variables :
- `FLASK_SECRET_KEY` : clé secrète servant à sécuriser les sessions de connexion administrateur.
- `SMTP_SERVER` : adresse du serveur SMTP utilisé pour l'envoi des e-mails.
- `SMTP_PORT` : port SMTP en mode STARTTLS (généralement `587`).
- `SMTP_USER` : identifiant / adresse e-mail d'expédition SMTP.
- `SMTP_PASS` : mot de passe (ou mot de passe d'application) associé au compte SMTP.
- `SUPPORT_EMAIL` : adresse e-mail recevant les messages envoyés depuis la page Support & FAQ.

### Configuration optionnelle du serveur Live (RTMP / HLS)

Pour diffuser les matchs en direct depuis la caméra VEO, nous disposons de **MediaMTX** dans le dossier `rtmp_server/`. Une fois lancé, le flux RTMP entrant (`rtmp://localhost:1935/live/bec`) est automatiquement converti en flux HLS accessible à l'adresse `http://localhost:8888/live/bec/index.m3u8`.

---

## 4. Lancement du serveur local

Nous démarrons le serveur backend Flask depuis la racine du projet avec la commande :

```bash
python server.py
```

Le site est alors accessible localement à l'adresse :

- **Site public** : `http://localhost:8000`
- **Espace d'administration** : `http://localhost:8000/admin.html` (ou selon le routage statique configuré)

---

## 5. Aperçu des fonctionnalités

### Accueil, Live VEO & Scène 3D
- **Expérience 3D interactive** : Nous mettons en scène un ballon de rugby en 3D (`Modèle3D/`) animé au défilement grâce à **Three.js** et **GSAP ScrollTrigger**, accompagné d'un système de particules.
- **Widget de match dynamique** : Nous affichons automatiquement le score du dernier match jusqu'au mardi midi (`12h00`), puis basculons sur les informations du prochain match à venir.
- **Live VEO permanent** : Nous intégrons un lecteur HLS capable de se reconnecter automatiquement dès qu'un flux vidéo est émis vers le serveur RTMP du club, sans modification manuelle d'URL entre les rencontres.
- **Présentation & Sections** : Nous mettons en avant les 130 ans du club, les actualités récentes et les 4 catégories officielles (`Séniors`, `Juniors M19`, `Cadets M16`, `École de Rugby`) reliées directement à la page Compétition.

### Compétition, Calendrier `.ics` & Classements
- **Navigation multi-catégories** : Nous permettons de filtrer les informations sportives par section (`Séniors`, `Réserves`, `Juniors M19`, `Cadets M16`, `École de Rugby`), avec sélection directe possible via le paramètre d'URL `?section=...`.
- **Infos pratiques** : Chaque catégorie affiche ses horaires d'entraînement et l'adresse du complexe sportif (**Stade André Lasserre, Pessac**).
- **Import de calendrier `.ics` multi-catégories** : Nous intégrons un parseur conforme RFC 5545 capable d'importer un fichier `.ics` dans une section précise ou en mode automatique (`auto`) afin de ventiler les rencontres par catégorie tout en préservant les scores, logos et résumés déjà saisis.
- **Classements par catégorie** : Nous affichons les classements dédiés par catégorie sportive (points, matchs joués, positionnement).

### Vie du Club & Covoiturage
- **Actualités, Label Club Engagé & Galerie** : Nous valorisons la vie associative du club, nos actions autour du développement durable, de l'inclusion et de la santé, ainsi que les albums photos de la saison.
- **Bourse au covoiturage** : Les membres peuvent publier une offre ou une demande de trajet et réserver des places disponibles en ligne.
- **E-mails automatiques & pièces jointes iCal** : Lorsqu'une réservation est validée, nous décrémentons automatiquement le nombre de places restantes et envoyons un e-mail récapitulatif au conducteur et au passager avec un fichier calendrier `.ics` en pièce jointe.

### Qui sommes-nous ? & Organigramme
- **Identité & Histoire** : Nous retraçons l'histoire du BEC depuis 1897, son ancrage universitaire et pessacais ainsi que son parcours de formation.
- **Organigramme dynamique** : Nous présentons les équipes dirigeantes, sportives et bénévoles du club à partir des données structurées administrables.

### Les Anciens du BEC
- **Amicale des Anciens** : Nous dédions un espace spécifique à la mémoire béciste, à la transmission entre générations, aux troisièmes mi-temps au Club House et aux grands rendez-vous de la saison.

### Support & FAQ
- **Formulaire de contact ciblé** : Les visiteurs peuvent poser une question selon sa thématique (sportif, administratif, boutique, autre), déclenchant une notification par e-mail vers `SUPPORT_EMAIL`.
- **FAQ publique** : Lorsqu'un utilisateur coche l'option de publication publique, la question et la réponse apportée par l'équipe d'administration peuvent être affichées dans la FAQ du site.

### Espace d'Administration
- **Accès sécurisé** : Nous protégeons le tableau de bord par session Flask et vérification des mots de passe hachés (`admins.json`).
- **Gestion centralisée** : Depuis les onglets d'administration, nous gérons les scores et prochains matchs, les classements par catégorie, les actualités, les albums photos (avec téléversement vers `uploads/`), les annonces de covoiturage, l'import des calendriers `.ics`, l'organigramme ainsi que les messages de support et la FAQ.

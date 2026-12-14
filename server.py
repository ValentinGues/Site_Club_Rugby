"""Serveur Flask principal pour le site du BEC Rugby (API, pages statiques, médias)."""

import sys
import json
import os
import re
import smtplib
import unicodedata
import uuid
from datetime import datetime, timedelta
from email.message import EmailMessage
from flask import Flask, request, jsonify, session, send_from_directory
from werkzeug.security import check_password_hash

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

# Configuration Flask : fichiers statiques frontend servis depuis frontend/
app = Flask(__name__, static_folder='frontend', static_url_path='')
app.secret_key = os.environ.get('FLASK_SECRET_KEY', 'dev_fallback_secret_key')

ADMIN_FILE = os.path.join('data', 'admins.json')
DATA_FILE = os.path.join('data', 'site_data.json')
UPLOAD_FOLDER = 'uploads'

if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

def log_error(msg):
    """Écrit un message d'erreur horodaté/préfixé sur la sortie d'erreur standard."""
    sys.stderr.write(f"[ERROR] {msg}\n")
    sys.stderr.flush()

@app.route('/')
def index():
    """Sert la page d'accueil depuis le dossier statique frontend."""
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/Logo/<path:filename>')
def serve_logo(filename):
    """Sert les logos des clubs stockés dans le dossier Logo/."""
    return send_from_directory('Logo', filename)

@app.route('/uploads/<path:filename>')
def serve_upload(filename):
    """Sert les fichiers téléversés depuis le dossier uploads/."""
    return send_from_directory(UPLOAD_FOLDER, filename)

@app.route('/Modèle3D/<path:filename>')
def serve_model3d(filename):
    """Sert les modèles 3D et ressources associées depuis le dossier Modèle3D/."""
    return send_from_directory('Modèle3D', filename)

@app.route('/api/login', methods=['POST'])
def login():
    """Authentifie un administrateur à partir de data/admins.json."""
    try:
        data = request.json
        email = data.get('email')
        password = data.get('password')

        if not os.path.exists(ADMIN_FILE):
            log_error("admins.json not found")
            return jsonify({"error": "Configuration error"}), 500

        with open(ADMIN_FILE, 'r', encoding='utf-8') as f:
            admins = json.load(f)

        for admin in admins:
            if admin['email'] == email and check_password_hash(admin['password_hash'], password):
                session['admin_logged_in'] = True
                return jsonify({"success": True})

        return jsonify({"success": False, "error": "Identifiants invalides"}), 401
    except Exception as e:
        log_error(f"Login error: {str(e)}")
        return jsonify({"error": "Internal error"}), 500

@app.route('/api/logout', methods=['POST'])
def logout():
    """Déconnecte la session administrateur courante."""
    try:
        session.pop('admin_logged_in', None)
        return jsonify({"success": True})
    except Exception as e:
        log_error(f"Logout error: {str(e)}")
        return jsonify({"error": "Internal error"}), 500

@app.route('/api/check_auth', methods=['GET'])
def check_auth():
    """Retourne l'état d'authentification administrateur de la session."""
    try:
        return jsonify({"is_admin": session.get('admin_logged_in', False)})
    except Exception as e:
        log_error(f"Check auth error: {str(e)}")
        return jsonify({"error": "Internal error"}), 500

@app.route('/api/data', methods=['GET'])
def get_data():
    """Retourne l'ensemble des données du site stockées dans data/site_data.json."""
    try:
        if not os.path.exists(DATA_FILE):
            return jsonify({})
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            return jsonify(json.load(f))
    except Exception as e:
        log_error(f"Error reading data: {str(e)}")
        return jsonify({"error": "Failed to read data"}), 500

@app.route('/api/live_config', methods=['GET'])
def get_live_config():
    """Retourne la configuration du flux live (HLS et RTMP)."""
    try:
        default_hls = "http://localhost:8888/live/bec/index.m3u8"
        live_stream_url = default_hls
        if os.path.exists(DATA_FILE):
            with open(DATA_FILE, 'r', encoding='utf-8') as f:
                site_data = json.load(f)
                live_stream_url = site_data.get("live_stream_url") or default_hls
        return jsonify({
            "live_stream_url": live_stream_url,
            "hls_url": default_hls,
            "rtmp_url": "rtmp://localhost:1935/live/bec"
        })
    except Exception as e:
        log_error(f"Error reading live config: {str(e)}")
        return jsonify({"error": "Failed to read live config"}), 500

@app.route('/api/carpool', methods=['POST'])
def save_carpool():
    """Enregistre une nouvelle annonce de covoiturage dans data/site_data.json."""
    try:
        carpool_data = request.json
        if not os.path.exists(DATA_FILE):
            return jsonify({"error": "No data file"}), 500
        
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            site_data = json.load(f)
        
        if 'carpools' not in site_data:
            site_data['carpools'] = []
            
        # Générer un ID unique, valider les places et initialiser les réservations
        carpool_data['id'] = str(uuid.uuid4())
        carpool_data['seats'] = max(0, int(carpool_data.get('seats', 1)))
        carpool_data['reservations'] = []
            
        site_data['carpools'].insert(0, carpool_data)

        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(site_data, f, ensure_ascii=False, indent=4)
            
        return jsonify({"success": True, "carpool": carpool_data})
    except Exception as e:
        log_error(f"Error saving carpool: {str(e)}")
        return jsonify({"error": "Failed to save carpool"}), 500

@app.route('/api/carpool/reserve/<string:carpool_id>', methods=['POST'])
def reserve_carpool(carpool_id):
    """Enregistre une réservation sur un covoiturage et déclenche les notifications email."""
    try:
        req_data = request.json
        if not os.path.exists(DATA_FILE):
            return jsonify({"error": "No data file"}), 500
            
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            site_data = json.load(f)
            
        if 'carpools' not in site_data:
            return jsonify({"error": "No carpools available"}), 404
            
        # Recherche par identifiant unique (avec fallback par index pour rétrocompatibilité)
        carpool = None
        for cp in site_data['carpools']:
            if str(cp.get('id')) == str(carpool_id):
                carpool = cp
                break
                
        if carpool is None and carpool_id.isdigit():
            idx = int(carpool_id)
            if 0 <= idx < len(site_data['carpools']):
                carpool = site_data['carpools'][idx]
                
        if carpool is None:
            return jsonify({"error": "Annonce introuvable"}), 404
            
        seats = int(carpool.get('seats', 0))
        if seats <= 0:
            return jsonify({"error": "Ce trajet est complet"}), 400
            
        if 'reservations' not in carpool:
            carpool['reservations'] = []
            
        carpool['reservations'].append({
            "name": req_data.get('name'),
            "contact": req_data.get('contact')
        })
        carpool['seats'] = max(0, seats - 1)
        
        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(site_data, f, ensure_ascii=False, indent=4)
            
        raw_date = carpool.get('raw_date')
            
        # Envoi de l'email au créateur de l'annonce
        creator_contact = carpool.get('contact') or ''
        if '@' in creator_contact:
            send_recap_email(
                creator_contact, 
                carpool.get('route', ''), 
                carpool.get('date', ''), 
                req_data.get('name'), 
                req_data.get('contact'),
                raw_date=raw_date
            )
            
        # Envoi de l'email de confirmation au passager
        passenger_contact = req_data.get('contact') or ''
        if '@' in passenger_contact:
            send_passenger_email(
                passenger_contact,
                carpool.get('route', ''),
                carpool.get('date', ''),
                carpool.get('name', ''),
                carpool.get('contact', ''),
                raw_date=raw_date
            )
            
        return jsonify({"success": True})
    except Exception as e:
        log_error(f"Error reserving carpool: {str(e)}")
        return jsonify({"error": "Failed to reserve carpool"}), 500

@app.route('/api/support', methods=['POST'])
def save_support_message():
    """Enregistre un message de support/FAQ et envoie une notification par email."""
    try:
        req_data = request.json or {}
        name = (req_data.get('name') or '').strip()
        subject = (req_data.get('subject') or '').strip()
        message = (req_data.get('message') or '').strip()
        email = (req_data.get('email') or '').strip()
        public_post = bool(req_data.get('public_post', False))

        if not name or not message:
            return jsonify({"error": "Nom et message obligatoires"}), 400

        if not os.path.exists(DATA_FILE):
            return jsonify({"error": "No data file"}), 500

        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            site_data = json.load(f)

        if 'support_messages' not in site_data:
            site_data['support_messages'] = []

        new_msg = {
            "id": str(uuid.uuid4()),
            "date": datetime.now().strftime("%d/%m/%Y à %Hh%M"),
            "name": name,
            "subject": subject,
            "message": message,
            "public_post": public_post
        }
        if email:
            new_msg["email"] = email

        site_data['support_messages'].insert(0, new_msg)

        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(site_data, f, ensure_ascii=False, indent=4)

        send_support_email(name, subject, message, public_post=public_post, sender_email=email)

        return jsonify({"success": True, "message": new_msg})
    except Exception as e:
        log_error(f"Error saving support message: {str(e)}")
        return jsonify({"error": "Failed to save support message"}), 500

def _normalize_ranking_list(ranking_list):
    """Normalise les positions et les valeurs numériques (pts, j) d'un classement."""
    for index, team in enumerate(ranking_list):
        if not isinstance(team, dict):
            continue
        team['pos'] = index + 1
        for field in ('pts', 'j'):
            try:
                team[field] = int(team.get(field, 0))
            except (ValueError, TypeError):
                team[field] = 0

@app.route('/api/data', methods=['POST'])
def save_data():
    """Met à jour data/site_data.json (route réservée à l'administrateur) et synchronise les classements."""
    if not session.get('admin_logged_in'):
        return jsonify({"error": "Unauthorized"}), 401
    
    try:
        new_data = request.json or {}

        # Correction automatique de l'intégrité du classement
        if 'ranking' in new_data and isinstance(new_data['ranking'], list):
            _normalize_ranking_list(new_data['ranking'])

        if 'rankings' in new_data and isinstance(new_data['rankings'], dict):
            for lst in new_data['rankings'].values():
                if isinstance(lst, list):
                    _normalize_ranking_list(lst)

        existing_data = {}
        if os.path.exists(DATA_FILE):
            with open(DATA_FILE, 'r', encoding='utf-8') as f:
                existing_data = json.load(f)

        existing_data.update(new_data)

        new_rankings = new_data.get('rankings')
        if isinstance(new_rankings, dict) and isinstance(new_rankings.get('seniors'), list):
            existing_data['ranking'] = list(existing_data['rankings']['seniors'])
        elif 'ranking' in new_data and isinstance(new_data['ranking'], list):
            if not isinstance(existing_data.get('rankings'), dict):
                existing_data['rankings'] = {}
            existing_data['rankings']['seniors'] = list(existing_data['ranking'])
        else:
            existing_rankings = existing_data.get('rankings')
            if isinstance(existing_rankings, dict) and isinstance(existing_rankings.get('seniors'), list):
                existing_data['ranking'] = list(existing_rankings['seniors'])
            elif isinstance(existing_data.get('ranking'), list):
                if not isinstance(existing_rankings, dict):
                    existing_data['rankings'] = {}
                existing_data['rankings']['seniors'] = list(existing_data['ranking'])

        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(existing_data, f, ensure_ascii=False, indent=4)
        return jsonify({"success": True})
    except Exception as e:
        log_error(f"Error saving data: {str(e)}")
        return jsonify({"error": "Failed to save data"}), 500

def create_ical(route, date_str, res_name, res_contact, raw_date=None):
    """Génère un événement iCalendar (.ics) pour une réservation de covoiturage."""
    now = datetime.utcnow().strftime("%Y%m%dT%H%M%SZ")
    
    dtstart_str = None
    dtend_str = None
    if raw_date:
        try:
            clean_raw = str(raw_date).strip().replace(' ', 'T')
            if len(clean_raw) == 16:
                dt_start = datetime.strptime(clean_raw, "%Y-%m-%dT%H:%M")
            else:
                dt_start = datetime.fromisoformat(clean_raw)
            dt_end = dt_start + timedelta(hours=2)
            dtstart_str = dt_start.strftime("%Y%m%dT%H%M%S")
            dtend_str = dt_end.strftime("%Y%m%dT%H%M%S")
        except Exception as e:
            log_error(f"Erreur parsing raw_date '{raw_date}': {e}")
            dtstart_str = None

    if not dtstart_str:
        dt_start = datetime.utcnow() + timedelta(days=1)
        dt_end = dt_start + timedelta(hours=2)
        dtstart_str = dt_start.strftime("%Y%m%dT%H%M%SZ")
        dtend_str = dt_end.strftime("%Y%m%dT%H%M%SZ")

    uid = str(uuid.uuid4())
    ical = f"""BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//BEC Rugby//Covoiturage//FR
BEGIN:VEVENT
UID:{uid}
DTSTAMP:{now}
DTSTART:{dtstart_str}
DTEND:{dtend_str}
SUMMARY:Covoiturage: {route}
DESCRIPTION:Réservation de {res_name} ({res_contact}). Date prévue : {date_str}
END:VEVENT
END:VCALENDAR"""
    return ical

def _get_smtp_config(context_label="email"):
    """Lit la configuration SMTP depuis l'environnement et vérifie les identifiants."""
    smtp_server = os.environ.get("SMTP_SERVER", "smtp.gmail.com")
    smtp_port = int(os.environ.get("SMTP_PORT", 587))
    smtp_user = os.environ.get("SMTP_USER", "")
    smtp_pass = os.environ.get("SMTP_PASS", "")

    if not smtp_user or not smtp_pass or smtp_user == "ton_email@gmail.com":
        log_error(f"SMTP non configuré (SMTP_USER ou SMTP_PASS manquant). Envoi d'{context_label} ignoré.")
        return None

    return smtp_server, smtp_port, smtp_user, smtp_pass

def _send_smtp_message(smtp_server, smtp_port, smtp_user, smtp_pass, msg, success_log):
    """Envoie un objet EmailMessage via SMTP STARTTLS et affiche le message de succès."""
    with smtplib.SMTP(smtp_server, smtp_port) as server:
        server.starttls()
        server.login(smtp_user, smtp_pass)
        server.send_message(msg)
        print(success_log)

def send_recap_email(to_email, route, date_str, res_name, res_contact, raw_date=None):
    """Envoie un email récapitulatif avec pièce jointe .ics au conducteur."""
    try:
        config = _get_smtp_config("email")
        if config is None:
            return
        smtp_server, smtp_port, smtp_user, smtp_pass = config

        msg = EmailMessage()
        msg['Subject'] = f"Nouvelle réservation de covoiturage : {route}"
        msg['From'] = smtp_user
        msg['To'] = to_email

        msg.set_content(f"Bonjour,\n\nUne nouvelle personne a réservé pour votre trajet !\n\nTrajet : {route}\nDate : {date_str}\n\nCoordonnées du passager :\nNom : {res_name}\nContact : {res_contact}\n\nMerci,\nLe BEC Rugby")

        ical_data = create_ical(route, date_str, res_name, res_contact, raw_date=raw_date)
        msg.add_attachment(ical_data.encode('utf-8'), maintype='text', subtype='calendar', filename='covoiturage.ics')

        _send_smtp_message(
            smtp_server,
            smtp_port,
            smtp_user,
            smtp_pass,
            msg,
            f"Email envoyé avec succès au créateur de l'annonce ({to_email})"
        )
    except Exception as e:
        log_error(f"Erreur envoi email: {e}")

def send_passenger_email(to_email, route, date_str, driver_name, driver_contact, raw_date=None):
    """Envoie un email de confirmation avec pièce jointe .ics au passager."""
    try:
        config = _get_smtp_config("email passager")
        if config is None:
            return
        smtp_server, smtp_port, smtp_user, smtp_pass = config

        msg = EmailMessage()
        msg['Subject'] = f"Confirmation de votre réservation : {route}"
        msg['From'] = smtp_user
        msg['To'] = to_email

        msg.set_content(f"Bonjour,\n\nVotre réservation de covoiturage a bien été prise en compte !\n\nTrajet : {route}\nDate : {date_str}\n\nN'oubliez pas de contacter le créateur de l'annonce pour l'organisation :\nNom : {driver_name}\nContact : {driver_contact}\n\nMerci,\nLe BEC Rugby")

        ical_data = create_ical(route, date_str, driver_name, driver_contact, raw_date=raw_date)
        msg.add_attachment(ical_data.encode('utf-8'), maintype='text', subtype='calendar', filename='covoiturage.ics')

        _send_smtp_message(
            smtp_server,
            smtp_port,
            smtp_user,
            smtp_pass,
            msg,
            f"Email envoyé avec succès au passager ({to_email})"
        )
    except Exception as e:
        log_error(f"Erreur envoi email passager: {e}")

def send_support_email(name, subject, message, public_post=False, sender_email=""):
    """Envoie une notification email au club lorsqu'un message de support est soumis."""
    try:
        config = _get_smtp_config("email support")
        if config is None:
            return
        smtp_server, smtp_port, smtp_user, smtp_pass = config

        to_email = os.environ.get("SUPPORT_EMAIL", "becrugby33@gmail.com")

        msg = EmailMessage()
        msg['Subject'] = f"[BEC Rugby - Support] {subject or 'Nouveau message'} - {name}"
        msg['From'] = smtp_user
        msg['To'] = to_email
        if sender_email and '@' in sender_email:
            msg['Reply-To'] = sender_email

        email_display = sender_email if sender_email else "Non renseigné"
        faq_choice = "Oui" if public_post else "Non"
        msg.set_content(
            f"Bonjour,\n\n"
            f"Un nouveau message de support a été envoyé depuis le site BEC Rugby.\n\n"
            f"Nom : {name}\n"
            f"Email : {email_display}\n"
            f"Sujet : {subject or 'Non précisé'}\n"
            f"Publication FAQ souhaitée : {faq_choice}\n\n"
            f"Message :\n{message}\n"
        )

        _send_smtp_message(
            smtp_server,
            smtp_port,
            smtp_user,
            smtp_pass,
            msg,
            f"Email de support envoyé avec succès ({to_email})"
        )
    except Exception as e:
        log_error(f"Erreur envoi email support: {e}")

@app.route('/api/upload', methods=['POST'])
def upload_file():
    """Téléverse un fichier média dans uploads/ (route réservée à l'administrateur)."""
    try:
        if not session.get('admin_logged_in'):
            return jsonify({"error": "Unauthorized"}), 401
        
        if 'file' not in request.files:
            return jsonify({"error": "No file part"}), 400
            
        file = request.files['file']
        if file.filename == '':
            return jsonify({"error": "No selected file"}), 400
            
        if file:
            filename = file.filename
            filepath = os.path.join(UPLOAD_FOLDER, filename)
            file.save(filepath)
            return jsonify({"success": True, "url": f"{UPLOAD_FOLDER}/{filename}"})
    except Exception as e:
        log_error(f"Error uploading file: {str(e)}")
        return jsonify({"error": "Failed to upload file"}), 500

def _unfold_ics_lines(ics_text):
    """Déplie les lignes RFC 5545 et découpe le texte iCalendar en lignes."""
    unfolded = re.sub(r'\r?\n[ \t]', '', ics_text)
    return unfolded.splitlines()

def _unescape_ics_text(value):
    """Déséchappe les séquences RFC 5545 (\\\\, \\,, \\;, \\n, \\N) en une passe."""
    if not value:
        return ""
    replacements = {
        "\\\\": "\\",
        "\\,": ",",
        "\\;": ";",
        "\\n": "\n",
        "\\N": "\n",
    }
    return re.sub(r'\\(\\|,|;|n|N)', lambda m: replacements[m.group(0)], value)

def _parse_ics_dtstart(raw_value):
    """Parse une date DTSTART iCalendar et retourne (start_iso, date_fr)."""
    days_fr = ("Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim.")
    months_fr = ("", "Janv.", "Fév.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc.")

    val = raw_value.split(':', 1)[-1].strip() if ':' in raw_value else raw_value.strip()
    try:
        if re.fullmatch(r'\d{8}T\d{6}Z', val):
            dt = datetime.strptime(val, "%Y%m%dT%H%M%SZ")
            start_iso = dt.strftime("%Y-%m-%dT%H:%M:%SZ")
            formatted = f"{days_fr[dt.weekday()]} {dt.day:02d} {months_fr[dt.month]} - {dt.hour:02d}h{dt.minute:02d}"
            return start_iso, formatted
        if re.fullmatch(r'\d{8}T\d{6}', val):
            dt = datetime.strptime(val, "%Y%m%dT%H%M%S")
            start_iso = dt.strftime("%Y-%m-%dT%H:%M:%S")
            formatted = f"{days_fr[dt.weekday()]} {dt.day:02d} {months_fr[dt.month]} - {dt.hour:02d}h{dt.minute:02d}"
            return start_iso, formatted
        if re.fullmatch(r'\d{8}', val):
            dt = datetime.strptime(val, "%Y%m%d")
            start_iso = dt.strftime("%Y-%m-%d")
            formatted = f"{days_fr[dt.weekday()]} {dt.day:02d} {months_fr[dt.month]}"
            return start_iso, formatted
        log_error(f"Format DTSTART ICS inconnu: {val}")
        return "", val
    except ValueError as e:
        log_error(f"Erreur parsing DTSTART ICS ({val}): {e}")
        return "", val

def _parse_summary_metadata(summary):
    """Extrait (category, team_home, team_away, score_home, score_away) depuis SUMMARY."""
    cleaned = (summary or "").strip()
    if not cleaned:
        return "", "", "", None, None

    cat_match = re.match(r'^\s*\[([^\]]+)\]\s*(.*)$', cleaned)
    if cat_match:
        category = cat_match.group(1).strip()
        rest = cat_match.group(2).strip()
    else:
        category = ""
        rest = cleaned

    score_match = re.search(r'\((\d+)\s*[-–]\s*(\d+)\)\s*$', rest)
    if score_match:
        score_home = int(score_match.group(1))
        score_away = int(score_match.group(2))
        rest = rest[:score_match.start()].strip()
    else:
        score_home = None
        score_away = None

    if not rest:
        return category, "", "", score_home, score_away

    parts = re.split(r'\s+(?:-|/|vs)\s+', rest, maxsplit=1, flags=re.IGNORECASE)
    if len(parts) == 2 and parts[0].strip() and parts[1].strip():
        team_home, team_away = parts[0].strip(), parts[1].strip()
    else:
        team_home, team_away = rest, ""

    return category, team_home, team_away, score_home, score_away

def _extract_teams_from_summary(summary):
    """Extrait (équipe domicile, équipe extérieure) depuis le résumé d'un match."""
    _, team_home, team_away, _, _ = _parse_summary_metadata(summary)
    return team_home, team_away

def _map_category_to_section(category):
    """Mappe une catégorie normalisée (sans accents, minuscules) vers un ID de section."""
    raw = (category or "").strip()
    if not raw:
        return None
    normalized = unicodedata.normalize("NFKD", raw)
    no_accents = "".join(ch for ch in normalized if not unicodedata.combining(ch))
    norm = re.sub(r'\s+', ' ', no_accents.lower()).strip()
    if not norm:
        return None

    if "equipe 1" in norm or "senior" in norm:
        return "seniors"
    if "reserve" in norm:
        return "reserves"
    if "u19" in norm or "m19" in norm or "junior" in norm:
        return "m19"
    if "u16" in norm or "m16" in norm or "cadet" in norm:
        return "m16"
    if "edr" in norm or "ecole" in norm:
        return "ecole-de-rugby"
    return None

def parse_ics_events(ics_text):
    """Parse les événements VEVENT d'un contenu .ics et retourne la liste structurée."""
    lines = _unfold_ics_lines(ics_text)
    component_stack = []
    current_event = None
    events = []

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue
        upper = stripped.upper()

        if upper.startswith("BEGIN:"):
            comp = upper.split(":", 1)[1].strip()
            component_stack.append(comp)
            if comp == "VEVENT" and current_event is None:
                current_event = {}
            continue

        if upper.startswith("END:"):
            comp = upper.split(":", 1)[1].strip()
            if comp == "VEVENT" and component_stack and component_stack[-1] == "VEVENT" and current_event is not None:
                raw_dtstart = current_event.get("DTSTART", "")
                start_iso, formatted_date = _parse_ics_dtstart(raw_dtstart) if raw_dtstart else ("", "")
                raw_summary = current_event.get("SUMMARY", "")
                category, team_home, team_away, score_home, score_away = _parse_summary_metadata(raw_summary)
                events.append({
                    "uid": current_event.get("UID", ""),
                    "category": category,
                    "raw_summary": raw_summary,
                    "team_home": team_home,
                    "team_away": team_away,
                    "date": formatted_date,
                    "start_iso": start_iso,
                    "location": current_event.get("LOCATION", ""),
                    "description": current_event.get("DESCRIPTION", ""),
                    "score_home": score_home,
                    "score_away": score_away,
                    "summary": "",
                    "logo_home": "",
                    "logo_away": "",
                    "program_link": "",
                })
                current_event = None
            if component_stack and component_stack[-1] == comp:
                component_stack.pop()
            elif comp in component_stack:
                while component_stack:
                    popped = component_stack.pop()
                    if popped == comp:
                        break
            continue

        if component_stack and component_stack[-1] == "VEVENT" and current_event is not None:
            if ":" not in line:
                continue
            prop_part, prop_val = line.split(":", 1)
            prop_name = prop_part.split(";", 1)[0].strip().upper()
            if prop_name == "DTSTART":
                current_event["DTSTART"] = prop_val.strip()
            elif prop_name in ("SUMMARY", "LOCATION", "DESCRIPTION", "UID"):
                current_event[prop_name] = _unescape_ics_text(prop_val.strip())

    return events

def _merge_match_fields(match_obj, existing):
    """Préserve les champs enrichis manuellement d'un match existant vers match_obj."""
    for score_field in ("score_home", "score_away"):
        if existing.get(score_field) is not None:
            match_obj[score_field] = existing[score_field]

    for text_field in ("summary", "logo_home", "logo_away", "program_link"):
        if existing.get(text_field) not in (None, ""):
            match_obj[text_field] = existing[text_field]

    if existing.get("custom_edited") is True:
        match_obj["team_home"] = existing.get("team_home", match_obj.get("team_home", ""))
        match_obj["team_away"] = existing.get("team_away", match_obj.get("team_away", ""))
        match_obj["custom_edited"] = True

def merge_calendar_matches(existing_matches, parsed_matches):
    """Fusionne les matchs importés avec les matchs existants et trie par start_iso."""
    existing_list = existing_matches or []
    by_uid = {}
    by_key = {}
    for idx, match in enumerate(existing_list):
        uid = (match.get("uid") or "").strip()
        if uid and uid not in by_uid:
            by_uid[uid] = idx
        fallback_key = (match.get("start_iso") or "", match.get("raw_summary") or "")
        if fallback_key not in by_key:
            by_key[fallback_key] = idx

    matched_indices = set()
    seen_new_uids = set()
    seen_new_keys = set()
    merged = []

    for parsed in parsed_matches:
        match_obj = dict(parsed)
        uid = (match_obj.get("uid") or "").strip()
        fallback_key = (match_obj.get("start_iso") or "", match_obj.get("raw_summary") or "")

        existing_idx = None
        if uid and uid in by_uid:
            existing_idx = by_uid[uid]
        elif fallback_key in by_key:
            existing_idx = by_key[fallback_key]

        if existing_idx is not None:
            if existing_idx in matched_indices:
                continue
            matched_indices.add(existing_idx)
            _merge_match_fields(match_obj, existing_list[existing_idx])
        else:
            if uid:
                if uid in seen_new_uids:
                    continue
                seen_new_uids.add(uid)
            elif fallback_key in seen_new_keys:
                continue
            seen_new_keys.add(fallback_key)

        merged.append(match_obj)

    for idx, existing in enumerate(existing_list):
        if idx not in matched_indices:
            merged.append(existing)

    merged.sort(key=lambda m: m.get("start_iso") or "")
    return merged

def merge_calendar_matches_auto(match_calendars, parsed_matches):
    """Ventile et fusionne les matchs importés dans toutes les sections selon leur catégorie."""
    if not isinstance(match_calendars, dict):
        match_calendars = {}

    by_uid = {}
    by_key = {}
    for sec, matches in match_calendars.items():
        if not isinstance(matches, list):
            continue
        for idx, match in enumerate(matches):
            uid = (match.get("uid") or "").strip()
            if uid:
                by_uid.setdefault(uid, []).append((sec, idx))
            fallback_key = (match.get("start_iso") or "", match.get("raw_summary") or "")
            by_key.setdefault(fallback_key, []).append((sec, idx))

    consumed = set()
    seen_uids = set()
    seen_no_uid_keys = set()
    merged_by_section = {sec: [] for sec in match_calendars.keys() if isinstance(match_calendars.get(sec), list)}

    def _pick_candidate(candidates, preferred_sec):
        unconsumed = [c for c in candidates if c not in consumed]
        if not unconsumed:
            return None
        for sec, idx in unconsumed:
            if sec == preferred_sec:
                return (sec, idx)
        return unconsumed[0]

    for parsed in parsed_matches:
        match_obj = dict(parsed)
        uid = (match_obj.get("uid") or "").strip()
        fallback_key = (match_obj.get("start_iso") or "", match_obj.get("raw_summary") or "")

        if uid:
            if uid in seen_uids:
                continue
            seen_uids.add(uid)
        else:
            if fallback_key in seen_no_uid_keys:
                continue
            seen_no_uid_keys.add(fallback_key)

        target_section = _map_category_to_section(match_obj.get("category", "")) or "seniors"

        chosen = None
        if uid and uid in by_uid:
            chosen = _pick_candidate(by_uid[uid], target_section)
        if chosen is None and fallback_key in by_key:
            chosen = _pick_candidate(by_key[fallback_key], target_section)

        if chosen is not None:
            src_sec, src_idx = chosen
            consumed.add((src_sec, src_idx))
            _merge_match_fields(match_obj, match_calendars[src_sec][src_idx])

        merged_by_section.setdefault(target_section, []).append(match_obj)

    for sec, matches in match_calendars.items():
        if not isinstance(matches, list):
            continue
        for idx, existing in enumerate(matches):
            if (sec, idx) not in consumed:
                merged_by_section.setdefault(sec, []).append(existing)

    for sec in merged_by_section:
        merged_by_section[sec].sort(key=lambda m: m.get("start_iso") or "")

    match_calendars.clear()
    match_calendars.update(merged_by_section)
    return match_calendars

@app.route('/api/calendar/import_ics', methods=['POST'])
def import_calendar_ics():
    """Importe un fichier .ics et fusionne les matchs dans data/site_data.json."""
    if not session.get('admin_logged_in'):
        return jsonify({"error": "Unauthorized"}), 401

    try:
        if 'file' not in request.files:
            return jsonify({"error": "No file part"}), 400

        file = request.files['file']
        filename = (file.filename or '').strip()
        if not filename:
            return jsonify({"error": "No selected file"}), 400
        if not filename.lower().endswith('.ics'):
            return jsonify({"error": "Invalid file extension (.ics required)"}), 400

        section_id = (request.form.get('section_id') or 'auto').strip() or 'auto'

        raw_bytes = file.read()
        try:
            ics_text = raw_bytes.decode('utf-8-sig')
        except UnicodeDecodeError:
            ics_text = raw_bytes.decode('latin-1')

        if not ics_text.strip():
            return jsonify({"error": "Empty ICS file"}), 400

        parsed_matches = parse_ics_events(ics_text)

        if not os.path.exists(DATA_FILE):
            return jsonify({"error": "No data file"}), 500

        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            site_data = json.load(f)

        site_data.setdefault("match_calendars", {})

        if section_id == 'auto':
            merge_calendar_matches_auto(site_data["match_calendars"], parsed_matches)
            with open(DATA_FILE, 'w', encoding='utf-8') as f:
                json.dump(site_data, f, ensure_ascii=False, indent=4)

            counts = {sec: len(lst) for sec, lst in site_data["match_calendars"].items() if isinstance(lst, list)}
            return jsonify({
                "success": True,
                "section_id": "auto",
                "counts": counts,
                "match_calendars": site_data["match_calendars"]
            })

        existing_matches = site_data["match_calendars"].get(section_id, [])
        merged = merge_calendar_matches(existing_matches, parsed_matches)
        site_data["match_calendars"][section_id] = merged

        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(site_data, f, ensure_ascii=False, indent=4)

        counts = {sec: len(lst) for sec, lst in site_data["match_calendars"].items() if isinstance(lst, list)}
        return jsonify({
            "success": True,
            "section_id": section_id,
            "count": len(merged),
            "matches": merged,
            "counts": counts,
            "match_calendars": site_data["match_calendars"]
        })
    except Exception as e:
        log_error(f"Error importing ICS calendar: {str(e)}")
        return jsonify({"error": "Failed to import ICS calendar"}), 500

if __name__ == '__main__':
    try:
        port = int(os.environ.get('PORT', 8000))
        is_render = bool(os.environ.get('RENDER'))
        debug_mode = not is_render and os.environ.get('FLASK_DEBUG', 'true').lower() == 'true'
        print(f"Démarrage du serveur Flask sur http://localhost:{port} (debug={debug_mode})...")
        app.run(host='0.0.0.0', port=port, debug=debug_mode, use_reloader=False)
    except Exception as e:
        log_error(f"Server crash: {str(e)}")

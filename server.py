import sys
import json
import os
import smtplib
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

app = Flask(__name__, static_folder='.', static_url_path='')
app.secret_key = os.environ.get('FLASK_SECRET_KEY', 'dev_fallback_secret_key')

ADMIN_FILE = 'admins.json'
DATA_FILE = 'site_data.json'
UPLOAD_FOLDER = 'uploads'

if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

def log_error(msg):
    sys.stderr.write(f"[ERROR] {msg}\n")
    sys.stderr.flush()

@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/api/login', methods=['POST'])
def login():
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
    try:
        session.pop('admin_logged_in', None)
        return jsonify({"success": True})
    except Exception as e:
        log_error(f"Logout error: {str(e)}")
        return jsonify({"error": "Internal error"}), 500

@app.route('/api/check_auth', methods=['GET'])
def check_auth():
    try:
        return jsonify({"is_admin": session.get('admin_logged_in', False)})
    except Exception as e:
        log_error(f"Check auth error: {str(e)}")
        return jsonify({"error": "Internal error"}), 500

@app.route('/api/data', methods=['GET'])
def get_data():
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
        creator_contact = carpool.get('contact', '')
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
        passenger_contact = req_data.get('contact', '')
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
    try:
        req_data = request.json or {}
        name = req_data.get('name', '').strip()
        subject = req_data.get('subject', '').strip()
        message = req_data.get('message', '').strip()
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

        site_data['support_messages'].insert(0, new_msg)

        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(site_data, f, ensure_ascii=False, indent=4)

        return jsonify({"success": True, "message": new_msg})
    except Exception as e:
        log_error(f"Error saving support message: {str(e)}")
        return jsonify({"error": "Failed to save support message"}), 500

@app.route('/api/data', methods=['POST'])
def save_data():
    if not session.get('admin_logged_in'):
        return jsonify({"error": "Unauthorized"}), 401
    
    try:
        new_data = request.json or {}

        # Correction automatique de l'intégrité du classement
        if 'ranking' in new_data and isinstance(new_data['ranking'], list):
            for index, team in enumerate(new_data['ranking']):
                team['pos'] = index + 1
                try:
                    team['pts'] = int(team.get('pts', 0))
                except (ValueError, TypeError):
                    team['pts'] = 0
                try:
                    team['j'] = int(team.get('j', 0))
                except (ValueError, TypeError):
                    team['j'] = 0

        existing_data = {}
        if os.path.exists(DATA_FILE):
            with open(DATA_FILE, 'r', encoding='utf-8') as f:
                existing_data = json.load(f)

        existing_data.update(new_data)

        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(existing_data, f, ensure_ascii=False, indent=4)
        return jsonify({"success": True})
    except Exception as e:
        log_error(f"Error saving data: {str(e)}")
        return jsonify({"error": "Failed to save data"}), 500

def create_ical(route, date_str, res_name, res_contact, raw_date=None):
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

def send_recap_email(to_email, route, date_str, res_name, res_contact, raw_date=None):
    SMTP_SERVER = os.environ.get("SMTP_SERVER", "smtp.gmail.com")
    SMTP_PORT = int(os.environ.get("SMTP_PORT", 587))
    SMTP_USER = os.environ.get("SMTP_USER", "")
    SMTP_PASS = os.environ.get("SMTP_PASS", "")

    if not SMTP_USER or not SMTP_PASS or SMTP_USER == "ton_email@gmail.com":
        log_error("SMTP non configuré (SMTP_USER ou SMTP_PASS manquant). Envoi d'email ignoré.")
        return

    msg = EmailMessage()
    msg['Subject'] = f"Nouvelle réservation de covoiturage : {route}"
    msg['From'] = SMTP_USER
    msg['To'] = to_email

    msg.set_content(f"Bonjour,\n\nUne nouvelle personne a réservé pour votre trajet !\n\nTrajet : {route}\nDate : {date_str}\n\nCoordonnées du passager :\nNom : {res_name}\nContact : {res_contact}\n\nMerci,\nLe BEC Rugby")

    ical_data = create_ical(route, date_str, res_name, res_contact, raw_date=raw_date)
    msg.add_attachment(ical_data.encode('utf-8'), maintype='text', subtype='calendar', filename='covoiturage.ics')

    try:
        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASS)
            server.send_message(msg)
            print(f"Email envoyé avec succès au créateur de l'annonce ({to_email})")
    except Exception as e:
        log_error(f"Erreur envoi email: {e}")

def send_passenger_email(to_email, route, date_str, driver_name, driver_contact, raw_date=None):
    SMTP_SERVER = os.environ.get("SMTP_SERVER", "smtp.gmail.com")
    SMTP_PORT = int(os.environ.get("SMTP_PORT", 587))
    SMTP_USER = os.environ.get("SMTP_USER", "")
    SMTP_PASS = os.environ.get("SMTP_PASS", "")

    if not SMTP_USER or not SMTP_PASS or SMTP_USER == "ton_email@gmail.com":
        log_error("SMTP non configuré (SMTP_USER ou SMTP_PASS manquant). Envoi d'email passager ignoré.")
        return

    msg = EmailMessage()
    msg['Subject'] = f"Confirmation de votre réservation : {route}"
    msg['From'] = SMTP_USER
    msg['To'] = to_email

    msg.set_content(f"Bonjour,\n\nVotre réservation de covoiturage a bien été prise en compte !\n\nTrajet : {route}\nDate : {date_str}\n\nN'oubliez pas de contacter le créateur de l'annonce pour l'organisation :\nNom : {driver_name}\nContact : {driver_contact}\n\nMerci,\nLe BEC Rugby")

    ical_data = create_ical(route, date_str, driver_name, driver_contact, raw_date=raw_date)
    msg.add_attachment(ical_data.encode('utf-8'), maintype='text', subtype='calendar', filename='covoiturage.ics')

    try:
        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASS)
            server.send_message(msg)
            print(f"Email envoyé avec succès au passager ({to_email})")
    except Exception as e:
        log_error(f"Erreur envoi email passager: {e}")

@app.route('/api/upload', methods=['POST'])
def upload_file():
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

if __name__ == '__main__':
    try:
        print("Démarrage du serveur Flask sur http://localhost:8000...")
        app.run(host='0.0.0.0', port=8000, debug=True, use_reloader=False)
    except Exception as e:
        log_error(f"Server crash: {str(e)}")

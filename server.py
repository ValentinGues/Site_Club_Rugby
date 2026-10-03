import sys
import json
import os
import smtplib
import uuid
from datetime import datetime, timedelta
from email.message import EmailMessage
from flask import Flask, request, jsonify, session, send_from_directory
from werkzeug.security import check_password_hash

app = Flask(__name__, static_folder='.', static_url_path='')
app.secret_key = 'super_secret_bec_rugby_key' # In prod, read from env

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

        with open(ADMIN_FILE, 'r') as f:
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
    session.pop('admin_logged_in', None)
    return jsonify({"success": True})

@app.route('/api/check_auth', methods=['GET'])
def check_auth():
    return jsonify({"is_admin": session.get('admin_logged_in', False)})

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
            
        site_data['carpools'].insert(0, carpool_data)

        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(site_data, f, ensure_ascii=False, indent=4)
            
        return jsonify({"success": True})
    except Exception as e:
        log_error(f"Error saving carpool: {str(e)}")
        return jsonify({"error": "Failed to save carpool"}), 500

@app.route('/api/carpool/reserve/<int:idx>', methods=['POST'])
def reserve_carpool(idx):
    try:
        req_data = request.json
        if not os.path.exists(DATA_FILE):
            return jsonify({"error": "No data file"}), 500
            
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            site_data = json.load(f)
            
        if 'carpools' not in site_data or idx < 0 or idx >= len(site_data['carpools']):
            return jsonify({"error": "Invalid carpool index"}), 400
            
        carpool = site_data['carpools'][idx]
        seats = int(carpool.get('seats', 0))
        
        if seats <= 0:
            return jsonify({"error": "Complet"}), 400
            
        if 'reservations' not in carpool:
            carpool['reservations'] = []
            
        carpool['reservations'].append({
            "name": req_data.get('name'),
            "contact": req_data.get('contact')
        })
        carpool['seats'] = seats - 1
        
        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(site_data, f, ensure_ascii=False, indent=4)
            
        # Envoi de l'email au créateur de l'annonce
        creator_contact = carpool.get('contact', '')
        if '@' in creator_contact:
            send_recap_email(
                creator_contact, 
                carpool.get('route', ''), 
                carpool.get('date', ''), 
                req_data.get('name'), 
                req_data.get('contact')
            )
            
        # Envoi de l'email de confirmation à la personne qui réserve (le passager)
        passenger_contact = req_data.get('contact', '')
        if '@' in passenger_contact:
            send_passenger_email(
                passenger_contact,
                carpool.get('route', ''),
                carpool.get('date', ''),
                carpool.get('name', ''),
                carpool.get('contact', '')
            )
            
        return jsonify({"success": True})
    except Exception as e:
        log_error(f"Error reserving carpool: {str(e)}")
        return jsonify({"error": "Failed to reserve carpool"}), 500

@app.route('/api/data', methods=['POST'])
def save_data():
    if not session.get('admin_logged_in'):
        return jsonify({"error": "Unauthorized"}), 401
    
    try:
        new_data = request.json
        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(new_data, f, ensure_ascii=False, indent=4)
        return jsonify({"success": True})
    except Exception as e:
        log_error(f"Error saving data: {str(e)}")
        return jsonify({"error": "Failed to save data"}), 500

def create_ical(route, date_str, res_name, res_contact):
    now = datetime.utcnow().strftime("%Y%m%dT%H%M%SZ")
    tomorrow = (datetime.utcnow() + timedelta(days=1)).strftime("%Y%m%dT120000Z") # Faute de date structurée, on met +1 jour
    uid = str(uuid.uuid4())
    ical = f"""BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//BEC Rugby//Covoiturage//FR
BEGIN:VEVENT
UID:{uid}
DTSTAMP:{now}
DTSTART:{tomorrow}
SUMMARY:Covoiturage: {route}
DESCRIPTION:Réservation de {res_name} ({res_contact}). Date prévue : {date_str}
END:VEVENT
END:VCALENDAR"""
    return ical

def send_recap_email(to_email, route, date_str, res_name, res_contact):
    # /!\ A CONFIGURER /!\
    SMTP_SERVER = "smtp.gmail.com"
    SMTP_PORT = 587
    SMTP_USER = "anakin9747@gmail.com" # <-- Remplacer par ta vraie adresse
    SMTP_PASS = "mugzmylcpftafhtv"    # <-- Remplacer par ton vrai mot de passe d'application

    if SMTP_USER == "ton_email@gmail.com":
        log_error("Email non configuré. Envoi ignoré.")
        return

    msg = EmailMessage()
    msg['Subject'] = f"Nouvelle réservation de covoiturage : {route}"
    msg['From'] = SMTP_USER
    msg['To'] = to_email

    msg.set_content(f"Bonjour,\n\nUne nouvelle personne a réservé pour votre trajet !\n\nTrajet : {route}\nDate : {date_str}\n\nCoordonnées du passager :\nNom : {res_name}\nContact : {res_contact}\n\nMerci,\nLe BEC Rugby")

    ical_data = create_ical(route, date_str, res_name, res_contact)
    msg.add_attachment(ical_data.encode('utf-8'), maintype='text', subtype='calendar', filename='covoiturage.ics')

    try:
        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASS)
            server.send_message(msg)
            print(f"Email envoyé avec succès au créateur de l'annonce ({to_email})")
    except Exception as e:
        log_error(f"Erreur envoi email: {e}")

def send_passenger_email(to_email, route, date_str, driver_name, driver_contact):
    SMTP_SERVER = "smtp.gmail.com"
    SMTP_PORT = 587
    SMTP_USER = "anakin9747@gmail.com" 
    SMTP_PASS = "mugzmylcpftafhtv"    

    if SMTP_USER == "ton_email@gmail.com":
        return

    msg = EmailMessage()
    msg['Subject'] = f"Confirmation de votre réservation : {route}"
    msg['From'] = SMTP_USER
    msg['To'] = to_email

    msg.set_content(f"Bonjour,\n\nVotre réservation de covoiturage a bien été prise en compte !\n\nTrajet : {route}\nDate : {date_str}\n\nN'oubliez pas de contacter le créateur de l'annonce pour l'organisation :\nNom : {driver_name}\nContact : {driver_contact}\n\nMerci,\nLe BEC Rugby")

    # On peut aussi ajouter le .ical pour le passager
    ical_data = create_ical(route, date_str, driver_name, driver_contact)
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

if __name__ == '__main__':
    try:
        print("Démarrage du serveur Flask sur http://localhost:8000...")
        app.run(host='0.0.0.0', port=8000, debug=True, use_reloader=False)
    except Exception as e:
        log_error(f"Server crash: {str(e)}")

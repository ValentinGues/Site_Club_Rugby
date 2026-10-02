from werkzeug.security import generate_password_hash
import json

admins = [
    {
        "email": "admin@bec.fr",
        "password_hash": generate_password_hash("RugbyBEC2026!")
    }
]

with open('admins.json', 'w', encoding='utf-8') as f:
    json.dump(admins, f, indent=4)

print("Le fichier admins.json a été généré avec succès avec un mot de passe sécurisé.")

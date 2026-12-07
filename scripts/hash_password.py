"""Script utilitaire de génération du fichier data/admins.json avec mot de passe haché."""

import json
import os
import sys
from werkzeug.security import generate_password_hash

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    """Génère data/admins.json avec le compte administrateur par défaut."""
    target_path = os.path.join(BASE_DIR, 'data', 'admins.json')
    try:
        # S'assurer que le dossier data/ existe avant l'écriture
        os.makedirs(os.path.dirname(target_path), exist_ok=True)

        admins = [
            {
                "email": "admin@bec.fr",
                "password_hash": generate_password_hash("RugbyBEC2026!")
            }
        ]

        with open(target_path, 'w', encoding='utf-8') as f:
            json.dump(admins, f, indent=4)

        print(f"Le fichier {target_path} a été généré avec succès avec un mot de passe sécurisé.")
    except Exception as e:
        sys.stderr.write(f"[ERROR] Impossible de générer {target_path}: {e}\n")
        sys.stderr.flush()
        sys.exit(1)


if __name__ == '__main__':
    main()

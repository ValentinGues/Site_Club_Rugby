"""Script utilitaire de téléchargement des logos des clubs adverses vers Logo/."""

import os
import re
import ssl
import sys
import urllib.parse
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def scrape_logos():
    """Télécharge les logos manquants des clubs configurés dans le dossier Logo/."""
    # Désactive la vérification SSL pour certains hébergeurs d'images tiers
    ssl._create_default_https_context = ssl._create_unverified_context

    clubs = [
        "Rugby Club Libournais",
        "US Bouscataise Rugby",
        "Royan Saujon Rugby",
        "Bordeaux EC",
        "RC Cestadais",
        "Rugby Club de la Pimpine",
        "RAC Angerien",
        "Sporting Club Rhetais",
        "RC Nieuil l'Espoir",
        "Pays Médoc Rugby"
    ]

    logo_dir = os.path.join(BASE_DIR, 'Logo')
    try:
        os.makedirs(logo_dir, exist_ok=True)
    except Exception as e:
        sys.stderr.write(f"[ERROR] Impossible de créer le dossier {logo_dir}: {e}\n")
        sys.stderr.flush()
        return

    headers = {
        'User-Agent': (
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
            'AppleWebKit/537.36 (KHTML, like Gecko) '
            'Chrome/91.0.4472.124 Safari/537.36'
        )
    }

    for club in clubs:
        filename = "".join([c for c in club if c.isalpha() or c.isnumeric()]).lower() + ".png"
        filepath = os.path.join(logo_dir, filename)

        if os.path.exists(filepath):
            print(f"Skipping {club}, already exists.")
            continue

        query = urllib.parse.quote_plus(club + " rugby logo")
        url = f"https://www.bing.com/images/search?q={query}&form=HDRSC2"

        try:
            req = urllib.request.Request(url, headers=headers)
            html = urllib.request.urlopen(req, timeout=10).read().decode('utf-8')

            # Extrait l'URL directe de la première image trouvée dans la page de résultats
            m = re.search(r'murl&quot;:&quot;(http[^&]+)&quot;', html)
            if m:
                img_url = m.group(1)
                print(f"Downloading {club} from {img_url}")

                img_req = urllib.request.Request(img_url, headers=headers)
                img_data = urllib.request.urlopen(img_req, timeout=10).read()
                with open(filepath, 'wb') as f:
                    f.write(img_data)
            else:
                print(f"No image found for {club}")

        except Exception as e:
            sys.stderr.write(f"[ERROR] Error downloading {club}: {e}\n")
            sys.stderr.flush()


if __name__ == '__main__':
    scrape_logos()

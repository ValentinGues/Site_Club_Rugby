import urllib.request
import urllib.parse
import re
import os
import ssl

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

logo_dir = r"c:\Users\guesv\Desktop\IUT\PROJET PERSO\Site_Club_Rugby\Logo"
os.makedirs(logo_dir, exist_ok=True)

headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'}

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
        print(f"Error downloading {club}: {e}")

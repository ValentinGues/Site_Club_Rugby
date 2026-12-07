/**
 * @fileoverview Logique JavaScript dédiée à la page Vie du Club (actualités, albums photos et covoiturage).
 */

document.addEventListener('DOMContentLoaded', () => {
    const newsSection = document.getElementById('news-section');
    const newsCont = document.getElementById('public-news-container');
    const photosCont = document.getElementById('public-photos-container');
    const carpoolCont = document.getElementById('public-carpool-container');

    /**
     * Charge les données du club depuis `/api/data` avec repli vers `site_data.json`.
     * @returns {Promise<object>}
     */
    async function fetchClubData() {
        try {
            const res = await fetch('/api/data');
            if (!res.ok) throw new Error('Erreur réseau API');
            return await res.json();
        } catch (err) {
            try {
                const fallbackRes = await fetch('site_data.json');
                return await fallbackRes.json();
            } catch (fallbackErr) {
                console.error('Erreur chargement données:', fallbackErr);
                return {};
            }
        }
    }

    /**
     * Affiche la liste des actualités publiées ou masque la section si vide.
     * @param {object} data
     * @returns {void}
     */
    function renderNews(data) {
        if (!newsSection || !newsCont) return;

        if (data.news && data.news.length > 0) {
            newsSection.classList.remove('hidden');
            newsCont.innerHTML = '';
            data.news.forEach(n => {
                const imgHtml = n.image
                    ? `<img src="${n.image}" alt="${n.title || 'Actualité'}" class="news-card-image">`
                    : '';
                const contentHtml = (n.content || '').replace(/\n/g, '<br>');
                newsCont.innerHTML += `
                    <div class="content-box news-card">
                        <h3 class="news-card-title">${n.title || ''}</h3>
                        <small class="news-card-date">${n.date || ''}</small>
                        ${imgHtml}
                        <p class="news-card-text">${contentHtml}</p>
                    </div>
                `;
            });
        } else {
            newsSection.classList.add('hidden');
        }
    }

    /**
     * Affiche les liens vers les albums photos du club.
     * @param {object} data
     * @returns {void}
     */
    function renderPhotos(data) {
        if (!photosCont) return;

        if (data.photos && data.photos.length > 0) {
            photosCont.innerHTML = '';
            data.photos.forEach(p => {
                photosCont.innerHTML += `
                    <a href="${p.link}" target="_blank" rel="noopener noreferrer" class="photo-placeholder photo-album-link">
                        <span>${p.title} <br><small class="photo-album-sub">(Voir l'album)</small></span>
                    </a>
                `;
            });
        } else {
            photosCont.innerHTML = '<div class="carpool-empty-state">Aucun album photo publié pour le moment.</div>';
        }
    }

    /**
     * Affiche les annonces de covoiturage et le bouton de réservation ou proposition.
     * @param {object} data
     * @returns {void}
     */
    function renderCarpools(data) {
        if (!carpoolCont) return;

        if (data.carpools && data.carpools.length > 0) {
            carpoolCont.innerHTML = '';
            data.carpools.forEach((cp, idx) => {
                const isOffer = cp.type === 'offer';
                const className = isOffer ? 'carpool-offer' : 'carpool-request';
                const userLabel = isOffer ? 'Proposé par' : 'Recherche par';
                const seatsAvailable = parseInt(cp.seats, 10);

                let actionBtn = '';
                if (seatsAvailable > 0) {
                    const targetId = cp.id !== undefined ? cp.id : idx;
                    const targetUrl = `reserver-covoiturage.html?id=${encodeURIComponent(targetId)}`;
                    actionBtn = isOffer
                        ? `<a href="${targetUrl}" class="btn-sm btn-primary">Réserver</a>`
                        : `<a href="${targetUrl}" class="btn-sm btn-outline">Proposer</a>`;
                } else {
                    actionBtn = `<button class="btn-sm btn-carpool-full" disabled>Complet</button>`;
                }

                carpoolCont.innerHTML += `
                    <div class="${className}">
                        <div>
                            <div class="route">${cp.route || ''}</div>
                            <div class="details">${userLabel} : <strong>${cp.name || ''}</strong> | Places : <strong>${cp.seats}</strong> | Départ : ${cp.date || ''}</div>
                        </div>
                        ${actionBtn}
                    </div>
                `;
            });
        } else {
            carpoolCont.innerHTML = '<div class="carpool-empty-state">Aucune annonce pour le moment.</div>';
        }
    }

    fetchClubData().then(data => {
        renderNews(data);
        renderPhotos(data);
        renderCarpools(data);
    });
});

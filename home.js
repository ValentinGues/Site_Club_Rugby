// Logique JavaScript dédiée à la page d'accueil (index.html)

document.addEventListener('DOMContentLoaded', () => {
    const ALLOWED_SECTION_IDS = ['seniors', 'm19', 'm16', 'ecole-de-rugby'];

    const titleEl = document.getElementById('widget-match-title');
    const metaEl = document.getElementById('widget-match-meta');
    const scoreContainer = document.getElementById('live-score-container');
    const actionBtn = document.getElementById('btn-widget-action');
    const sectionsContainer = document.getElementById('home-sections-container');
    const newsContainer = document.getElementById('home-news-container');
    const veoModal = document.getElementById('veo-modal');
    const veoIframe = document.getElementById('veo-iframe');
    const closeVeoBtn = document.getElementById('close-veo');

    // Fonction de récupération des données avec fallback vers site_data.json
    async function fetchClubData() {
        try {
            const response = await fetch('/api/data');
            if (!response.ok) throw new Error('Erreur réseau API');
            return await response.json();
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

    function formatTeamName(name) {
        if (!name) return '';
        return name.replace(' ', '<br>');
    }

    function getOrderedOfficialSections(sections) {
        if (!Array.isArray(sections)) return [];
        return ALLOWED_SECTION_IDS
            .map(id => sections.find(sec => sec && sec.id === id))
            .filter(Boolean);
    }

    function renderMatchWidget(data) {
        if (!scoreContainer || !titleEl || !actionBtn) return;

        // Calcul du jour et de l'heure pour la bascule automatique du Mardi à 12h00
        const now = new Date();
        const day = now.getDay();
        const hours = now.getHours();

        // Dimanche (0), Lundi (1), ou Mardi (2) avant 12h00 -> Dernier Match
        const showLastMatch = (day === 0 || day === 1 || (day === 2 && hours < 12));

        if (showLastMatch && data.last_match) {
            const lm = data.last_match;
            titleEl.textContent = 'DERNIER MATCH | RÉGIONALE 1';

            if (metaEl) {
                metaEl.textContent = '';
                metaEl.classList.add('hidden');
            }

            scoreContainer.innerHTML = `
                <div class="team">
                    <img src="${lm.logo_home}" alt="${lm.team_home}" class="team-logo-img">
                    <span class="team-name">${formatTeamName(lm.team_home)}</span>
                </div>
                <div class="score">${lm.score_home} - ${lm.score_away}</div>
                <div class="team">
                    <span class="team-name">${formatTeamName(lm.team_away)}</span>
                    <img src="${lm.logo_away}" alt="${lm.team_away}" class="team-logo-img">
                </div>
            `;

            actionBtn.textContent = 'REGARDER LE LIVE VEO';
            actionBtn.onclick = (e) => {
                e.preventDefault();
                const veoLink = lm.veo_link;
                if (veoLink && veoLink !== '#' && veoLink !== '') {
                    if (veoIframe && veoModal) {
                        veoIframe.src = veoLink;
                        veoModal.classList.add('active');
                    }
                } else {
                    alert("Le lien du live n'est pas encore disponible.");
                }
            };
        } else if (data.next_match) {
            const nm = data.next_match;
            titleEl.textContent = 'PROCHAIN MATCH | RÉGIONALE 1';

            if (metaEl) {
                const locationText = nm.location ? ` — ${nm.location}` : '';
                metaEl.textContent = `${nm.date || ''}${locationText}`;
                metaEl.classList.remove('hidden');
            }

            scoreContainer.innerHTML = `
                <div class="team">
                    <img src="${nm.logo_home}" alt="${nm.team_home}" class="team-logo-img">
                    <span class="team-name">${formatTeamName(nm.team_home)}</span>
                </div>
                <div class="score vs-badge">VS</div>
                <div class="team">
                    <span class="team-name">${formatTeamName(nm.team_away)}</span>
                    <img src="${nm.logo_away}" alt="${nm.team_away}" class="team-logo-img">
                </div>
            `;

            actionBtn.textContent = 'VOIR LE PROGRAMME & COVOITURAGE';
            actionBtn.onclick = (e) => {
                e.preventDefault();
                window.location.href = 'championnat.html?section=seniors';
            };
        } else if (data.last_match) {
            // Fallback au cas où next_match est absent
            const lm = data.last_match;
            titleEl.textContent = 'DERNIER MATCH | RÉGIONALE 1';
            if (metaEl) metaEl.classList.add('hidden');
            scoreContainer.innerHTML = `
                <div class="team">
                    <img src="${lm.logo_home}" alt="${lm.team_home}" class="team-logo-img">
                    <span class="team-name">${formatTeamName(lm.team_home)}</span>
                </div>
                <div class="score">${lm.score_home} - ${lm.score_away}</div>
                <div class="team">
                    <span class="team-name">${formatTeamName(lm.team_away)}</span>
                    <img src="${lm.logo_away}" alt="${lm.team_away}" class="team-logo-img">
                </div>
            `;
        }
    }

    function renderSectionsList(data) {
        if (!sectionsContainer) return;

        const officialSections = getOrderedOfficialSections(data.sections);
        if (officialSections.length > 0) {
            sectionsContainer.innerHTML = '';
            officialSections.forEach(sec => {
                const cardLink = document.createElement('a');
                cardLink.href = `championnat.html?section=${encodeURIComponent(sec.id)}`;
                cardLink.className = 'section-card-link';

                cardLink.innerHTML = `
                    <div class="section-card-header">
                        <span class="section-card-title">${sec.name || sec.short_title}</span>
                        <span class="section-card-cta">Découvrir &rarr;</span>
                    </div>
                    <div class="section-card-subtitle">${sec.category_subtitle || ''}</div>
                    <div class="section-card-schedule">&#127939; ${sec.schedule || ''}</div>
                `;
                sectionsContainer.appendChild(cardLink);
            });
        } else {
            sectionsContainer.innerHTML = '<div class="loading-placeholder">Aucune section disponible.</div>';
        }
    }

    function renderNews(data) {
        if (!newsContainer) return;

        if (data.news && data.news.length > 0) {
            newsContainer.innerHTML = '';
            const topNews = data.news.slice(0, 3);
            topNews.forEach(n => {
                const postDiv = document.createElement('div');
                postDiv.className = 'post';
                const imgHtml = n.image ? `<img src="${n.image}" alt="${n.title}" class="post-image">` : '';
                postDiv.innerHTML = `
                    ${imgHtml}
                    <strong>${n.date} :</strong> ${n.title}
                    <div class="post-content">${n.content}</div>
                `;
                newsContainer.appendChild(postDiv);
            });
        } else {
            newsContainer.innerHTML = '<div class="loading-placeholder">Aucune actualité pour le moment.</div>';
        }
    }

    // Initialisation des données
    fetchClubData().then(data => {
        renderMatchWidget(data);
        renderSectionsList(data);
        renderNews(data);
    });

    // Gestion de la fermeture de la modale VEO
    if (closeVeoBtn && veoModal && veoIframe) {
        closeVeoBtn.addEventListener('click', () => {
            veoModal.classList.remove('active');
            veoIframe.src = '';
        });
    }

    window.addEventListener('click', (event) => {
        if (veoModal && event.target === veoModal) {
            veoModal.classList.remove('active');
            if (veoIframe) veoIframe.src = '';
        }
    });
});

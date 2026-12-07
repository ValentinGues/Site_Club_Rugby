/**
 * @fileoverview Logique JavaScript dédiée à la page d'accueil (widget match/score, flux VEO HLS, sections et actualités).
 */

document.addEventListener('DOMContentLoaded', () => {
    const ALLOWED_SECTION_IDS = ['seniors', 'm19', 'm16', 'ecole-de-rugby'];

    const titleEl = document.getElementById('widget-match-title');
    const metaEl = document.getElementById('widget-match-meta');
    const scoreContainer = document.getElementById('live-score-container');
    const veoLiveBtn = document.getElementById('btn-veo-live');
    const actionBtn = document.getElementById('btn-widget-action');
    const sectionsContainer = document.getElementById('home-sections-container');
    const newsContainer = document.getElementById('home-news-container');
    const veoModal = document.getElementById('veo-modal');
    const veoVideo = document.getElementById('veo-video');
    const veoStatusOverlay = document.getElementById('veo-status-overlay');
    const veoIframe = document.getElementById('veo-iframe');
    const closeVeoBtn = document.getElementById('close-veo');

    let hlsInstance = null;
    let retryTimer = null;

    /**
     * Récupère les données du club depuis `/api/data` avec fallback vers `site_data.json`.
     * @returns {Promise<object>}
     */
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

    /**
     * Nettoie le nom d'une équipe pour l'affichage sur une ligne.
     * @param {string} name
     * @returns {string}
     */
    function formatTeamName(name) {
        return name ? String(name).trim() : '';
    }

    /**
     * Filtre et ordonne les sections officielles du club selon `ALLOWED_SECTION_IDS`.
     * @param {Array<object>} sections
     * @returns {Array<object>}
     */
    function getOrderedOfficialSections(sections) {
        if (!Array.isArray(sections)) return [];
        return ALLOWED_SECTION_IDS
            .map(id => sections.find(sec => sec && sec.id === id))
            .filter(Boolean);
    }

    /**
     * Arrête la lecture HLS en cours et nettoie les timers/ressources vidéo.
     * @returns {void}
     */
    function stopHlsStream() {
        if (retryTimer) {
            clearTimeout(retryTimer);
            retryTimer = null;
        }
        if (hlsInstance) {
            hlsInstance.destroy();
            hlsInstance = null;
        }
        if (veoVideo) {
            veoVideo.onloadedmetadata = null;
            veoVideo.onerror = null;
            veoVideo.pause();
            veoVideo.removeAttribute('src');
            veoVideo.load();
        }
        if (veoIframe) {
            veoIframe.src = '';
            veoIframe.classList.add('hidden');
        }
    }

    /**
     * Initialise la lecture du flux direct HLS VEO avec reconnexion automatique.
     * @param {string} liveStreamUrl
     * @returns {void}
     */
    function startHlsStream(liveStreamUrl) {
        if (retryTimer) {
            clearTimeout(retryTimer);
            retryTimer = null;
        }
        if (hlsInstance) {
            hlsInstance.destroy();
            hlsInstance = null;
        }

        if (veoStatusOverlay) {
            veoStatusOverlay.classList.remove('hidden');
        }
        if (veoVideo) {
            veoVideo.classList.remove('hidden');
        }
        if (veoIframe) {
            veoIframe.classList.add('hidden');
            veoIframe.src = '';
        }

        if (window.Hls && Hls.isSupported() && veoVideo) {
            hlsInstance = new Hls({
                enableWorker: true,
                lowLatencyMode: true
            });
            hlsInstance.loadSource(liveStreamUrl);
            hlsInstance.attachMedia(veoVideo);

            hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
                if (veoStatusOverlay) {
                    veoStatusOverlay.classList.add('hidden');
                }
                veoVideo.play().catch(() => {});
            });

            hlsInstance.on(Hls.Events.ERROR, (event, errData) => {
                if (errData && errData.fatal) {
                    if (veoStatusOverlay) {
                        veoStatusOverlay.classList.remove('hidden');
                    }
                    if (hlsInstance) {
                        hlsInstance.destroy();
                        hlsInstance = null;
                    }
                    if (veoModal && veoModal.classList.contains('active')) {
                        retryTimer = setTimeout(() => startHlsStream(liveStreamUrl), 4000);
                    }
                }
            });
        } else if (veoVideo && veoVideo.canPlayType('application/vnd.apple.mpegurl')) {
            veoVideo.src = liveStreamUrl;
            veoVideo.onloadedmetadata = () => {
                if (veoStatusOverlay) {
                    veoStatusOverlay.classList.add('hidden');
                }
                veoVideo.play().catch(() => {});
            };
            veoVideo.onerror = () => {
                if (veoStatusOverlay) {
                    veoStatusOverlay.classList.remove('hidden');
                }
                if (veoModal && veoModal.classList.contains('active')) {
                    retryTimer = setTimeout(() => startHlsStream(liveStreamUrl), 4000);
                }
            };
        }
    }

    /**
     * Met à jour le widget du héro (dernier match ou prochain match selon la bascule hebdomadaire).
     * @param {object} data
     * @returns {void}
     */
    function renderMatchWidget(data) {
        if (!scoreContainer || !titleEl) return;

        const liveStreamUrl = data.live_stream_url || 'http://localhost:8888/live/bec/index.m3u8';
        if (veoLiveBtn) {
            veoLiveBtn.onclick = (e) => {
                e.preventDefault();
                if (veoModal) {
                    veoModal.classList.add('active');
                }
                startHlsStream(liveStreamUrl);
            };
        }

        // Calcul du jour et de l'heure pour la bascule automatique du Mardi à 12h00
        const now = new Date();
        const day = now.getDay();
        const hours = now.getHours();

        // Dimanche (0), Lundi (1), ou Mardi (2) avant 12h00 -> Dernier Match
        const showLastMatch = (day === 0 || day === 1 || (day === 2 && hours < 12));
        const { nextMatch, lastMatch } = resolveSectionMatches(data, 'seniors', now);

        const buildTeamLogoHtml = (teamName, explicitLogo) => {
            const logoSrc = resolveTeamLogo(teamName, explicitLogo, data);
            return logoSrc
                ? `<img src="${logoSrc}" alt="${teamName || ''}" class="team-logo-img" onerror="this.style.display='none'">`
                : '';
        };

        function renderLastMatch(lm) {
            titleEl.textContent = 'DERNIER MATCH | RÉGIONALE 1';

            if (metaEl) {
                metaEl.textContent = '';
                metaEl.classList.add('hidden');
            }
            if (actionBtn) {
                actionBtn.classList.add('hidden');
            }

            const scoreHtml = hasValidScores(lm)
                ? `<div class="score">${lm.score_home} - ${lm.score_away}</div>`
                : '<div class="score score-pending">Score en attente</div>';

            scoreContainer.innerHTML = `
                <div class="team">
                    ${buildTeamLogoHtml(lm.team_home, lm.logo_home)}
                    <span class="team-name">${formatTeamName(lm.team_home)}</span>
                </div>
                ${scoreHtml}
                <div class="team">
                    <span class="team-name">${formatTeamName(lm.team_away)}</span>
                    ${buildTeamLogoHtml(lm.team_away, lm.logo_away)}
                </div>
            `;
        }

        function renderNextMatch(nm) {
            titleEl.textContent = 'PROCHAIN MATCH | RÉGIONALE 1';

            if (metaEl) {
                const locationText = nm.location ? ` — ${nm.location}` : '';
                metaEl.textContent = `${nm.date || ''}${locationText}`;
                metaEl.classList.remove('hidden');
            }

            scoreContainer.innerHTML = `
                <div class="team">
                    ${buildTeamLogoHtml(nm.team_home, nm.logo_home)}
                    <span class="team-name">${formatTeamName(nm.team_home)}</span>
                </div>
                <div class="score vs-badge">VS</div>
                <div class="team">
                    <span class="team-name">${formatTeamName(nm.team_away)}</span>
                    ${buildTeamLogoHtml(nm.team_away, nm.logo_away)}
                </div>
            `;

            if (actionBtn) {
                actionBtn.textContent = 'VOIR LE PROGRAMME & COVOITURAGE';
                actionBtn.classList.remove('hidden');
                actionBtn.onclick = (e) => {
                    e.preventDefault();
                    window.location.href = 'championnat.html?section=seniors';
                };
            }
        }

        if (showLastMatch && lastMatch) {
            renderLastMatch(lastMatch);
        } else if (nextMatch) {
            renderNextMatch(nextMatch);
        } else if (lastMatch) {
            renderLastMatch(lastMatch);
        }
    }

    /**
     * Affiche les cartes cliquables des sections sportives sur la page d'accueil.
     * @param {object} data
     * @returns {void}
     */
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

    /**
     * Affiche les 3 dernières actualités dans l'encart dédié.
     * @param {object} data
     * @returns {void}
     */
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
    if (closeVeoBtn && veoModal) {
        closeVeoBtn.addEventListener('click', () => {
            veoModal.classList.remove('active');
            stopHlsStream();
        });
    }

    window.addEventListener('click', (event) => {
        if (veoModal && event.target === veoModal) {
            veoModal.classList.remove('active');
            stopHlsStream();
        }
    });
});

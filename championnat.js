// Logique JavaScript dédiée à la page Suivi du Championnat (championnat.html)

document.addEventListener('DOMContentLoaded', () => {
    const ALLOWED_SECTION_IDS = ['seniors', 'm19', 'm16', 'ecole-de-rugby'];

    let clubData = {};
    let currentSectionId = 'seniors';
    let currentSummary = 'Aucun résumé disponible pour cette rencontre.';

    const pageTitleEl = document.getElementById('page-title');
    const pageSubtitleEl = document.getElementById('page-subtitle');
    const tabsContainer = document.getElementById('section-tabs');
    const detailsTitleEl = document.getElementById('section-details-title');
    const presentationTextEl = document.getElementById('section-presentation-text');
    const scheduleEl = document.getElementById('section-schedule');
    const addressEl = document.getElementById('section-address');

    const leftPanelTitleEl = document.getElementById('left-panel-title');
    const rankingTableWrapper = document.getElementById('ranking-table-wrapper');
    const rankingBodyEl = document.getElementById('public-ranking-body');
    const sectionCompInfoEl = document.getElementById('section-competition-info');

    const pastMatchLabelEl = document.getElementById('past-match-label');
    const pastMatchTeamsEl = document.getElementById('past-match-teams');
    const btnShowSummary = document.getElementById('btn-show-summary');

    const nextMatchDateEl = document.getElementById('next-match-date');
    const nextMatchLocationEl = document.getElementById('next-match-location');
    const nextMatchTeamsEl = document.getElementById('next-match-teams');
    const nextMatchBtnEl = document.getElementById('next-match-btn');

    const trombinoscopeSection = document.getElementById('trombinoscope-section');
    const forwardsGrid = document.getElementById('forwards-grid');
    const backsGrid = document.getElementById('backs-grid');

    const summaryModal = document.getElementById('summary-modal');
    const summaryContentEl = document.getElementById('summary-content');
    const btnCloseSummary = document.getElementById('btn-close-summary');

    // Récupération des données depuis /api/data avec fallback local vers site_data.json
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

    function getOrderedOfficialSections(sections) {
        if (!Array.isArray(sections)) return [];
        return ALLOWED_SECTION_IDS
            .map(id => sections.find(sec => sec && sec.id === id))
            .filter(Boolean);
    }

    function getInitialSectionId(sections) {
        const params = new URLSearchParams(window.location.search);
        const requested = params.get('section');
        if (
            requested &&
            ALLOWED_SECTION_IDS.includes(requested) &&
            sections.some(s => s.id === requested)
        ) {
            return requested;
        }
        return 'seniors';
    }

    function renderTabs(sections) {
        if (!tabsContainer || !sections) return;
        tabsContainer.innerHTML = '';

        sections.forEach(sec => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'section-tab-btn' + (sec.id === currentSectionId ? ' active' : '');
            btn.textContent = sec.short_title || sec.name;
            btn.addEventListener('click', () => {
                if (currentSectionId !== sec.id) {
                    currentSectionId = sec.id;
                    window.history.replaceState(null, '', '?section=' + encodeURIComponent(sec.id));
                    updateActiveTabButtons();
                    renderActiveSection();
                }
            });
            btn.dataset.sectionId = sec.id;
            tabsContainer.appendChild(btn);
        });
    }

    function updateActiveTabButtons() {
        if (!tabsContainer) return;
        const buttons = tabsContainer.querySelectorAll('.section-tab-btn');
        buttons.forEach(btn => {
            if (btn.dataset.sectionId === currentSectionId) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    function buildLogoImg(src, alt) {
        if (!src) return '';
        return `<img src="${src}" alt="${alt || 'Logo'}" class="club-logo-sm">`;
    }

    function renderCalendarForSection(section) {
        // 1. Dernier Match / Plateau
        const lm = section.last_match || (section.id === 'seniors' ? clubData.last_match : null);
        if (lm && pastMatchTeamsEl) {
            if (section.id === 'ecole-de-rugby') {
                pastMatchLabelEl.textContent = 'Dernier Plateau / Rassemblement';
            } else {
                pastMatchLabelEl.textContent = 'Dernier Match';
            }

            let scoreClass = 'draw';
            if (lm.score_home > lm.score_away) scoreClass = 'win';
            else if (lm.score_home < lm.score_away) scoreClass = 'lose';

            const scoreDisplay = (section.id === 'ecole-de-rugby' && lm.score_home === 1 && lm.score_away === 1)
                ? 'PLATEAU FFR'
                : `${lm.score_home} - ${lm.score_away}`;

            pastMatchTeamsEl.innerHTML = `
                <span class="match-team-item">${buildLogoImg(lm.logo_home, lm.team_home)} ${lm.team_home}</span>
                <span class="match-score ${scoreClass}">${scoreDisplay}</span>
                <span class="match-team-item">${lm.team_away} ${buildLogoImg(lm.logo_away, lm.team_away)}</span>
            `;

            if (lm.summary) {
                currentSummary = lm.summary.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
            } else {
                currentSummary = 'Aucun résumé disponible pour cette rencontre.';
            }
        }

        // 2. Prochain Match / Tournoi
        const nm = section.next_match || (section.id === 'seniors' ? clubData.next_match : null);
        if (nm) {
            if (nextMatchDateEl) {
                nextMatchDateEl.textContent = `${nm.date || 'À venir'} (À venir)`;
            }
            if (nextMatchLocationEl) {
                nextMatchLocationEl.textContent = nm.location ? `📍 ${nm.location}` : '';
            }
            if (nextMatchTeamsEl) {
                nextMatchTeamsEl.innerHTML = `
                    <span class="match-team-item">${buildLogoImg(nm.logo_home, nm.team_home)} ${nm.team_home || ''}</span>
                    <span class="match-vs">VS</span>
                    <span class="match-team-item">${nm.team_away || ''} ${buildLogoImg(nm.logo_away, nm.team_away)}</span>
                `;
            }
            if (nextMatchBtnEl) {
                nextMatchBtnEl.href = nm.program_link || '#';
                nextMatchBtnEl.textContent = section.id === 'ecole-de-rugby' ? 'Infos du plateau' : 'Programme du match';
            }
        }
    }

    function renderRankingOrSectionInfo(section) {
        if (section.id === 'seniors') {
            if (leftPanelTitleEl) leftPanelTitleEl.textContent = 'CLASSEMENT RÉGIONALE 1';
            if (rankingTableWrapper) rankingTableWrapper.classList.remove('hidden');
            if (sectionCompInfoEl) sectionCompInfoEl.classList.add('hidden');

            if (rankingBodyEl && clubData.ranking) {
                rankingBodyEl.innerHTML = '';
                clubData.ranking.forEach(team => {
                    const isBec = team.equipe.includes('Bordeaux EC') || team.equipe === 'BEC';
                    const tr = document.createElement('tr');
                    if (isBec) tr.className = 'highlight';

                    const tdPos = document.createElement('td');
                    tdPos.textContent = team.pos;

                    const tdLogo = document.createElement('td');
                    if (team.logo) {
                        const img = document.createElement('img');
                        img.src = team.logo;
                        img.alt = 'Logo';
                        img.className = 'club-logo-sm';
                        img.addEventListener('error', () => {
                            img.classList.add('hidden');
                        });
                        tdLogo.appendChild(img);
                    }

                    const tdEquipe = document.createElement('td');
                    if (isBec) {
                        const strong = document.createElement('strong');
                        strong.textContent = team.equipe;
                        tdEquipe.appendChild(strong);
                    } else {
                        tdEquipe.textContent = team.equipe;
                    }

                    const tdPts = document.createElement('td');
                    tdPts.textContent = team.pts;

                    const tdJ = document.createElement('td');
                    tdJ.textContent = team.j;

                    const tdDiff = document.createElement('td');
                    tdDiff.textContent = team.diff;

                    tr.appendChild(tdPos);
                    tr.appendChild(tdLogo);
                    tr.appendChild(tdEquipe);
                    tr.appendChild(tdPts);
                    tr.appendChild(tdJ);
                    tr.appendChild(tdDiff);
                    rankingBodyEl.appendChild(tr);
                });
            }
        } else {
            if (rankingTableWrapper) rankingTableWrapper.classList.add('hidden');
            if (sectionCompInfoEl) {
                sectionCompInfoEl.classList.remove('hidden');
                if (section.id === 'm19') {
                    if (leftPanelTitleEl) leftPanelTitleEl.textContent = 'COMPÉTITION JUNIORS M19';
                    sectionCompInfoEl.innerHTML = `
                        <div class="comp-info-card">
                            <h3>Championnat Régional U19 (Ligue Nouvelle-Aquitaine)</h3>
                            <p>La catégorie Juniors M19 constitue l'antichambre directe du groupe Sénior. Nos joueurs disputent le championnat régional U19 de la Ligue Nouvelle-Aquitaine avec un projet de jeu ambitieux et formateur.</p>
                            <div class="comp-badges-list">
                                <span class="comp-badge">Juniors M19 (U19)</span>
                                <span class="comp-badge">Rugby à XV</span>
                                <span class="comp-badge">Ligue Nouvelle-Aquitaine</span>
                            </div>
                        </div>
                        <div class="comp-info-card">
                            <h3>Accompagnement &amp; Passerelle Sénior</h3>
                            <p>Préparation physique encadrée, perfectionnement par poste et passerelle directe avec le groupe Sénior. Les entraînements ont lieu les mardis et vendredis de 18h30 à 20h00 au Stade André Lasserre à Pessac.</p>
                        </div>
                    `;
                } else if (section.id === 'm16') {
                    if (leftPanelTitleEl) leftPanelTitleEl.textContent = 'COMPÉTITION CADETS M16';
                    sectionCompInfoEl.innerHTML = `
                        <div class="comp-info-card">
                            <h3>Championnat Régional U16 (Ligue Nouvelle-Aquitaine)</h3>
                            <p>Les Cadets M16 évoluent au sein du championnat régional U16 de la Ligue Nouvelle-Aquitaine, étape essentielle d'apprentissage et de perfectionnement sur grand terrain à XV.</p>
                            <div class="comp-badges-list">
                                <span class="comp-badge">Cadets M16 (U16)</span>
                                <span class="comp-badge">Formation XV</span>
                                <span class="comp-badge">Ligue Nouvelle-Aquitaine</span>
                            </div>
                        </div>
                        <div class="comp-info-card">
                            <h3>Formation &amp; Équipe Éducative</h3>
                            <p>Développement technique individuel et collectif sous la conduite d'éducateurs diplômés. Les séances se déroulent les mercredis et vendredis de 18h00 à 19h30 au Stade André Lasserre à Pessac.</p>
                        </div>
                    `;
                } else if (section.id === 'ecole-de-rugby') {
                    if (leftPanelTitleEl) leftPanelTitleEl.textContent = 'CATÉGORIES ÉCOLE DE RUGBY';
                    sectionCompInfoEl.innerHTML = `
                        <div class="comp-info-card">
                            <h3>École de Rugby Labellisée FFR (Dès 4 ans)</h3>
                            <p>L'École de Rugby du BEC accueille les enfants dès 4 ans révolus autour de plateaux départementaux et régionaux organisés par le Comité de Gironde et la FFR.</p>
                            <div class="comp-badges-list">
                                <span class="comp-badge">Baby Rugby (dès 4 ans)</span>
                                <span class="comp-badge">M6 / M8</span>
                                <span class="comp-badge">M10 / M12</span>
                                <span class="comp-badge">Minimes M14</span>
                            </div>
                        </div>
                        <div class="comp-info-card">
                            <h3>Format des Rencontres</h3>
                            <p>Apprentissage ludique de la motricité, ateliers éducatifs les mercredis et samedis, et participation aux tournois et plateaux officiels le week-end.</p>
                        </div>
                    `;
                }
            }
        }
    }

    function renderPlayersSection(section) {
        if (!trombinoscopeSection) return;

        // Afficher l'effectif Sénior uniquement sur la section Séniors
        if (section.id === 'seniors' && clubData.players) {
            trombinoscopeSection.classList.remove('hidden');

            const createPlayerCard = (p) => {
                const card = document.createElement('div');
                card.className = 'player-card';

                const photoDiv = document.createElement('div');
                photoDiv.className = 'player-photo';
                if (p.photo) {
                    photoDiv.style.backgroundImage = `url('${p.photo}')`;
                } else {
                    const initials = (p.name || 'BEC').split(' ').map(w => w[0]).join('').slice(0, 2);
                    photoDiv.textContent = initials;
                }

                const nameDiv = document.createElement('div');
                nameDiv.className = 'player-name';
                nameDiv.textContent = p.name;

                const roleDiv = document.createElement('div');
                roleDiv.className = 'player-role';
                roleDiv.textContent = p.role;

                card.appendChild(photoDiv);
                card.appendChild(nameDiv);
                card.appendChild(roleDiv);
                return card;
            };

            if (forwardsGrid && clubData.players.forwards) {
                forwardsGrid.innerHTML = '';
                clubData.players.forwards.forEach(p => forwardsGrid.appendChild(createPlayerCard(p)));
            }

            if (backsGrid && clubData.players.backs) {
                backsGrid.innerHTML = '';
                clubData.players.backs.forEach(p => backsGrid.appendChild(createPlayerCard(p)));
            }
        } else {
            trombinoscopeSection.classList.add('hidden');
        }
    }

    function renderActiveSection() {
        const officialSections = getOrderedOfficialSections(clubData.sections);
        const section = officialSections.find(s => s.id === currentSectionId) || officialSections[0];
        if (!section) return;

        // Mise à jour du titre et sous-titre de la page
        if (pageTitleEl) {
            pageTitleEl.textContent = `SUIVI DU CHAMPIONNAT — ${(section.short_title || section.name).toUpperCase()}`;
        }
        if (pageSubtitleEl) {
            pageSubtitleEl.textContent = section.category_subtitle || '';
        }

        // Mise à jour de l'encart présentation, horaires et adresse
        if (detailsTitleEl) {
            detailsTitleEl.textContent = (section.name || section.short_title).toUpperCase();
        }
        if (presentationTextEl) {
            presentationTextEl.textContent = section.presentation || '';
        }
        if (scheduleEl) {
            scheduleEl.textContent = section.schedule || '—';
        }
        if (addressEl) {
            addressEl.textContent = section.address || 'Stade André Lasserre, Avenue du Docteur Albert Schweitzer, 33600 Pessac';
        }

        // Mise à jour du panneau de gauche (Classement ou Infos Section)
        renderRankingOrSectionInfo(section);

        // Mise à jour du calendrier (Dernier match & Prochain match de la section)
        renderCalendarForSection(section);

        // Mise à jour de l'effectif (Séniors uniquement)
        renderPlayersSection(section);
    }

    // Initialisation au chargement
    fetchClubData().then(data => {
        clubData = data;
        const officialSections = getOrderedOfficialSections(clubData.sections);
        currentSectionId = getInitialSectionId(officialSections);
        renderTabs(officialSections);
        renderActiveSection();
    });

    // Modale du résumé de match
    if (btnShowSummary && summaryModal && summaryContentEl) {
        btnShowSummary.addEventListener('click', () => {
            summaryContentEl.innerHTML = currentSummary;
            summaryModal.classList.add('active');
        });
    }

    if (btnCloseSummary && summaryModal) {
        btnCloseSummary.addEventListener('click', () => {
            summaryModal.classList.remove('active');
        });
    }

    window.addEventListener('click', (event) => {
        if (summaryModal && event.target === summaryModal) {
            summaryModal.classList.remove('active');
        }
    });
});

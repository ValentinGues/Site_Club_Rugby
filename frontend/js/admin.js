/**
 * @fileoverview Logique du tableau de bord administrateur (authentification, scores,
 * classements multi-sections, calendrier ICS, organigramme, actualités, photos, covoiturage et support/FAQ).
 */

document.addEventListener('DOMContentLoaded', () => {
    const loginSection = document.getElementById('login-section');
    const dashboardSection = document.getElementById('dashboard-section');
    const loginForm = document.getElementById('login-form');
    const loginError = document.getElementById('login-error');
    
    let siteData = {};
    let currentRankingSection = 'seniors';

    // Vérifier si déjà connecté
    fetch('/api/check_auth')
        .then(res => res.json())
        .then(data => {
            if(data.is_admin) {
                showDashboard();
            }
        });

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        fetch('/api/login', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({email, password})
        })
        .then(res => res.json())
        .then(data => {
            if(data.success) {
                showDashboard();
            } else {
                loginError.textContent = data.error || "Erreur de connexion";
            }
        })
        .catch(err => {
            loginError.textContent = "Erreur serveur";
        });
    });

    document.getElementById('logout-btn').addEventListener('click', () => {
        fetch('/api/logout', {method: 'POST'})
            .then(() => {
                loginSection.style.display = 'block';
                dashboardSection.style.display = 'none';
                document.getElementById('password').value = '';
            });
    });

    // Gestion des onglets
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(btn.dataset.target).classList.add('active');
        });
    });

    /**
     * Affiche le tableau de bord administrateur et déclenche le chargement des données.
     * @returns {void}
     */
    function showDashboard() {
        loginSection.style.display = 'none';
        dashboardSection.style.display = 'block';
        loadData();
    }

    /**
     * Charge `siteData` depuis `/api/data` et initialise tous les onglets d'administration.
     * @returns {void}
     */
    function loadData() {
        fetch('/api/data')
            .then(res => res.json())
            .then(data => {
                siteData = data;
                populateForm();
            });
    }

    /**
     * Remplit l'ensemble des formulaires et listes d'administration à partir de `siteData`.
     * @returns {void}
     */
    function populateForm() {
        if (siteData.last_match) {
            // Remplir les scores
            document.getElementById('score-team-home').value = siteData.last_match.team_home || "";
            document.getElementById('score-logo-home').value = siteData.last_match.logo_home || "";
            document.getElementById('score-home-val').value = siteData.last_match.score_home !== undefined ? siteData.last_match.score_home : "";
            
            document.getElementById('score-team-away').value = siteData.last_match.team_away || "";
            document.getElementById('score-logo-away').value = siteData.last_match.logo_away || "";
            document.getElementById('score-away-val').value = siteData.last_match.score_away !== undefined ? siteData.last_match.score_away : "";
            
            const veoInput = document.getElementById('score-veo-link');
            if (veoInput) {
                veoInput.value = siteData.last_match.veo_link || "";
            }
            document.getElementById('score-summary').value = siteData.last_match.summary || "";
        }

        // Remplir le Prochain Match
        if(siteData.next_match) {
            document.getElementById('next-match-date').value = siteData.next_match.date || "";
            document.getElementById('next-team-home').value = siteData.next_match.team_home || "";
            document.getElementById('next-team-away').value = siteData.next_match.team_away || "";
            document.getElementById('next-program-link').value = siteData.next_match.program_link || "";
        }

        // Initialiser et remplir les classements par catégorie
        ensureRankingsInitialized();
        populateRankingSections();
        renderRankingAdmin();

        // Remplir Actualités
        renderNewsAdmin();

        // Remplir Photos
        renderPhotosAdmin();
        
        // Remplir Covoiturage
        renderCarpoolsAdmin();

        // Remplir Calendrier ICS
        populateCalendarSections();
        renderCalendarAdmin();
        updateCalendarMissingBadge();

        // Remplir Organigramme
        renderOrganigrammeAdmin();

        // Remplir Support & FAQ
        renderSupportAdmin();
        renderFaqAdmin();
    }

    /**
     * Initialise `siteData.organigramme` avec les valeurs par défaut si absent ou vide.
     * @returns {void}
     */
    function ensureOrganigrammeInitialized() {
        if (!Array.isArray(siteData.organigramme) || siteData.organigramme.length === 0) {
            siteData.organigramme = getOrganigrammeList(siteData);
        }
    }

    /**
     * Synchronise les champs DOM de l'organigramme vers `siteData.organigramme`.
     * @returns {void}
     */
    function syncOrganigrammeInputs() {
        ensureOrganigrammeInitialized();
        document.querySelectorAll('.org-admin-row').forEach((row) => {
            const idx = parseInt(row.dataset.idx, 10);
            if (Number.isNaN(idx) || !siteData.organigramme[idx]) return;
            const poleSel = row.querySelector('.org-pole-select');
            const nameInp = row.querySelector('.org-name-input');
            const roleInp = row.querySelector('.org-role-input');
            if (poleSel) siteData.organigramme[idx].pole = poleSel.value;
            if (nameInp) siteData.organigramme[idx].name = nameInp.value;
            if (roleInp) siteData.organigramme[idx].role = roleInp.value;
        });
    }

    function createOrgAdminField(labelText, controlEl) {
        const field = document.createElement('div');
        field.className = 'org-admin-field';
        const label = document.createElement('label');
        label.textContent = labelText;
        field.appendChild(label);
        field.appendChild(controlEl);
        return field;
    }

    /**
     * Affiche la liste éditable des membres de l'organigramme dans l'onglet dédié.
     * @returns {void}
     */
    function renderOrganigrammeAdmin() {
        const container = document.getElementById('admin-organigramme-list');
        if (!container) return;
        ensureOrganigrammeInitialized();
        container.innerHTML = '';

        siteData.organigramme.forEach((member, idx) => {
            const row = document.createElement('div');
            row.className = 'org-admin-row';
            row.dataset.idx = String(idx);

            const poleSelect = document.createElement('select');
            poleSelect.className = 'org-pole-select';
            ORGANIGRAMME_POLES.forEach((p) => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = p.title;
                poleSelect.appendChild(opt);
            });
            poleSelect.value = ORGANIGRAMME_POLES.some((p) => p.id === member.pole)
                ? member.pole
                : 'administration';
            poleSelect.addEventListener('change', () => {
                member.pole = poleSelect.value;
            });

            const nameInput = document.createElement('input');
            nameInput.type = 'text';
            nameInput.className = 'org-name-input';
            nameInput.placeholder = 'Ex: Jean Dupont';
            nameInput.value = member.name || '';
            nameInput.addEventListener('input', () => {
                member.name = nameInput.value;
            });

            const roleInput = document.createElement('input');
            roleInput.type = 'text';
            roleInput.className = 'org-role-input';
            roleInput.placeholder = 'Ex: Président(e)';
            roleInput.value = member.role || '';
            roleInput.addEventListener('input', () => {
                member.role = roleInput.value;
            });

            const actionsDiv = document.createElement('div');
            actionsDiv.className = 'org-admin-actions';
            const btnDel = document.createElement('button');
            btnDel.type = 'button';
            btnDel.className = 'btn-rank-delete';
            btnDel.textContent = 'Supprimer';
            btnDel.addEventListener('click', () => window.removeOrgMember(idx));
            actionsDiv.appendChild(btnDel);

            row.appendChild(createOrgAdminField('Pôle', poleSelect));
            row.appendChild(createOrgAdminField('Nom & Prénom', nameInput));
            row.appendChild(createOrgAdminField('Rôle / Fonction', roleInput));
            row.appendChild(actionsDiv);
            container.appendChild(row);
        });
    }

    window.removeOrgMember = function(index) {
        syncOrganigrammeInputs();
        if (index < 0 || index >= siteData.organigramme.length) return;
        siteData.organigramme.splice(index, 1);
        renderOrganigrammeAdmin();
    };

    const btnAddOrgMember = document.getElementById('btn-add-org-member');
    if (btnAddOrgMember) {
        btnAddOrgMember.addEventListener('click', () => {
            syncOrganigrammeInputs();
            ensureOrganigrammeInitialized();
            siteData.organigramme.push({
                pole: 'administration',
                name: '',
                role: ''
            });
            renderOrganigrammeAdmin();
        });
    }

    /**
     * Met à jour le badge rouge indiquant le nombre de matchs passés sans score.
     * @returns {void}
     */
    function updateCalendarMissingBadge() {
        const badge = document.getElementById('calendar-missing-badge');
        if (!badge) return;
        const missingCount = countAllMissingScores(siteData, new Date());
        if (missingCount > 0) {
            badge.textContent = String(missingCount);
            badge.classList.remove('hidden');
        } else {
            badge.textContent = '0';
            badge.classList.add('hidden');
        }
    }

    /**
     * Retourne la liste ordonnée des sections disponibles pour les sélecteurs Calendrier et Classement.
     * @returns {Array<{id: string, name: string}>}
     */
    function getCalendarSectionsList() {
        const baseSections = Array.isArray(siteData.sections) && siteData.sections.length > 0
            ? siteData.sections.map(sec => ({
                id: sec.id,
                name: sec.name || sec.short_title || sec.id
            }))
            : [
                { id: 'seniors', name: 'Séniors' },
                { id: 'm19', name: 'Juniors M19' },
                { id: 'm16', name: 'Cadets M16' },
                { id: 'ecole-de-rugby', name: 'École de Rugby' }
            ];

        if (!baseSections.some(sec => sec && sec.id === 'reserves')) {
            const seniorsIdx = baseSections.findIndex(sec => sec && sec.id === 'seniors');
            const reserveEntry = { id: 'reserves', name: 'Réserve (Seniors)' };
            if (seniorsIdx !== -1) {
                baseSections.splice(seniorsIdx + 1, 0, reserveEntry);
            } else {
                baseSections.push(reserveEntry);
            }
        }
        return baseSections;
    }

    function fillSectionSelect(selectEl, sections, config = {}) {
        if (!selectEl) return;
        const { includeAuto = false, defaultValue = '' } = config;
        const previousValue = selectEl.value || defaultValue;
        selectEl.innerHTML = '';

        if (includeAuto) {
            const autoOpt = document.createElement('option');
            autoOpt.value = 'auto';
            autoOpt.textContent = 'Détection automatique (toutes catégories)';
            selectEl.appendChild(autoOpt);
        }

        sections.forEach(sec => {
            if (!sec || !sec.id) return;
            const opt = document.createElement('option');
            opt.value = sec.id;
            opt.textContent = sec.name;
            selectEl.appendChild(opt);
        });

        if (previousValue && ((includeAuto && previousValue === 'auto') || sections.some(sec => sec && sec.id === previousValue))) {
            selectEl.value = previousValue;
        } else if (includeAuto) {
            selectEl.value = 'auto';
        }
    }

    /**
     * Alimente les sélecteurs d'affichage et de cible d'import ICS.
     * @returns {void}
     */
    function populateCalendarSections() {
        const displaySelect = document.getElementById('calendar-section-select');
        const importSelect = document.getElementById('ics-import-target');
        const sections = getCalendarSectionsList();

        fillSectionSelect(displaySelect, sections);
        fillSectionSelect(importSelect, sections, { includeAuto: true, defaultValue: 'auto' });
    }

    /**
     * Initialise `siteData.rankings` en conservant la rétrocompatibilité avec `siteData.ranking`.
     * @returns {void}
     */
    function ensureRankingsInitialized() {
        if (!siteData.rankings || typeof siteData.rankings !== 'object' || Array.isArray(siteData.rankings)) {
            siteData.rankings = {};
        }
        if (!Array.isArray(siteData.rankings.seniors) && Array.isArray(siteData.ranking)) {
            siteData.rankings.seniors = siteData.ranking.map(team => ({ ...team }));
        }
    }

    function getActiveRankingList() {
        ensureRankingsInitialized();
        if (!Array.isArray(siteData.rankings[currentRankingSection])) {
            siteData.rankings[currentRankingSection] = [];
        }
        return siteData.rankings[currentRankingSection];
    }

    /**
     * Alimente le sélecteur de catégorie dans l'onglet Classement.
     * @returns {void}
     */
    function populateRankingSections() {
        const selectEl = document.getElementById('ranking-section-select');
        const sections = getCalendarSectionsList();
        fillSectionSelect(selectEl, sections, { defaultValue: currentRankingSection || 'seniors' });
        if (selectEl && selectEl.value) {
            currentRankingSection = selectEl.value;
        }
    }

    /**
     * Met à jour l'état visuel (rouge si score manquant, neutre pour EDR) d'une carte match.
     * @param {HTMLElement} row
     * @param {HTMLElement} badgeEl
     * @param {object} match
     * @param {Date} now
     * @param {string} sectionId
     * @returns {void}
     */
    function updateMatchStatusVisual(row, badgeEl, match, now, sectionId) {
        if (sectionId === 'ecole-de-rugby') {
            row.classList.remove('match-missing-score');
            badgeEl.className = 'calendar-match-badge badge-edr-plateau';
            badgeEl.textContent = 'Plateau EDR (sans score)';
            return;
        }

        const isPast = isMatchPast(match, now);
        const isMissing = isMatchMissingScore(match, now, sectionId);

        row.classList.toggle('match-missing-score', isMissing);
        if (isMissing) {
            badgeEl.className = 'calendar-match-badge badge-missing-score';
            badgeEl.textContent = 'Score manquant';
        } else if (isPast) {
            badgeEl.className = 'calendar-match-badge badge-played';
            badgeEl.textContent = 'Joué';
        } else {
            badgeEl.className = 'calendar-match-badge badge-upcoming';
            badgeEl.textContent = 'À venir';
        }
    }

    function createCalendarScoreInput(match, field, label, onUpdate) {
        const input = document.createElement('input');
        input.type = 'number';
        input.min = '0';
        input.step = '1';
        input.placeholder = '-';
        input.setAttribute('aria-label', label);
        input.value =
            match[field] !== null && match[field] !== undefined && match[field] !== ''
                ? String(match[field])
                : '';

        input.addEventListener('input', () => {
            const raw = input.value.trim();
            if (raw === '') {
                match[field] = null;
            } else {
                const parsed = parseInt(raw, 10);
                match[field] = Number.isNaN(parsed) ? null : parsed;
            }
            onUpdate();
        });
        return input;
    }

    function createCalendarTextInput(match, field, placeholder, ariaLabel, extraClass) {
        const input = document.createElement('input');
        input.type = 'text';
        input.className = extraClass ? `calendar-edit-input ${extraClass}` : 'calendar-edit-input';
        input.placeholder = placeholder;
        input.setAttribute('aria-label', ariaLabel);
        input.value = match[field] || '';

        input.addEventListener('input', () => {
            match[field] = input.value;
            match.custom_edited = true;
        });
        return input;
    }

    /**
     * Affiche la liste des matchs importés pour la section sélectionnée avec édition directe.
     * @returns {void}
     */
    function renderCalendarAdmin() {
        const container = document.getElementById('admin-calendar-list');
        const select = document.getElementById('calendar-section-select');
        if (!container || !select) return;

        const sectionId = select.value;
        const matches =
            siteData.match_calendars && Array.isArray(siteData.match_calendars[sectionId])
                ? siteData.match_calendars[sectionId]
                : [];

        container.innerHTML = '';
        if (matches.length === 0) {
            container.innerHTML = '<p style="color: #666; font-style: italic;">Aucun match importé pour cette section.</p>';
            return;
        }

        const now = new Date();
        matches.forEach((match, matchIndex) => {
            const row = document.createElement('div');
            row.className = 'calendar-match-item';

            const infoDiv = document.createElement('div');
            infoDiv.className = 'calendar-match-info';

            const headerDiv = document.createElement('div');
            headerDiv.className = 'calendar-match-header';

            const dateSpan = document.createElement('span');
            dateSpan.textContent = match.date || match.start_iso || 'Date inconnue';

            const badgeEl = document.createElement('span');
            headerDiv.appendChild(dateSpan);
            headerDiv.appendChild(badgeEl);

            const editFieldsDiv = document.createElement('div');
            editFieldsDiv.className = 'calendar-edit-fields';

            const teamsRow = document.createElement('div');
            teamsRow.className = 'calendar-edit-row';

            const homeNameInput = createCalendarTextInput(
                match,
                'team_home',
                'Équipe Domicile / Événement',
                'Équipe Domicile'
            );
            const vsSpan = document.createElement('span');
            vsSpan.className = 'calendar-edit-vs';
            vsSpan.textContent = 'vs';
            const awayNameInput = createCalendarTextInput(
                match,
                'team_away',
                'Équipe Extérieur (optionnel)',
                'Équipe Extérieur'
            );

            teamsRow.appendChild(homeNameInput);
            teamsRow.appendChild(vsSpan);
            teamsRow.appendChild(awayNameInput);

            const summaryInput = createCalendarTextInput(
                match,
                'raw_summary',
                "Nom de l'événement / Libellé (optionnel)",
                "Nom de l'événement ou libellé",
                'calendar-summary-input'
            );

            editFieldsDiv.appendChild(teamsRow);
            editFieldsDiv.appendChild(summaryInput);

            infoDiv.appendChild(headerDiv);
            infoDiv.appendChild(editFieldsDiv);

            if (match.location) {
                const locDiv = document.createElement('div');
                locDiv.className = 'calendar-match-location';
                locDiv.textContent = match.location;
                infoDiv.appendChild(locDiv);
            }

            const actionsContainer = document.createElement('div');
            actionsContainer.className = 'calendar-match-actions';

            if (sectionId !== 'ecole-de-rugby') {
                const scoresDiv = document.createElement('div');
                scoresDiv.className = 'calendar-score-inputs';

                const refreshRow = () => {
                    updateMatchStatusVisual(row, badgeEl, match, new Date(), sectionId);
                    updateCalendarMissingBadge();
                };

                const homeInput = createCalendarScoreInput(
                    match,
                    'score_home',
                    `Score domicile (${match.team_home || 'Domicile'})`,
                    refreshRow
                );
                const sepSpan = document.createElement('span');
                sepSpan.className = 'calendar-score-sep';
                sepSpan.textContent = '-';
                const awayInput = createCalendarScoreInput(
                    match,
                    'score_away',
                    `Score extérieur (${match.team_away || 'Extérieur'})`,
                    refreshRow
                );

                scoresDiv.appendChild(homeInput);
                scoresDiv.appendChild(sepSpan);
                scoresDiv.appendChild(awayInput);
                actionsContainer.appendChild(scoresDiv);
            }

            const btnDeleteMatch = document.createElement('button');
            btnDeleteMatch.type = 'button';
            btnDeleteMatch.className = 'btn-rank-delete';
            btnDeleteMatch.textContent = 'Supprimer';
            btnDeleteMatch.addEventListener('click', () => removeCalendarMatch(sectionId, matchIndex));
            actionsContainer.appendChild(btnDeleteMatch);

            row.appendChild(infoDiv);
            row.appendChild(actionsContainer);

            updateMatchStatusVisual(row, badgeEl, match, now, sectionId);
            container.appendChild(row);
        });
    }

    /**
     * Supprime un match du calendrier local d'une section et met à jour l'interface.
     * @param {string} sectionId
     * @param {number} index
     * @returns {void}
     */
    function removeCalendarMatch(sectionId, index) {
        if (!siteData.match_calendars || !Array.isArray(siteData.match_calendars[sectionId])) return;
        if (index < 0 || index >= siteData.match_calendars[sectionId].length) return;
        siteData.match_calendars[sectionId].splice(index, 1);
        renderCalendarAdmin();
        updateCalendarMissingBadge();
        const statusEl = document.getElementById('ics-import-status');
        if (statusEl) {
            statusEl.textContent = 'Match supprimé localement. Cliquez sur « Sauvegarder toutes les modifications » pour enregistrer.';
            statusEl.style.color = 'var(--dark-burgundy)';
        }
    }
    window.removeCalendarMatch = removeCalendarMatch;

    const btnClearCalendarSection = document.getElementById('btn-clear-calendar-section');
    if (btnClearCalendarSection) {
        btnClearCalendarSection.addEventListener('click', () => {
            const select = document.getElementById('calendar-section-select');
            const sectionId = select ? select.value : '';
            if (!sectionId) return;
            const currentMatches =
                siteData.match_calendars && Array.isArray(siteData.match_calendars[sectionId])
                    ? siteData.match_calendars[sectionId]
                    : [];
            if (currentMatches.length === 0) {
                alert('Aucun match à supprimer pour cette section.');
                return;
            }
            const sectionLabel = select.options[select.selectedIndex] ? select.options[select.selectedIndex].textContent : sectionId;
            if (!confirm(`Confirmer la suppression de tous les matchs (${currentMatches.length}) de la section « ${sectionLabel} » ?`)) {
                return;
            }
            if (!siteData.match_calendars) siteData.match_calendars = {};
            siteData.match_calendars[sectionId] = [];
            renderCalendarAdmin();
            updateCalendarMissingBadge();
            const statusEl = document.getElementById('ics-import-status');
            if (statusEl) {
                statusEl.textContent = `Section « ${sectionLabel} » vidée localement. Cliquez sur « Sauvegarder toutes les modifications » pour enregistrer.`;
                statusEl.style.color = 'var(--dark-burgundy)';
            }
        });
    }

    const calendarSectionSelect = document.getElementById('calendar-section-select');
    if (calendarSectionSelect) {
        calendarSectionSelect.addEventListener('change', () => {
            renderCalendarAdmin();
        });
    }

    /**
     * Formate le message récapitulatif après un import ICS selon les catégories mises à jour.
     * @param {object} resData
     * @param {string} targetSection
     * @returns {string}
     */
    function formatImportSummaryMessage(resData, targetSection) {
        const sectionsList = getCalendarSectionsList();
        const labelFor = (id) => {
            const found = sectionsList.find(s => s && s.id === id);
            return found ? found.name : id;
        };

        const rawCounts = resData.counts_by_section || resData.imported_by_section || null;
        if (rawCounts && typeof rawCounts === 'object') {
            const parts = Object.keys(rawCounts)
                .filter(k => Number(rawCounts[k]) > 0)
                .map(k => `${labelFor(k)} (${rawCounts[k]})`);
            if (parts.length > 0) {
                return `Calendrier importé avec succès : ${parts.join(', ')}.`;
            }
        }

        if (resData.match_calendars && typeof resData.match_calendars === 'object') {
            const parts = Object.keys(resData.match_calendars)
                .filter(k => Array.isArray(resData.match_calendars[k]) && resData.match_calendars[k].length > 0)
                .map(k => `${labelFor(k)} (${resData.match_calendars[k].length})`);
            if (parts.length > 0) {
                return `Calendrier importé avec succès : ${parts.join(', ')}.`;
            }
        }

        if (targetSection !== 'auto') {
            const count =
                siteData.match_calendars && Array.isArray(siteData.match_calendars[targetSection])
                    ? siteData.match_calendars[targetSection].length
                    : (resData.count || 0);
            return `Calendrier importé avec succès pour ${labelFor(targetSection)} (${count} match(s)).`;
        }

        return 'Calendrier importé avec succès.';
    }

    const btnImportIcs = document.getElementById('btn-import-ics');
    if (btnImportIcs) {
        btnImportIcs.addEventListener('click', async () => {
            const fileInputIcs = document.getElementById('ics-file-input');
            const statusEl = document.getElementById('ics-import-status');
            const importTargetEl = document.getElementById('ics-import-target');
            const displaySelectEl = document.getElementById('calendar-section-select');
            const targetSection = (importTargetEl && importTargetEl.value) ? importTargetEl.value : 'auto';

            if (!fileInputIcs || !fileInputIcs.files || fileInputIcs.files.length === 0) {
                alert('Veuillez sélectionner un fichier .ics à importer.');
                return;
            }

            const formData = new FormData();
            formData.append('file', fileInputIcs.files[0]);
            formData.append('section_id', targetSection);
            formData.append('section', targetSection);

            btnImportIcs.disabled = true;
            if (statusEl) {
                statusEl.textContent = 'Importation en cours...';
                statusEl.style.color = 'var(--text-dark)';
            }

            try {
                const resData = await fetchJson('/api/calendar/import_ics', {
                    method: 'POST',
                    body: formData
                });

                if (resData.match_calendars && typeof resData.match_calendars === 'object') {
                    siteData.match_calendars = resData.match_calendars;
                } else if (Array.isArray(resData.matches) && targetSection !== 'auto') {
                    if (!siteData.match_calendars) siteData.match_calendars = {};
                    siteData.match_calendars[targetSection] = resData.matches;
                } else {
                    const freshData = await fetchJson('/api/data');
                    siteData.match_calendars = freshData.match_calendars || {};
                }

                if (
                    targetSection !== 'auto' &&
                    displaySelectEl &&
                    Array.from(displaySelectEl.options).some(opt => opt.value === targetSection)
                ) {
                    displaySelectEl.value = targetSection;
                }

                fileInputIcs.value = '';
                renderCalendarAdmin();
                updateCalendarMissingBadge();
                if (statusEl) {
                    statusEl.textContent = formatImportSummaryMessage(resData, targetSection);
                    statusEl.style.color = 'green';
                }
            } catch (err) {
                console.error('Erreur import ICS:', err);
                if (statusEl) {
                    statusEl.textContent = `Erreur : ${err.message}`;
                    statusEl.style.color = '#dc3545';
                }
            } finally {
                btnImportIcs.disabled = false;
            }
        });
    }

    /**
     * Affiche la liste des actualités administrables.
     * @returns {void}
     */
    function renderNewsAdmin() {
        const newsList = document.getElementById('admin-news-list');
        newsList.innerHTML = '';
        if(!siteData.news) siteData.news = [];
        siteData.news.forEach((n, idx) => {
            let imgTag = n.image ? `<img src="${n.image}" style="height:40px; border-radius:4px; vertical-align:middle; margin-right:10px;">` : '';
            newsList.innerHTML += `
                <div style="border-bottom:1px solid #ccc; margin-bottom:10px; padding-bottom:10px;">
                    ${imgTag}<strong>${n.title}</strong> (${n.date}) <button class="btn-join" style="padding:2px 10px; font-size:12px; background:red; margin-left:10px;" onclick="window.removeNews(${idx})">X</button>
                    <p style="font-size:12px;">${n.content}</p>
                </div>
            `;
        });
    }

    /**
     * Affiche la liste des albums photos administrables.
     * @returns {void}
     */
    function renderPhotosAdmin() {
        const photoList = document.getElementById('admin-photos-list');
        photoList.innerHTML = '';
        if(!siteData.photos) siteData.photos = [];
        siteData.photos.forEach((p, idx) => {
            photoList.innerHTML += `
                <div style="border-bottom:1px solid #ccc; margin-bottom:10px; padding-bottom:10px;">
                    <strong>${p.title}</strong> - <a href="${p.link}" target="_blank">Lien</a> <button class="btn-join" style="padding:2px 10px; font-size:12px; background:red; margin-left:10px;" onclick="window.removePhoto(${idx})">X</button>
                </div>
            `;
        });
    }

    /**
     * Affiche les annonces de covoiturage et leurs réservations pour modération.
     * @returns {void}
     */
    function renderCarpoolsAdmin() {
        const carpoolList = document.getElementById('admin-carpool-list');
        if(!carpoolList) return;
        carpoolList.innerHTML = '';
        if(!siteData.carpools) siteData.carpools = [];
        siteData.carpools.forEach((c, idx) => {
            let resHtml = '';
            if(c.reservations && c.reservations.length > 0) {
                resHtml = `<ul style="margin-top: 5px; padding-left: 20px; color: #555;">`;
                c.reservations.forEach(r => {
                    resHtml += `<li><strong>${r.name}</strong> (${r.contact})</li>`;
                });
                resHtml += `</ul>`;
            }
            carpoolList.innerHTML += `
                <div style="border-bottom:1px solid #ccc; margin-bottom:10px; padding-bottom:10px; font-size: 14px;">
                    <strong>${c.route}</strong> (${c.date}) - <em>${c.type === 'offer' ? 'Offre' : 'Recherche'}</em> par ${c.name}
                    <button class="btn-join" style="padding:2px 10px; font-size:12px; background:red; margin-left:10px;" onclick="window.removeCarpool(${idx})">Supprimer</button>
                    <br><span style="opacity:0.7">Contact: ${c.contact} | Places restantes: ${c.seats}</span>
                    ${resHtml}
                </div>
            `;
        });
    }

    window.removeNews = function(idx) {
        siteData.news.splice(idx, 1);
        renderNewsAdmin();
    };

    window.removePhoto = function(idx) {
        siteData.photos.splice(idx, 1);
        renderPhotosAdmin();
    };

    window.removeCarpool = function(idx) {
        siteData.carpools.splice(idx, 1);
        renderCarpoolsAdmin();
    };

    /**
     * Synchronise les valeurs saisies dans le tableau de classement vers `siteData.rankings`.
     * @returns {void}
     */
    function syncRankingInputs() {
        const list = getActiveRankingList();
        document.querySelectorAll('.r-name').forEach(inp => {
            const idx = inp.dataset.idx;
            if (list[idx]) list[idx].equipe = inp.value;
        });
        document.querySelectorAll('.r-pts').forEach(inp => {
            const idx = inp.dataset.idx;
            if (list[idx]) list[idx].pts = parseInt(inp.value, 10) || 0;
        });
        document.querySelectorAll('.r-j').forEach(inp => {
            const idx = inp.dataset.idx;
            if (list[idx]) list[idx].j = parseInt(inp.value, 10) || 0;
        });
        document.querySelectorAll('.r-diff').forEach(inp => {
            const idx = inp.dataset.idx;
            if (list[idx]) list[idx].diff = inp.value;
        });
        list.forEach((team, index) => {
            team.pos = index + 1;
        });
    }

    function createRankingCellInput(className, type, value, index) {
        const input = document.createElement('input');
        input.type = type;
        input.className = className;
        input.value = value !== undefined && value !== null ? String(value) : '';
        input.dataset.idx = String(index);
        return input;
    }

    /**
     * Affiche le tableau de classement éditable de la catégorie active.
     * @returns {void}
     */
    function renderRankingAdmin() {
        const tbody = document.getElementById('admin-ranking-body');
        if (!tbody) return;
        const list = getActiveRankingList();
        tbody.innerHTML = '';

        if (list.length === 0) {
            const emptyTr = document.createElement('tr');
            const emptyTd = document.createElement('td');
            emptyTd.colSpan = 6;
            emptyTd.style.textAlign = 'center';
            emptyTd.style.fontStyle = 'italic';
            emptyTd.style.color = '#666';
            emptyTd.textContent = 'Aucune équipe dans ce classement. Ajoutez une équipe ou pré-remplissez depuis le calendrier ICS.';
            emptyTr.appendChild(emptyTd);
            tbody.appendChild(emptyTr);
            return;
        }

        list.forEach((team, index) => {
            team.pos = index + 1;
            const tr = document.createElement('tr');

            const tdPos = document.createElement('td');
            tdPos.style.whiteSpace = 'nowrap';
            const posStrong = document.createElement('strong');
            posStrong.textContent = String(index + 1);

            const btnUp = document.createElement('button');
            btnUp.type = 'button';
            btnUp.className = 'btn-rank-move';
            btnUp.textContent = '▲';
            btnUp.disabled = index === 0;
            btnUp.style.cssText = 'cursor:pointer; margin-left: 6px; padding: 2px 6px; font-size: 11px;';
            btnUp.addEventListener('click', () => window.moveRanking(index, -1));

            const btnDown = document.createElement('button');
            btnDown.type = 'button';
            btnDown.className = 'btn-rank-move';
            btnDown.textContent = '▼';
            btnDown.disabled = index === list.length - 1;
            btnDown.style.cssText = 'cursor:pointer; margin-left: 3px; padding: 2px 6px; font-size: 11px;';
            btnDown.addEventListener('click', () => window.moveRanking(index, 1));

            tdPos.appendChild(posStrong);
            tdPos.appendChild(btnUp);
            tdPos.appendChild(btnDown);

            const tdName = document.createElement('td');
            tdName.appendChild(createRankingCellInput('txt-input r-name', 'text', team.equipe || '', index));

            const tdPts = document.createElement('td');
            tdPts.appendChild(createRankingCellInput('r-pts', 'number', team.pts ?? 0, index));

            const tdJ = document.createElement('td');
            tdJ.appendChild(createRankingCellInput('r-j', 'number', team.j ?? 0, index));

            const tdDiff = document.createElement('td');
            tdDiff.appendChild(createRankingCellInput('r-diff', 'text', team.diff ?? '0', index));

            const tdActions = document.createElement('td');
            const btnDel = document.createElement('button');
            btnDel.type = 'button';
            btnDel.className = 'btn-rank-delete';
            btnDel.textContent = 'Supprimer';
            btnDel.addEventListener('click', () => window.removeRankingTeam(index));
            tdActions.appendChild(btnDel);

            tr.appendChild(tdPos);
            tr.appendChild(tdName);
            tr.appendChild(tdPts);
            tr.appendChild(tdJ);
            tr.appendChild(tdDiff);
            tr.appendChild(tdActions);
            tbody.appendChild(tr);
        });
    }

    window.moveRanking = function(index, dir) {
        syncRankingInputs();
        const list = getActiveRankingList();
        const targetIndex = index + dir;
        if (targetIndex < 0 || targetIndex >= list.length) return;
        const temp = list[index];
        list[index] = list[targetIndex];
        list[targetIndex] = temp;
        renderRankingAdmin();
    };

    window.removeRankingTeam = function(index) {
        syncRankingInputs();
        const list = getActiveRankingList();
        if (index < 0 || index >= list.length) return;
        list.splice(index, 1);
        renderRankingAdmin();
    };

    const rankingSectionSelect = document.getElementById('ranking-section-select');
    if (rankingSectionSelect) {
        rankingSectionSelect.addEventListener('change', () => {
            syncRankingInputs();
            currentRankingSection = rankingSectionSelect.value || 'seniors';
            const statusEl = document.getElementById('ranking-seed-status');
            if (statusEl) statusEl.textContent = '';
            renderRankingAdmin();
        });
    }

    const btnAddRankingTeam = document.getElementById('btn-add-ranking-team');
    if (btnAddRankingTeam) {
        btnAddRankingTeam.addEventListener('click', () => {
            syncRankingInputs();
            const list = getActiveRankingList();
            list.push({
                pos: list.length + 1,
                equipe: 'Nouvelle équipe',
                pts: 0,
                j: 0,
                diff: '0',
                logo: ''
            });
            renderRankingAdmin();
        });
    }

    const btnSeedRankingIcs = document.getElementById('btn-seed-ranking-ics');
    if (btnSeedRankingIcs) {
        btnSeedRankingIcs.addEventListener('click', () => {
            syncRankingInputs();
            const statusEl = document.getElementById('ranking-seed-status');
            const matches =
                siteData.match_calendars && Array.isArray(siteData.match_calendars[currentRankingSection])
                    ? siteData.match_calendars[currentRankingSection]
                    : [];

            if (matches.length === 0) {
                if (statusEl) {
                    statusEl.textContent = 'Aucun match ICS trouvé pour cette catégorie.';
                    statusEl.style.color = '#dc3545';
                }
                return;
            }

            const list = getActiveRankingList();
            const existingNames = new Set(
                list.map(t => (t.equipe || '').trim().toLowerCase()).filter(Boolean)
            );
            let addedCount = 0;

            matches.forEach(m => {
                [m.team_home, m.team_away].forEach(rawName => {
                    const cleanName = (rawName || '').trim();
                    if (!cleanName) return;
                    const normalized = cleanName.toLowerCase();
                    if (!existingNames.has(normalized)) {
                        existingNames.add(normalized);
                        list.push({
                            pos: list.length + 1,
                            equipe: cleanName,
                            pts: 0,
                            j: 0,
                            diff: '0',
                            logo: ''
                        });
                        addedCount += 1;
                    }
                });
            });

            renderRankingAdmin();
            if (statusEl) {
                statusEl.textContent = addedCount > 0
                    ? `${addedCount} équipe(s) ajoutée(s) depuis le calendrier ICS.`
                    : 'Toutes les équipes du calendrier ICS sont déjà présentes dans ce classement.';
                statusEl.style.color = addedCount > 0 ? 'green' : 'var(--text-dark)';
            }
        });
    }

    /**
     * Affiche les messages reçus depuis la page Support.
     * @returns {void}
     */
    function renderSupportAdmin() {
        const supportList = document.getElementById('admin-support-list');
        if(!supportList) return;
        supportList.innerHTML = '';
        if(!siteData.support_messages || siteData.support_messages.length === 0) {
            supportList.innerHTML = '<p style="color: #666; font-style: italic;">Aucun message reçu pour le moment.</p>';
            return;
        }
        siteData.support_messages.forEach((msg, idx) => {
            const badge = msg.public_post 
                ? '<span style="background: #28a745; color: white; padding: 2px 8px; border-radius: 4px; font-size: 11px; margin-left: 8px;">Public (FAQ)</span>'
                : '<span style="background: #6c757d; color: white; padding: 2px 8px; border-radius: 4px; font-size: 11px; margin-left: 8px;">Privé</span>';
            supportList.innerHTML += `
                <div style="border: 1px solid #ccc; background: #fff; border-radius: 6px; padding: 12px; margin-bottom: 12px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                        <div>
                            <strong>${msg.name}</strong> <small style="color: #666;">(${msg.date || "Date inconnue"})</small> ${badge}
                            <span style="margin-left: 10px; color: #555; font-size: 13px;">Sujet : <em>${msg.subject}</em></span>
                        </div>
                        <button class="btn-join" style="padding: 3px 10px; font-size: 12px; background: red;" onclick="window.removeSupportMessage(${idx})">Supprimer</button>
                    </div>
                    <p style="margin: 0; font-size: 14px; white-space: pre-wrap; color: #333;">${msg.message}</p>
                </div>
            `;
        });
    }

    /**
     * Affiche les questions/réponses de la FAQ publique.
     * @returns {void}
     */
    function renderFaqAdmin() {
        const faqList = document.getElementById('admin-faq-list');
        if(!faqList) return;
        faqList.innerHTML = '';
        if(!siteData.faq || siteData.faq.length === 0) {
            faqList.innerHTML = '<p style="color: #666; font-style: italic;">Aucune question dans la FAQ pour le moment.</p>';
            return;
        }
        siteData.faq.forEach((item, idx) => {
            faqList.innerHTML += `
                <div style="border-bottom: 1px solid #ccc; margin-bottom: 12px; padding-bottom: 10px;">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <strong style="color: var(--primary-burgundy); font-size: 15px;">Q : ${item.question}</strong>
                        <button class="btn-join" style="padding: 2px 10px; font-size: 12px; background: red;" onclick="window.removeFaq(${idx})">Supprimer</button>
                    </div>
                    <div style="font-size: 13px; color: #444; margin-top: 4px;">
                        <strong>${item.author_role} :</strong> ${item.answer}
                    </div>
                </div>
            `;
        });
    }

    window.removeSupportMessage = function(idx) {
        if(confirm("Confirmer la suppression de ce message ?")) {
            siteData.support_messages.splice(idx, 1);
            renderSupportAdmin();
        }
    };

    window.removeFaq = function(idx) {
        if(confirm("Confirmer la suppression de cette question de la FAQ ?")) {
            siteData.faq.splice(idx, 1);
            renderFaqAdmin();
        }
    };

    const btnAddFaq = document.getElementById('btn-add-faq');
    if(btnAddFaq) {
        btnAddFaq.addEventListener('click', () => {
            const q = document.getElementById('new-faq-question').value.trim();
            const r = document.getElementById('new-faq-role').value.trim();
            const a = document.getElementById('new-faq-answer').value.trim();
            if(q && a) {
                if(!siteData.faq) siteData.faq = [];
                siteData.faq.push({
                    question: q,
                    author_role: r || "Gestionnaire",
                    answer: a
                });
                renderFaqAdmin();
                document.getElementById('new-faq-question').value = '';
                document.getElementById('new-faq-role').value = '';
                document.getElementById('new-faq-answer').value = '';
            } else {
                alert("Veuillez renseigner au moins la question et la réponse.");
            }
        });
    }

    document.getElementById('btn-add-news').addEventListener('click', () => {
        const t = document.getElementById('new-news-title').value;
        const d = document.getElementById('new-news-date').value;
        const c = document.getElementById('new-news-content').value;
        const i = document.getElementById('new-news-image').value;
        if(t && c) {
            siteData.news.unshift({title: t, date: d, content: c, image: i});
            renderNewsAdmin();
            document.getElementById('new-news-title').value = '';
            document.getElementById('new-news-date').value = '';
            document.getElementById('new-news-content').value = '';
            document.getElementById('new-news-image').value = '';
            document.getElementById('news-image-preview').style.display = 'none';
            document.getElementById('news-dropzone').style.display = 'block';
        }
    });

    // Gestion de l'upload d'image via Drag & Drop
    const dropzone = document.getElementById('news-dropzone');
    const fileInput = document.getElementById('news-file-input');

    dropzone.addEventListener('click', () => fileInput.click());

    dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.style.backgroundColor = '#eaeaea';
    });
    dropzone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        dropzone.style.backgroundColor = '#fdfdfd';
    });
    const dropzoneText = document.createElement('span');
    dropzoneText.textContent = 'Glissez-déposez une image ici ou cliquez pour sélectionner';
    dropzone.insertBefore(dropzoneText, fileInput);

    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.style.backgroundColor = '#fdfdfd';
        if(e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleImageUpload(e.dataTransfer.files[0]);
        }
    });
    fileInput.addEventListener('change', (e) => {
        if(e.target.files && e.target.files.length > 0) {
            handleImageUpload(e.target.files[0]);
        }
    });

    /**
     * Téléverse une image d'actualité vers `/api/upload` et met à jour l'aperçu.
     * @param {File} file
     * @returns {void}
     */
    function handleImageUpload(file) {
        dropzoneText.textContent = 'Upload en cours...';
        const formData = new FormData();
        formData.append('file', file);
        fetch('/api/upload', {
            method: 'POST',
            body: formData
        })
        .then(res => res.json())
        .then(data => {
            if(data.success) {
                document.getElementById('new-news-image').value = data.url;
                document.getElementById('news-image-preview-img').src = data.url;
                document.getElementById('news-image-preview').style.display = 'block';
                document.getElementById('news-dropzone').style.display = 'none';
                dropzoneText.textContent = 'Glissez-déposez une image ici ou cliquez pour sélectionner';
            } else {
                alert("Erreur lors de l'upload : " + data.error);
                dropzoneText.textContent = 'Glissez-déposez une image ici ou cliquez pour sélectionner';
            }
        })
        .catch(err => {
            console.error(err);
            alert("Erreur lors de l'upload");
            dropzoneText.textContent = 'Glissez-déposez une image ici ou cliquez pour sélectionner';
        });
    }

    document.getElementById('btn-add-photo').addEventListener('click', () => {
        const t = document.getElementById('new-photo-title').value;
        const l = document.getElementById('new-photo-link').value;
        if(t && l) {
            if(!siteData.photos) siteData.photos = [];
            siteData.photos.unshift({title: t, link: l});
            renderPhotosAdmin();
            document.getElementById('new-photo-title').value = '';
            document.getElementById('new-photo-link').value = '';
        }
    });

    document.getElementById('save-data-btn').addEventListener('click', () => {
        // Collecter score
        if(!siteData.last_match) siteData.last_match = {};
        siteData.last_match.team_home = document.getElementById('score-team-home').value;
        siteData.last_match.logo_home = document.getElementById('score-logo-home').value;
        siteData.last_match.score_home = parseInt(document.getElementById('score-home-val').value, 10) || 0;
        
        siteData.last_match.team_away = document.getElementById('score-team-away').value;
        siteData.last_match.logo_away = document.getElementById('score-logo-away').value;
        siteData.last_match.score_away = parseInt(document.getElementById('score-away-val').value, 10) || 0;
        
        const veoInput = document.getElementById('score-veo-link');
        if (veoInput) {
            siteData.last_match.veo_link = veoInput.value;
        }
        siteData.last_match.summary = document.getElementById('score-summary').value;

        // Collecter Prochain Match
        if(!siteData.next_match) siteData.next_match = {};
        siteData.next_match.date = document.getElementById('next-match-date').value;
        siteData.next_match.team_home = document.getElementById('next-team-home').value;
        siteData.next_match.team_away = document.getElementById('next-team-away').value;
        siteData.next_match.program_link = document.getElementById('next-program-link').value;

        // Collecter classement et organigramme
        syncRankingInputs();
        ensureRankingsInitialized();
        siteData.ranking = Array.isArray(siteData.rankings.seniors) ? siteData.rankings.seniors : [];
        syncOrganigrammeInputs();

        // Envoyer au serveur
        const msg = document.getElementById('save-msg');
        msg.textContent = "Sauvegarde en cours...";
        msg.style.color = "var(--text-dark)";

        fetchJson('/api/data', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(siteData)
        })
        .then(data => {
            if(data.success) {
                msg.textContent = "Modifications enregistrées avec succès !";
                msg.style.color = "green";
                setTimeout(() => msg.textContent = "", 3000);
            } else {
                msg.textContent = "Erreur lors de la sauvegarde.";
                msg.style.color = "red";
            }
        })
        .catch(err => {
            console.error('Erreur sauvegarde:', err);
            msg.textContent = `Erreur : ${err.message}`;
            msg.style.color = "red";
        });
    });
});

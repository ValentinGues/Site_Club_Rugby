/**
 * @fileoverview Utilitaires partagés pour la gestion des calendriers ICS,
 * la résolution des matchs par section et la correspondance des logos d'équipes.
 */
(function (root) {
    /**
     * Convertit une date (Date, timestamp ou chaîne ISO) en timestamp ms.
     * @param {Date|number|string} [value]
     * @returns {number}
     */
    function toTimestamp(value) {
        if (value instanceof Date) return value.getTime();
        if (typeof value === 'number') return value;
        if (typeof value === 'string' && value.trim()) return Date.parse(value);
        return Date.now();
    }

    /**
     * Vérifie si un match dispose des deux scores renseignés (0 étant valide).
     * @param {object|null|undefined} match
     * @returns {boolean}
     */
    function hasValidScores(match) {
        if (!match) return false;
        const h = match.score_home;
        const a = match.score_away;
        if (h === null || h === undefined || h === '') return false;
        if (a === null || a === undefined || a === '') return false;
        return !Number.isNaN(Number(h)) && !Number.isNaN(Number(a));
    }

    /**
     * Détermine si un match est passé ou en cours (start_iso <= now).
     * @param {object|null|undefined} match
     * @param {Date|number|string} [now]
     * @returns {boolean}
     */
    function isMatchPast(match, now) {
        if (!match || !match.start_iso) return false;
        const matchTime = Date.parse(match.start_iso);
        const nowTime = toTimestamp(now);
        if (Number.isNaN(matchTime) || Number.isNaN(nowTime)) return false;
        return matchTime <= nowTime;
    }

    /**
     * Détermine si un match passé n'a pas encore ses deux scores saisis.
     * Les plateaux École de Rugby ('ecole-de-rugby') n'ont jamais de score.
     * @param {object|null|undefined} match
     * @param {Date|number|string} [now]
     * @param {string} [sectionId]
     * @returns {boolean}
     */
    function isMatchMissingScore(match, now, sectionId) {
        if (sectionId === 'ecole-de-rugby') return false;
        if (!isMatchPast(match, now)) return false;
        return (
            match.score_home === null ||
            match.score_home === undefined ||
            match.score_home === '' ||
            match.score_away === null ||
            match.score_away === undefined ||
            match.score_away === ''
        );
    }

    /**
     * Compte le nombre total de matchs passés sans score sur toutes les sections
     * (en excluant l'École de Rugby).
     * @param {object|null|undefined} siteData
     * @param {Date|number|string} [now]
     * @returns {number}
     */
    function countAllMissingScores(siteData, now) {
        const calendars = siteData && siteData.match_calendars;
        if (!calendars || typeof calendars !== 'object') return 0;
        const refNow = now !== undefined ? now : new Date();
        let count = 0;
        Object.keys(calendars).forEach((sectionId) => {
            if (sectionId === 'ecole-de-rugby') return;
            const list = calendars[sectionId];
            if (!Array.isArray(list)) return;
            list.forEach((m) => {
                if (isMatchMissingScore(m, refNow, sectionId)) {
                    count += 1;
                }
            });
        });
        return count;
    }

    /**
     * Résout { nextMatch, lastMatch } pour une section à une date donnée,
     * en priorité depuis siteData.match_calendars[sectionId], sinon fallback
     * sur section.next_match / section.last_match (ou siteData.* pour seniors).
     * @param {object|null|undefined} siteData
     * @param {string} sectionId
     * @param {Date|number|string} [now]
     * @returns {{ nextMatch: object|null, lastMatch: object|null }}
     */
    function resolveSectionMatches(siteData, sectionId, now) {
        const refNow = now !== undefined ? now : new Date();
        const nowTime = toTimestamp(refNow);
        const calendar =
            siteData &&
            siteData.match_calendars &&
            Array.isArray(siteData.match_calendars[sectionId])
                ? siteData.match_calendars[sectionId]
                : null;

        if (calendar && calendar.length > 0) {
            const timed = calendar
                .map((m) => ({
                    match: m,
                    time: m && m.start_iso ? Date.parse(m.start_iso) : NaN
                }))
                .filter((item) => !Number.isNaN(item.time))
                .sort((a, b) => a.time - b.time);

            let lastMatch = null;
            let nextMatch = null;

            for (let i = 0; i < timed.length; i += 1) {
                if (timed[i].time <= nowTime) {
                    lastMatch = timed[i].match;
                } else if (!nextMatch) {
                    nextMatch = timed[i].match;
                }
            }

            return { nextMatch, lastMatch };
        }

        const sections = siteData && Array.isArray(siteData.sections) ? siteData.sections : [];
        const section = sections.find((s) => s && s.id === sectionId) || null;

        const nextMatch =
            (section && section.next_match) ||
            (sectionId === 'seniors' && siteData ? siteData.next_match : null) ||
            null;
        const lastMatch =
            (section && section.last_match) ||
            (sectionId === 'seniors' && siteData ? siteData.last_match : null) ||
            null;

        return { nextMatch, lastMatch };
    }

    /**
     * Normalise un nom d'équipe (minuscules, sans accents, espaces simples).
     * @param {string} name
     * @returns {string}
     */
    function normalizeTeamKey(name) {
        return String(name || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, ' ')
            .trim();
    }

    const TEAM_LOGO_RULES = [
        { test: (norm) => norm.includes('bordeaux e c') || norm.includes('bordeaux ec') || /\bbec\b/.test(norm), logo: 'Logo/Logo_Principale.jpeg' },
        { test: (norm) => norm.includes('libourn'), logo: 'Logo/RCL.png' },
        { test: (norm) => norm.includes('rhetais'), logo: 'Logo/rhetais.png' },
        { test: (norm) => norm.includes('bouscat'), logo: 'Logo/Le Bouscat.jpeg' },
        { test: (norm) => norm.includes('angerien'), logo: 'Logo/angerien.jpg' },
        { test: (norm) => norm.includes('pimpine'), logo: 'Logo/Pimpine.png' },
        { test: (norm) => norm.includes('royan'), logo: 'Logo/Royan Saujon Rugby.jpg' },
        { test: (norm) => norm.includes('nieuil'), logo: "Logo/nieuil L'espoir.jpeg" },
        { test: (norm) => norm.includes('cestad'), logo: 'Logo/Cestadais.png' },
        { test: (norm) => norm.includes('medoc'), logo: 'Logo/Pays_Médoc_Rugby_(logo).svg' }
    ];

    /**
     * Résout le chemin du logo d'une équipe depuis un logo explicite, les classements
     * de siteData ou la table de correspondance des logos locaux.
     * @param {string} teamName
     * @param {string} [explicitLogo]
     * @param {object} [siteData]
     * @returns {string}
     */
    function resolveTeamLogo(teamName, explicitLogo, siteData) {
        if (typeof explicitLogo === 'string' && explicitLogo.trim()) {
            return explicitLogo.trim();
        }

        const normName = normalizeTeamKey(teamName);
        if (!normName) return '';

        const rankingTeams = [];
        if (siteData && Array.isArray(siteData.ranking)) {
            rankingTeams.push(...siteData.ranking);
        }
        if (siteData && siteData.rankings && typeof siteData.rankings === 'object') {
            Object.keys(siteData.rankings).forEach((key) => {
                if (Array.isArray(siteData.rankings[key])) {
                    rankingTeams.push(...siteData.rankings[key]);
                }
            });
        }

        for (let i = 0; i < rankingTeams.length; i += 1) {
            const t = rankingTeams[i];
            if (!t || !t.logo || !t.equipe) continue;
            if (normalizeTeamKey(t.equipe) === normName) {
                return t.logo;
            }
        }

        for (let i = 0; i < rankingTeams.length; i += 1) {
            const t = rankingTeams[i];
            if (!t || !t.logo || !t.equipe) continue;
            const normTeam = normalizeTeamKey(t.equipe);
            if (normTeam.length >= 4 && normName.length >= 4 && (normName.includes(normTeam) || normTeam.includes(normName))) {
                return t.logo;
            }
        }

        for (let i = 0; i < TEAM_LOGO_RULES.length; i += 1) {
            if (TEAM_LOGO_RULES[i].test(normName)) {
                return TEAM_LOGO_RULES[i].logo;
            }
        }

        return '';
    }

    const api = {
        hasValidScores,
        isMatchPast,
        isMatchMissingScore,
        countAllMissingScores,
        resolveSectionMatches,
        resolveTeamLogo
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }

    if (root) {
        root.CalendarUtils = api;
        root.hasValidScores = hasValidScores;
        root.isMatchPast = isMatchPast;
        root.isMatchMissingScore = isMatchMissingScore;
        root.countAllMissingScores = countAllMissingScores;
        root.resolveSectionMatches = resolveSectionMatches;
        root.resolveTeamLogo = resolveTeamLogo;
    }
})(typeof window !== 'undefined' ? window : globalThis);

/**
 * @fileoverview Utilitaires partagés pour l'organigramme du BEC Rugby
 * (définition des pôles, valeurs par défaut, regroupement et initiales).
 */
(function (root) {
    const ORGANIGRAMME_POLES = [
        {
            id: 'administration',
            title: 'Administration & Bureau Directeur',
            badge: 'Gouvernance',
            badgeClass: ''
        },
        {
            id: 'entraineurs',
            title: 'Entraîneurs & Staff Sportif',
            badge: 'Compétition',
            badgeClass: ''
        },
        {
            id: 'ecole',
            title: 'École de Rugby (1 Étoile ★)',
            badge: 'Labellisée FFR 1 Étoile ★',
            badgeClass: 'badge-gold'
        },
        {
            id: 'commissions',
            title: 'Commissions & Vie du Club',
            badge: 'Vie Associative',
            badgeClass: ''
        }
    ];

    const DEFAULT_ORGANIGRAMME_MEMBERS = [
        {
            pole: 'administration',
            name: 'À renseigner',
            role: 'Président(e)'
        },
        {
            pole: 'administration',
            name: 'À renseigner',
            role: 'Secrétaire Général(e)'
        },
        {
            pole: 'administration',
            name: 'À renseigner',
            role: 'Trésorier(ère)'
        },
        {
            pole: 'entraineurs',
            name: 'À renseigner',
            role: 'Entraîneurs Séniors (Régionale 1 & Réserve)'
        },
        {
            pole: 'entraineurs',
            name: 'À renseigner',
            role: 'Entraîneurs Juniors M19'
        },
        {
            pole: 'entraineurs',
            name: 'À renseigner',
            role: 'Entraîneurs Cadets M16'
        },
        {
            pole: 'ecole',
            name: 'À renseigner',
            role: 'Responsable École de Rugby (1★)'
        },
        {
            pole: 'commissions',
            name: 'À renseigner',
            role: 'Intendance & Partenariats'
        }
    ];

    /**
     * Retourne la liste des membres de l'organigramme depuis siteData
     * ou une copie de la liste par défaut si absente/vide.
     * @param {object|null|undefined} siteData
     * @returns {Array<object>}
     */
    function getOrganigrammeList(siteData) {
        if (siteData && Array.isArray(siteData.organigramme) && siteData.organigramme.length > 0) {
            return siteData.organigramme.map((m) => ({
                pole: (m && m.pole) || 'administration',
                name: (m && m.name) || '',
                role: (m && m.role) || '',
                photo: (m && m.photo) || ''
            }));
        }
        return DEFAULT_ORGANIGRAMME_MEMBERS.map((m) => ({ ...m }));
    }

    /**
     * Regroupe une liste de membres selon l'ordre officiel des pôles.
     * @param {Array<object>} members
     * @returns {Array<{ pole: object, members: Array<object> }>}
     */
    function groupOrganigrammeByPole(members) {
        const list = Array.isArray(members) ? members : [];
        const groupsMap = {};
        ORGANIGRAMME_POLES.forEach((pole) => {
            groupsMap[pole.id] = [];
        });

        list.forEach((member) => {
            if (!member) return;
            const poleId = groupsMap[member.pole] ? member.pole : 'commissions';
            groupsMap[poleId].push(member);
        });

        return ORGANIGRAMME_POLES.map((pole) => ({
            pole,
            members: groupsMap[pole.id]
        }));
    }

    /**
     * Calcule les initiales d'un nom (ex. "Jean Dupont" -> "JD").
     * @param {string} name
     * @returns {string}
     */
    function getMemberInitials(name) {
        const cleaned = String(name || '').trim();
        if (!cleaned || cleaned.toLowerCase().includes('renseigner')) {
            return 'BEC';
        }
        const parts = cleaned.split(/\s+/).filter(Boolean);
        if (parts.length === 1) {
            return parts[0].slice(0, 2).toUpperCase();
        }
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }

    const api = {
        ORGANIGRAMME_POLES,
        DEFAULT_ORGANIGRAMME_MEMBERS,
        getOrganigrammeList,
        groupOrganigrammeByPole,
        getMemberInitials
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }

    if (root) {
        root.OrganigrammeUtils = api;
        root.ORGANIGRAMME_POLES = ORGANIGRAMME_POLES;
        root.DEFAULT_ORGANIGRAMME_MEMBERS = DEFAULT_ORGANIGRAMME_MEMBERS;
        root.getOrganigrammeList = getOrganigrammeList;
        root.groupOrganigrammeByPole = groupOrganigrammeByPole;
        root.getMemberInitials = getMemberInitials;
    }
})(typeof window !== 'undefined' ? window : globalThis);

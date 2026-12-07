/**
 * @fileoverview Logique JavaScript dynamique pour la page Qui sommes-nous & Organigramme.
 */

document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('organigramme-container');
    if (!container) return;

    /**
     * Construit l'avatar DOM d'un membre (photo ou initiales en repli).
     * @param {object} member
     * @returns {HTMLDivElement}
     */
    function createAvatarElement(member) {
        const avatar = document.createElement('div');
        avatar.className = 'org-member-avatar';
        const initials = getMemberInitials(member.name);

        if (member.photo) {
            const img = document.createElement('img');
            img.src = member.photo;
            img.alt = member.name || 'Membre BEC Rugby';
            img.className = 'org-member-avatar-img';
            img.addEventListener('error', () => {
                avatar.textContent = initials;
            });
            avatar.appendChild(img);
        } else {
            avatar.textContent = initials;
        }

        return avatar;
    }

    /**
     * Génère les cartes de l'organigramme regroupées par pôle.
     * @param {Array<object>} members
     * @returns {void}
     */
    function renderOrganigramme(members) {
        const grouped = groupOrganigrammeByPole(members);
        container.innerHTML = '';

        grouped.forEach(({ pole, members: poleMembers }) => {
            const card = document.createElement('article');
            card.className = 'org-card';

            const header = document.createElement('div');
            header.className = 'org-card-header';

            const title = document.createElement('h3');
            title.className = 'org-card-title';
            title.textContent = pole.title;

            const badge = document.createElement('span');
            badge.className = pole.badgeClass ? `org-card-badge ${pole.badgeClass}` : 'org-card-badge';
            badge.textContent = pole.badge;

            header.appendChild(title);
            header.appendChild(badge);
            card.appendChild(header);

            const list = document.createElement('div');
            list.className = 'org-members-list';

            if (poleMembers.length === 0) {
                const emptyNote = document.createElement('p');
                emptyNote.className = 'org-member-empty';
                emptyNote.textContent = 'Postes à compléter prochainement.';
                list.appendChild(emptyNote);
            } else {
                poleMembers.forEach((member) => {
                    const row = document.createElement('div');
                    row.className = 'org-member-row';

                    const avatar = createAvatarElement(member);

                    const info = document.createElement('div');
                    info.className = 'org-member-info';

                    const nameEl = document.createElement('div');
                    nameEl.className = 'org-member-name';
                    nameEl.textContent = (member.name || '').trim() || 'À renseigner';

                    const roleEl = document.createElement('div');
                    roleEl.className = 'org-member-role';
                    roleEl.textContent = (member.role || '').trim() || 'Membre du club';

                    info.appendChild(nameEl);
                    info.appendChild(roleEl);

                    row.appendChild(avatar);
                    row.appendChild(info);
                    list.appendChild(row);
                });
            }

            card.appendChild(list);
            container.appendChild(card);
        });
    }

    fetchJson('/api/data')
        .then((data) => {
            renderOrganigramme(getOrganigrammeList(data));
        })
        .catch((err) => {
            console.warn('Chargement organigramme depuis API impossible, utilisation des valeurs par défaut :', err);
            renderOrganigramme(getOrganigrammeList(null));
        });
});

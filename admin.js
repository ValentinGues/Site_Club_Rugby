document.addEventListener('DOMContentLoaded', () => {
    const loginSection = document.getElementById('login-section');
    const dashboardSection = document.getElementById('dashboard-section');
    const loginForm = document.getElementById('login-form');
    const loginError = document.getElementById('login-error');
    
    let siteData = {};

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

    function showDashboard() {
        loginSection.style.display = 'none';
        dashboardSection.style.display = 'block';
        loadData();
    }

    function loadData() {
        fetch('/api/data')
            .then(res => res.json())
            .then(data => {
                siteData = data;
                populateForm();
            });
    }

    function populateForm() {
        if(!siteData.last_match) return;
        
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

        // Remplir le Prochain Match
        if(siteData.next_match) {
            document.getElementById('next-match-date').value = siteData.next_match.date || "";
            document.getElementById('next-team-home').value = siteData.next_match.team_home || "";
            document.getElementById('next-team-away').value = siteData.next_match.team_away || "";
            document.getElementById('next-program-link').value = siteData.next_match.program_link || "";
        }

        // Remplir le classement avec boutons de réorganisation
        renderRankingAdmin();

        // Remplir Actualités
        renderNewsAdmin();

        // Remplir Photos
        renderPhotosAdmin();
        
        // Remplir Covoiturage
        renderCarpoolsAdmin();

        // Remplir Support & FAQ
        renderSupportAdmin();
        renderFaqAdmin();
    }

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

    function syncRankingInputs() {
        document.querySelectorAll('.r-name').forEach(inp => {
            const idx = inp.dataset.idx;
            if (siteData.ranking && siteData.ranking[idx]) siteData.ranking[idx].equipe = inp.value;
        });
        document.querySelectorAll('.r-pts').forEach(inp => {
            const idx = inp.dataset.idx;
            if (siteData.ranking && siteData.ranking[idx]) siteData.ranking[idx].pts = parseInt(inp.value, 10) || 0;
        });
        document.querySelectorAll('.r-j').forEach(inp => {
            const idx = inp.dataset.idx;
            if (siteData.ranking && siteData.ranking[idx]) siteData.ranking[idx].j = parseInt(inp.value, 10) || 0;
        });
        document.querySelectorAll('.r-diff').forEach(inp => {
            const idx = inp.dataset.idx;
            if (siteData.ranking && siteData.ranking[idx]) siteData.ranking[idx].diff = inp.value;
        });
    }

    function renderRankingAdmin() {
        const tbody = document.getElementById('admin-ranking-body');
        if(!tbody) return;
        tbody.innerHTML = '';
        if(siteData.ranking) {
            siteData.ranking.forEach((team, index) => {
                team.pos = index + 1;
                tbody.innerHTML += `
                    <tr>
                        <td style="white-space: nowrap;">
                            <strong>${index + 1}</strong>
                            <button type="button" class="btn-rank-move" onclick="window.moveRanking(${index}, -1)" ${index === 0 ? 'disabled' : ''} style="cursor:pointer; margin-left: 6px; padding: 2px 6px; font-size: 11px;">▲</button>
                            <button type="button" class="btn-rank-move" onclick="window.moveRanking(${index}, 1)" ${index === siteData.ranking.length - 1 ? 'disabled' : ''} style="cursor:pointer; padding: 2px 6px; font-size: 11px;">▼</button>
                        </td>
                        <td><input type="text" class="txt-input r-name" value="${team.equipe}" data-idx="${index}"></td>
                        <td><input type="number" class="r-pts" value="${team.pts}" data-idx="${index}"></td>
                        <td><input type="number" class="r-j" value="${team.j}" data-idx="${index}"></td>
                        <td><input type="text" class="r-diff" value="${team.diff}" data-idx="${index}"></td>
                    </tr>
                `;
            });
        }
    }

    window.moveRanking = function(index, dir) {
        syncRankingInputs();
        const targetIndex = index + dir;
        if(targetIndex < 0 || targetIndex >= siteData.ranking.length) return;
        const temp = siteData.ranking[index];
        siteData.ranking[index] = siteData.ranking[targetIndex];
        siteData.ranking[targetIndex] = temp;
        renderRankingAdmin();
    };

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

        // Collecter classement
        syncRankingInputs();

        // Envoyer au serveur
        const msg = document.getElementById('save-msg');
        msg.textContent = "Sauvegarde en cours...";
        msg.style.color = "var(--text-dark)";

        fetch('/api/data', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(siteData)
        })
        .then(res => res.json())
        .then(data => {
            if(data.success) {
                msg.textContent = "Modifications enregistrées avec succès !";
                msg.style.color = "green";
                setTimeout(() => msg.textContent = "", 3000);
            } else {
                msg.textContent = "Erreur lors de la sauvegarde.";
                msg.style.color = "red";
            }
        });
    });
});

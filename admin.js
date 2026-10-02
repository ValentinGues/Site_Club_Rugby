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
        document.getElementById('score-team-home').value = siteData.last_match.team_home;
        document.getElementById('score-logo-home').value = siteData.last_match.logo_home;
        document.getElementById('score-home-val').value = siteData.last_match.score_home;
        
        document.getElementById('score-team-away').value = siteData.last_match.team_away;
        document.getElementById('score-logo-away').value = siteData.last_match.logo_away;
        document.getElementById('score-away-val').value = siteData.last_match.score_away;
        
        document.getElementById('score-veo-link').value = siteData.last_match.veo_link;
        document.getElementById('score-summary').value = siteData.last_match.summary || "";

        // Remplir le classement
        const tbody = document.getElementById('admin-ranking-body');
        tbody.innerHTML = '';
        if(siteData.ranking) {
            siteData.ranking.forEach((team, index) => {
                tbody.innerHTML += `
                    <tr>
                        <td>${index + 1}</td>
                        <td><input type="text" class="txt-input r-name" value="${team.equipe}" data-idx="${index}"></td>
                        <td><input type="number" class="r-pts" value="${team.pts}" data-idx="${index}"></td>
                        <td><input type="number" class="r-j" value="${team.j}" data-idx="${index}"></td>
                        <td><input type="text" class="r-diff" value="${team.diff}" data-idx="${index}"></td>
                    </tr>
                `;
            });
        }

        // Remplir Actualités
        renderNewsAdmin();

        // Remplir Photos
        renderPhotosAdmin();
        
        // Remplir Covoiturage
        renderCarpoolsAdmin();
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
        siteData.last_match.team_home = document.getElementById('score-team-home').value;
        siteData.last_match.logo_home = document.getElementById('score-logo-home').value;
        siteData.last_match.score_home = parseInt(document.getElementById('score-home-val').value);
        
        siteData.last_match.team_away = document.getElementById('score-team-away').value;
        siteData.last_match.logo_away = document.getElementById('score-logo-away').value;
        siteData.last_match.score_away = parseInt(document.getElementById('score-away-val').value);
        
        siteData.last_match.veo_link = document.getElementById('score-veo-link').value;
        siteData.last_match.summary = document.getElementById('score-summary').value;

        // Collecter classement
        document.querySelectorAll('.r-name').forEach(inp => {
            const idx = inp.dataset.idx;
            siteData.ranking[idx].equipe = inp.value;
        });
        document.querySelectorAll('.r-pts').forEach(inp => {
            const idx = inp.dataset.idx;
            siteData.ranking[idx].pts = parseInt(inp.value);
        });
        document.querySelectorAll('.r-j').forEach(inp => {
            const idx = inp.dataset.idx;
            siteData.ranking[idx].j = parseInt(inp.value);
        });
        document.querySelectorAll('.r-diff').forEach(inp => {
            const idx = inp.dataset.idx;
            siteData.ranking[idx].diff = inp.value;
        });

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

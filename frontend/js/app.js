/**
 * @fileoverview Scène 3D Three.js (ballon de rugby + particules de terre) synchronisée au scroll via GSAP.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('canvas3d');
const scene = new THREE.Scene();
scene.background = null;

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 0, 20);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);

const ambientLight = new THREE.AmbientLight(0xffffff, 4); 
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 5);
directionalLight.position.set(10, 10, 15);
scene.add(directionalLight);

const fillLight = new THREE.DirectionalLight(0xfff0dd, 3);
fillLight.position.set(-10, -5, 10);
scene.add(fillLight);

// Group global pour placer/incliner le ballon sur l'écran
const ballGroup = new THREE.Group();
scene.add(ballGroup);

// --- Système de Particules FINES (Terre / Herbe) ---
let dirtParticles;
const dirtCount = 150;
const dirtGeometry = new THREE.BufferGeometry();
const dirtPositions = new Float32Array(dirtCount * 3);
const dirtColors = new Float32Array(dirtCount * 3);
const dirtVelocities = []; 
const dirtLifetimes = [];
const dirtMaxLife = [];

const colorDirt1 = new THREE.Color(0x3a2311); // Terre
const colorDirt2 = new THREE.Color(0x5c3a21); // Terre claire
const colorGrass = new THREE.Color(0x2d4c1e); // Herbe

for(let i=0; i<dirtCount; i++) {
    dirtPositions[i*3] = 0;
    dirtPositions[i*3+1] = 0;
    dirtPositions[i*3+2] = 0;
    
    dirtVelocities.push({ x: 0, y: 0, z: 0 });
    
    // Décalage pour un flux continu
    dirtLifetimes.push(Math.random() * 80); 
    dirtMaxLife.push(30 + Math.random() * 40);
    
    const rand = Math.random();
    let c = colorDirt1;
    if(rand > 0.5) c = colorDirt2;
    if(rand > 0.8) c = colorGrass;
    
    dirtColors[i*3] = c.r;
    dirtColors[i*3+1] = c.g;
    dirtColors[i*3+2] = c.b;
}

dirtGeometry.setAttribute('position', new THREE.BufferAttribute(dirtPositions, 3));
dirtGeometry.setAttribute('color', new THREE.BufferAttribute(dirtColors, 3));

const dirtMaterial = new THREE.PointsMaterial({
    size: 0.08, // TRÈS FINES particules
    vertexColors: true,
    transparent: true,
    opacity: 0.7, // Subtiles
    sizeAttenuation: true
});

dirtParticles = new THREE.Points(dirtGeometry, dirtMaterial);
scene.add(dirtParticles);

const loader = new GLTFLoader();
loader.load('Modèle3D/old_rugby_ball (1).glb', (gltf) => {
    const ballModel = gltf.scene;
    
    // 1. Calcul de la taille et du centre du modèle
    const box = new THREE.Box3().setFromObject(ballModel);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    
    // 2. Identifier l'axe longitudinal (le plus long)
    let longestAxis = 'x';
    let maxDim = size.x;
    if (size.y > maxDim) { longestAxis = 'y'; maxDim = size.y; }
    if (size.z > maxDim) { longestAxis = 'z'; maxDim = size.z; }

    // 3. Mise à l'échelle massive pour le 1er plan
    const desiredSize = 12;
    const scale = desiredSize / maxDim;
    ballModel.scale.set(scale, scale, scale);
    
    // 4. Création d'un groupe Pivot (dont l'origine (0,0,0) sera le centre exact du ballon)
    const pivotGroup = new THREE.Group();
    // On décale le modèle dans ce pivot pour que le centre géométrique soit au point (0,0,0)
    ballModel.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    pivotGroup.add(ballModel);

    // 5. Inversion des deux sommets du ballon
    // On le tourne de 180° (Math.PI) sur un axe perpendiculaire à l'axe longitudinal
    if (longestAxis === 'x') {
        pivotGroup.rotation.y = Math.PI; 
    } else if (longestAxis === 'y') {
        pivotGroup.rotation.x = Math.PI;
    } else {
        pivotGroup.rotation.x = Math.PI;
    }

    // 6. Ajout au groupe global
    ballGroup.add(pivotGroup);
    
    // 7. Orientation et Angle
    // CALCUL DE L'ANGLE : Puisque nous avons inversé le ballon de 180° à l'étape précédente, 
    // l'avant du ballon est maintenant du côté Négatif de son axe.
    // Pour pointer vers le haut à droite (les poteaux) :
    ballGroup.rotation.z = -Math.PI * 0.8; // Oriente la pointe inversée vers le haut à droite
    ballGroup.rotation.y = Math.PI / 4;    // Pousse la pointe vers l'intérieur (le fond de l'image)
    ballGroup.rotation.x = -Math.PI / 6;   // Roulis pour exposer la belle face du cuir
    
    // 8. Animation de rotation synchronisée au scroll sur l'axe longitudinal
    const rotationProps = { 
        ease: "none",
        scrollTrigger: {
            trigger: "body",
            start: "top top",
            end: "bottom bottom",
            scrub: 2.5 // Inertie augmentée pour lisser le mouvement
        }
    };
    
    // On veut tourner sur l'axe longitudinal. Comme le pivot a conservé les axes locaux, 
    // l'axe longitudinal de pivotGroup correspond toujours à `longestAxis`.
    // Note : On ajoute la rotation courante à la rotation cible pour ne pas casser l'inversion (Math.PI)
    rotationProps[longestAxis] = pivotGroup.rotation[longestAxis] + (Math.PI * 2); // 1 tour complet au lieu de 4
    
    gsap.to(pivotGroup.rotation, rotationProps);
    
}, undefined, (error) => {
    console.error('Erreur de chargement du ballon', error);
});

/**
 * Boucle d'animation WebGL gérant le système de particules et le rendu de la scène.
 * @returns {void}
 */
function animate() {
    requestAnimationFrame(animate);
    
    // Animation subtile de la terre (Trajectoire balistique vers Haut-Droite)
    if (dirtParticles && ballGroup) {
        // Point d'impact en bas à gauche du ballon
        const impactOriginX = ballGroup.position.x - 2.2;
        const impactOriginY = ballGroup.position.y - 2.5;
        const impactOriginZ = ballGroup.position.z + 1; 

        const positions = dirtParticles.geometry.attributes.position.array;
        
        for(let i=0; i<dirtCount; i++) {
            if (dirtLifetimes[i] >= dirtMaxLife[i]) {
                // Respawn au point d'impact
                positions[i*3] = impactOriginX + (Math.random() - 0.5) * 0.4;
                positions[i*3+1] = impactOriginY + (Math.random() - 0.5) * 0.4;
                positions[i*3+2] = impactOriginZ + (Math.random() - 0.5) * 0.4;
                
                // Vitesse vers le Haut (+Y) et Droite (+X) dans le sens du coup de pied
                dirtVelocities[i].x = Math.random() * 0.05 + 0.02; // Droite
                dirtVelocities[i].y = Math.random() * 0.06 + 0.03; // Haut
                dirtVelocities[i].z = (Math.random() - 0.5) * 0.03; 
                
                dirtLifetimes[i] = 0;
            } else {
                positions[i*3] += dirtVelocities[i].x;
                positions[i*3+1] += dirtVelocities[i].y;
                positions[i*3+2] += dirtVelocities[i].z;
                
                // Gravité très faible (elles flottent un peu plus et montent plus haut)
                dirtVelocities[i].y -= 0.0015; 
                // Friction
                dirtVelocities[i].x *= 0.98;
                
                dirtLifetimes[i]++;
            }
        }
        dirtParticles.geometry.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
}
animate();

// Fonction Responsive (Mobile First)
/**
 * Adapte le positionnement du ballon 3D selon la largeur d'écran.
 * @returns {void}
 */
function updateResponsiveLayout() {
    if (window.innerWidth < 768) {
        ballGroup.position.set(0, -3, 0); 
    } else {
        ballGroup.position.set(-5, -2, 5);
    }
}

// Premier appel pour l'initialisation du Layout
updateResponsiveLayout();

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    updateResponsiveLayout(); // Adaptation en temps réel au redimensionnement
});

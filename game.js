import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

let camera, scene, renderer, controls;
let prevTime = performance.now();
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;

init();
animate();

function init() {
    // Scene setup
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000); // Night sky
    scene.fog = new THREE.Fog(0x000000, 10, 100);

    // Camera setup
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.y = 2; // Player height

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x404040); // Soft white light
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.5); // Moonlight
    directionalLight.position.set(1, 1, 0.5).normalize();
    scene.add(directionalLight);

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);

    // Controls
    controls = new PointerLockControls(camera, document.body);

    const blocker = document.getElementById('blocker');
    const instructions = document.getElementById('instructions');
    const ui = document.getElementById('ui');
    const crosshair = document.getElementById('crosshair');

    instructions.addEventListener('click', function () {
        controls.lock();
    });

    controls.addEventListener('lock', function () {
        instructions.style.display = 'none';
        blocker.style.display = 'none';
        ui.style.display = 'block';
        crosshair.style.display = 'block';
    });

    controls.addEventListener('unlock', function () {
        blocker.style.display = 'block';
        instructions.style.display = '';
        ui.style.display = 'none';
        crosshair.style.display = 'none';
    });

    scene.add(controls.getObject());

    const onKeyDown = function (event) {
        switch (event.code) {
            case 'ArrowUp':
            case 'KeyW':
                moveForward = true;
                break;
            case 'ArrowLeft':
            case 'KeyA':
                moveLeft = true;
                break;
            case 'ArrowDown':
            case 'KeyS':
                moveBackward = true;
                break;
            case 'ArrowRight':
            case 'KeyD':
                moveRight = true;
                break;
        }
    };

    const onKeyUp = function (event) {
        switch (event.code) {
            case 'ArrowUp':
            case 'KeyW':
                moveForward = false;
                break;
            case 'ArrowLeft':
            case 'KeyA':
                moveLeft = false;
                break;
            case 'ArrowDown':
            case 'KeyS':
                moveBackward = false;
                break;
            case 'ArrowRight':
            case 'KeyD':
                moveRight = false;
                break;
        }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);

    // Simple Ground
    const groundGeometry = new THREE.PlaneGeometry(1000, 1000);
    const groundMaterial = new THREE.MeshPhongMaterial({ color: 0x223322, depthWrite: false }); // Dark green ground
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    // Build Environment
    buildEnvironment(scene);

    // Spawn initial elements
    spawnCrystals(scene);

    window.addEventListener('resize', onWindowResize);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    requestAnimationFrame(animate);

    const time = performance.now();

    if (controls.isLocked === true) {
        const delta = (time - prevTime) / 1000;

        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;

        direction.z = Number(moveForward) - Number(moveBackward);
        direction.x = Number(moveRight) - Number(moveLeft);
        direction.normalize(); // this ensures consistent movements in all directions

        const speed = 40.0; // Player speed

        if (moveForward || moveBackward) velocity.z -= direction.z * speed * delta;
        if (moveLeft || moveRight) velocity.x -= direction.x * speed * delta;

        controls.moveRight(-velocity.x * delta);
        controls.moveForward(-velocity.z * delta);

        // Keep player above ground
        if (controls.getObject().position.y < 2) {
            controls.getObject().position.y = 2;
        }

        // Gameplay loop
        updateGameplay(delta);
    }

    prevTime = time;
    renderer.render(scene, camera);
}

// Function to build environment
function buildEnvironment(scene) {
    // 1. Mountains
    const mountainGeo = new THREE.ConeGeometry(50, 100, 4);
    const mountainMat = new THREE.MeshPhongMaterial({ color: 0x333333, flatShading: true });

    for (let i = 0; i < 20; i++) {
        const mountain = new THREE.Mesh(mountainGeo, mountainMat);
        const angle = (i / 20) * Math.PI * 2;
        const radius = 150 + Math.random() * 50;
        mountain.position.x = Math.cos(angle) * radius;
        mountain.position.z = Math.sin(angle) * radius;
        mountain.position.y = 50; // Half height
        mountain.rotation.y = Math.random() * Math.PI;
        scene.add(mountain);
    }

    // 2. Forest (Trees)
    const trunkGeo = new THREE.CylinderGeometry(0.5, 0.5, 3);
    const trunkMat = new THREE.MeshPhongMaterial({ color: 0x4a2e00 });
    const leavesGeo = new THREE.ConeGeometry(3, 8, 5);
    const leavesMat = new THREE.MeshPhongMaterial({ color: 0x004400, flatShading: true });

    for (let i = 0; i < 200; i++) {
        const tree = new THREE.Group();

        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 1.5;
        tree.add(trunk);

        const leaves = new THREE.Mesh(leavesGeo, leavesMat);
        leaves.position.y = 6;
        tree.add(leaves);

        // Place outside village, inside mountains
        const angle = Math.random() * Math.PI * 2;
        const radius = 30 + Math.random() * 100;
        tree.position.x = Math.cos(angle) * radius;
        tree.position.z = Math.sin(angle) * radius;

        scene.add(tree);
    }

    // 3. Village (Houses)
    const houseGeo = new THREE.BoxGeometry(8, 6, 8);
    const houseMat = new THREE.MeshPhongMaterial({ color: 0x554433 });
    const roofGeo = new THREE.ConeGeometry(7, 4, 4);
    const roofMat = new THREE.MeshPhongMaterial({ color: 0x222222 });

    for (let i = 0; i < 10; i++) {
        const house = new THREE.Group();

        const body = new THREE.Mesh(houseGeo, houseMat);
        body.position.y = 3;
        house.add(body);

        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.y = 8;
        roof.rotation.y = Math.PI / 4;
        house.add(roof);

        // Place in village center area
        house.position.x = (Math.random() - 0.5) * 40;
        house.position.z = (Math.random() - 0.5) * 40;

        // Ensure not too close to center spawn
        if (Math.abs(house.position.x) < 10 && Math.abs(house.position.z) < 10) {
            house.position.x += 15;
        }

        scene.add(house);
    }
}

// --- Gameplay Elements ---
const crystals = [];
const vampires = [];
let collectedCrystals = 0;
let health = 100;
const totalCrystals = 10;
const raycaster = new THREE.Raycaster();
let lastSpawnTime = 0;

function spawnCrystals(scene) {
    const crystalGeo = new THREE.OctahedronGeometry(0.5);
    const crystalMat = new THREE.MeshPhongMaterial({ color: 0x00ffff, shininess: 100, emissive: 0x004444 });

    for (let i = 0; i < totalCrystals; i++) {
        const crystal = new THREE.Mesh(crystalGeo, crystalMat);
        // Place somewhat randomly in the play area
        crystal.position.x = (Math.random() - 0.5) * 100;
        crystal.position.z = (Math.random() - 0.5) * 100;
        crystal.position.y = 1; // Hover above ground

        // Add a point light to the crystal
        const light = new THREE.PointLight(0x00ffff, 1, 5);
        crystal.add(light);

        scene.add(crystal);
        crystals.push(crystal);
    }
}

function spawnVampire(scene) {
    // Simple vampire representation (tall dark box for now)
    const vampGeo = new THREE.BoxGeometry(1, 2, 1);
    const vampMat = new THREE.MeshPhongMaterial({ color: 0xff0000 }); // Red for danger/vampire
    const vampire = new THREE.Mesh(vampGeo, vampMat);

    // Spawn away from player
    const angle = Math.random() * Math.PI * 2;
    const radius = 50 + Math.random() * 50;
    vampire.position.x = controls.getObject().position.x + Math.cos(angle) * radius;
    vampire.position.z = controls.getObject().position.z + Math.sin(angle) * radius;
    vampire.position.y = 1;

    // Add a hitbox
    vampire.geometry.computeBoundingBox();

    scene.add(vampire);
    vampires.push({ mesh: vampire, speed: 5 + Math.random() * 5, health: 1 });
}

function updateGameplay(delta) {
    if (!controls.isLocked) return;

    const playerPos = controls.getObject().position;

    // Crystal Rotation & Collection
    for (let i = crystals.length - 1; i >= 0; i--) {
        const crystal = crystals[i];
        crystal.rotation.y += delta;
        crystal.rotation.x += delta * 0.5;

        // Check distance for collection
        if (playerPos.distanceTo(crystal.position) < 2) {
            scene.remove(crystal);
            crystals.splice(i, 1);
            collectedCrystals++;
            document.getElementById('crystalCount').innerText = collectedCrystals;

            if (collectedCrystals >= totalCrystals) {
                document.getElementById('win').style.display = 'flex';
                controls.unlock();
            }
        }
    }

    // Vampire Logic
    const currentTime = performance.now();
    if (currentTime - lastSpawnTime > 3000) { // Spawn every 3 seconds
        if (vampires.length < 15) { // Max vampires
            spawnVampire(scene);
        }
        lastSpawnTime = currentTime;
    }

    for (let i = vampires.length - 1; i >= 0; i--) {
        const vampData = vampires[i];
        const vamp = vampData.mesh;

        // Move towards player
        const direction = new THREE.Vector3().subVectors(playerPos, vamp.position);
        direction.y = 0; // Don't move vertically
        direction.normalize();

        vamp.position.addScaledVector(direction, vampData.speed * delta);
        vamp.lookAt(playerPos.x, vamp.position.y, playerPos.z);

        // Check damage
        if (playerPos.distanceTo(vamp.position) < 1.5) {
            health -= 10 * delta; // Take damage over time if close
            document.getElementById('health').innerText = Math.floor(health);

            // Screen flash red effect could go here

            if (health <= 0) {
                document.getElementById('gameover').style.display = 'flex';
                controls.unlock();
            }
        }
    }
}

// Shooting mechanic
document.addEventListener('mousedown', (event) => {
    if (controls.isLocked && event.button === 0) { // Left click
        // Center of screen
        const center = new THREE.Vector2(0, 0);
        raycaster.setFromCamera(center, camera);

        const vampMeshes = vampires.map(v => v.mesh);
        const intersects = raycaster.intersectObjects(vampMeshes);

        if (intersects.length > 0) {
            const hitVamp = intersects[0].object;
            // Find in array and remove
            for (let i = 0; i < vampires.length; i++) {
                if (vampires[i].mesh === hitVamp) {
                    scene.remove(hitVamp);
                    vampires.splice(i, 1);
                    break;
                }
            }
        }
    }
});

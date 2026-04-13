import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

let camera, scene, renderer, controls;

let prevTime = performance.now();
let velocity = new THREE.Vector3();
let direction = new THREE.Vector3();

let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;
let canJump = false;

// For collision and game objects
const objects = [];

let raycaster;
let shootRaycaster;

let crystals = [];
let vampires = [];
let projectiles = [];

let crystalCount = 0;
let health = 100;

init();
animate();

function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050510); // Dark night sky
    scene.fog = new THREE.Fog(0x050510, 10, 100);

    // Moonlight
    const light = new THREE.HemisphereLight(0x222233, 0x111122, 0.5);
    light.position.set(0.5, 1, 0.75);
    scene.add(light);

    const dirLight = new THREE.DirectionalLight(0x555588, 1);
    dirLight.position.set(100, 100, 50);
    dirLight.castShadow = true;
    scene.add(dirLight);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.y = 2; // Player height

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    document.body.appendChild(renderer.domElement);

    controls = new PointerLockControls(camera, document.body);

    const instructions = document.getElementById('instructions');

    instructions.addEventListener('click', function () {
        controls.lock();
    });

    controls.addEventListener('lock', function () {
        instructions.style.display = 'none';
    });

    controls.addEventListener('unlock', function () {
        instructions.style.display = 'flex';
    });

    scene.add(controls.getObject());

    createEnvironment();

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
            case 'Space':
                if (canJump === true) velocity.y += 35;
                canJump = false;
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

    raycaster = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, - 1, 0), 0, 10);

    shootRaycaster = new THREE.Raycaster();

    document.addEventListener('mousedown', onMouseDown);

    window.addEventListener('resize', onWindowResize);
}

function onMouseDown(event) {
    if (controls.isLocked !== true || health <= 0) return;

    // Simple raycast shooting
    shootRaycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

    // Create visual projectile
    const projGeo = new THREE.SphereGeometry(0.2, 8, 8);
    const projMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
    const projectile = new THREE.Mesh(projGeo, projMat);
    projectile.position.copy(camera.position);

    // Slight forward offset to avoid immediate self-collision visually
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    projectile.position.add(dir.clone().multiplyScalar(1));

    projectile.userData = {
        velocity: dir.multiplyScalar(50),
        life: 2.0 // seconds
    };

    scene.add(projectile);
    projectiles.push(projectile);

    // Check hit on vampires instantly for better feel
    const intersects = shootRaycaster.intersectObjects(vampires, false);
    if (intersects.length > 0) {
        const hitVampire = intersects[0].object;
        hitVampire.userData.health -= 1;

        // Flash red
        hitVampire.material.color.setHex(0xff0000);
        setTimeout(() => {
            if (hitVampire.parent) hitVampire.material.color.setHex(0x111111); // Restore color
        }, 100);

        if (hitVampire.userData.health <= 0) {
            scene.remove(hitVampire);
            vampires.splice(vampires.indexOf(hitVampire), 1);
        }
    }
}

function createEnvironment() {
    // Ground
    const groundGeometry = new THREE.PlaneGeometry(400, 400);
    // Dark grassy/dirt texture substitute
    const groundMaterial = new THREE.MeshLambertMaterial({ color: 0x1a2b1a });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = - Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    objects.push(ground); // Simple flat ground

    // Mountains
    createMountains();

    // Forest
    createForest();

    // Village
    createVillage();

    // Crystals
    createCrystals();

    // Initial Vampires
    for (let i = 0; i < 5; i++) {
        spawnVampire();
    }
}

function createCrystals() {
    const crystalGeo = new THREE.OctahedronGeometry(1);
    const crystalMat = new THREE.MeshStandardMaterial({
        color: 0x00ffff,
        emissive: 0x008888,
        transparent: true,
        opacity: 0.8
    });

    for (let i = 0; i < 10; i++) {
        const crystal = new THREE.Mesh(crystalGeo, crystalMat);

        // Random position
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.random() * 80; // Keep within reachable area
        crystal.position.set(Math.cos(angle) * radius, 1.5, Math.sin(angle) * radius);

        // Add point light
        const light = new THREE.PointLight(0x00ffff, 1, 10);
        crystal.add(light);

        scene.add(crystal);
        crystals.push(crystal);
    }
}

function spawnVampire() {
    const vampGeo = new THREE.CapsuleGeometry(1, 4, 4, 8);
    const vampMat = new THREE.MeshLambertMaterial({ color: 0x111111 }); // Dark, tall figures
    const vampire = new THREE.Mesh(vampGeo, vampMat);

    // Spawn away from center
    const angle = Math.random() * Math.PI * 2;
    const radius = 60 + Math.random() * 60;
    vampire.position.set(Math.cos(angle) * radius, 2.5, Math.sin(angle) * radius);

    vampire.castShadow = true;
    vampire.userData = { health: 3 };

    scene.add(vampire);
    vampires.push(vampire);
}

function createMountains() {
    const mountainGeo = new THREE.ConeGeometry(50, 100, 4);
    const mountainMat = new THREE.MeshLambertMaterial({ color: 0x111111 }); // Dark mountains

    for (let i = 0; i < 20; i++) {
        const mountain = new THREE.Mesh(mountainGeo, mountainMat);
        const angle = (i / 20) * Math.PI * 2;
        const radius = 180 + Math.random() * 20;
        mountain.position.x = Math.cos(angle) * radius;
        mountain.position.z = Math.sin(angle) * radius;
        mountain.position.y = 50;
        mountain.rotation.y = Math.random() * Math.PI;
        mountain.castShadow = true;
        scene.add(mountain);
    }
}

function createForest() {
    const treeGeo = new THREE.CylinderGeometry(0.5, 0.5, 5, 8);
    const treeMat = new THREE.MeshLambertMaterial({ color: 0x221100 });
    const leafGeo = new THREE.ConeGeometry(3, 10, 8);
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x0f2b0f });

    // Place trees outside the village (radius 40 to 150)
    for (let i = 0; i < 200; i++) {
        const angle = Math.random() * Math.PI * 2;
        const radius = 40 + Math.random() * 110;

        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;

        const trunk = new THREE.Mesh(treeGeo, treeMat);
        trunk.position.set(x, 2.5, z);
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        scene.add(trunk);

        const leaves = new THREE.Mesh(leafGeo, leafMat);
        leaves.position.set(x, 8, z);
        leaves.castShadow = true;
        scene.add(leaves);

        // Simple bounding box for collisions
        trunk.geometry.computeBoundingBox();
        const bbox = new THREE.Box3().setFromObject(trunk);
        objects.push(trunk);
    }
}

function createVillage() {
    const houseGeo = new THREE.BoxGeometry(8, 6, 8);
    const houseMat = new THREE.MeshLambertMaterial({ color: 0x332211 });
    const roofGeo = new THREE.ConeGeometry(7, 4, 4);
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x111111 });

    // Place some houses in the center
    for (let i = 0; i < 10; i++) {
        const x = (Math.random() - 0.5) * 60;
        const z = (Math.random() - 0.5) * 60;

        // Keep center somewhat clear for spawn
        if (Math.abs(x) < 10 && Math.abs(z) < 10) continue;

        const house = new THREE.Mesh(houseGeo, houseMat);
        house.position.set(x, 3, z);
        house.castShadow = true;
        house.receiveShadow = true;
        scene.add(house);
        objects.push(house);

        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.set(x, 8, z);
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        scene.add(roof);
    }
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    requestAnimationFrame(animate);

    const time = performance.now();
    const delta = (time - prevTime) / 1000;

    if (controls.isLocked === true && health > 0) {

        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;
        velocity.y -= 9.8 * 100.0 * delta; // 100.0 = mass

        direction.z = Number(moveForward) - Number(moveBackward);
        direction.x = Number(moveRight) - Number(moveLeft);
        direction.normalize(); // this ensures consistent movements in all directions

        if (moveForward || moveBackward) velocity.z -= direction.z * 400.0 * delta;
        if (moveLeft || moveRight) velocity.x -= direction.x * 400.0 * delta;

        raycaster.ray.origin.copy(controls.getObject().position);
        raycaster.ray.origin.y -= 2; // Offset to feet

        const intersections = raycaster.intersectObjects(objects, false);
        const onObject = intersections.length > 0;

        if (onObject === true) {
            velocity.y = Math.max(0, velocity.y);
            canJump = true;
        }

        // Apply simple boundary collision (just keep within radius)
        const pos = controls.getObject().position;
        if (Math.sqrt(pos.x * pos.x + pos.z * pos.z) > 180) {
            velocity.x = 0;
            velocity.z = 0;
            // Push back slightly
            pos.x *= 0.99;
            pos.z *= 0.99;
        }

        controls.moveRight(-velocity.x * delta);
        controls.moveForward(-velocity.z * delta);

        controls.getObject().position.y += (velocity.y * delta); // new behavior

        if (controls.getObject().position.y < 2) {
            velocity.y = 0;
            controls.getObject().position.y = 2;
            canJump = true;
        }

        // Handle Game Logic
        updateGameLogic(delta);
    } else if (health <= 0) {
        document.getElementById('instructions').style.display = 'flex';
        document.getElementById('instructions').innerHTML = '<div class="content"><h1 style="color:red;">GAME OVER</h1><p>The vampires got you.</p><p>Refresh to try again.</p></div>';
        controls.unlock();
    } else if (crystalCount >= 10) {
        document.getElementById('instructions').style.display = 'flex';
        document.getElementById('instructions').innerHTML = '<div class="content"><h1 style="color:cyan;">YOU WIN</h1><p>You collected all the crystals!</p></div>';
        controls.unlock();
    }

    prevTime = time;

    renderer.render(scene, camera);
}

function updateGameLogic(delta) {
    const playerPos = controls.getObject().position;

    // Update Crystals
    for (let i = crystals.length - 1; i >= 0; i--) {
        const c = crystals[i];
        c.rotation.y += delta;
        c.position.y = 1.5 + Math.sin(performance.now() * 0.003) * 0.2;

        if (playerPos.distanceTo(c.position) < 2) {
            scene.remove(c);
            crystals.splice(i, 1);
            crystalCount++;
            document.getElementById('crystal-count').innerText = crystalCount;
        }
    }

    // Update Vampires
    for (let i = vampires.length - 1; i >= 0; i--) {
        const v = vampires[i];

        // Move towards player
        const dir = new THREE.Vector3().subVectors(playerPos, v.position);
        dir.y = 0; // Don't fly
        dir.normalize();

        const speed = 10;
        v.position.add(dir.multiplyScalar(speed * delta));
        v.lookAt(playerPos.x, v.position.y, playerPos.z);

        // Check player damage
        if (playerPos.distanceTo(v.position) < 2) {
            health -= 20 * delta;
            document.getElementById('health').innerText = Math.floor(Math.max(0, health));
        }
    }

    // Spawn more vampires over time
    if (Math.random() < 0.01 && vampires.length < 15) {
        spawnVampire();
    }

    // Update Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.position.add(p.userData.velocity.clone().multiplyScalar(delta));
        p.userData.life -= delta;

        if (p.userData.life <= 0) {
            scene.remove(p);
            projectiles.splice(i, 1);
        }
    }
}
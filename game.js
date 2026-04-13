// Game Setup
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const crystalCountEl = document.getElementById('crystal-count');
const healthCountEl = document.getElementById('health-count');
const gameOverEl = document.getElementById('game-over');
const gameOverTitleEl = document.getElementById('game-over-title');
const gameOverMessageEl = document.getElementById('game-over-message');
const restartBtn = document.getElementById('restart-btn');

// Constants
const WORLD_WIDTH = 2000;
const WORLD_HEIGHT = 2000;
const TOTAL_CRYSTALS = 10;
const VAMPIRE_SPAWN_RATE = 2000; // ms

// Game State
let gameState = {
    isRunning: false,
    crystalsCollected: 0,
    lastTime: 0,
    camera: { x: 0, y: 0 },
    vampireSpawnTimer: 0
};

// Input
const keys = {};
const mouse = { x: 0, y: 0, isDown: false };

window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
});
canvas.addEventListener('mousedown', () => mouse.isDown = true);
canvas.addEventListener('mouseup', () => mouse.isDown = false);
restartBtn.addEventListener('click', initGame);

// Resize handling
function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// --- Game Objects ---

// Basic entity class
class Entity {
    constructor(x, y, radius, color) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.color = color;
    }
    draw(ctx, camX, camY) {
        ctx.beginPath();
        ctx.arc(this.x - camX, this.y - camY, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.closePath();
    }
}

class Player extends Entity {
    constructor(x, y) {
        super(x, y, 15, '#4a90e2');
        this.speed = 300; // px per second
        this.health = 100;
        this.shootCooldown = 0;
        this.shootRate = 0.2; // seconds between shots
    }

    update(dt) {
        // Movement
        let dx = 0; let dy = 0;
        if (keys['w']) dy -= 1;
        if (keys['s']) dy += 1;
        if (keys['a']) dx -= 1;
        if (keys['d']) dx += 1;

        // Normalize diagonal movement
        if (dx !== 0 && dy !== 0) {
            const length = Math.sqrt(dx * dx + dy * dy);
            dx /= length;
            dy /= length;
        }

        this.x += dx * this.speed * dt;
        this.y += dy * this.speed * dt;

        // Clamp to world
        this.x = Math.max(this.radius, Math.min(WORLD_WIDTH - this.radius, this.x));
        this.y = Math.max(this.radius, Math.min(WORLD_HEIGHT - this.radius, this.y));

        // Shooting
        if (this.shootCooldown > 0) this.shootCooldown -= dt;
        if (mouse.isDown && this.shootCooldown <= 0) {
            this.shoot();
            this.shootCooldown = this.shootRate;
        }
    }

    shoot() {
        // Calculate direction from player to mouse (accounting for camera)
        const screenX = this.x - gameState.camera.x;
        const screenY = this.y - gameState.camera.y;
        const dx = mouse.x - screenX;
        const dy = mouse.y - screenY;
        const angle = Math.atan2(dy, dx);

        projectiles.push(new Projectile(this.x, this.y, angle));
    }
}

class Projectile extends Entity {
    constructor(x, y, angle) {
        super(x, y, 4, '#ffff00');
        this.speed = 800;
        this.vx = Math.cos(angle) * this.speed;
        this.vy = Math.sin(angle) * this.speed;
        this.life = 2.0; // seconds
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.life -= dt;
    }
}

class Vampire extends Entity {
    constructor(x, y) {
        super(x, y, 12, '#e74c3c'); // Red vampires
        this.speed = 150;
        this.health = 20;
    }

    update(dt, player) {
        // Move towards player
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        if (dist > 0) {
            this.x += (dx/dist) * this.speed * dt;
            this.y += (dy/dist) * this.speed * dt;
        }

        // Damage player
        if (dist < this.radius + player.radius) {
            player.health -= 20 * dt; // DPS
        }
    }
}

class Crystal extends Entity {
    constructor(x, y) {
        super(x, y, 8, '#9b59b6'); // Purple crystal
        this.pulse = 0;
    }

    update(dt) {
        this.pulse += dt * 5;
        this.radius = 8 + Math.sin(this.pulse) * 2;
    }
}

class Scenery {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type; // 'tree', 'house', 'mountain'
        if (type === 'tree') this.radius = 20;
        if (type === 'house') this.radius = 40;
        if (type === 'mountain') this.radius = 60;
    }

    draw(ctx, camX, camY) {
        ctx.save();
        ctx.translate(this.x - camX, this.y - camY);

        if (this.type === 'tree') {
            ctx.fillStyle = '#27ae60';
            ctx.beginPath(); ctx.arc(0, 0, this.radius, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle = '#2ecc71';
            ctx.beginPath(); ctx.arc(-5, -5, this.radius*0.6, 0, Math.PI*2); ctx.fill();
        } else if (this.type === 'house') {
            ctx.fillStyle = '#7f8c8d';
            ctx.fillRect(-this.radius, -this.radius, this.radius*2, this.radius*2);
            ctx.fillStyle = '#c0392b'; // roof
            ctx.beginPath();
            ctx.moveTo(-this.radius-5, -this.radius);
            ctx.lineTo(0, -this.radius-20);
            ctx.lineTo(this.radius+5, -this.radius);
            ctx.fill();
        } else if (this.type === 'mountain') {
            ctx.fillStyle = '#555';
            ctx.beginPath();
            ctx.moveTo(-this.radius, this.radius);
            ctx.lineTo(0, -this.radius);
            ctx.lineTo(this.radius, this.radius);
            ctx.fill();
            ctx.fillStyle = '#ecf0f1'; // snow cap
            ctx.beginPath();
            ctx.moveTo(-this.radius*0.3, -this.radius*0.4);
            ctx.lineTo(0, -this.radius);
            ctx.lineTo(this.radius*0.3, -this.radius*0.4);
            ctx.lineTo(0, -this.radius*0.2);
            ctx.fill();
        }

        ctx.restore();
    }
}


// --- Global Arrays ---
let player;
let projectiles = [];
let vampires = [];
let crystals = [];
let scenery = [];

// --- Generation ---
function generateWorld() {
    scenery = [];
    crystals = [];

    // Mountains on borders
    for(let i=0; i<WORLD_WIDTH; i+=100) {
        scenery.push(new Scenery(i, 50, 'mountain'));
        scenery.push(new Scenery(i, WORLD_HEIGHT-50, 'mountain'));
    }
    for(let i=0; i<WORLD_HEIGHT; i+=100) {
        scenery.push(new Scenery(50, i, 'mountain'));
        scenery.push(new Scenery(WORLD_WIDTH-50, i, 'mountain'));
    }

    // Village in center
    const cx = WORLD_WIDTH/2;
    const cy = WORLD_HEIGHT/2;
    for(let i=0; i<10; i++) {
        scenery.push(new Scenery(cx + (Math.random()-0.5)*400, cy + (Math.random()-0.5)*400, 'house'));
    }

    // Forest around village
    for(let i=0; i<100; i++) {
        let rx = Math.random() * WORLD_WIDTH;
        let ry = Math.random() * WORLD_HEIGHT;
        // Don't spawn in center
        if (Math.sqrt((rx-cx)**2 + (ry-cy)**2) > 300) {
            scenery.push(new Scenery(rx, ry, 'tree'));
        }
    }

    // Crystals scattered
    for(let i=0; i<TOTAL_CRYSTALS; i++) {
        crystals.push(new Crystal(
            100 + Math.random() * (WORLD_WIDTH-200),
            100 + Math.random() * (WORLD_HEIGHT-200)
        ));
    }
}

function spawnVampire() {
    // Spawn off-screen if possible, or far from player
    let angle = Math.random() * Math.PI * 2;
    let dist = 800; // spawn distance
    let x = player.x + Math.cos(angle) * dist;
    let y = player.y + Math.sin(angle) * dist;

    // clamp to world
    x = Math.max(0, Math.min(WORLD_WIDTH, x));
    y = Math.max(0, Math.min(WORLD_HEIGHT, y));

    vampires.push(new Vampire(x, y));
}

// --- Main Loop ---
function initGame() {
    gameOverEl.classList.add('hidden');

    player = new Player(WORLD_WIDTH/2, WORLD_HEIGHT/2);
    projectiles = [];
    vampires = [];

    generateWorld();

    gameState = {
        isRunning: true,
        crystalsCollected: 0,
        lastTime: performance.now(),
        camera: { x: 0, y: 0 },
        vampireSpawnTimer: 0
    };

    updateUI();
    requestAnimationFrame(gameLoop);
}

function updateUI() {
    crystalCountEl.textContent = gameState.crystalsCollected;
    healthCountEl.textContent = Math.max(0, Math.floor(player.health));
}

function endGame(won) {
    gameState.isRunning = false;
    gameOverEl.classList.remove('hidden');
    gameOverTitleEl.textContent = won ? "You Won!" : "Game Over";
    gameOverMessageEl.textContent = won ? "You collected all crystals and survived!" : "The vampires got you.";
    gameOverTitleEl.style.color = won ? "#2ecc71" : "#e74c3c";
}

function gameLoop(currentTime) {
    if (!gameState.isRunning) return;

    const dt = (currentTime - gameState.lastTime) / 1000; // delta time in seconds
    gameState.lastTime = currentTime;

    // --- Update ---
    player.update(dt);

    // Camera follow player
    gameState.camera.x = player.x - canvas.width / 2;
    gameState.camera.y = player.y - canvas.height / 2;

    // Clamp camera to world bounds
    gameState.camera.x = Math.max(0, Math.min(WORLD_WIDTH - canvas.width, gameState.camera.x));
    gameState.camera.y = Math.max(0, Math.min(WORLD_HEIGHT - canvas.height, gameState.camera.y));

    // Spawn Vampires
    gameState.vampireSpawnTimer += dt * 1000;
    if (gameState.vampireSpawnTimer > VAMPIRE_SPAWN_RATE) {
        spawnVampire();
        gameState.vampireSpawnTimer = 0;
    }

    // Update Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
        let p = projectiles[i];
        p.update(dt);
        if (p.life <= 0) projectiles.splice(i, 1);
    }

    // Update Vampires & Collision with projectiles
    for (let i = vampires.length - 1; i >= 0; i--) {
        let v = vampires[i];
        v.update(dt, player);

        // Projectile hit
        for (let j = projectiles.length - 1; j >= 0; j--) {
            let p = projectiles[j];
            let dist = Math.hypot(v.x - p.x, v.y - p.y);
            if (dist < v.radius + p.radius) {
                v.health -= 10;
                projectiles.splice(j, 1);
                if (v.health <= 0) {
                    vampires.splice(i, 1);
                    break;
                }
            }
        }
    }

    // Update Crystals & Collection
    for (let i = crystals.length - 1; i >= 0; i--) {
        let c = crystals[i];
        c.update(dt);
        let dist = Math.hypot(player.x - c.x, player.y - c.y);
        if (dist < player.radius + c.radius) {
            crystals.splice(i, 1);
            gameState.crystalsCollected++;
            if (gameState.crystalsCollected >= TOTAL_CRYSTALS) {
                endGame(true);
            }
        }
    }

    // Check Death
    if (player.health <= 0) {
        endGame(false);
    }

    updateUI();

    // --- Draw ---
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Ground Grid (optional, for sense of movement)
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    const gridSize = 50;
    const startX = Math.floor(gameState.camera.x / gridSize) * gridSize;
    const startY = Math.floor(gameState.camera.y / gridSize) * gridSize;

    ctx.beginPath();
    for(let x = startX; x < gameState.camera.x + canvas.width; x += gridSize) {
        ctx.moveTo(x - gameState.camera.x, 0);
        ctx.lineTo(x - gameState.camera.x, canvas.height);
    }
    for(let y = startY; y < gameState.camera.y + canvas.height; y += gridSize) {
        ctx.moveTo(0, y - gameState.camera.y);
        ctx.lineTo(canvas.width, y - gameState.camera.y);
    }
    ctx.stroke();

    // Draw Scenery (sort by Y for simple depth)
    scenery.sort((a,b) => a.y - b.y);
    for(let s of scenery) {
        // Simple frustum culling
        if (s.x > gameState.camera.x - 100 && s.x < gameState.camera.x + canvas.width + 100 &&
            s.y > gameState.camera.y - 100 && s.y < gameState.camera.y + canvas.height + 100) {
            s.draw(ctx, gameState.camera.x, gameState.camera.y);
        }
    }

    // Draw Crystals
    for(let c of crystals) c.draw(ctx, gameState.camera.x, gameState.camera.y);

    // Draw Vampires
    for(let v of vampires) v.draw(ctx, gameState.camera.x, gameState.camera.y);

    // Draw Projectiles
    for(let p of projectiles) p.draw(ctx, gameState.camera.x, gameState.camera.y);

    // Draw Player
    player.draw(ctx, gameState.camera.x, gameState.camera.y);

    requestAnimationFrame(gameLoop);
}

// Start Game
initGame();

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x8edcff, 12, 70);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 200);

const worldGroup = new THREE.Group();
scene.add(worldGroup);

const BLOCK_TYPES = {
    dirt: { color: 0x8f6234, label: 'Dirt' },
    grass: { color: 0x4c8c37, label: 'Grass' },
    stone: { color: 0x7d7d7d, label: 'Stone' },
    wood: { color: 0x8e6a3d, label: 'Wood' },
    leaves: { color: 0x3b7b24, label: 'Leaves' },
    sand: { color: 0xe1cb84, label: 'Sand' },
    water: { color: 0x3d92f0, label: 'Water', transparent: true, opacity: 0.72 }
};

const WORLD_SIZE = 20;
const HEIGHT = 12;
const blockSize = 1;
const blocks = {};
const blockMeshes = [];

const materials = {};
const blockGeometry = new THREE.BoxGeometry(blockSize, blockSize, blockSize);
for (const [id, props] of Object.entries(BLOCK_TYPES)) {
    materials[id] = new THREE.MeshStandardMaterial({
        color: props.color,
        transparent: !!props.transparent,
        opacity: props.opacity ?? 1,
        roughness: 0.78,
        metalness: 0.05
    });
}

const player = {
    position: new THREE.Vector3(WORLD_SIZE / 2, 10, WORLD_SIZE / 2),
    velocity: new THREE.Vector3(0, 0, 0),
    rotation: new THREE.Euler(0, 0, 0, 'YXZ'),
    onGround: false,
    health: 100,
    hunger: 100,
    selectedSlot: 0
};

const inventory = [
    { type: 'dirt', count: 64 },
    { type: 'grass', count: 32 },
    { type: 'stone', count: 24 },
    { type: 'wood', count: 16 },
    { type: 'leaves', count: 20 },
    { type: 'sand', count: 28 },
    { type: 'water', count: 0 },
    { type: 'dirt', count: 0 },
    { type: 'grass', count: 0 }
];

const keys = { forward: false, backward: false, left: false, right: false, jump: false };
let pointerLocked = false;
let lastTime = performance.now();

const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.03, 1.03, 1.03)),
    new THREE.LineBasicMaterial({ color: 0xffed6d, transparent: true, opacity: 0.85 })
);
highlight.visible = false;
scene.add(highlight);

const ambientLight = new THREE.HemisphereLight(0xbfd7ff, 0x404050, 0.8);
scene.add(ambientLight);

const sun = new THREE.DirectionalLight(0xffffff, 0.9);
sun.position.set(25, 40, 10);
sun.castShadow = true;
sun.shadow.camera.top = 30;
sun.shadow.camera.bottom = -30;
sun.shadow.camera.left = -30;
sun.shadow.camera.right = 30;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);

const groundPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshBasicMaterial({ color: 0x76c1ff, opacity: 0.25, transparent: true })
);
groundPlane.rotation.x = -Math.PI / 2;
groundPlane.position.y = 0;
scene.add(groundPlane);

tileCamera();

function blockKey(x, y, z) {
    return `${x},${y},${z}`;
}

function isInWorld(x, y, z) {
    return x >= 0 && x < WORLD_SIZE && y >= 0 && y < HEIGHT && z >= 0 && z < WORLD_SIZE;
}

function isSolid(type) {
    return type && type !== 'air' && type !== 'water';
}

function getBlock(x, y, z) {
    const item = blocks[blockKey(x, y, z)];
    return item ? item.type : 'air';
}

function createBlockMesh(type, x, y, z) {
    const mesh = new THREE.Mesh(blockGeometry, materials[type]);
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
}

function setBlock(x, y, z, type) {
    const key = blockKey(x, y, z);
    if (blocks[key]) {
        worldGroup.remove(blocks[key].mesh);
        blockMeshes.splice(blockMeshes.indexOf(blocks[key].mesh), 1);
        delete blocks[key];
    }
    if (type !== 'air') {
        const mesh = createBlockMesh(type, x, y, z);
        blocks[key] = { mesh, type };
        worldGroup.add(mesh);
        blockMeshes.push(mesh);
    }
}

function sampleNoise(x, z) {
    return (Math.sin(x * 0.45) * 0.5 + Math.cos(z * 0.65) * 0.5) * 0.7 +
        (Math.sin(x * 0.14 + z * 0.23) * 0.5);
}

function terrainHeight(x, z) {
    const base = 4 + Math.floor(sampleNoise(x, z) * 2.2 + sampleNoise(x + 7, z + 3) * 1.6);
    return Math.max(3, Math.min(HEIGHT - 2, base));
}

function buildTree(x, z, y) {
    const trunkHeight = 4;
    for (let dy = 0; dy < trunkHeight; dy++) {
        setBlock(x, y + dy, z, 'wood');
    }
    const leafStart = y + trunkHeight - 1;
    for (let lx = -2; lx <= 2; lx++) {
        for (let lz = -2; lz <= 2; lz++) {
            for (let ly = 0; ly <= 2; ly++) {
                const distance = Math.abs(lx) + Math.abs(lz) + ly;
                if (distance < 4 && isInWorld(x + lx, leafStart + ly, z + lz) && getBlock(x + lx, leafStart + ly, z + lz) === 'air') {
                    setBlock(x + lx, leafStart + ly, z + lz, 'leaves');
                }
            }
        }
    }
}

function generateWorld() {
    for (let x = 0; x < WORLD_SIZE; x++) {
        for (let z = 0; z < WORLD_SIZE; z++) {
            const height = terrainHeight(x, z);
            for (let y = 0; y <= height; y++) {
                let type = y < height - 1 ? 'dirt' : 'grass';
                if (y < 2) type = 'stone';
                if (y === 0) type = 'stone';
                setBlock(x, y, z, type);
            }
            if (height < 5) {
                for (let y = height + 1; y <= 4; y++) {
                    setBlock(x, y, z, 'water');
                }
            }
            const treeChance = ((x * 17 + z * 13) % 11) === 0 && height > 4;
            if (treeChance) {
                buildTree(x, z, height + 1);
            }
        }
    }
}

function normalizeInventory() {
    for (let item of inventory) {
        if (item.count < 0) item.count = 0;
    }
}

function addInventory(type, amount) {
    const slot = inventory.find((item) => item.type === type && item.count > 0);
    if (slot) {
        slot.count += amount;
        return;
    }
    const emptySlot = inventory.find((item) => item.count === 0);
    if (emptySlot) {
        emptySlot.type = type;
        emptySlot.count = amount;
    }
}

function getRayHit() {
    const raycaster = new THREE.Raycaster();
    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);
    raycaster.set(camera.position, direction);
    raycaster.far = 6;
    const hit = raycaster.intersectObjects(blockMeshes, false)[0];
    if (!hit) return null;
    const face = hit.face.normal.clone();
    const point = hit.point.clone();

    const blockPos = new THREE.Vector3(
        Math.floor(point.x + 0.5 * face.x),
        Math.floor(point.y + 0.5 * face.y),
        Math.floor(point.z + 0.5 * face.z)
    );
    return { blockPos, face, mesh: hit.object };
}

function setPointerLock(active) {
    if (active) {
        canvas.requestPointerLock();
    } else {
        document.exitPointerLock();
    }
}

function updateInventoryUI() {
    const inventoryContainer = document.getElementById('inventory');
    inventoryContainer.innerHTML = '';
    for (let i = 0; i < 9; i++) {
        const item = inventory[i];
        const slot = document.createElement('div');
        slot.className = 'slot' + (player.selectedSlot === i ? ' active' : '');
        slot.dataset.index = String(i);
        slot.innerHTML = `
            <div class="block-icon block-${item.type}"></div>
            <div class="count">${item.count > 0 ? item.count : ''}</div>
        `;
        slot.addEventListener('click', (event) => {
            player.selectedSlot = Number(event.currentTarget.dataset.index);
            updateInventoryUI();
            updateSelectedName();
        });
        inventoryContainer.appendChild(slot);
    }
    updateSelectedName();
}

function updateSelectedName() {
    const selected = inventory[player.selectedSlot];
    document.getElementById('selected-name').textContent = BLOCK_TYPES[selected.type]?.label || 'Empty';
}

function updateBars() {
    document.getElementById('health-fill').style.width = `${player.health}%`;
    document.getElementById('hunger-fill').style.width = `${player.hunger}%`;
}

function getFloorHeight(x, z) {
    for (let y = HEIGHT - 1; y >= 0; y--) {
        if (isSolid(getBlock(x, y, z))) return y + 1.7;
    }
    return 1.7;
}

function tickPlayer(delta) {
    const speed = 6;
    const direction = new THREE.Vector3();
    if (keys.forward) direction.z -= 1;
    if (keys.backward) direction.z += 1;
    if (keys.left) direction.x -= 1;
    if (keys.right) direction.x += 1;
    direction.normalize();
    direction.applyEuler(new THREE.Euler(0, player.rotation.y, 0));

    const targetVelocity = direction.multiplyScalar(speed * delta);
    player.velocity.x += (targetVelocity.x - player.velocity.x) * 0.16;
    player.velocity.z += (targetVelocity.z - player.velocity.z) * 0.16;

    player.velocity.y -= 18 * delta;

    const proposed = player.position.clone().add(player.velocity);
    const px = Math.floor(proposed.x);
    const pz = Math.floor(proposed.z);
    const floor = getFloorHeight(px, pz);

    if (proposed.y <= floor) {
        proposed.y = floor;
        player.velocity.y = 0;
        player.onGround = true;
    } else {
        player.onGround = false;
    }

    player.position.copy(proposed);
}

function updateHighlight() {
    const hit = getRayHit();
    if (!hit) {
        highlight.visible = false;
        return;
    }
    highlight.visible = true;
    highlight.position.set(hit.blockPos.x + 0.5, hit.blockPos.y + 0.5, hit.blockPos.z + 0.5);
}

function placeBlock() {
    const hit = getRayHit();
    if (!hit) return;
    const placePos = hit.blockPos.clone().add(hit.face);
    if (!isInWorld(placePos.x, placePos.y, placePos.z)) return;
    if (getBlock(placePos.x, placePos.y, placePos.z) !== 'air') return;

    const selected = inventory[player.selectedSlot];
    if (!selected || selected.count <= 0) return;

    if (selected.type === 'water') {
        setBlock(placePos.x, placePos.y, placePos.z, 'water');
    } else {
        setBlock(placePos.x, placePos.y, placePos.z, selected.type);
    }
    selected.count -= 1;
    normalizeInventory();
    updateInventoryUI();
}

function breakBlock() {
    const hit = getRayHit();
    if (!hit) return;
    const targetType = getBlock(hit.blockPos.x, hit.blockPos.y, hit.blockPos.z);
    if (targetType === 'air') return;

    setBlock(hit.blockPos.x, hit.blockPos.y, hit.blockPos.z, 'air');
    addInventory(targetType, 1);
    normalizeInventory();
    updateInventoryUI();
}

canvas.addEventListener('click', () => {
    if (!pointerLocked) setPointerLock(true);
});

document.addEventListener('pointerlockchange', () => {
    pointerLocked = document.pointerLockElement === canvas;
});

document.addEventListener('mousemove', (event) => {
    if (!pointerLocked) return;
    player.rotation.y -= event.movementX * 0.0022;
    player.rotation.x -= event.movementY * 0.0022;
    player.rotation.x = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, player.rotation.x));
});

document.addEventListener('keydown', (event) => {
    switch (event.code) {
        case 'KeyW': keys.forward = true; break;
        case 'KeyS': keys.backward = true; break;
        case 'KeyA': keys.left = true; break;
        case 'KeyD': keys.right = true; break;
        case 'Space': if (player.onGround) { player.velocity.y = 7; player.onGround = false; } break;
        case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': case 'Digit5': case 'Digit6': case 'Digit7': case 'Digit8': case 'Digit9':
            player.selectedSlot = Number(event.code.slice(-1)) - 1;
            updateInventoryUI();
            break;
    }
});

document.addEventListener('keyup', (event) => {
    switch (event.code) {
        case 'KeyW': keys.forward = false; break;
        case 'KeyS': keys.backward = false; break;
        case 'KeyA': keys.left = false; break;
        case 'KeyD': keys.right = false; break;
    }
});

canvas.addEventListener('mousedown', (event) => {
    if (!pointerLocked) return;
    event.preventDefault();
    if (event.button === 0) breakBlock();
    if (event.button === 2) placeBlock();
});

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

function animate() {
    const now = performance.now();
    const delta = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    tickPlayer(delta);
    updateHighlight();
    updateBars();

    camera.position.copy(player.position);
    camera.position.y += 0.25;
    camera.rotation.copy(player.rotation);

    const sunAngle = now * 0.00012;
    sun.position.set(Math.cos(sunAngle) * 40, 28 + Math.sin(sunAngle) * 12, Math.sin(sunAngle) * 40);
    sun.intensity = 0.8 + Math.max(0, Math.sin(sunAngle)) * 0.4;

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
}

function tileCamera() {
    camera.position.copy(player.position);
    camera.rotation.copy(player.rotation);
}

function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', onResize);

generateWorld();
updateInventoryUI();
updateBars();
animate();
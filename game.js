/**
 * NEON PONG - Game Logic
 */

const gameContainer = document.getElementById('game-container');
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const overlay = document.getElementById('overlay');
const gameOverScreen = document.getElementById('game-over');
const playerScoreEl = document.getElementById('player-score');
const aiScoreEl = document.getElementById('ai-score');
const resultText = document.getElementById('result-text');
const finalScoreEl = document.getElementById('final-score');

// Game constants
const CANVAS_WIDTH = 1200;
const CANVAS_HEIGHT = 800;
const PADDLE_WIDTH = 15;
const PADDLE_HEIGHT = 120;
const BALL_SIZE = 12;
const BALL_SPEED_START = 7;
const BALL_SPEED_INC = 0.5;
const MAX_BALL_SPEED = 20;
const AI_SPEED = 6.5; // Slightly slower than initial ball speed
const AI_EASE = 0.12;

// Colors
const COLOR_CYAN = '#00f2ff';
const COLOR_PINK = '#ff00ea';
const COLOR_PURPLE = '#7000ff';
const COLOR_WHITE = '#ffffff';

// State
let gameRunning = false;
let playerScore = 0;
let aiScore = 0;
let shakeTime = 0;
let shakeMagnitude = 0;

// Objects
const player = {
    x: 40,
    y: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2,
    width: PADDLE_WIDTH,
    height: PADDLE_HEIGHT,
    color: COLOR_CYAN,
    score: 0
};

const ai = {
    x: CANVAS_WIDTH - 40 - PADDLE_WIDTH,
    y: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2,
    width: PADDLE_WIDTH,
    height: PADDLE_HEIGHT,
    color: COLOR_PINK,
    score: 0
};

const ball = {
    x: CANVAS_WIDTH / 2,
    y: CANVAS_HEIGHT / 2,
    size: BALL_SIZE,
    dx: BALL_SPEED_START,
    dy: BALL_SPEED_START,
    speed: BALL_SPEED_START,
    color: COLOR_WHITE
};

// Particles
const particles = [];

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = Math.random() * 4 + 2;
        this.dx = (Math.random() - 0.5) * 10;
        this.dy = (Math.random() - 0.5) * 10;
        this.life = 1.0;
        this.decay = Math.random() * 0.02 + 0.02;
    }

    update() {
        this.x += this.dx;
        this.y += this.dy;
        this.life -= this.decay;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

function createParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color));
    }
}

// Sound Synthesis
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(freq, type = 'sine', duration = 0.1) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq / 2, audioCtx.currentTime + duration);

    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

// Initialization
function init() {
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
    resetBall();
    update();
}

function resetBall() {
    ball.x = CANVAS_WIDTH / 2;
    ball.y = CANVAS_HEIGHT / 2;
    ball.speed = BALL_SPEED_START;
    // Random direction
    ball.dx = (Math.random() > 0.5 ? 1 : -1) * ball.speed;
    ball.dy = (Math.random() * 2 - 1) * ball.speed;
}

// Input Handling
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mouseY = e.clientY - rect.top;
    const scaleY = CANVAS_HEIGHT / rect.height;
    player.y = (mouseY * scaleY) - player.height / 2;

    // Boundary check
    if (player.y < 0) player.y = 0;
    if (player.y > CANVAS_HEIGHT - player.height) player.y = CANVAS_HEIGHT - player.height;
});

canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const touchY = e.touches[0].clientY - rect.top;
    const scaleY = CANVAS_HEIGHT / rect.height;
    player.y = (touchY * scaleY) - player.height / 2;

    if (player.y < 0) player.y = 0;
    if (player.y > CANVAS_HEIGHT - player.height) player.y = CANVAS_HEIGHT - player.height;
}, { passive: false });

// Game Logic
function update() {
    if (!gameRunning) return;

    // Ball movement
    ball.x += ball.dx;
    ball.y += ball.dy;

    // AI Logic (Simple tracking with easing)
    const aiCenter = ai.y + ai.height / 2;
    if (aiCenter < ball.y - 35) {
        ai.y += AI_SPEED;
    } else if (aiCenter > ball.y + 35) {
        ai.y -= AI_SPEED;
    }

    // AI Boundary check
    if (ai.y < 0) ai.y = 0;
    if (ai.y > CANVAS_HEIGHT - ai.height) ai.y = CANVAS_HEIGHT - ai.height;

    // Wall collisions
    if (ball.y <= 0 || ball.y + ball.size >= CANVAS_HEIGHT) {
        ball.dy *= -1;
        playSound(400, 'square', 0.05);
        createParticles(ball.x, ball.y, COLOR_PURPLE, 5);
    }

    // Paddle collisions
    // Player
    if (ball.x <= player.x + player.width &&
        ball.y + ball.size >= player.y &&
        ball.y <= player.y + player.height &&
        ball.dx < 0) {

        collisionResponse(player);
        playSound(600, 'sine', 0.1);
        triggerShake(5);
    }

    // AI
    if (ball.x + ball.size >= ai.x &&
        ball.y + ball.size >= ai.y &&
        ball.y <= ai.y + ai.height &&
        ball.dx > 0) {

        collisionResponse(ai);
        playSound(500, 'sine', 0.1);
        triggerShake(5);
    }

    // Scoring
    if (ball.x < 0) {
        aiScore++;
        aiScoreEl.textContent = aiScore;
        playSound(200, 'sawtooth', 0.3);
        triggerShake(15);
        checkGameOver();
        resetBall();
    } else if (ball.x > CANVAS_WIDTH) {
        playerScore++;
        playerScoreEl.textContent = playerScore;
        playSound(800, 'sine', 0.3);
        triggerShake(15);
        checkGameOver();
        resetBall();
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        if (particles[i].life <= 0) particles.splice(i, 1);
    }

    draw();
    requestAnimationFrame(update);
}

function collisionResponse(paddle) {
    // Reverse direction
    ball.dx *= -1;

    // Increase speed
    if (ball.speed < MAX_BALL_SPEED) ball.speed += BALL_SPEED_INC;

    // Adjust DY based on where it hit the paddle
    const relativeIntersectY = (paddle.y + (paddle.height / 2)) - ball.y;
    const normalizedIntersectY = relativeIntersectY / (paddle.height / 2);
    const bounceAngle = normalizedIntersectY * (Math.PI / 4); // 45 degrees max

    ball.dx = (ball.dx > 0 ? 1 : -1) * ball.speed * Math.cos(bounceAngle);
    ball.dy = -ball.speed * Math.sin(bounceAngle);

    createParticles(ball.x, ball.y, paddle.color, 15);
}

function triggerShake(magnitude) {
    shakeTime = 10;
    shakeMagnitude = magnitude;
}

function checkGameOver() {
    if (playerScore >= 5 || aiScore >= 5) {
        gameRunning = false;
        gameContainer.classList.remove('playing'); // Show cursor
        gameOverScreen.classList.remove('hidden');
        gameOverScreen.classList.add('visible');

        if (playerScore >= 5) {
            resultText.textContent = "MISSION ACCOMPLISHED";
            resultText.style.color = COLOR_CYAN;
            finalScoreEl.textContent = `You dominated the machine!`;
        } else {
            resultText.textContent = "MISSION FAILED";
            resultText.style.color = COLOR_PINK;
            finalScoreEl.textContent = `The AI has taken over.`;
        }
    }
}

// Rendering
function draw() {
    // Apply shake
    ctx.save();
    if (shakeTime > 0) {
        const dx = (Math.random() - 0.5) * shakeMagnitude;
        const dy = (Math.random() - 0.5) * shakeMagnitude;
        ctx.translate(dx, dy);
        shakeTime--;
    }

    // Clear background
    ctx.fillStyle = '#05050a';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Draw Grid (Cyber atmosphere)
    drawGrid();

    // Draw center line
    ctx.setLineDash([10, 15]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CANVAS_WIDTH / 2, 0);
    ctx.lineTo(CANVAS_WIDTH / 2, CANVAS_HEIGHT);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw Paddles
    drawPaddle(player);
    drawPaddle(ai);

    // Draw Ball
    drawBall();

    // Draw Particles
    particles.forEach(p => p.draw());

    ctx.restore();
}

function drawGrid() {
    ctx.strokeStyle = 'rgba(112, 0, 255, 0.05)';
    ctx.lineWidth = 1;
    const step = 50;
    for (let x = 0; x < CANVAS_WIDTH; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_HEIGHT);
        ctx.stroke();
    }
    for (let y = 0; y < CANVAS_HEIGHT; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_WIDTH, y);
        ctx.stroke();
    }
}

function drawPaddle(p) {
    ctx.fillStyle = p.color;
    ctx.shadowBlur = 20;
    ctx.shadowColor = p.color;
    ctx.fillRect(p.x, p.y, p.width, p.height);

    // Edge highlight
    ctx.strokeStyle = COLOR_WHITE;
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, p.y, p.width, p.height);
    ctx.shadowBlur = 0;
}

function drawBall() {
    ctx.fillStyle = ball.color;
    ctx.shadowBlur = 25;
    ctx.shadowColor = COLOR_CYAN;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.size, 0, Math.PI * 2);
    ctx.fill();

    // Trail effect (subtle)
    ctx.shadowBlur = 0;
}

// UI Controls
startBtn.addEventListener('click', () => {
    overlay.classList.add('hidden');
    overlay.classList.remove('visible');
    gameContainer.classList.add('playing'); // Hide cursor
    gameRunning = true;
    playerScore = 0;
    aiScore = 0;
    playerScoreEl.textContent = '0';
    aiScoreEl.textContent = '0';
    resetBall();
    update();
});

restartBtn.addEventListener('click', () => {
    gameOverScreen.classList.add('hidden');
    gameOverScreen.classList.remove('visible');
    gameContainer.classList.add('playing'); // Hide cursor
    gameRunning = true;
    playerScore = 0;
    aiScore = 0;
    playerScoreEl.textContent = '0';
    aiScoreEl.textContent = '0';
    resetBall();
    update();
});

// Start the engine (background only)
init();
gameRunning = false; // Wait for click
draw(); // Initial draw

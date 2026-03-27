// game.js
import { state } from './state.js';
import { ui } from './ui.js';
import { db } from './db.js';

export const game = {
  canvas: null,
  ctx: null,
  reqId: null,
  lastTime: 0,
  
  // Game state components
  player: null,
  projectiles: [],
  enemies: [],
  particles: [],
  keys: {},
  mouse: { x: 0, y: 0, isDown: false },
  
  // Difficulty scaling params
  spawnRate: 2000,
  lastSpawnTime: 0,
  baseEnemySpeed: 1,

  init() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    
    this.resizeData = this.resize.bind(this);
    window.addEventListener('resize', this.resizeData);
    this.resizeData();
    
    // Keyboard listeners
    window.addEventListener('keydown', (e) => {
      this.keys[e.key.toLowerCase()] = true;
      if (e.key === 'Escape' && state.get().gameStatus === 'playing') {
        this.pause();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });

    // Mouse listeners
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
    });
    
    this.canvas.addEventListener('mousedown', () => { this.mouse.isDown = true; });
    this.canvas.addEventListener('mouseup', () => { this.mouse.isDown = false; });
    
    // Controls mapping
    document.getElementById('btn-play').addEventListener('click', () => this.start());
    document.getElementById('btn-resume').addEventListener('click', () => this.resume());
    document.getElementById('btn-restart').addEventListener('click', () => this.start());
    document.getElementById('btn-retry').addEventListener('click', () => this.start());
    document.getElementById('btn-next-level').addEventListener('click', () => this.nextLevel());
    
    const exitToMenu = () => {
      state.set({ gameStatus: 'menu' });
      ui.hideOverlays();
      ui.showScreen('screen-menu');
    };
    
    document.getElementById('btn-exit').addEventListener('click', exitToMenu);
    document.getElementById('btn-menu-from-win').addEventListener('click', exitToMenu);
    document.getElementById('btn-menu-from-fail').addEventListener('click', exitToMenu);
  },

  resize() {
    // Fill parent
    const parent = this.canvas.parentElement;
    this.canvas.width = parent.clientWidth;
    // We must account for HUD height approx 60px
    this.canvas.height = parent.clientHeight - 60; 
  },

  start() {
    this.resizeData();
    const currentState = state.get();
    
    // Difficulty
    const diff = document.getElementById('difficulty-select').value;
    state.set({ difficulty: diff, gameStatus: 'playing' });
    
    if (currentState.gameStatus !== 'paused' && currentState.gameStatus !== 'completed') {
      state.resetGame();
    } else if (currentState.gameStatus === 'completed') {
       // if coming from next level, keep score
       state.set({ gameStatus: 'playing' });
    }

    const { level } = state.get();
    
    // Scale params based on difficulty/level
    this.spawnRate = document.getElementById('difficulty-select').value === 'hard' ? 800 : (document.getElementById('difficulty-select').value === 'easy' ? 2000 : 1200) - (level * 100);
    this.baseEnemySpeed = 1 + (level * 0.2);

    this.player = {
      x: this.canvas.width / 2,
      y: this.canvas.height / 2,
      radius: 15,
      speed: 4,
      color: 'var(--accent)',
      coolDown: 0
    };

    this.projectiles = [];
    this.enemies = [];
    this.particles = [];
    this.lastTime = performance.now();
    
    ui.showScreen('screen-game');
    ui.updateHUD(state.get());
    
    if (!this.reqId) {
      this.loop(this.lastTime);
    }
  },
  
  pause() {
    state.set({ gameStatus: 'paused' });
    cancelAnimationFrame(this.reqId);
    this.reqId = null;
    ui.showScreen('screen-pause');
  },

  resume() {
    state.set({ gameStatus: 'playing' });
    ui.hideOverlays();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  },

  async gameOver() {
    state.set({ gameStatus: 'gameover' });
    cancelAnimationFrame(this.reqId);
    this.reqId = null;
    
    const currentState = state.get();
    ui.updateEndScreens(currentState);
    ui.showScreen('screen-game-over');
    
    await this.saveHighScore(currentState);
  },

  async completeLevel() {
    state.set({ gameStatus: 'completed' });
    cancelAnimationFrame(this.reqId);
    this.reqId = null;
    
    const currentState = state.get();
    // basic stars logic based on lives
    const stars = currentState.lives >= 3 ? 3 : (currentState.lives === 2 ? 2 : 1);
    
    ui.updateEndScreens(currentState, stars);
    ui.showScreen('screen-level-complete');
    
    // Save progress
    if (currentState.currentUser) {
      const email = currentState.currentUser.email;
      const progress = await db.getProgress(email);
      const newLevel = currentState.level + 1;
      
      const pUpdate = {
        highScore: Math.max(progress.highScore || 0, currentState.score),
        levelsUnlocked: Math.max(progress.levelsUnlocked || 1, newLevel)
      };
      
      await db.saveProgress(email, pUpdate);
      // update local
      currentState.currentUser.highScore = pUpdate.highScore;
      currentState.currentUser.levelsUnlocked = pUpdate.levelsUnlocked;
      ui.updateMenuStats(pUpdate.highScore, pUpdate.levelsUnlocked, currentState.currentUser.username);
    }
  },

  nextLevel() {
    const nextLvl = state.get().level + 1;
    state.set({ level: nextLvl });
    this.start();
  },

  async saveHighScore(currentState) {
    if (currentState.currentUser) {
      const progress = await db.getProgress(currentState.currentUser.email);
      if (currentState.score > (progress.highScore || 0)) {
        await db.saveProgress(currentState.currentUser.email, {
          ...progress,
          highScore: currentState.score
        });
        currentState.currentUser.highScore = currentState.score;
        ui.updateMenuStats(currentState.score, currentState.currentUser.levelsUnlocked, currentState.currentUser.username);
      }
    }
  },

  createParticle(x, y, color) {
    for(let i=0; i<8; i++) {
      this.particles.push({
        x, y, 
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.5) * 6,
        life: 1,
        color
      });
    }
  },

  loop(timestamp) {
    if (state.get().gameStatus !== 'playing') return;
    
    const dt = timestamp - this.lastTime;
    this.lastTime = timestamp;

    this.update(dt, timestamp);
    this.draw();

    this.reqId = requestAnimationFrame((t) => this.loop(t));
  },

  update(dt, timestamp) {
    const currentState = state.get();

    // 1. Move Player
    if (this.keys['w'] || this.keys['arrowup']) this.player.y -= this.player.speed;
    if (this.keys['s'] || this.keys['arrowdown']) this.player.y += this.player.speed;
    if (this.keys['a'] || this.keys['arrowleft']) this.player.x -= this.player.speed;
    if (this.keys['d'] || this.keys['arrowright']) this.player.x += this.player.speed;
    
    // Clamp
    this.player.x = Math.max(this.player.radius, Math.min(this.canvas.width - this.player.radius, this.player.x));
    this.player.y = Math.max(this.player.radius, Math.min(this.canvas.height - this.player.radius, this.player.y));

    // 2. Shoot Projectiles
    if (this.player.coolDown > 0) this.player.coolDown -= dt;
    
    if (this.mouse.isDown && this.player.coolDown <= 0) {
      const angle = Math.atan2(this.mouse.y - this.player.y, this.mouse.x - this.player.x);
      this.projectiles.push({
        x: this.player.x,
        y: this.player.y,
        vx: Math.cos(angle) * 8,
        vy: Math.sin(angle) * 8,
        radius: 4,
        color: '#fbbf24'
      });
      this.player.coolDown = 150; // ms
    }

    // Move Proj
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      let p = this.projectiles[i];
      p.x += p.vx;
      p.y += p.vy;
      
      // out of bounds
      if (p.x < 0 || p.x > this.canvas.width || p.y < 0 || p.y > this.canvas.height) {
        this.projectiles.splice(i, 1);
      }
    }

    // 3. Spawn Enemies
    if (timestamp - this.lastSpawnTime > this.spawnRate) {
      const radius = Math.random() * 10 + 10;
      let x, y;
      if (Math.random() < 0.5) {
        x = Math.random() < 0.5 ? 0 - radius : this.canvas.width + radius;
        y = Math.random() * this.canvas.height;
      } else {
        x = Math.random() * this.canvas.width;
        y = Math.random() < 0.5 ? 0 - radius : this.canvas.height + radius;
      }
      
      const angle = Math.atan2(this.player.y - y, this.player.x - x);
      this.enemies.push({
        x, y, radius, 
        vx: Math.cos(angle) * this.baseEnemySpeed,
        vy: Math.sin(angle) * this.baseEnemySpeed,
        color: 'var(--error)'
      });
      this.lastSpawnTime = timestamp;
    }

    // Move Enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      let e = this.enemies[i];
      e.x += e.vx;
      e.y += e.vy;

      // Player Collision
      const dist = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      if (dist - e.radius - this.player.radius < 0) {
        // Hit
        this.createParticle(e.x, e.y, e.color);
        this.enemies.splice(i, 1);
        
        let targetLives = currentState.lives - 1;
        state.set({ lives: targetLives });
        ui.updateHUD(state.get());
        
        if (targetLives <= 0) {
          this.gameOver();
          return; // stop execution
        }
      }
    }

    // 4. Proj/Enemy Collision
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      for (let j = this.projectiles.length - 1; j >= 0; j--) {
        let e = this.enemies[i];
        let p = this.projectiles[j];
        if(!e || !p) continue;
        
        const dist = Math.hypot(p.x - e.x, p.y - e.y);
        if (dist - e.radius - p.radius < 0) {
          // Boom
          this.createParticle(e.x, e.y, e.color);
          this.enemies.splice(i, 1);
          this.projectiles.splice(j, 1);
          
          const newScore = currentState.score + 10;
          state.set({ score: newScore });
          ui.updateHUD(state.get());
          
          // Level completion condition (ex: 500 score diff per level)
          if (newScore % 500 === 0 && newScore > 0) {
            this.completeLevel();
            return;
          }
          
          break; // projectile consumed
        }
      }
    }

    // 5. Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      let p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.02;     
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  },

  draw() {
    // Clear background
    this.ctx.fillStyle = '#0f172a';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw Player
    this.ctx.beginPath();
    this.ctx.arc(this.player.x, this.player.y, this.player.radius, 0, Math.PI * 2);
    this.ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--accent');
    this.ctx.fill();

    // Draw player aim indicator
    this.ctx.beginPath();
    this.ctx.moveTo(this.player.x, this.player.y);
    // Draw a small line towards mouse
    const angle = Math.atan2(this.mouse.y - this.player.y, this.mouse.x - this.player.x);
    this.ctx.lineTo(this.player.x + 25 * Math.cos(angle), this.player.y + 25 * Math.sin(angle));
    this.ctx.strokeStyle = '#fff';
    this.ctx.lineWidth = 2;
    this.ctx.stroke();

    // Draw Projectiles
    this.projectiles.forEach(p => {
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = p.color;
      this.ctx.fill();
    });

    // Draw Enemies
    this.enemies.forEach(e => {
      this.ctx.beginPath();
      this.ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--error');
      this.ctx.fill();
    });

    // Draw Particles
    this.particles.forEach(p => {
      this.ctx.save();
      this.ctx.globalAlpha = p.life;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      this.ctx.fillStyle = p.color;
      this.ctx.fill();
      this.ctx.restore();
    });
  }
};

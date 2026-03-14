// ui.js
// UI manipulations and screen toggling

export const ui = {
  elements: {},

  init() {
    // Auth elements
    this.elements.screenAuth = document.getElementById('screen-auth');
    this.elements.loginCard = document.getElementById('login-card');
    this.elements.signupCard = document.getElementById('signup-card');
    
    // Screens
    this.elements.screenMenu = document.getElementById('screen-menu');
    this.elements.screenGame = document.getElementById('screen-game');
    this.elements.screenPause = document.getElementById('screen-pause');
    this.elements.screenLevelComplete = document.getElementById('screen-level-complete');
    this.elements.screenGameOver = document.getElementById('screen-game-over');

    // HUD
    this.elements.hudScore = document.getElementById('hud-score');
    this.elements.hudLevel = document.getElementById('hud-level');
    this.elements.hudLives = document.getElementById('hud-lives');
    
    // Displays
    this.elements.highScoreDisplay = document.getElementById('high-score-display');
    this.elements.levelsUnlockedDisplay = document.getElementById('levels-unlocked-display');
    this.elements.summaryScore = document.getElementById('summary-score');
    this.elements.finalScore = document.getElementById('final-score');
    this.elements.playerGreeting = document.getElementById('player-greeting');
    this.elements.toast = document.getElementById('toast');
    
    // Setup generic UI listeners
    document.getElementById('show-signup').addEventListener('click', () => {
      this.elements.loginCard.classList.add('hidden');
      this.elements.signupCard.classList.remove('hidden');
    });

    document.getElementById('show-login').addEventListener('click', () => {
      this.elements.signupCard.classList.add('hidden');
      this.elements.loginCard.classList.remove('hidden');
    });
  },

  showScreen(screenId) {
    const screens = [
      'screen-auth', 'screen-menu', 'screen-game', 
      'screen-pause', 'screen-level-complete', 'screen-game-over'
    ];
    
    screens.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        if (id === screenId) {
          el.classList.remove('hidden');
        } else {
          // If it's an overlay and we are showing something else, hide it
          if (el.classList.contains('overlay') && !this.elements[screenId.replace(/-/g, '')]?.classList?.contains('overlay')) {
             el.classList.add('hidden');
          } else if (!el.classList.contains('overlay') && !document.getElementById(screenId).classList.contains('overlay')) {
            // only hide base screens if we are transitioning to a new base screen
             el.classList.add('hidden');
          } else if (el.classList.contains('overlay') && id !== screenId) {
             el.classList.add('hidden'); // hide other overlays
          }
        }
      }
    });

    // Special case handling
    if (screenId === 'screen-pause' || screenId === 'screen-level-complete' || screenId === 'screen-game-over') {
      this.elements.screenGame.classList.remove('hidden'); // Keep game in background
    }
  },

  hideOverlays() {
    this.elements.screenPause.classList.add('hidden');
    this.elements.screenLevelComplete.classList.add('hidden');
    this.elements.screenGameOver.classList.add('hidden');
  },

  updateHUD(state) {
    this.elements.hudScore.textContent = state.score;
    this.elements.hudLevel.textContent = state.level;
    this.elements.hudLives.textContent = '♥'.repeat(Math.max(0, state.lives));
  },

  updateMenuStats(highScore, levelsUnlocked, username) {
    this.elements.highScoreDisplay.textContent = highScore;
    this.elements.levelsUnlockedDisplay.textContent = levelsUnlocked;
    this.elements.playerGreeting.textContent = `Welcome, ${username}!`;
  },

  showToast(message, type = 'success') {
    const toast = this.elements.toast;
    toast.textContent = message;
    toast.className = `toast show ${type}`;
    
    if(this.toastTimeout) clearTimeout(this.toastTimeout);
    
    this.toastTimeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  },

  updateEndScreens(state, stars = 0) {
    if (state.gameStatus === 'gameover') {
      this.elements.finalScore.textContent = state.score;
    } else if (state.gameStatus === 'completed') {
      this.elements.summaryScore.textContent = state.score;
      const starEls = document.getElementById('level-stars').querySelectorAll('span');
      starEls.forEach((el, index) => {
        if (index < stars) {
          el.classList.add('active');
        } else {
          el.classList.remove('active');
        }
      });
    }
  }
};

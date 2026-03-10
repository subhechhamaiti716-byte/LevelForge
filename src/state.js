// state.js
// Centralized reactive state store

const INITIAL_STATE = {
  currentUser: null,
  currentScreen: 'screen-auth',
  gameStatus: 'menu', // menu, playing, paused, completed, over
  score: 0,
  lives: 3,
  level: 1,
  difficulty: 'medium'
};

class StateStore {
  constructor() {
    this.state = { ...INITIAL_STATE };
    this.listeners = [];
  }

  // Subscribe to state changes
  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  // Get current state
  get() {
    return this.state;
  }

  // Update state
  set(newState) {
    this.state = { ...this.state, ...newState };
    this.notify();
  }

  // Notify listeners
  notify() {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  resetGame() {
    this.set({
      score: 0,
      lives: 3,
      level: 1,
      gameStatus: 'playing'
    });
  }
}

export const state = new StateStore();

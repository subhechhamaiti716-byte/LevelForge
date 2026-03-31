// main.js
import { db } from './db.js';
import { ui } from './ui.js';
import { auth } from './auth.js';
import { game } from './game.js';

document.addEventListener('DOMContentLoaded', async () => {
  try {
    // 1. Initialize DOM references
    ui.init();
    
    // 2. Initialize Database
    await db.init();
    
    // 3. Setup Auth Event Listeners
    auth.init();
    
    // 4. Setup Game module
    game.init();

    // 5. Restore session or show Auth Screen
    await auth.checkSession();
    
  } catch (err) {
    console.error("Initialization Failed:", err);
    ui.showToast('Critical initialization error. See console.', 'error');
  }
});

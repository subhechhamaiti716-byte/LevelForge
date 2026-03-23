// auth.js
import { db } from './db.js';
import { ui } from './ui.js';
import { state } from './state.js';

export const auth = {
  // Web Crypto Hash Helper
  async hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  },

  validatePassword(password) {
    // 8+ chars, 1 uppercase, 1 lowercase, 1 number, 1 special
    const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    return regex.test(password);
  },

  init() {
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');

    // Real-time password validation logic
    const signupPwd = document.getElementById('signup-password');
    const signupConfirm = document.getElementById('signup-confirm');
    const pwdError = document.getElementById('pwd-error');
    const pwdMatchError = document.getElementById('pwd-match-error');

    signupPwd.addEventListener('input', (e) => {
      const val = e.target.value;
      if (!this.validatePassword(val)) {
        pwdError.textContent = "Weak password. Need 8+ chars, uppercase, lowercase, number, special char.";
        signupPwd.style.borderColor = 'var(--error)';
      } else {
        pwdError.textContent = "";
        signupPwd.style.borderColor = 'var(--primary)';
      }
    });

    signupConfirm.addEventListener('input', (e) => {
      if (e.target.value !== signupPwd.value) {
        pwdMatchError.textContent = "Passwords do not match.";
        signupConfirm.style.borderColor = 'var(--error)';
      } else {
        pwdMatchError.textContent = "";
        signupConfirm.style.borderColor = 'var(--primary)';
      }
    });

    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('signup-name').value;
      const username = document.getElementById('signup-username').value;
      const email = document.getElementById('signup-email').value;
      const password = signupPwd.value;
      const confirm = signupConfirm.value;

      if (!this.validatePassword(password)) {
        ui.showToast('Please enter a stronger password.', 'error');
        return;
      }

      if (password !== confirm) {
        ui.showToast('Passwords do not match.', 'error');
        return;
      }

      try {
        const passwordHash = await this.hashPassword(password);
        await db.saveUser({ name, username, email, passwordHash });
        ui.showToast('Account created successfully! Please login.', 'success');
        signupForm.reset();
        document.getElementById('show-login').click();
      } catch (error) {
        ui.showToast(error.message, 'error');
      }
    });

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;

      try {
        const user = await db.getUserByEmail(email);
        if (!user) {
          ui.showToast('Invalid email or password.', 'error');
          return;
        }

        const passwordHash = await this.hashPassword(password);
        if (user.passwordHash !== passwordHash) {
          ui.showToast('Invalid email or password.', 'error');
          return;
        }

        this.login(user);
        loginForm.reset();
      } catch (error) {
        ui.showToast('Error during login.', 'error');
        console.error(error);
      }
    });

    document.getElementById('btn-logout').addEventListener('click', () => {
      this.logout();
    });
  },

  async login(user) {
    const progress = await db.getProgress(user.email);
    
    // Set minimal user data in sessionStorage
    sessionStorage.setItem('session_email', user.email);

    state.set({ 
      currentUser: { ...user, ...progress },
      currentScreen: 'screen-menu' 
    });

    ui.updateMenuStats(progress.highScore || 0, progress.levelsUnlocked || 1, user.username);
    ui.showScreen('screen-menu');
    ui.showToast(`Welcome back, ${user.username}!`);
  },

  logout() {
    sessionStorage.removeItem('session_email');
    state.set({ currentUser: null, currentScreen: 'screen-auth' });
    ui.showScreen('screen-auth');
    ui.showToast('Logged out successfully.');
  },

  async checkSession() {
    const email = sessionStorage.getItem('session_email');
    if (email) {
      try {
        const user = await db.getUserByEmail(email);
        if (user) {
          await this.login(user); // Will also update state and screen
          return true;
        }
      } catch (e) {
        console.error('Session restore failed', e);
      }
    }
    ui.showScreen('screen-auth');
    return false;
  }
};

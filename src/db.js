// db.js
// IndexedDB wrapper for Users and Progress

const DB_NAME = 'LevelForgeDB';
const DB_VERSION = 1;

export const db = {
  _db: null,

  init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = (event) => {
        console.error("Database error: ", event.target.error);
        reject(event.target.error);
      };

      request.onsuccess = (event) => {
        this._db = event.target.result;
        resolve(this._db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        
        // Users store
        if (!db.objectStoreNames.contains('users')) {
          const store = db.createObjectStore('users', { keyPath: 'email' });
          store.createIndex('username', 'username', { unique: true });
        }
        
        // Progress store
        if (!db.objectStoreNames.contains('progress')) {
          db.createObjectStore('progress', { keyPath: 'email' });
        }
      };
    });
  },

  saveUser(user) {
    return new Promise((resolve, reject) => {
      const transaction = this._db.transaction(['users'], 'readwrite');
      const store = transaction.objectStore('users');
      
      // Check if username exists FIRST because email is already keypath but username is index
      const index = store.index('username');
      const checkReq = index.get(user.username);
      
      checkReq.onsuccess = () => {
        if (checkReq.result && checkReq.result.email !== user.email) {
          reject(new Error('Username already exists'));
          return;
        }
        
        // Attempt insert
        const addReq = store.add(user);
        addReq.onsuccess = () => resolve();
        addReq.onerror = () => reject(new Error('Email already registered'));
      };
    });
  },

  getUserByEmail(email) {
    return new Promise((resolve, reject) => {
      const transaction = this._db.transaction(['users'], 'readonly');
      const store = transaction.objectStore('users');
      const request = store.get(email);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  saveProgress(email, progress) {
    return new Promise((resolve, reject) => {
      const transaction = this._db.transaction(['progress'], 'readwrite');
      const store = transaction.objectStore('progress');
      const request = store.put({ email, ...progress });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  getProgress(email) {
    return new Promise((resolve, reject) => {
      const transaction = this._db.transaction(['progress'], 'readonly');
      const store = transaction.objectStore('progress');
      const request = store.get(email);

      request.onsuccess = () => resolve(request.result || { highScore: 0, levelsUnlocked: 1 });
      request.onerror = () => reject(request.error);
    });
  }
};

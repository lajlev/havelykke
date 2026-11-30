/* Havelykke – Firebase bridge (ES module). Injected by ui.js only over http(s) when a config exists.
   Exposes window.HLCloud and fires a 'hlcloud-ready' (or 'hlcloud-failed') event on window. */
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const cfg = window.HAVELYKKE_FIREBASE;

async function boot() {
  const [appMod, authMod, fsMod] = await Promise.all([
    import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')
  ]);
  const { databaseId, ...appConfig } = cfg;
  const app = appMod.initializeApp(appConfig);
  const auth = authMod.getAuth(app);
  const db = fsMod.getFirestore(app, databaseId || '(default)');
  const { doc, getDoc, setDoc, addDoc, collection, query, where, orderBy, limit, getDocs, serverTimestamp } = fsMod;
  authMod.getRedirectResult(auth).catch(() => {});

  // Popup first; fall back to a redirect on iOS Safari or when the popup is blocked.
  const iosSafari = /iP(hone|ad|od)/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
  async function signIn() {
    const provider = new authMod.GoogleAuthProvider();
    if (iosSafari) return authMod.signInWithRedirect(auth, provider);
    try { return await authMod.signInWithPopup(auth, provider); }
    catch (e) {
      if (e && /popup-blocked|operation-not-supported|cancelled-popup-request/.test(e.code || '')) return authMod.signInWithRedirect(auth, provider);
      throw e;
    }
  }

  window.HLCloud = {
    signIn,
    signOut: () => authMod.signOut(auth),
    onAuth: cb => authMod.onAuthStateChanged(auth, u => cb(u ? { uid: u.uid, name: u.displayName || '', photo: u.photoURL || '' } : null)),
    loadUser: async uid => { const s = await getDoc(doc(db, 'users', uid)); return s.exists() ? s.data() : null; },
    saveUser: (uid, data) => setDoc(doc(db, 'users', uid), data, { merge: true }),
    // entry: { uid, displayName, score (int 0–250), mode, challengeId? (string), theme, variants } — date added here
    postScore: entry => addDoc(collection(db, 'scores'), Object.assign({}, entry, { date: serverTimestamp() })),
    top: async (mode, challengeId, n) => {
      const q = mode === 'challenge'
        ? query(collection(db, 'scores'), where('mode', '==', 'challenge'), where('challengeId', '==', String(challengeId)), orderBy('score', 'desc'), limit(n))
        : query(collection(db, 'scores'), where('mode', '==', 'free'), orderBy('score', 'desc'), limit(n));
      const snap = await getDocs(q);
      return snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
    }
  };
  window.dispatchEvent(new Event('hlcloud-ready'));
}

if (cfg) boot().catch(err => { window.HLCloudError = String(err && err.message || err); window.dispatchEvent(new Event('hlcloud-failed')); });

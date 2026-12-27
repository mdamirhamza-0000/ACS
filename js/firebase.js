  // ---------------- FIREBASE (Avrok login + cloud bill history) ----------------
  import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
  import { getDatabase, ref, update, remove, get, set, query, orderByChild, equalTo, runTransaction, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
  import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
  import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithCredential, onAuthStateChanged, signOut, deleteUser, signInWithEmailAndPassword, createUserWithEmailAndPassword, EmailAuthProvider, linkWithCredential, updatePassword, sendEmailVerification } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

  const firebaseConfig = {
    apiKey: "AIzaSyBug9lURVExnAMljPTFNpTMOBH7am7ykVQ",
    authDomain: "avrok-75ed7.firebaseapp.com",
    databaseURL: "https://avrok-75ed7-default-rtdb.firebaseio.com",
    projectId: "avrok-75ed7",
    storageBucket: "avrok-75ed7.firebasestorage.app",
    messagingSenderId: "364101274463",
    appId: "1:364101274463:web:d27f04878c59a78c2104ea",
    measurementId: "G-YCV8JWNVEN"
  };

  const fbApp = initializeApp(firebaseConfig);
  const fbDb = getDatabase(fbApp);
  const fbStorage = getStorage(fbApp);
  const fbAuth = getAuth(fbApp);
  const googleProvider = new GoogleAuthProvider();

  // ---------------- GOOGLE LOGIN ----------------
  window.signInWithGoogle = async function(){
    const btn = document.getElementById('googleLoginBtn');
    const errorEl = document.getElementById('loginError');
    if(btn) { btn.disabled = true; btn.innerHTML = '<span class="google-spinner"></span> Redirecting to Google...'; }
    if(errorEl) errorEl.textContent = '';
    try {
      // Preferred: our own native Google sign-in (Android app built from this repo).
      if (window.AvrokNative && typeof window.AvrokNative.googleSignIn === 'function') {
        const WEB_CLIENT_ID = '364101274463-kajf4cimrpj2amsodl61kg1m2mnjoue5.apps.googleusercontent.com';
        const nativeResult = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Google login timed out. Please try again.')), 120000);
          window.__avrokGoogleResult = (data) => { clearTimeout(timer); delete window.__avrokGoogleResult; resolve(data); };
          try { window.AvrokNative.googleSignIn(WEB_CLIENT_ID); } catch(e) { clearTimeout(timer); reject(e); }
        });
        if (!nativeResult || !nativeResult.success || !nativeResult.idToken) {
          throw new Error((nativeResult && nativeResult.error) || 'Google login was cancelled or failed.');
        }
        await signInWithCredential(fbAuth, GoogleAuthProvider.credential(nativeResult.idToken));
        return;
      }
      const getMedianGoogle = () =>
        (window.median && window.median.socialLogin && window.median.socialLogin.google) ||
        (window.gonative && window.gonative.socialLogin && window.gonative.socialLogin.google);
      const isMedianApp = /median|gonative/i.test(navigator.userAgent || '') || !!window.median || !!window.gonative;
      const hasNativeLogin = (g) => !!(g && typeof g.login === 'function');

      let medianGoogle = getMedianGoogle();
      if (isMedianApp && !hasNativeLogin(medianGoogle)) {
        // Inside the app the native bridge can take a moment to become ready — wait for it
        // (up to ~5 s) instead of falling back to the browser popup, which opens Chrome.
        for (let i = 0; i < 25 && !hasNativeLogin(medianGoogle); i++) {
          await new Promise(r => setTimeout(r, 200));
          medianGoogle = getMedianGoogle();
        }
        if (!hasNativeLogin(medianGoogle)) {
          throw new Error('Native Google login is not available in this app. Please enable the Social Login (Google) plugin in Median App Studio and rebuild the app, or log in with Email and Password.');
        }
      }

      if (medianGoogle && typeof medianGoogle.login === 'function') {
        // Median app ke andar: native Google Sign-In use karo (Chrome nahi khulega).
        const result = await new Promise((resolve, reject) => {
          let done = false;
          const finish = (data) => { if(done) return; done = true; resolve(data); };
          try {
            const maybePromise = medianGoogle.login({ callback: finish });
            if (maybePromise && typeof maybePromise.then === 'function') {
              maybePromise.then(finish).catch(e => { if(!done){ done = true; reject(e); } });
            }
          } catch(e) { reject(e); }
          setTimeout(() => { if(!done){ done = true; reject(new Error('Google login timed out. Please try again.')); } }, 120000);
        });

        if (!result || result.success === false || !result.idToken) {
          throw new Error((result && (result.error || result.message)) || 'Google login was cancelled or failed.');
        }
        const credential = GoogleAuthProvider.credential(result.idToken);
        await signInWithCredential(fbAuth, credential);
      } else {
        // Normal browser: popup login.
        await signInWithPopup(fbAuth, googleProvider);
      }
    } catch(err) {
      console.error('Google sign-in failed:', err);
      if(errorEl) errorEl.textContent = 'Login failed: ' + (err?.message || 'Unknown error');
      if(btn) { btn.disabled = false; btn.innerHTML = '<svg class="google-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.35 12.27c0-.72-.06-1.42-.18-2.09H12v3.96h5.24a4.48 4.48 0 0 1-1.94 2.94v2.45h3.14c1.84-1.69 2.91-4.18 2.91-7.26z"/><path fill="#34A853" d="M12 21.82c2.63 0 4.84-.87 6.45-2.36l-3.14-2.45c-.87.58-1.98.92-3.31.92-2.55 0-4.71-1.72-5.49-4.03H3.27v2.53A9.74 9.74 0 0 0 12 21.82z"/><path fill="#FBBC05" d="M6.51 13.9A5.86 5.86 0 0 1 6.2 12c0-.66.11-1.3.31-1.9V7.57H3.27A9.82 9.82 0 0 0 2.18 12c0 1.58.38 3.08 1.09 4.43l3.24-2.53z"/><path fill="#EA4335" d="M12 6.07c1.43 0 2.71.49 3.72 1.45l2.79-2.79C16.83 3.17 14.62 2.18 12 2.18a9.74 9.74 0 0 0-8.73 5.39l3.24 2.53C7.29 7.79 9.45 6.07 12 6.07z"/></svg> Continue with Google'; }
    }
  };

  // ---------------- SET / CHANGE LOGIN PASSWORD (MODAL) ----------------
  window.openSetPasswordModal = function(mandatory){
    const user = fbAuth.currentUser || window.currentFirebaseUser;
    if(!user || !user.email) return;
    const emailEl = document.getElementById('setPasswordEmail');
    const p1 = document.getElementById('setPasswordInput1');
    const p2 = document.getElementById('setPasswordInput2');
    const errorEl = document.getElementById('setPasswordError');
    const skipBtn = document.getElementById('setPasswordSkipBtn');
    const overlay = document.getElementById('setPasswordOverlay');
    if(emailEl) emailEl.textContent = user.email;
    if(p1) p1.value = '';
    if(p2) p2.value = '';
    if(errorEl) errorEl.textContent = '';
    if(skipBtn) skipBtn.style.display = mandatory ? 'none' : 'block';
    if(overlay) overlay.style.display = 'flex';
  };

  window.closeSetPasswordModal = function(){
    const overlay = document.getElementById('setPasswordOverlay');
    if(overlay) overlay.style.display = 'none';
  };

  window.submitSetPasswordModal = async function(){
    const user = fbAuth.currentUser || window.currentFirebaseUser;
    const p1 = document.getElementById('setPasswordInput1');
    const p2 = document.getElementById('setPasswordInput2');
    const errorEl = document.getElementById('setPasswordError');
    const btn = document.getElementById('setPasswordSaveBtn');
    const password1 = (p1 && p1.value) || '';
    const password2 = (p2 && p2.value) || '';
    if(errorEl) errorEl.textContent = '';
    if(!user || !user.email){
      if(errorEl) errorEl.textContent = 'Please log in with your Google account first.';
      return;
    }
    if(!password1 || password1.length < 6){
      if(errorEl) errorEl.textContent = 'Password must be at least 6 characters long.';
      return;
    }
    if(password1 !== password2){
      if(errorEl) errorEl.textContent = 'Both passwords do not match.';
      return;
    }
    if(btn){ btn.disabled = true; btn.textContent = 'Please wait...'; }
    try {
      const hasPasswordProvider = (user.providerData || []).some(p => p.providerId === 'password');
      if(hasPasswordProvider){
        await updatePassword(user, password1);
      } else {
        const credential = EmailAuthProvider.credential(user.email, password1);
        await linkWithCredential(user, credential);
      }
      window.closeSetPasswordModal();
    } catch(err){
      console.error('Set/change password failed:', err);
      if(errorEl){
        if(err && err.code === 'auth/requires-recent-login'){
          errorEl.textContent = 'For security, please log in with Google again first, then change your password.';
        } else {
          errorEl.textContent = 'Could not save password: ' + (err?.message || 'Unknown error');
        }
      }
    } finally {
      if(btn){ btn.disabled = false; btn.textContent = 'Save Password'; }
    }
  };

  // ---------------- SHOW/HIDE PASSWORD TOGGLE ----------------
  window.togglePasswordVisibility = function(btn, inputId){
    const input = document.getElementById(inputId);
    if(!input || !btn) return;
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    const openIcon = btn.querySelector('.pw-icon-open');
    const closedIcon = btn.querySelector('.pw-icon-closed');
    if(openIcon) openIcon.style.display = showing ? 'block' : 'none';
    if(closedIcon) closedIcon.style.display = showing ? 'none' : 'block';
  };

  window.signInWithEmailPasswordFlow = async function(){
    const emailInput = document.getElementById('loginEmailInput');
    const passInput = document.getElementById('loginPasswordInput');
    const btn = document.getElementById('emailLoginBtn');
    const errorEl = document.getElementById('loginError');
    const email = ((emailInput && emailInput.value) || '').trim();
    const password = (passInput && passInput.value) || '';
    if(errorEl) { errorEl.style.color = ''; errorEl.textContent = ''; }
    if(!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
      if(errorEl) errorEl.textContent = 'Please enter a valid email address.';
      return;
    }
    if(!password || password.length < 6){
      if(errorEl) errorEl.textContent = 'Password must be at least 6 characters long.';
      return;
    }
    if(btn){ btn.disabled = true; btn.textContent = 'Please wait...'; }
    if(emailInput) emailInput.disabled = true;
    if(passInput) passInput.disabled = true;
    try {
      let originalErrorCode = null;
      try {
        await signInWithEmailAndPassword(fbAuth, email, password);
      } catch(err){
        originalErrorCode = err && err.code;
        // No account with this email yet -> create one automatically.
        if(originalErrorCode === 'auth/user-not-found' || originalErrorCode === 'auth/invalid-credential'){
          try {
            await createUserWithEmailAndPassword(fbAuth, email, password);
          } catch(createErr){
            if(createErr && createErr.code === 'auth/email-already-in-use' && originalErrorCode === 'auth/invalid-credential'){
              createErr.__ambiguousWrongPassword = true;
            }
            throw createErr;
          }
        } else {
          throw err;
        }
      }
    } catch(err){
      console.error('Email/password sign-in failed:', err);
      if(errorEl){
        if(err && err.code === 'auth/email-already-in-use' && err.__ambiguousWrongPassword){
          errorEl.textContent = 'This email is already registered, but the password you entered is incorrect. If this account was created with Google, use "Continue with Google". If it was created with a password in this app, enter the correct password — or log in with Google and create a new password from "Change Login Password" in the Account menu.';
        } else if(err && err.code === 'auth/email-already-in-use'){
          errorEl.textContent = 'This email is already registered with a Google account. Please log in using "Continue with Google".';
        } else if(err && (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential')){
          errorEl.textContent = 'This password is incorrect. Your Gmail password will only work here if you have linked this email inside the app using "Change Login Password" — otherwise, only the password you created yourself using "Change Login Password" (Account menu) will work. If you forgot your password or never set one, first log in with "Continue with Google" and then create a new password from "Change Login Password" in the Account menu.';
        } else {
          errorEl.textContent = 'Login failed: ' + (err?.message || 'Unknown error');
        }
      }
    } finally {
      if(btn){ btn.disabled = false; btn.textContent = 'Continue with Email'; }
      if(emailInput) emailInput.disabled = false;
      if(passInput) passInput.disabled = false;
    }
  };

  // ---------------- MENU LOGIN CARD + DRAWER LOGIN BUTTON ----------------
  window.updateDrawerLoginBtn = function(){
    const b = document.getElementById('drawerLoginBtn');
    if(b) b.style.display = window.currentFirebaseUser ? 'none' : 'flex';
  };
  window.openLoginCard = function(){
    if(typeof window.closeDrawer === 'function') window.closeDrawer();
    const ls = document.getElementById('loginScreen');
    const cb = document.getElementById('loginCloseBtn');
    if(ls) ls.style.display = 'flex';
    if(cb) cb.style.display = 'flex';
    const err = document.getElementById('loginError');
    if(err) err.textContent = '';
  };
  window.closeLoginCard = function(){
    const ls = document.getElementById('loginScreen');
    if(ls) ls.style.display = 'none';
    if(window.avrokRoleBack) window.avrokRoleBack(); // Employee login se wapas pehle page par
  };

  // ---------------- ROLE GATE: Customer / Employee / Official Manager ----------------
  // Customer: bina login kesug wali website (customer/). Employee: ID + password. Manager: sirf owner account.
  const EMPLOYEE_OWNER_EMAIL = 'avrok.ac.services.01@gmail.com';
  const EMP_DOMAIN = '@employee.avrok';
  let rolePending = null, activeRole = null; // 'manager' | 'employee'
  // ID "ACS/E-ID/2026/0001" jaisi dikhti hai; login/Firebase mein "/" nahi chalta, isliye "-" banta hai
  const empKey = (s) => String(s || '').trim().toLowerCase().replace(/\//g, '-').replace(/[^a-z0-9._-]/g, '');
  const isOwnerUser = (u) => !!(u && u.email && u.email.toLowerCase() === EMPLOYEE_OWNER_EMAIL);
  const isEmployeeUser = (u) => !!(u && u.email && u.email.toLowerCase().endsWith(EMP_DOMAIN));
  const gateEl = () => document.getElementById('roleGate');
  const pushTrap = () => { try{ history.pushState({ avrok: 1 }, ''); }catch(e){} };
  const showGate = (forget) => {
    if(forget){ try{ localStorage.removeItem('avrokRole'); }catch(e){} }
    gateEl()?.classList.remove('hidden'); activeRole = null; rolePending = null;
    document.body.classList.remove('role-manager', 'role-employee');
    window.currentEmployeeOk = false;
    ['empLoginScreen','empMgrOverlay'].forEach(id => { const x = document.getElementById(id); if(x) x.style.display = 'none'; });
  };
  const hideGate = (role) => {
    gateEl()?.classList.add('hidden'); activeRole = role; rolePending = null;
    try{ localStorage.setItem('avrokRole', role); }catch(e){}
    pushTrap();
    document.body.classList.remove('role-manager', 'role-employee');
    document.body.classList.add('role-' + role);
    if(role === 'employee'){ try{ if(window.setDocMode) window.setDocMode('orders'); }catch(e){} } // employee ko pehle Service Orders
    if(typeof window.refreshOrdersAccess === 'function') window.refreshOrdersAccess();
  };
  const setLoginMsg = (t) => { const e = document.getElementById('loginError'); if(e) e.textContent = t || ''; };
  const setEmpMsg = (t) => { const e = document.getElementById('empLoginErr'); if(e) e.textContent = t || ''; };
  // onAuthStateChanged login screen ko chhupa deta hai, isliye thoda ruk kar dikhate hain
  const showLoginScreen = () => { pushTrap(); setTimeout(() => { const ls = document.getElementById('loginScreen'); if(ls) ls.style.display = 'flex'; const cb = document.getElementById('loginCloseBtn'); if(cb) cb.style.display = 'flex'; }, 80); };
  const showEmpLogin = () => { const s = document.getElementById('empLoginScreen'); if(s && s.style.display !== 'flex') pushTrap(); if(s) s.style.display = 'flex'; };
  const hideEmpLogin = () => { const s = document.getElementById('empLoginScreen'); if(s) s.style.display = 'none'; };

  // Official Manager
  window.avrokManagerEnter = async function(){
    rolePending = 'manager';
    const u = fbAuth.currentUser;
    if(isOwnerUser(u)){ hideGate('manager'); return; }
    if(u){ try{ await signOut(fbAuth); }catch(e){} } // galat account ho to hata do
    setLoginMsg('Manager login works only with the ' + EMPLOYEE_OWNER_EMAIL + ' account.');
    showLoginScreen();
  };
  // Employee: account "active" hai ya nahi (manager ne band to nahi kiya) Firebase se check
  async function verifyEmployee(user){
    try{
      const snap = await get(ref(fbDb, 'employees/' + user.uid));
      const v = snap.exists() ? snap.val() : null;
      if(v && v.active === true){ window.currentEmployeeOk = true; window.currentEmployee = { uid: user.uid, empId: v.empId, name: v.name }; return true; }
    }catch(e){ console.warn('Employee check failed:', e); }
    return false;
  }
  window.avrokEmployeeEnter = async function(){
    rolePending = 'employee'; setEmpMsg('');
    const u = fbAuth.currentUser;
    if(isEmployeeUser(u) && await verifyEmployee(u)){ hideEmpLogin(); hideGate('employee'); return; }
    if(u){ try{ await signOut(fbAuth); }catch(e){} }
    rolePending = 'employee';
    showEmpLogin();
  };
  window.avrokEmployeeLogin = async function(){
    const id = empKey(document.getElementById('empIdInput').value);
    const pw = document.getElementById('empPwInput').value || '';
    if(!id || !pw){ setEmpMsg('Enter both Employee ID and password.'); return; }
    const btn = document.getElementById('empGoBtn'); btn.disabled = true; btn.textContent = 'Logging in...';
    rolePending = 'employee'; setEmpMsg('');
    try{
      // Manager ne ID badli ho to nayi ID asli account se judi hoti hai ('!' = purani, band ID)
      let authId = id;
      try{ const m = await get(ref(fbDb, 'employeeLogins/' + id)); if(m.exists()) authId = String(m.val()); }catch(e){}
      if(authId === '!') throw { code: 'auth/invalid-credential' };
      const cred = await signInWithEmailAndPassword(fbAuth, authId + EMP_DOMAIN, pw);
      // Manager "Manage Employees" mein password dekh sake (sirf owner padh sakta hai)
      set(ref(fbDb, 'employeeSecrets/' + cred.user.uid), { password: pw }).catch(()=>{});
      // baaki kaam onAuthStateChanged -> avrokRoleOnAuth mein hota hai
    }catch(e){
      const c = (e && e.code) || '';
      setEmpMsg(/too-many/.test(c) ? 'Too many wrong attempts. Try again later.' : (/network/.test(c) ? 'Check your internet.' : 'Wrong Employee ID or password.'));
    }
    btn.disabled = false; btn.textContent = 'Login';
  };
  window.avrokRoleBack = function(){
    const ls = document.getElementById('loginScreen'); if(ls) ls.style.display = 'none';
    hideEmpLogin(); showGate();
  };
  let autoSettled = false;
  setTimeout(() => { if(window.__avrokAutoRole){ window.__avrokAutoRole = null; autoSettled = true; showGate(false); } }, 9000); // internet na ho to chooser dikhao
  window.avrokRoleOnAuth = async function(user){
    if(window.__avrokAutoRole && !autoSettled){
      autoSettled = true;
      const r = window.__avrokAutoRole; window.__avrokAutoRole = null;
      if(r === 'manager' && isOwnerUser(user)){ hideGate('manager'); return; }
      if(r === 'employee' && isEmployeeUser(user) && await verifyEmployee(user)){ hideGate('employee'); return; }
      showGate(true); // login khatam ho chuka: chooser dikhao
      return;
    }
    if(rolePending === 'manager'){
      if(isOwnerUser(user)){
        const ls = document.getElementById('loginScreen'); if(ls) ls.style.display = 'none';
        setLoginMsg(''); hideGate('manager');
      } else if(user){
        signOut(fbAuth).catch(()=>{});
        setLoginMsg('This account cannot log in as Manager. Use only ' + EMPLOYEE_OWNER_EMAIL + '.');
        showLoginScreen();
      } else {
        showLoginScreen();
      }
    } else if(rolePending === 'employee'){
      if(isEmployeeUser(user)){
        if(await verifyEmployee(user)){ hideEmpLogin(); setEmpMsg(''); hideGate('employee'); }
        else { signOut(fbAuth).catch(()=>{}); setEmpMsg('This Employee account is disabled or not registered. Contact the manager.'); showEmpLogin(); }
      } else if(user){
        signOut(fbAuth).catch(()=>{}); setEmpMsg('This is not an Employee account.'); showEmpLogin();
      }
    } else if(activeRole){
      const ok = activeRole === 'manager' ? isOwnerUser(user) : isEmployeeUser(user);
      if(!ok) showGate(true); // logout ya galat account: pehle page par wapas
    }
  };

  // ---------------- ANDROID BACK: app band hone ki jagah pehle chooser par jao ----------------
  const isShown = (id) => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none'; };
  window.addEventListener('popstate', () => {
    // 1) khule popup / menu band karo
    const dp = document.getElementById('drawerPanel');
    if(dp && dp.classList.contains('open')){ try{ window.closeDrawer(); }catch(e){} pushTrap(); return; }
    if(isShown('aiChatOverlay')){ try{ window.closeAiChat(); }catch(e){} pushTrap(); return; }
    if(isShown('accountOverlay')){ try{ window.closeAccountSheet(); }catch(e){ document.getElementById('accountOverlay').style.display = 'none'; } pushTrap(); return; }
    if(isShown('empMgrOverlay')){ window.closeEmpManager(); pushTrap(); return; }
    for(const id of ['historyOverlay','quotHistoryOverlay','searchOverlay','sigOverlay','setPasswordOverlay']){
      if(isShown(id)){ document.getElementById(id).style.display = 'none'; pushTrap(); return; }
    }
    // 2) login screen khula ho to chooser par
    if(isShown('loginScreen') || isShown('empLoginScreen')){ window.avrokRoleBack(); return; }
    // 3) app ke andar ho to chooser (role chunne wale page) par
    if(activeRole){ showGate(); return; }
    // 4) chooser par ho to kuch nahi: agla back app band karega
  });

  // ---------------- MANAGER: Employees banana / band karna ----------------
  const emMsg = (t, ok) => { const e = document.getElementById('empMgrMsg'); if(e){ e.textContent = t || ''; e.style.color = ok ? '#1b7f3b' : '#c0392b'; } };
  const emEsc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let emList = {}, emPw = {}, emPwOk = true, emEditing = null, emSecApp = null;
  const emShown = new Set(), emOpen = new Set(); // emOpen: jin deleted employees ka record khula hai
  let emShowDeleted = false, emBills = {};
  const emDate = (t) => t ? new Date(t).toLocaleDateString('en-IN') : '-';
  const emVal = (x) => { const e = document.getElementById(x); return e ? e.value : ''; };
  // Manager logout na ho, isliye employee account ka kaam doosre Firebase app se
  const emSecAuth = () => { if(!emSecApp) emSecApp = initializeApp(firebaseConfig, 'emp-creator-' + Date.now()); return getAuth(emSecApp); };
  // Bill number ki tarah serial Employee ID: ACS/E-ID/<saal>/<0001>
  const emPrefix = () => 'ACS/E-ID/' + new Date().getFullYear() + '/';
  function emNextSeq(){
    const re = new RegExp('^' + empKey(emPrefix()) + '(\\d{4,})$');
    let max = 0;
    Object.values(emList).forEach(v => [v.empId, v.authId].forEach(x => { const m = re.exec(empKey(x)); if(m) max = Math.max(max, +m[1]); }));
    return max + 1;
  }
  const emFormatId = (n) => emPrefix() + String(n).padStart(4, '0');
  // ---- Photo: chhoti (320px) karke employee record mein hi save hoti hai ----
  let emNewPhoto = '', emEdPhoto; // emEdPhoto: undefined = badlav nahi, '' = hatao
  const emSafePhoto = (p) => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p || '') ? p : '';
  const emAvatar = (photo, name) => emSafePhoto(photo)
    ? '<img class="em-photo" alt="" src="' + photo + '">'
    : '<span class="em-photo">' + emEsc(String(name || '?').trim().charAt(0).toUpperCase() || '?') + '</span>';
  function emShrinkPhoto(file){
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const side = Math.min(img.width, img.height), size = Math.min(320, side);
        const c = document.createElement('canvas'); c.width = c.height = size;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
        g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('photo')); };
      img.src = url;
    });
  }
  window.pickEmployeePhoto = async function(input, isEdit){
    const file = input.files && input.files[0]; input.value = '';
    if(!file) return;
    try{
      const data = await emShrinkPhoto(file);
      if(isEdit) emEdPhoto = data; else emNewPhoto = data;
      document.getElementById(isEdit ? 'emEdPreview' : 'emNewPreview').innerHTML = emAvatar(data);
    }catch(e){ emMsg('Could not open this photo. Choose another one.', false); }
  };
  window.removeEmployeePhoto = function(){ emEdPhoto = ''; document.getElementById('emEdPreview').innerHTML = emAvatar('', emVal('emEdName')); };
  window.useSerialId = function(){ document.getElementById('emEdId').value = emFormatId(emNextSeq()); };
  async function fetchEmployees(){
    const snap = await get(ref(fbDb, 'employees'));
    const list = {};
    snap.forEach(ch => { list[ch.key] = ch.val() || {}; });
    emList = list; window.ordersDropEmployees && window.ordersDropEmployees();
    emPw = {}; emPwOk = true;
    try{ const s = await get(ref(fbDb, 'employeeSecrets')); s.forEach(ch => { emPw[ch.key] = (ch.val() || {}).password || ''; }); }
    catch(e){ emPwOk = false; }
  }
  function renderEmployees(){
    const box = document.getElementById('empMgrList'); if(!box) return;
    document.getElementById('emNewId').value = emFormatId(emNextSeq());
    const all = Object.entries(emList).sort((a, b) => (a[1].createdAt || 0) - (b[1].createdAt || 0));
    const rows = all.filter(([, v]) => !v.deleted && !v.purged), gone = all.filter(([, v]) => v.deleted && !v.purged);
    const warn = emPwOk ? '' : '<div class="em-warn">Publish the new rules in Firebase Console to view passwords and change IDs.</div>';
    const none = rows.length ? '' : '<div style="color:#777;font-size:13px;">No employees yet.</div>';
    box.innerHTML = warn + none + rows.map(([uid, v]) => {
      const u = emEsc(uid), pw = emPw[uid] || '';
      if(emEditing === uid){
        return '<div class="em-edit">' +
          '<div class="em-photorow"><span id="emEdPreview">' + emAvatar(v.photo, v.name) + '</span>' +
          '<label class="em-pick">Change photo<input type="file" accept="image/*" hidden onchange="window.pickEmployeePhoto(this,true)"></label>' +
          '<button type="button" onclick="window.removeEmployeePhoto()">Remove</button></div>' +
          '<label>Employee ID<input id="emEdId" type="text" autocapitalize="off" spellcheck="false" value="' + emEsc(v.empId) + '"></label>' +
          (/^ACS\/E-ID\//.test(v.empId || '') ? '' : '<button type="button" class="em-serial" onclick="window.useSerialId()">Nayi serial ID lagayein (' + emEsc(emFormatId(emNextSeq())) + ')</button>') +
          '<label>Name<input id="emEdName" type="text" value="' + emEsc(v.name) + '"></label>' +
          (pw ? '<label>Password<input id="emEdPw" type="text" autocomplete="off" value="' + emEsc(pw) + '"></label>'
              : '<label>Current password (only to change password)<input id="emEdOldPw" type="text" autocomplete="off"></label>' +
                '<label>New password<input id="emEdPw" type="text" autocomplete="off" placeholder="Leave blank to keep it"></label>') +
          '<div class="em-actions"><button type="button" class="em-save" id="emEdSave" onclick="window.saveEmployee(\'' + u + '\')">Save</button>' +
          '<button type="button" onclick="window.editEmployee(null)">Cancel</button></div></div>';
      }
      const pwLine = pw
        ? 'Password: ' + (emShown.has(uid) ? emEsc(pw) : '••••••') + ' <a href="#" onclick="window.showEmployeePw(\'' + u + '\');return false;">' + (emShown.has(uid) ? 'Hide' : 'Show') + '</a>'
        : 'Password: not saved yet (appears after the next employee login)';
      return '<div class="em-row">' + emAvatar(v.photo, v.name) + '<b>' + emEsc(v.name || v.empId) + '<small>ID: ' + emEsc(v.empId) + ' • ' + (v.active ? 'Active' : 'Disabled') + '</small><small>' + pwLine + '</small></b>' +
        '<button type="button" onclick="window.editEmployee(\'' + u + '\')">Edit</button>' +
        '<button type="button" onclick="window.toggleEmployee(\'' + u + '\',' + (v.active ? 'false' : 'true') + ')">' + (v.active ? 'Disable' : 'Enable') + '</button>' +
        '<button type="button" class="em-del" onclick="window.deleteEmployee(\'' + u + '\')">Delete</button></div>';
    }).join('') + renderDeleted(gone);
  }
  function renderDeleted(gone){
    const head = '<button type="button" class="em-trash" onclick="window.showDeletedEmployees()"><svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><rect x="5" y="7" width="14" height="15" rx="2" fill="#e5533d"/><rect x="3" y="4" width="18" height="2.6" rx="1" fill="#b63a27"/><rect x="9" y="1.8" width="6" height="2.4" rx="1" fill="#b63a27"/><path d="M9 10.500v8M12 10.500v8M15 10.500v8" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg> Deleted Employees (' + gone.length + ') ' + (emShowDeleted ? '<svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 15l7-7 7 7"/></svg>' : '<svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l7 7 7-7"/></svg>') + '</button>';
    if(!emShowDeleted) return head;
    if(!gone.length) return head + '<div style="color:#777;font-size:13px;padding:8px 0;">No deleted employees.</div>';
    return head + gone.map(([uid, v]) => {
      const u = emEsc(uid), open = emOpen.has(uid);
      const record = !open ? '' : '<div class="em-record">Join: ' + emDate(v.createdAt) + '<br>Delete: ' + emDate(v.deletedAt) +
        '<br>Password: ' + (emPw[uid] ? emEsc(emPw[uid]) : 'not saved') + '<br>' + (emBills[uid] || 'Loading bills...') + '</div>';
      return '<div class="em-row">' + emAvatar(v.photo, v.name) + '<b>' + emEsc(v.name || v.empId) + '<small>ID: ' + emEsc(v.empId) + ' • Deleted ' + emDate(v.deletedAt) + '</small></b>' +
        '<button type="button" onclick="window.showEmployeeRecord(\'' + u + '\')">' + (open ? 'Close record' : 'View record') + '</button>' +
        '<button type="button" onclick="window.restoreEmployee(\'' + u + '\')">Enable again</button>' +
        '<button type="button" class="em-del" onclick="window.purgeEmployee(\'' + u + '\')">Permanent delete</button>' + record + '</div>';
    }).join('');
  }
  window.showDeletedEmployees = function(){ emShowDeleted = !emShowDeleted; renderEmployees(); };
  window.showEmployeeRecord = async function(uid){
    if(emOpen.has(uid)){ emOpen.delete(uid); renderEmployees(); return; }
    emOpen.add(uid); delete emBills[uid]; renderEmployees();
    try{
      const list = [];
      (await get(ref(fbDb, 'users/' + uid + '/bills'))).forEach(ch => { list.push(ch.val() || {}); });
      list.sort((a, b) => String(b.billNo || '').localeCompare(String(a.billNo || '')));
      emBills[uid] = '<b>Bills: ' + list.length + '</b>' + list.map(r => '<div>' + emEsc(r.billNo) + ' • ' + emEsc(r.dateTime) + '<br>' + emEsc(r.custName || 'Customer') + ' • ₹' + emEsc(r.total) + '</div>').join('');
    }catch(e){ emBills[uid] = 'Publish the Firebase rules again to view bills.'; }
    if(emOpen.has(uid)) renderEmployees();
  };
  window.deleteEmployee = async function(uid){
    const v = emList[uid]; if(!v) return;
    if(!confirm((v.name || v.empId) + ': delete this employee?\n\nLogin will be disabled. The record stays in "Deleted Employees" and can be enabled again.')) return;
    try{
      await update(ref(fbDb, 'employees/' + uid), { active: false, deleted: true, deletedAt: Date.now() });
      await loadEmployees(); emMsg('Deleted. Find it in "Deleted Employees".', true);
    }catch(e){ emMsg('Delete failed: ' + ((e && e.code) || e), false); }
  };
  window.restoreEmployee = async function(uid){
    try{
      await update(ref(fbDb, 'employees/' + uid), { active: true, deleted: null, deletedAt: null });
      emOpen.delete(uid); await loadEmployees(); emMsg('Employee enabled again. The old ID and password will work.', true);
    }catch(e){ emMsg('Could not enable: ' + ((e && e.code) || e), false); }
  };
  window.purgeEmployee = async function(uid){
    const v = emList[uid]; if(!v || !v.deleted) return;
    if(!confirm((v.name || v.empId) + ': delete PERMANENTLY?\n\nName, photo, password and record cannot be recovered.')) return;
    const authId = v.authId || v.empId;
    try{
      // Login account bhi hata dein (tabhi ho sakta hai jab password save ho)
      if(emPw[uid]){
        try{ const cred = await signInWithEmailAndPassword(emSecAuth(), authId + EMP_DOMAIN, emPw[uid]); await deleteUser(cred.user); }
        catch(e){ console.warn('Auth delete skipped:', e); }
      }
      // Sirf ID number bachta hai, taaki serial dobara kisi ko na mile
      await set(ref(fbDb, 'employees/' + uid), { empId: v.empId, authId: authId, active: false, purged: true, deletedAt: v.deletedAt || Date.now() });
      try{ await remove(ref(fbDb, 'employeeSecrets/' + uid)); }catch(e){}
      emOpen.delete(uid); await loadEmployees(); emMsg('Permanently deleted.', true);
    }catch(e){ emMsg('Delete failed: ' + ((e && e.code) || e), false); }
  };
  async function loadEmployees(){
    const box = document.getElementById('empMgrList'); if(!box) return;
    box.textContent = 'Loading...';
    try{ await fetchEmployees(); renderEmployees(); }
    catch(e){ box.innerHTML = '<div style="color:#c0392b;font-size:13px;">Could not load employees. Add "employees" to the Firebase rules. (' + emEsc((e && e.code) || e) + ')</div>'; }
  }
  window.openEmpManager = function(){
    if(!isOwnerUser(fbAuth.currentUser)) return;
    emEditing = null; emShown.clear(); emOpen.clear(); emShowDeleted = false; emBills = {}; emNewPhoto = ''; document.getElementById('emNewPreview').innerHTML = emAvatar('', '+');
    document.getElementById('empMgrOverlay').style.display = 'flex'; emMsg(''); loadEmployees();
  };
  window.closeEmpManager = function(){ emEditing = null; emShown.clear(); emOpen.clear(); emBills = {}; document.getElementById('empMgrList').textContent = ''; document.getElementById('empMgrOverlay').style.display = 'none'; };
  window.showEmployeePw = function(uid){ if(emShown.has(uid)) emShown.delete(uid); else emShown.add(uid); renderEmployees(); };
  window.editEmployee = function(uid){ emEditing = uid; emEdPhoto = undefined; emMsg(''); renderEmployees(); };
  window.toggleEmployee = async function(uid, active){
    try{ await update(ref(fbDb, 'employees/' + uid), { active: !!active }); loadEmployees(); }
    catch(e){ emMsg('Update failed: ' + ((e && e.code) || e), false); }
  };
  window.saveEmployee = async function(uid){
    const v = emList[uid]; if(!v) return;
    let id = emVal('emEdId').trim(); if(/^acs\/e-id\//i.test(id)) id = id.toUpperCase();
    const key = empKey(id), oldKey = empKey(v.empId), name = emVal('emEdName').trim();
    const pw = emVal('emEdPw'), stored = emPw[uid] || '', oldPw = stored || emVal('emEdOldPw');
    const idChanged = id !== v.empId, pwChanged = !!pw && pw !== stored;
    if(idChanged && (key.length < 3 || !/^[A-Za-z0-9_\/-]+$/.test(id))){ emMsg('Employee ID can use only a-z, 0-9, "/" and "-" (at least 3).', false); return; }
    if(idChanged && Object.entries(emList).some(([k, x]) => k !== uid && empKey(x.empId) === key)){ emMsg('This Employee ID belongs to another employee.', false); return; }
    if(!name){ emMsg('Enter the employee name.', false); return; }
    if(pwChanged && pw.length < 6){ emMsg('Password must be at least 6 characters.', false); return; }
    if(pwChanged && !oldPw){ emMsg('To change the password, enter the current one or let the employee log in once.', false); return; }
    const btn = document.getElementById('emEdSave'); btn.disabled = true;
    emMsg('Saving...', true);
    const authId = v.authId || v.empId; // Firebase account wali asli ID
    let pwDone = false;
    try{
      if(pwChanged){
        const secAuth = emSecAuth();
        const cred = await signInWithEmailAndPassword(secAuth, authId + EMP_DOMAIN, oldPw);
        await updatePassword(cred.user, pw);
        pwDone = true;
        try{ await signOut(secAuth); }catch(e){}
        await set(ref(fbDb, 'employeeSecrets/' + uid), { password: pw });
      }
      const changes = { ['employees/' + uid + '/name']: name };
      if(emEdPhoto !== undefined) changes['employees/' + uid + '/photo'] = emEdPhoto || null;
      if(idChanged){
        changes['employees/' + uid + '/empId'] = id;
        changes['employees/' + uid + '/authId'] = authId;
        if(key !== oldKey){
          changes['employeeLogins/' + key] = key === authId ? null : authId;
          if(!oldKey.includes('.')) changes['employeeLogins/' + oldKey] = '!'; // purani ID band
        }
      }
      await update(ref(fbDb), changes);
      emEditing = null;
      await loadEmployees();
      emMsg('Saved. ID: ' + id + (pwChanged ? ' | New password: ' + pw : ''), true);
    }catch(e){
      const c = ((e && e.code) || '') + ' ' + ((e && e.message) || e);
      const why = /invalid-credential|wrong-password|user-not-found/i.test(c) ? 'The current password is wrong.'
        : /too-many/i.test(c) ? 'Too many attempts. Try again later.'
        : /permission/i.test(c) ? 'Firebase rules are not published (employeeLogins / employeeSecrets).'
        : /network/i.test(c) ? 'Check your internet.' : c;
      btn.disabled = false;
      emMsg((pwDone ? 'Password changed, the rest was not saved: ' : 'Save failed: ') + why, false);
    }
  };
  window.addEmployee = async function(){
    const name = emVal('emNewName').trim(), pw = emVal('emNewPw');
    if(!name){ emMsg('Enter the employee name.', false); return; }
    if(pw.length < 6){ emMsg('Password must be at least 6 characters.', false); return; }
    const btn = document.querySelector('#empMgrOverlay .em-add'); btn.disabled = true;
    emMsg('Creating...', true);
    try{
      await fetchEmployees();
      const secAuth = emSecAuth();
      let seq = emNextSeq(), id, cred;
      for(let tries = 0; !cred; tries++){
        id = emFormatId(seq);
        try{ cred = await createUserWithEmailAndPassword(secAuth, empKey(id) + EMP_DOMAIN, pw); }
        catch(e){ if(!/email-already-in-use/.test((e && e.code) || '') || tries >= 50) throw e; seq++; } // number pehle use ho chuka: agla
      }
      const uid = cred.user.uid;
      try{ await signOut(secAuth); }catch(e){}
      await set(ref(fbDb, 'employees/' + uid), { empId: id, authId: empKey(id), name: name, active: true, createdAt: Date.now(), photo: emNewPhoto || null });
      try{ await set(ref(fbDb, 'employeeSecrets/' + uid), { password: pw }); }catch(e){}
      ['emNewName','emNewPw'].forEach(x => { document.getElementById(x).value = ''; });
      emNewPhoto = ''; document.getElementById('emNewPreview').innerHTML = emAvatar('', '+');
      await loadEmployees();
      emMsg('Employee "' + name + '" created. ID: ' + id + ' | Password: ' + pw, true);
    }catch(e){
      const c = (e && e.code) || '';
      emMsg(/weak-password/.test(c) ? 'Weak password.' : (/permission/i.test(c + (e && e.message)) ? 'The Firebase rules do not allow "employees".' : 'Could not create: ' + (c || e)), false);
    }
    btn.disabled = false;
  };
  window.updateDrawerLoginBtn();

  // Splash: remove from DOM once its animation has finished (5 s)
  setTimeout(() => { const sp = document.getElementById('avrokSplash'); if(sp) sp.remove(); }, 7000);

  onAuthStateChanged(fbAuth, (user) => {
    window.currentFirebaseUser = user || null;
    window.updateDrawerLoginBtn();
    if(typeof window.avrokRoleOnAuth === 'function') window.avrokRoleOnAuth(user);
    if(typeof window.refreshOrdersAccess === 'function') window.refreshOrdersAccess();
    // Bill / quotation numbers depend on the account, so show the right next number now
    if(typeof window.refreshDocumentNumbers === 'function') window.refreshDocumentNumbers();
    const loginScreen = document.getElementById('loginScreen');
    if(user) {
      if(loginScreen) loginScreen.style.display = 'none';
      document.body.classList.remove('auth-required');
      const hasPasswordProvider = (user.providerData || []).some(p => p.providerId === 'password');
      if(!hasPasswordProvider && user.email){
        window.openSetPasswordModal(true);
      }
      setTimeout(() => {
        if(typeof window.restoreBillHistoryFromFirebase === 'function') {
          window.restoreBillHistoryFromFirebase().catch(err =>
            console.warn('Firebase bill history restore failed:', err)
          );
        }
      }, 0);
    } else {
      // Testing mode: the mandatory "1st page" login gate is disabled below,
      // so the app opens directly without forcing Google/Email login first.
      // Login is still available anytime from the hamburger menu's Account
      // section (or by re-enabling the two lines below).
      if(loginScreen) loginScreen.style.display = 'none';
      document.body.classList.remove('auth-required');
      // if(loginScreen) loginScreen.style.display = 'flex';
      // document.body.classList.add('auth-required');
    }
  });

  // ---------------- ACCOUNT ACTIONS ----------------
  window.logoutAccount = async function(){
    try {
      await signOut(fbAuth);
      if(typeof window.closeDrawer === 'function') window.closeDrawer();
    } catch(err) {
      console.error('Logout failed:', err);
      alert('Logout failed. Please try again.');
    }
  };

  window.deleteAccount = async function(){
    const user = fbAuth.currentUser || window.currentFirebaseUser;
    if(!user) {
      alert('Please log in with your Google account first.');
      return;
    }

    const ok = confirm(
      'Delete Account?\n\n' +
      'This will permanently delete the Firebase bill history and customer data of this Google account.\n' +
      'Local bill records on this phone will also be deleted.\n\n' +
      'This action cannot be undone.\n\nAre you sure you want to delete your account?'
    );
    if(!ok) return;

    try {
      await remove(ref(fbDb, 'users/' + user.uid));
      try {
        localStorage.removeItem('avrok_bill_history_' + user.uid);
        localStorage.removeItem('avrok_bill_history');
      } catch(e) {}
      await deleteUser(user);
      window.currentFirebaseUser = null;
      if(typeof window.closeDrawer === 'function') window.closeDrawer();
      alert('Your account and the customer/bill data saved in Firebase have been deleted.');
    } catch(err) {
      console.error('Account deletion failed:', err);
      if(err && (err.code === 'auth/requires-recent-login' || err.code === 'auth/user-token-expired')) {
        alert('A recent Google login is required for security.\n\nPlease log out, log in with Google again, and then delete your account.');
      } else {
        alert('Could not delete account: ' + (err?.message || 'Unknown error'));
      }
    }
  };

  // ---------------- USER BILL HISTORY CLOUD SYNC ----------------
  function firebaseBillPath(uid){
    return ref(fbDb, 'users/' + uid + '/bills');
  }

  // One cloud entry per bill number: editing a bill and saving it again
  // replaces that same entry instead of creating a new one.
  function firebaseBillKey(record){
    return encodeURIComponent(String(record.billNo || ''))
      .replace(/\./g, '%2E');
  }

  // Older versions stored each save under billNo + dateTime. Kept only so those
  // old duplicate entries can still be found, merged and cleaned up.
  function firebaseLegacyBillKey(record){
    return encodeURIComponent(String(record.billNo || '') + '|' + String(record.dateTime || ''))
      .replace(/\./g, '%2E');
  }

  // Time a bill was last saved, as a number (newest = biggest).
  function firebaseBillTime(rec){
    if(rec && rec.savedAt) return Number(rec.savedAt) || 0;
    const m = String((rec && rec.dateTime) || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i);
    if(!m) return 0;
    let h = +m[4];
    const ap = (m[7] || '').toUpperCase();
    if(ap === 'PM' && h < 12) h += 12;
    if(ap === 'AM' && h === 12) h = 0;
    return new Date(+m[3], +m[2] - 1, +m[1], h, +m[5], +(m[6] || 0)).getTime();
  }

  // ---------------- SERVICE ORDERS (customers -> avrok-acs.kesug.com -> this app) ----------------
  // Only this one Google account can read/manage orders. The real lock is in the
  // Realtime Database rules; this check only decides what the app shows.
  const ORDERS_ADMIN_EMAIL = 'avrok.ac.services.01@gmail.com';
  window.ORDERS_ADMIN_EMAIL = ORDERS_ADMIN_EMAIL;
  window.isOrdersAdmin = function(){
    const u = window.currentFirebaseUser || fbAuth.currentUser;
    if(window.currentEmployeeOk && u && u.email && u.email.toLowerCase().endsWith('@employee.avrok')) return true;
    return !!(u && u.email && u.emailVerified && u.email.toLowerCase() === ORDERS_ADMIN_EMAIL);
  };
  window.sendOwnerVerification = async function(){
    const u = fbAuth.currentUser;
    if(!u){ alert('Please log in first.'); return; }
    try{
      await sendEmailVerification(u);
      alert('A verification link was sent to ' + (u.email || 'aapke email') + '.\n\nOpen Gmail, click the link (check Spam too), then come back and tap "Try again".');
    }catch(e){
      alert('Could not send the verification email: ' + ((e && e.message) || e));
    }
  };
  window.refreshOrdersUser = async function(){
    const u = fbAuth.currentUser;
    if(!u) return;
    await u.reload();
    try{ await u.getIdToken(true); }catch(e){}
    window.currentFirebaseUser = fbAuth.currentUser;
  };
  window.ordersIsEmployee = () => isEmployeeUser(window.currentFirebaseUser || fbAuth.currentUser);
  window.fetchServiceOrders = async function(){
    if(!window.isOrdersAdmin()) throw new Error('not-admin');
    // Employee ko sirf wahi orders jo manager ne use transfer kiye hain (Firebase rules bhi yahi rokte hain)
    const src = window.ordersIsEmployee()
      ? query(ref(fbDb, 'serviceOrders'), orderByChild('assignedTo'), equalTo(fbAuth.currentUser.uid))
      : ref(fbDb, 'serviceOrders');
    let snap;
    try{
      snap = await get(src);
    }catch(err){
      // Email verify hone ke baad purana login token "unverified" hota hai: taaza token lekar ek baar dobara try
      if(/permission/i.test(String((err && (err.code || err.message)) || ''))){
        try{ await fbAuth.currentUser.reload(); await fbAuth.currentUser.getIdToken(true); }catch(e){}
        snap = await get(src);
      } else { throw err; }
    }
    const list = [];
    if(snap.exists()){
      snap.forEach(ch => { const v = ch.val(); if(v && typeof v === 'object') list.push(Object.assign({ id: ch.key }, v)); });
    }
    list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return list;
  };
  const ordManagerOnly = () => { if(!isOwnerUser(fbAuth.currentUser)) throw new Error('not-admin'); };
  const ordHistKey = (o) => o.id + '_' + o.assignedAt;
  window.listOrderEmployees = async function(){
    ordManagerOnly();
    const out = [];
    (await get(ref(fbDb, 'employees'))).forEach(ch => { const v = ch.val() || {}; if(v.active && !v.deleted && !v.purged) out.push({ uid: ch.key, name: v.name || v.empId, empId: v.empId }); });
    return out;
  };
  // Bill number jaisa serial Booking No.: ACS/SO/<saal>/<0001>. Manager ke app mein, booking ke time ke hisaab se lagta hai.
  // Sirf website visit (booking nahi ki) ko number nahi milta.
  let ordNumbering = Promise.resolve(); // ek ke baad ek, taaki ek order ko do number na milein
  window.numberServiceOrders = function(list){
    ordManagerOnly();
    const run = ordNumbering.then(async () => {
      const todo = list.filter(o => !o.orderNo && !['Visit (booking nahi ki)', 'Visit (not booked)'].includes(o.service)).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      for(const o of todo){
        const have = await get(ref(fbDb, 'serviceOrders/' + o.id + '/orderNo'));
        if(have.exists()){ o.orderNo = have.val(); continue; }
        const year = new Date(o.createdAt || Date.now()).getFullYear();
        const c = await runTransaction(ref(fbDb, 'orderCounter/' + year), n => (n || 0) + 1);
        const no = 'ACS/SO/' + year + '/' + String(c.snapshot.val()).padStart(4, '0');
        const r = await runTransaction(ref(fbDb, 'serviceOrders/' + o.id + '/orderNo'), old => old ? undefined : no);
        o.orderNo = r.snapshot.val() || no;
      }
    });
    ordNumbering = run.catch(() => {});
    return run;
  };
  // Order kisi employee ko dena + record rakhna (kis ko kaunsi service di)
  window.assignServiceOrder = async function(o, emp){
    ordManagerOnly();
    const now = Date.now(), base = 'serviceOrders/' + o.id + '/';
    const ch = {
      [base + 'assignedTo']: emp.uid, [base + 'assignedName']: emp.name, [base + 'assignedAt']: now,
      [base + 'status']: 'assigned', [base + 'completedAt']: null, [base + 'approvedAt']: null,
      ['orderHistory/' + o.id + '_' + now]: { orderId: o.id, empUid: emp.uid, empId: emp.empId, empName: emp.name,
        orderNo: o.orderNo || '', customer: o.name || 'Customer', phone: o.phone || '', service: o.service || '-', assignedAt: now, status: 'assigned' }
    };
    if(o.assignedAt && o.status !== 'done') ch['orderHistory/' + ordHistKey(o) + '/status'] = 'transferred';
    await update(ref(fbDb), ch);
  };
  window.completeServiceOrder = async function(id){
    if(!window.isOrdersAdmin()) throw new Error('not-admin');
    await update(ref(fbDb, 'serviceOrders/' + id), { status: 'completed', completedAt: Date.now() });
  };
  window.setServiceOrderStatus = async function(o, status){
    ordManagerOnly();
    const base = 'serviceOrders/' + o.id + '/', ch = { [base + 'status']: status };
    if(o.assignedAt){
      const h = 'orderHistory/' + ordHistKey(o) + '/';
      if(status === 'done'){
        const now = Date.now();
        ch[base + 'approvedAt'] = now; ch[h + 'status'] = 'done'; ch[h + 'approvedAt'] = now;
        if(o.completedAt) ch[h + 'completedAt'] = o.completedAt;
      } else {
        ['assignedTo','assignedName','assignedAt','completedAt','approvedAt'].forEach(k => { ch[base + k] = null; });
        if(o.status !== 'done') ch[h + 'status'] = 'wapas';
      }
    }
    await update(ref(fbDb), ch);
  };
  window.deleteServiceOrder = async function(o){
    ordManagerOnly();
    const ch = { ['serviceOrders/' + o.id]: null };
    if(o.assignedAt && o.status !== 'done') ch['orderHistory/' + ordHistKey(o) + '/status'] = 'deleted';
    await update(ref(fbDb), ch);
  };
  window.fetchOrderHistory = async function(){
    ordManagerOnly();
    const list = [];
    (await get(ref(fbDb, 'orderHistory'))).forEach(ch => { list.push(ch.val() || {}); });
    return list.sort((a, b) => (b.assignedAt || 0) - (a.assignedAt || 0));
  };

  window.saveBillToFirebase = async function(record){
    const user = window.currentFirebaseUser || fbAuth.currentUser;
    if(!user || !record) return false;
    await set(ref(fbDb, 'users/' + user.uid + '/bills/' + firebaseBillKey(record)), record);
    return true;
  };

  window.deleteBillFromFirebase = async function(record){
    const user = window.currentFirebaseUser || fbAuth.currentUser;
    if(!user || !record) return false;
    await remove(ref(fbDb, 'users/' + user.uid + '/bills/' + firebaseBillKey(record)));
    // Also remove an old-style entry of the same bill, if one is still there.
    try { await remove(ref(fbDb, 'users/' + user.uid + '/bills/' + firebaseLegacyBillKey(record))); } catch(e) {}
    return true;
  };

  window.clearBillHistoryFromFirebase = async function(){
    const user = window.currentFirebaseUser || fbAuth.currentUser;
    if(!user) return false;
    await remove(firebaseBillPath(user.uid));
    return true;
  };

  // Records kept per id under users/{uid}/{name} (quotations, expenses).
  const cloudId = id => String(id).replace(/[.#$\[\]\/]/g, '_');
  window.avrokCloudPut = function(name, id, record){
    const user = fbAuth.currentUser;
    if(user) set(ref(fbDb, 'users/' + user.uid + '/' + name + '/' + cloudId(id)), JSON.parse(JSON.stringify(record))).catch(e => console.warn(name + ' save failed:', e));
  };
  window.avrokCloudList = async function(name){
    const user = fbAuth.currentUser;
    if(!user) return null;
    return Object.values((await get(ref(fbDb, 'users/' + user.uid + '/' + name))).val() || {});
  };
  window.savePriceListToFirebase = function(data){
    const user = fbAuth.currentUser;
    if(user) set(ref(fbDb, 'users/' + user.uid + '/priceList'), data).catch(e => console.warn('Price list save failed:', e));
  };
  // The newer of the phone's and the cloud's list wins.
  onAuthStateChanged(fbAuth, async user => {
    if(!user) return;
    try{
      const cloud = (await get(ref(fbDb, 'users/' + user.uid + '/priceList'))).val();
      const key = 'avrokPriceList_' + user.uid;
      const local = JSON.parse(localStorage.getItem(key) || 'null');
      if(cloud && (!local || (cloud.updatedAt || 0) >= (local.updatedAt || 0)))
        localStorage.setItem(key, JSON.stringify({ items: cloud.items || [], updatedAt: cloud.updatedAt || 0 }));
      else if(local) await set(ref(fbDb, 'users/' + user.uid + '/priceList'), local);
    }catch(e){ console.warn('Price list sync failed:', e); }
  });

  window.saveBillSeqToFirebase = function(year, n){
    const user = fbAuth.currentUser;
    if(!user || !n) return;
    runTransaction(ref(fbDb, 'users/' + user.uid + '/billSeq/' + year), old => Math.max(old || 0, n))
      .catch(e => console.warn('Bill number save failed:', e));
  };

  window.restoreBillHistoryFromFirebase = async function(){
    const user = window.currentFirebaseUser || fbAuth.currentUser;
    if(!user) return false;

    const snap = await get(firebaseBillPath(user.uid));
    const cloudEntries = snap.exists() ? Object.entries(snap.val() || {}) : [];
    const cloud = cloudEntries.map(e => e[1]);

    const userKey = 'avrok_bill_history_' + user.uid;
    let local = [];
    try {
      const scoped = localStorage.getItem(userKey);
      if(scoped) local = JSON.parse(scoped) || [];
      else {
        const legacy = localStorage.getItem('avrok_bill_history');
        if(legacy) {
          local = JSON.parse(legacy) || [];
          if(local.length) localStorage.setItem(userKey, JSON.stringify(local));
          localStorage.removeItem('avrok_bill_history');
        }
      }
    } catch(e) {
      local = [];
    }

    // One entry per bill number: if the same bill number appears several times
    // (old duplicates from re-saving an edited bill), the most recently saved wins.
    const byKey = new Map();
    const keep = rec => {
      if(!rec) return;
      const k = firebaseBillKey(rec);
      const cur = byKey.get(k);
      if(!cur || firebaseBillTime(rec) >= firebaseBillTime(cur)) byKey.set(k, rec);
    };
    cloud.forEach(keep);
    local.forEach(keep);
    const merged = Array.from(byKey.values()).sort((a,b) => firebaseBillTime(b) - firebaseBillTime(a));

    try { localStorage.setItem(userKey, JSON.stringify(merged)); } catch(e) {}

    // Write the winners under their one-per-bill key, only where the cloud differs.
    const cloudByKey = new Map(cloudEntries.map(e => [e[0], e[1]]));
    await Promise.all(merged.filter(rec => {
      const existing = cloudByKey.get(firebaseBillKey(rec));
      return !existing || JSON.stringify(existing) !== JSON.stringify(rec);
    }).map(rec =>
      set(ref(fbDb, 'users/' + user.uid + '/bills/' + firebaseBillKey(rec)), rec)
    ));

    // Remove old duplicate entries stored under the previous billNo|dateTime key.
    await Promise.all(cloudEntries.filter(([k, rec]) => rec && k !== firebaseBillKey(rec)).map(([k]) =>
      remove(ref(fbDb, 'users/' + user.uid + '/bills/' + k)).catch(() => {})
    ));

    // The last bill number is kept in the cloud too, so a new phone or a cleared
    // app does not start again from 0001.
    try {
      const year = String(new Date().getFullYear());
      const seqSnap = await get(ref(fbDb, 'users/' + user.uid + '/billSeq/' + year));
      setLastBillSeq(year, Number(seqSnap.val()) || 0);
    } catch(e) { console.warn('Bill number restore failed:', e); }
    window.avrokHistoryUid = user.uid;
    window.dispatchEvent(new CustomEvent('avrokFirebaseBillHistoryReady'));
    return merged;
  };

  // Uploads a generated PDF (Blob) to Firebase Storage and returns a real,
  // public HTTPS download URL.
  window.uploadPdfToFirebase = async function(pdfBlob, filename){
    const path = 'bills/' + Date.now() + '_' + filename.replace(/[^a-zA-Z0-9_.-]/g, '_');
    const sRef = storageRef(fbStorage, path);
    await uploadBytes(sRef, pdfBlob, { contentType: 'application/pdf' });
    return await getDownloadURL(sRef);
  };

  // ---------------- DUE PAYMENT: employee leta hai, owner ke bill me apne aap judta hai ----------------
  // dueBills: owner ke baki bills ki chhoti list (bill no, naam, baki) jo employee dekh sakta hai.
  // paymentRequests: employee ki li hui payment; owner ki app khulne par bill me judti hai.
  const prEsc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const prKey = billNo => String(billNo).replace(/[.#$\[\]\/]/g, '_');
  const isManagerNow = () => document.body.classList.contains('role-manager') && isOwnerUser(fbAuth.currentUser);
  const prFail = e => /permission/i.test(String(e && (e.code || e.message))) ? 'Firebase rules are not published (dueBills / paymentRequests).' : 'Check your internet and try again.';
  let prAll = {}, prStop = null, prBusy = false;

  window.syncDueMirror = function(){
    if(!isManagerNow()) return;
    const history = getBillHistory();
    if(!history || !history.length) return;
    const out = {};
    history.forEach(r => {
      const due = billBalance(r.total, r.paid);
      if(typeof r.paid === 'number' && due > 0) out[prKey(r.billNo)] = { billNo: String(r.billNo), custName: String(r.custName || 'Customer'), due };
    });
    set(ref(fbDb, 'dueBills'), out).catch(e => console.warn('Due list sync failed:', e));
  };

  function prNotify(t){
    try{ if(window.Notification && Notification.permission === 'granted') new Notification('AVROK', { body: t }); }catch(e){}
    if(navigator.vibrate) navigator.vibrate([200, 100, 200]);
    const b = document.getElementById('prBanner'); b.textContent = '🔔 ' + t; b.style.display = 'block';
  }
  async function prApply(){
    // Cloud history aane se pehle nahi: purane bill par payment na jud jaye.
    if(prBusy || !isManagerNow() || window.avrokHistoryUid !== fbAuth.currentUser.uid) return;
    prBusy = true;
    const done = [];
    try{
      for(const [id, r] of Object.entries(prAll)){
        if(r.status !== 'pending') continue;
        const rec = (getBillHistory() || []).find(x => x.billNo === r.billNo);
        if(!rec) continue;
        let status = 'approved';
        if(!(rec.payments || []).some(x => x.requestId === id)){
          if(r.amount > billBalance(rec.total, rec.paid)) status = 'rejected';
          else applyDuePayment(rec, r.amount, 'Cash', 0, id);
        }
        await set(ref(fbDb, 'paymentRequests/' + id + '/status'), status);
        done.push(`${r.byName}: ₹${Number(r.amount).toFixed(2)} (${r.billNo}) ` + (status === 'approved' ? 'added to the bill' : 'not added, more than the due amount'));
      }
    }catch(e){ console.warn('Employee payment apply failed:', e); }
    prBusy = false;
    if(done.length) prNotify(done.join(' · '));
  }
  function prWatch(){
    if(!isManagerNow()) return;
    if(prStop){ prApply(); return; }
    prStop = onValue(ref(fbDb, 'paymentRequests'), snap => {
      prAll = snap.val() || {};
      if(document.getElementById('prOverlay').style.display === 'block') prRender();
      prApply();
    }, e => { prStop = null; console.warn('Payment requests:', e); });
  }
  onAuthStateChanged(fbAuth, () => {
    if(prStop){ prStop(); prStop = null; }
    prAll = {};
    document.getElementById('prBanner').style.display = 'none';
  });
  window.prStart = function(){ prWatch(); window.syncDueMirror(); };
  setInterval(prWatch, 3000);

  window.openPayApprovals = async function(){
    document.getElementById('prBanner').style.display = 'none';
    document.getElementById('prOverlay').style.display = 'block';
    try{ if(window.Notification && Notification.permission === 'default') Notification.requestPermission(); }catch(e){}
    prWatch(); prRender();
  };
  window.closePayApprovals = () => { document.getElementById('prOverlay').style.display = 'none'; };

  async function prRender(){
    const box = document.getElementById('prList'), title = document.getElementById('prTitle');
    const card = 'border:1px solid #dde3ee; border-radius:8px; padding:12px; margin-bottom:12px;';
    if(isManagerNow()){
      title.textContent = 'Employee Payments';
      const list = Object.values(prAll).sort((a, b) => b.at - a.at).slice(0, 50);
      const state = { pending: '⏳ Waiting to be added', approved: '✅ Added to bill', rejected: '✖ Not added' };
      box.innerHTML = list.length ? list.map(r => `<div style="${card}"><b>Bill ${prEsc(r.billNo)}</b><div>${prEsc(r.custName)}</div>
        <div style="font-weight:800; color:#1a7a3e;">₹${Number(r.amount).toFixed(2)} received</div>
        <div style="font-size:12px; color:#555;">${prEsc(r.byName)} · ${state[r.status]}</div></div>`).join('')
        : '<p style="text-align:center; color:#777;">No employee payments yet.</p>';
      return;
    }
    title.textContent = 'Due Payment';
    box.innerHTML = '<p style="text-align:center;">Loading…</p>';
    try{
      const uid = fbAuth.currentUser.uid;
      const [dues, mine] = await Promise.all([get(ref(fbDb, 'dueBills')), get(query(ref(fbDb, 'paymentRequests'), orderByChild('byUid'), equalTo(uid)))]);
      const reqs = Object.values(mine.val() || {}).sort((a, b) => b.at - a.at);
      const waiting = no => reqs.filter(r => r.status === 'pending' && r.billNo === no).reduce((t, r) => t + r.amount, 0);
      box.innerHTML = '';
      Object.values(dues.val() || {}).forEach(d => {
        const open = billBalance(d.due, waiting(d.billNo));
        if(open <= 0) return;
        const el = document.createElement('div');
        el.style.cssText = card;
        el.innerHTML = `<b>Bill ${prEsc(d.billNo)}</b><div>${prEsc(d.custName)}</div><div style="font-weight:800; color:#c62828;">Due ₹${open.toFixed(2)}</div>
          <input type="number" inputmode="decimal" min="0" max="${open}" step="any" placeholder="Amount received (₹)" style="width:100%; box-sizing:border-box; margin-top:6px;">
          <button type="button" class="add-row-btn" style="width:100%; margin-top:8px;">Submit payment</button>`;
        const input = el.querySelector('input'), btn = el.querySelector('button');
        btn.onclick = async () => {
          const amount = parseFloat(input.value) || 0;
          if(!(amount > 0) || amount > open){ alert(`Enter an amount from 1 to ₹${open.toFixed(2)}.`); return; }
          if(!confirm(`Submit ₹${amount.toFixed(2)} for Bill ${d.billNo}?`)) return;
          btn.disabled = true;
          try{
            await set(ref(fbDb, 'paymentRequests/' + Date.now() + '_' + uid), { billNo: d.billNo, custName: d.custName, amount, byUid: uid,
              byName: String((window.currentEmployee && window.currentEmployee.name) || 'Employee'), at: Date.now(), status: 'pending' });
            if(confirm('Submitted. Also tell the owner on WhatsApp?'))
              window.open('https://wa.me/919155944307?text=' + encodeURIComponent(`Payment received: Bill ${d.billNo}, ${d.custName}, ₹${amount.toFixed(2)}.`), '_blank');
            prRender();
          }catch(e){ btn.disabled = false; alert(prFail(e)); }
        };
        box.appendChild(el);
      });
      if(!box.children.length) box.innerHTML = '<p style="text-align:center; color:#1a7a3e;">No due bills.</p>';
      const label = { pending: '⏳ Submitted, waiting to be added', approved: '✅ Added to bill', rejected: '✖ Not added, contact the owner' };
      if(reqs.length) box.insertAdjacentHTML('beforeend', '<h3>Payments I collected</h3>' + reqs.slice(0, 30).map(r => `<div style="font-size:13px; padding:6px 0; border-top:1px solid #eee;">${prEsc(r.billNo)} · ₹${Number(r.amount).toFixed(2)} · ${label[r.status]}</div>`).join(''));
    }catch(e){ box.innerHTML = '<p style="color:#c62828;">' + prFail(e) + '</p>'; }
  }

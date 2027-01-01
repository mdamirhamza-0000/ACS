// Deleted bills stay deleted on every phone.
// Without this, a phone that still has an old copy uploads it to the cloud again.
import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, get, set, remove, update } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const user = () => window.currentFirebaseUser || getAuth(getApp()).currentUser;
const db = () => getDatabase(getApp());
const path = (uid, rest) => ref(db(), 'users/' + uid + '/' + rest);
const read = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch(e) { return null; } };
const marksFor = records => {
  const marks = {};
  (records || []).forEach(r => { if(r && r.billNo) marks[deletedBillKey(r)] = Date.now(); });
  return marks;
};
const wrap = (name, fn) => { const original = window[name]; if(original) window[name] = fn(original); };

wrap('deleteBillFromFirebase', original => async record => {
  const u = user();
  if(u && record) await set(path(u.uid, 'deletedBills/' + deletedBillKey(record)), Date.now());
  return original(record);
});

wrap('clearBillHistoryFromFirebase', original => async records => {
  const u = user();
  if(u){
    const cloud = (await get(path(u.uid, 'bills'))).val() || {};
    const marks = marksFor(Object.values(cloud).concat(records || []));
    if(Object.keys(marks).length) await update(path(u.uid, 'deletedBills'), marks);
  }
  return original();
});

// Before the normal sync: take deleted bills out of the cloud and out of this phone.
async function purgeDeleted(uid){
  const cloudMarks = (await get(path(uid, 'deletedBills'))).val() || {};
  const marks = Object.assign({}, cloudMarks);
  const keys = ['avrok_bill_history_' + uid, 'avrok_bill_history'];
  keys.forEach(k => Object.entries(read(k + '_deleted') || {}).forEach(([b, t]) => { marks[b] = Math.max(marks[b] || 0, t); }));
  if(!Object.keys(marks).length) return;
  // A bill saved again after the deletion is kept.
  const isDeleted = r => !!r && !!marks[deletedBillKey(r)] && marks[deletedBillKey(r)] >= billRecordTime(r);

  keys.forEach(k => {
    const list = read(k);
    if(Array.isArray(list)) try { localStorage.setItem(k, JSON.stringify(list.filter(r => !isDeleted(r)))); } catch(e) {}
  });
  const cloud = (await get(path(uid, 'bills'))).val() || {};
  await Promise.all(Object.entries(cloud).filter(([, r]) => isDeleted(r)).map(([k]) => remove(path(uid, 'bills/' + k))));
  // Send deletions that were made while offline or logged out.
  const unsent = {};
  Object.keys(marks).forEach(b => { if(marks[b] !== cloudMarks[b]) unsent[b] = marks[b]; });
  if(Object.keys(unsent).length) await update(path(uid, 'deletedBills'), unsent);
}

wrap('restoreBillHistoryFromFirebase', original => async () => {
  const u = user();
  if(u) await purgeDeleted(u.uid).catch(e => console.warn('Deleted bill sync failed:', e));
  // The sync below reads only this year's last number; the serial also needs the earlier years.
  if(u) await get(path(u.uid, 'billSeq')).then(s => Object.entries(s.val() || {}).forEach(([y, n]) => setLastBillSeq(y, Number(n) || 0)))
    .catch(e => console.warn('Bill number sync failed:', e));
  return original();
});

window.undeleteBillsInFirebase = async records => {
  const u = user();
  if(u) await Promise.all(Object.keys(marksFor(records)).map(b => remove(path(u.uid, 'deletedBills/' + b))));
};

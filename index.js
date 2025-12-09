
/*
  IMPORTANT: Replace the firebaseConfig with your project's config
  from the Firebase Console (Project settings). Do not publish secrets.
*/
const firebaseConfig = {
  apiKey: "REPLACE_ME",
  authDomain: "REPLACE_ME.firebaseapp.com",
  projectId: "REPLACE_ME",
  storageBucket: "REPLACE_ME.appspot.com",
  messagingSenderId: "REPLACE_ME",
  appId: "REPLACE_ME"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

/* ---------------- UI references ---------------- */
const authArea = document.getElementById('auth-area');
const btnLogin = document.getElementById('btn-login');
const datePicker = document.getElementById('date-picker');
const selectedDateLabel = document.getElementById('selected-date-label');
const activityName = document.getElementById('activity-name');
const activityCategory = document.getElementById('activity-category');
const activityDuration = document.getElementById('activity-duration');
const addActivityBtn = document.getElementById('add-activity');
const activitiesList = document.getElementById('activities-list');
const remainingMins = document.getElementById('remaining-mins');
const dayDisplay = document.getElementById('day-display');
const analyzeBtn = document.getElementById('analyze-btn');
const clearDayBtn = document.getElementById('clear-day');
const ctaAdd = document.getElementById('cta-add');
const dashboard = document.getElementById('dashboard');
const noDataView = document.getElementById('no-data-view');
const summaryTotalsLabel = document.getElementById('summary-totals');
const sumHours = document.getElementById('sum-hours');
const categoryList = document.getElementById('category-list');
const timeline = document.getElementById('timeline');
const userEmailLabel = document.getElementById('user-email-label');
const dayDisplayText = document.getElementById('day-display');
const toastEl = document.getElementById('toast');

/* Chart canvases */
const pieCanvas = document.getElementById('pie-chart');
const barCanvas = document.getElementById('bar-chart');

/* State */
let currentUser = null;
let currentDate = null; // 'YYYY-MM-DD'
let activities = []; // [{id, name, category, minutes}]
let unsubscribeListener = null;

/* Helper: show toast */
function showToast(msg, t=3000){
  toastEl.textContent = msg;
  toastEl.style.display='block';
  setTimeout(()=>{ toastEl.style.display='none' }, t);
}

/* Auth UI */
function renderAuthUI(user){
  authArea.innerHTML = '';
  if(user){
    const span = document.createElement('div'); span.textContent = user.email; span.className='muted';
    const btnSignOut = document.createElement('button'); btnSignOut.textContent='Sign out'; btnSignOut.className='secondary';
    btnSignOut.onclick = ()=>auth.signOut();
    authArea.appendChild(span);
    authArea.appendChild(btnSignOut);
  } else {
    const btn = document.createElement('button'); btn.textContent = 'Login / Signup';
    btn.onclick = showAuthModal;
    authArea.appendChild(btn);
  }
}

/* Minimal auth modal (prompt-based for brevity) */
function showAuthModal(){
  const email = prompt('Enter email');
  if(!email) return;
  const isSignUp = confirm('Press OK to create new account, Cancel to sign in.');
  if(isSignUp){
    const pw = prompt('Create password (min 6 chars)');
    if(!pw) return alert('Password required');
    auth.createUserWithEmailAndPassword(email,pw)
      .then(()=> showToast('Signed up!'))
      .catch(e=>alert(e.message));
  } else {
    const pw = prompt('Enter password');
    if(!pw) return;
    auth.signInWithEmailAndPassword(email,pw)
      .then(()=>showToast('Signed in'))
      .catch(e=>alert(e.message));
  }
}

/* Allow Google sign-in via popup */
function googleSignIn(){
  const provider = new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(provider).catch(e=>alert(e.message));
}

/* Utility: format date YYYY-MM-DD */
function toIsoDate(d){
  return d.toISOString().slice(0,10);
}

/* Initialize date picker to today */
datePicker.value = toIsoDate(new Date());
currentDate = datePicker.value;
selectedDateLabel.textContent = currentDate;
dayDisplayText.textContent = formatFriendly(currentDate);

/* Format friendly date */
function formatFriendly(iso){
  if(!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {weekday:'short',month:'short',day:'numeric',year:'numeric'});
}

/* Listen to auth changes */
auth.onAuthStateChanged(user=>{
  currentUser = user;
  renderAuthUI(user);
  if(user){
    userEmailLabel.textContent = user.email;
    startDayListener(currentDate);
  } else {
    userEmailLabel.textContent = '';
    teardownListener();
    activities = [];
    renderActivities();
    renderDashboard();
  }
});

/* Firestore listener: listens to activities for current user & date */
function startDayListener(date){
  if(!currentUser) return;
  if(unsubscribeListener) unsubscribeListener();
  const docRef = db.collection('users').doc(currentUser.uid).collection('days').doc(date);
  unsubscribeListener = docRef.onSnapshot(async snap=>{
    const data = snap.exists ? snap.data() : null;
    if(data && data.activities){
      // activities stored as array with {id,name,category,minutes}
      activities = data.activities.map(a => ({...a}));
    } else {
      activities = [];
    }
    renderActivities();
    renderDashboard();
  }, e=>console.error(e));
}

/* Remove listener */
function teardownListener(){
  if(unsubscribeListener) unsubscribeListener();
  unsubscribeListener = null;
}

/* Save current activities to Firestore */
async function saveActivities(){
  if(!currentUser) return;
  const docRef = db.collection('users').doc(currentUser.uid).collection('days').doc(currentDate);
  await docRef.set({ activities }, { merge: true });
}

/* Add activity logic */
addActivityBtn.onclick = async ()=>{
  if(!currentUser) return alert('Please login first');
  const name = activityName.value.trim();
  const category = activityCategory.value;
  const mins = parseInt(activityDuration.value,10);
  if(!name || !mins || mins <= 0) return alert('Please enter valid activity and minutes (>=1)');
  const total = activities.reduce((s,a)=>s+a.minutes,0);
  if(total + mins > 1440) return alert('Cannot exceed 1440 minutes per day');
  const id = 'a_' + Math.random().toString(36).slice(2,9);
  activities.push({ id, name, category, minutes: mins });
  // clear inputs
  activityName.value=''; activityDuration.value='';
  await saveActivities();
  showToast('Activity added');
};

/* Render activities list */
function renderActivities(){
  activitiesList.innerHTML='';
  const total = activities.reduce((s,a)=>s+a.minutes,0);
  remainingMins.textContent = Math.max(0, 1440 - total);
  dayDisplay.textContent = formatFriendly(currentDate);
  // sort maybe by category or insertion order
  if(activities.length === 0){
    const p=document.createElement('div'); p.className='muted'; p.style.padding='12px'; p.textContent='No activities yet for this date.';
    activitiesList.appendChild(p);
  } else {
    activities.forEach(a=>{
      const row = document.createElement('div'); row.className='activity-row';
      const title = document.createElement('div'); title.className='title'; title.textContent = a.name;
      const pill = document.createElement('div'); pill.className='pill'; pill.textContent = a.category;
      const mins = document.createElement('div'); mins.className='muted'; mins.textContent = `${a.minutes}m`;
      const actions = document.createElement('div'); actions.className='activity-actions';
      const editBtn = document.createElement('button'); editBtn.className='icon-btn'; editBtn.textContent='✏️';
      const delBtn = document.createElement('button'); delBtn.className='icon-btn'; delBtn.textContent='🗑️';
      editBtn.onclick = ()=> editActivity(a.id);
      delBtn.onclick = ()=> deleteActivity(a.id);
      actions.appendChild(editBtn); actions.appendChild(delBtn);
      row.appendChild(title); row.appendChild(pill); row.appendChild(mins); row.appendChild(actions);
      activitiesList.appendChild(row);
    });
  }
  updateAnalyzeState();
  summaryTotalsLabel.textContent = `Total: ${total}m • ${activities.length} activities`;
}

/* Edit activity: simple prompt flow */
async function editActivity(id){
  const a = activities.find(x=>x.id===id); if(!a) return;
  const newName = prompt('Edit activity name', a.name); if(newName===null) return;
  const newMinsS = prompt('Edit minutes', a.minutes); if(newMinsS===null) return;
  const newMins = parseInt(newMinsS,10);
  if(!newName.trim() || !newMins || newMins<=0) return alert('Invalid input');
  const otherTotal = activities.filter(x=>x.id!==id).reduce((s,x)=>s+x.minutes,0);
  if(otherTotal + newMins > 1440) return alert('Cannot exceed 1440 minutes per day');
  a.name = newName.trim();
  a.minutes = newMins;
  await saveActivities();
  showToast('Activity updated');
}

/* Delete */
async function deleteActivity(id){
  if(!confirm('Delete this activity?')) return;
  activities = activities.filter(x=>x.id!==id);
  await saveActivities();
  showToast('Deleted');
}

/* Clear day */
clearDayBtn.onclick = async ()=>{
  if(!confirm('Clear all activities for this date?')) return;
  activities = [];
  await saveActivities();
  showToast('Cleared');
};

/* Analyse button */
analyzeBtn.onclick = ()=>{
  if(analyzeBtn.classList.contains('disabled')) return;
  // Reveal dashboard for current date (it's already bound to state)
  // Smooth UI hint
  showToast('Showing analysis');
  // Ensure dashboard visible
  renderDashboard(true);
};

/* CTA add */
ctaAdd.onclick = ()=> { window.scrollTo({top:0,behavior:'smooth'}); document.getElementById('activity-name').focus(); };

/* Update analyze button state */
function updateAnalyzeState(){
  const total = activities.reduce((s,a)=>s+a.minutes,0);
  // Based on spec: enable only when total == 1440
  if(total === 1440){
    analyzeBtn.classList.remove('disabled');
    analyzeBtn.textContent = 'Analyse';
  } else {
    analyzeBtn.classList.add('disabled');
    analyzeBtn.textContent = `Analyse (available when total = 1440)`;
  }
}

/* Render dashboard */
function renderDashboard(forceShow=false){
  const total = activities.reduce((s,a)=>s+a.minutes,0);
  if(activities.length === 0){
    dashboard.style.display='none';
    noDataView.style.display='flex';
    return;
  } else {
    dashboard.style.display='block';
    noDataView.style.display='none';
  }
  // Summary hours
  const hours = Math.floor(total/60);
  const mins = total%60;
  sumHours.textContent = `${hours}h ${mins}m`;
  // Category aggregation
  const cat = {};
  activities.forEach(a => { cat[a.category] = (cat[a.category]||0) + a.minutes; });
  categoryList.innerHTML = Object.entries(cat).map(([k,v])=>`${k} ${Math.floor(v/60)}h ${v%60}m`).join(' • ');
  // Timeline
  timeline.innerHTML = '';
  activities.forEach(a=>{
    const el = document.createElement('div'); el.style.display='flex'; el.style.justifyContent='space-between'; el.style.alignItems='center';
    el.style.background='rgba(255,255,255,0.02)'; el.style.padding='8px'; el.style.borderRadius='8px';
    el.innerHTML = `<div style="font-weight:700">${a.name} <span class="tiny muted">(${a.category})</span></div><div class="muted">${a.minutes}m</div>`;
    timeline.appendChild(el);
  });
  // Charts
  drawPieChart(cat);
  drawBarChart(activities);
}

/* Draw a pie chart into pieCanvas given category map */
function drawPieChart(catMap){
  const ctx = pieCanvas.getContext('2d');
  const canvas = pieCanvas;
  // Resize for device pixel ratio
  const DPR = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * DPR;
  canvas.height = 280 * DPR;
  ctx.scale(DPR, DPR);
  ctx.clearRect(0,0,canvas.clientWidth,280);
  const entries = Object.entries(catMap);
  const total = entries.reduce((s,[k,v])=>s+v,0);
  if(total === 0) {
    ctx.fillStyle = '#ffffff22';
    ctx.font = '14px sans-serif';
    ctx.fillText('No data', 20,20);
    return;
  }
  // Generate pastel colors deterministic
  function colorFor(i){
    const hues = [200,260,340,35,120,15,50];
    const h = hues[i % hues.length];
    return `hsl(${h} 80% 60%)`;
  }
  let start = 0;
  const cx = canvas.clientWidth/2;
  const cy = 140;
  const radius = Math.min(canvas.clientWidth, 260)/3;
  entries.forEach(([k,v],i)=>{
    const frac = v/total;
    const end = start + frac * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, start, end);
    ctx.closePath();
    ctx.fillStyle = colorFor(i);
    ctx.fill();
    // label lines
    const mid = (start+end)/2;
    const lx = cx + Math.cos(mid)*(radius+18);
    const ly = cy + Math.sin(mid)*(radius+18);
    ctx.fillStyle = '#dfefff';
    ctx.font = '12px sans-serif';
    ctx.fillText(`${k} ${(Math.round(frac*100))}%`, lx, ly);
    start = end;
  });
}

/* Draw a simple horizontal bar chart from activities */
function drawBarChart(items){
  const ctx = barCanvas.getContext('2d');
  const canvas = barCanvas;
  const DPR = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * DPR;
  canvas.height = 280 * DPR;
  ctx.scale(DPR, DPR);
  ctx.clearRect(0,0,canvas.clientWidth,280);
  if(items.length === 0){
    ctx.fillStyle='#ffffff22'; ctx.font='14px sans-serif'; ctx.fillText('No data',20,20); return;
  }
  // chart area
  const padding=30;
  const w = canvas.clientWidth - padding*2;
  const h = 200;
  const max = Math.max(...items.map(i=>i.minutes));
  const barH = Math.max(18, Math.floor(h/items.length)-6);
  items.forEach((it, idx)=>{
    const x = padding;
    const y = 20 + idx*(barH+6);
    const width = (it.minutes / (max || 1)) * w;
    // bar
    ctx.fillStyle = 'rgba(124,92,255,0.9)';
    ctx.fillRect(x, y, width, barH);
    // label
    ctx.fillStyle = '#e6eef6';
    ctx.font = '12px sans-serif';
    ctx.fillText(it.name, x + 4, y + barH/1.6);
    // minutes at end
    ctx.fillStyle = '#dfefff';
    ctx.fillText(`${it.minutes}m`, x + width + 6, y + barH/1.6);
  });
}

/* Date change handler */
datePicker.onchange = ()=>{
  currentDate = datePicker.value;
  selectedDateLabel.textContent = currentDate;
  dayDisplayText.textContent = formatFriendly(currentDate);
  if(currentUser){
    startDayListener(currentDate);
  } else {
    activities = [];
    renderActivities();
    renderDashboard();
  }
};

/* Simple initial listener */
if(currentUser) startDayListener(currentDate);

/* Expose sign in via initial button (for convenience) */
btnLogin.onclick = showAuthModal;

/* Utilities to create demo data (optional) - commented out
function makeDemo(){
  activities = [
    {id:'1',name:'Sleep',category:'Sleep',minutes:480},
    {id:'2',name:'Work',category:'Work',minutes:540},
    {id:'3',name:'Exercise',category:'Exercise',minutes:60},
    {id:'4',name:'Study',category:'Study',minutes:180},
    {id:'5',name:'Entertainment',category:'Entertainment',minutes:180}
  ];
  saveActivities();
}
*/

/* Prevent accidentally leaving during unsaved local edits (Firestore keeps latest) */
window.addEventListener('beforeunload', (e)=>{ /* noop */ });


// UI panels
function showPanel(panelId) {
  ['login', 'teacherLogin', 'register', 'forgot'].forEach((id) => {
    const panel = document.getElementById(id);
    if (panel) panel.classList.toggle('active', id === panelId);
  });
}

function showDashboard(role) {
  const portalShell = document.getElementById('portalShell');
  const dashboardShell = document.getElementById('dashboardShell');
  const studentDashboard = document.getElementById('studentDashboard');
  const teacherDashboard = document.getElementById('teacherDashboard');
  const headerTitle = document.querySelector('.dashboard-header h1');
  const headerSubtitle = document.querySelector('.dashboard-header p');

  if (portalShell) portalShell.style.display = 'none';
  if (dashboardShell) dashboardShell.style.display = 'block';
  if (studentDashboard) studentDashboard.style.display = role === 'student' ? 'block' : 'none';
  if (teacherDashboard) teacherDashboard.style.display = role === 'teacher' ? 'block' : 'none';
  if (headerTitle) headerTitle.innerText = role === 'teacher' ? 'Staff Portal' : 'Attendance Portal';
  if (headerSubtitle) headerSubtitle.innerText = role === 'teacher' ? 'Access teacher tools and reports' : 'All portal features appear here after sign in.';
  renderSignedInUser();
}

// Authentication (local-demo)
function login() {
  const email = document.getElementById('email').value.trim();
  const pass = document.getElementById('pass').value;
  if (!email || !pass) { alert('Please enter your email and password.'); return }
  const users = loadUsers();
  if (!users.find(u=>u.email===email)) { users.push({ name: email, email }); saveUsers(users) }
  setCurrentUser(email);
  showDashboard('student');
}

function teacherLogin(){
  const teacherId = document.getElementById('t_email').value.trim();
  const pass = document.getElementById('t_pass').value;
  if (!teacherId || !pass) { alert('Please enter your teacher credentials.'); return }
  if (teacherId === 'teacher' && pass === 'teach123') {
    const users = loadUsers();
    if (!users.find(u=>u.email===teacherId)) { users.push({ name: 'Staff', email: teacherId }); saveUsers(users) }
    setCurrentUser(teacherId);
    showDashboard('teacher');
  } else {
    alert('Invalid teacher credentials.');
  }
}

function registerUser(){
  const email = document.getElementById('r_email').value.trim();
  const pass = document.getElementById('r_pass').value;
  if (!email || !pass) { alert('Please fill in your account details.'); return }
  const users = loadUsers();
  if (!users.find(u=>u.email===email)) { users.push({ name: email, email }); saveUsers(users) }
  setCurrentUser(email);
  showDashboard('student');
}

function resetPassword(){
  const email = document.getElementById('f_email').value.trim();
  const pass = document.getElementById('new_pass').value;
  if (!email || !pass) { alert('Please fill in the required fields.'); return }
  alert('Password updated successfully.');
  showPanel('login');
}

function logout(){
  const portalShell = document.getElementById('portalShell');
  const dashboardShell = document.getElementById('dashboardShell');
  if (portalShell) portalShell.style.display = 'grid';
  if (dashboardShell) dashboardShell.style.display = 'none';
  showPanel('login');
  // clear inputs
  ['email','pass','t_email','t_pass','r_email','r_pass','r_student_email','f_email','new_pass'].forEach(id=>{ const el=document.getElementById(id); if(el)el.value=''});
  // hide camera and clear current
  const cam = document.getElementById('cameraPanel'); if (cam) cam.style.display = 'none';
  setCurrentUser('');
  const pic = document.getElementById('profilePic'); if (pic) pic.src = 'https://via.placeholder.com/120x120.png?text=Avatar';
}

// Storage keys
const STORAGE_KEYS = { USERS: 'cbas_users', RECORDS: 'cbas_records', CURRENT: 'cbas_current' };

function loadUsers(){ try { return JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]') } catch(e){ return [] } }
function saveUsers(list){ localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(list)) }
function loadRecords(){ try { return JSON.parse(localStorage.getItem(STORAGE_KEYS.RECORDS) || '[]') } catch(e){ return [] } }
function saveRecords(list){ localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(list)) }

// current user helpers
function setCurrentUser(email){ localStorage.setItem(STORAGE_KEYS.CURRENT, email || '') }
function getCurrentUser(){ const e = localStorage.getItem(STORAGE_KEYS.CURRENT); if(!e) return null; const users = loadUsers(); return users.find(u=>u.email===e) || { email: e } }

function renderSignedInUser(){ const cur = getCurrentUser(); const signed = document.getElementById('signedInUser'); const pic = document.getElementById('profilePic'); if (cur){ signed.innerText = cur.name || cur.email || ''; if (cur.photo) pic.src = cur.photo } else { if(signed) signed.innerText = '' } }

function updateHeaderProfile(){ const hdr = document.getElementById('headerProfile'); const cur = getCurrentUser(); if (hdr){ if (cur && cur.photo) hdr.src = cur.photo; else hdr.src = 'https://via.placeholder.com/48x48.png?text=U' } }

const _origRenderSignedInUser = renderSignedInUser;
renderSignedInUser = function(){ _origRenderSignedInUser(); updateHeaderProfile(); }

function uploadPhoto(ev){ const file = ev.target.files && ev.target.files[0]; if(!file) return; const reader = new FileReader(); reader.onload = function(){ const data = reader.result; const img = document.getElementById('profilePic'); if(img) img.src = data; const curEmail = localStorage.getItem(STORAGE_KEYS.CURRENT); if (curEmail){ const users = loadUsers(); const u = users.find(x=>x.email===curEmail) || { email: curEmail, name: curEmail }; u.photo = data; const idx = users.findIndex(x=>x.email===curEmail); if (idx>=0) users[idx]=u; else users.push(u); saveUsers(users); } }; reader.readAsDataURL(file); }

// ---------- Face recognition & camera ----------
let faceMode = 'enroll'; // or 'checkin'
let videoStream = null;
let labeledDescriptors = null;

async function openFaceEnroll(){ faceMode='enroll'; document.getElementById('faceModalTitle').innerText='Face Enrollment'; document.getElementById('studentName').value=''; document.getElementById('faceMessage').innerText=''; document.getElementById('cameraPanel').style.display='block'; renderSignedInUser(); await startVideo(); }
async function openFaceCheckin(){ faceMode='checkin'; document.getElementById('faceModalTitle').innerText='Face Check-In'; document.getElementById('studentName').value=''; document.getElementById('faceMessage').innerText=''; document.getElementById('cameraPanel').style.display='block'; renderSignedInUser(); await startVideo(); }
function closeCameraPanel(){ stopVideo(); document.getElementById('cameraPanel').style.display='none'; }

async function startVideo(){ const video = document.getElementById('video'); if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ alert('Camera API not available.'); return } try { videoStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } }); video.srcObject = videoStream; await video.play(); await ensureModelsLoaded(); } catch(e){ alert('Unable to access camera: '+e.message) } }
function stopVideo(){ const video = document.getElementById('video'); if (videoStream){ videoStream.getTracks().forEach(t=>t.stop()); videoStream=null; if(video){ video.pause(); video.srcObject=null } } }

async function ensureModelsLoaded(){ if (window.faceapi && !ensureModelsLoaded.loaded){ const MODEL_URL = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights'; await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL); await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL); await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL); ensureModelsLoaded.loaded = true; await rebuildLabeledDescriptors(); } }

async function captureFace(){ const video = document.getElementById('video'); const nameInput = document.getElementById('studentName'); const name = nameInput ? nameInput.value.trim() : ''; const current = getCurrentUser(); if (faceMode==='enroll' && !name && !current) { alert('Enter a name or ID to enroll (or sign in)'); return }
  const detections = await faceapi.detectSingleFace(video, new faceapi.TinyFaceDetectorOptions()).withFaceLandmarks().withFaceDescriptor();
  if (!detections) { document.getElementById('faceMessage').innerText='No face detected, try again.'; return }
  if (faceMode==='enroll'){
    const users = loadUsers();
    const label = name || (current && current.email) || ('user_'+Date.now());
    let u = users.find(x => x.email && current && x.email === current.email) || { name: label, email: (current && current.email) || null };
    u.name = label;
    u.descriptor = Array.from(detections.descriptor);
    const img = document.getElementById('profilePic'); if (img && img.src && !img.src.startsWith('http')) u.photo = img.src;
    const idx = users.findIndex(x => x.email && u.email && x.email === u.email);
    if (idx >= 0) users[idx] = u; else users.push(u);
    saveUsers(users);
    document.getElementById('faceMessage').innerText = 'Enrolled: ' + label;
    await rebuildLabeledDescriptors();
  } else {
    await rebuildLabeledDescriptors();
    const faceMatcher = new faceapi.FaceMatcher(labeledDescriptors, 0.5);
    const best = faceMatcher.findBestMatch(detections.descriptor);
    if (best && best.label !== 'unknown'){ const nameFound = best.label; document.getElementById('faceMessage').innerText = 'Welcome, ' + nameFound; recordAttendance(nameFound); } else { document.getElementById('faceMessage').innerText = 'No matching student found.' }
  }
}

async function rebuildLabeledDescriptors(){ const users = loadUsers(); const list = []; users.forEach(u=>{ if (u.descriptor && u.descriptor.length){ try { list.push(new faceapi.LabeledFaceDescriptors(u.name, [new Float32Array(u.descriptor)])) } catch(e){} } }); if (!list.length){ labeledDescriptors = new faceapi.LabeledFaceDescriptors('unknown', []); return } labeledDescriptors = list }

function recordAttendance(name){ const records = loadRecords(); const now = new Date().toLocaleString(); records.push({ name, time: now }); saveRecords(records) }

// Records UI & export
function showRecords(){ const records = loadRecords(); const tbody = document.querySelector('#recordsTable tbody'); tbody.innerHTML = ''; records.slice().reverse().forEach(r=>{ const tr=document.createElement('tr'); const td1=document.createElement('td'); td1.innerText=r.name; const td2=document.createElement('td'); td2.innerText=r.time; tr.appendChild(td1); tr.appendChild(td2); tbody.appendChild(tr); }); document.getElementById('recordsModal').style.display='grid' }
function closeRecordsModal(){ document.getElementById('recordsModal').style.display='none' }
function exportCsv(){ const records = loadRecords(); if (!records.length){ alert('No records to export'); return } const rows = [['Name/ID','Time'], ...records.map(r=>[r.name, r.time])]; const csv = rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\n'); const blob = new Blob([csv], { type: 'text/csv' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'attendance.csv'; a.click(); URL.revokeObjectURL(url) }

// initialize descriptors from storage
rebuildLabeledDescriptors();

// ---------- Info modal helpers and extra features ----------
function openInfoModal(title, html){ document.getElementById('infoTitle').innerText = title; document.getElementById('infoBody').innerHTML = html; document.getElementById('infoModal').style.display = 'grid'; }

function openTimetable(){
  const html = `
    <table style="width:100%;border-collapse:collapse">
      <thead><tr style="background:#f1f6fb"><th>Day</th><th>Time</th><th>Course</th><th>Room</th></tr></thead>
      <tbody>
        <tr><td>Mon</td><td>09:00 - 10:30</td><td>Mathematics I</td><td>Room 101</td></tr>
        <tr><td>Tue</td><td>10:45 - 12:15</td><td>Physics</td><td>Lab 2</td></tr>
        <tr><td>Wed</td><td>13:00 - 14:30</td><td>Computer Science</td><td>Room 305</td></tr>
        <tr><td>Thu</td><td>09:00 - 10:30</td><td>English</td><td>Room 101</td></tr>
        <tr><td>Fri</td><td>11:00 - 12:30</td><td>Data Structures</td><td>Room 210</td></tr>
      </tbody>
    </table>
  `;
  openInfoModal('Timetable', html);
}

function openAccounts(){
  const html = `
    <p><strong>Fees Summary</strong></p>
    <table style="width:100%;border-collapse:collapse">
      <thead><tr style="background:#f1f6fb"><th>Item</th><th>Amount</th><th>Status</th></tr></thead>
      <tbody>
        <tr><td>Tuition</td><td>$1500</td><td style="color:green">Paid</td></tr>
        <tr><td>Library</td><td>$50</td><td style="color:red">Unpaid</td></tr>
        <tr><td>Lab</td><td>$120</td><td style="color:green">Paid</td></tr>
        <tr><th>Total</th><th>$1670</th><th></th></tr>
      </tbody>
    </table>
  `;
  openInfoModal('Accounts (Fees)', html);
}

function openHostel(){
  const html = `
    <p><strong>Hostel Allocation</strong></p>
    <ul>
      <li>Hostel: Sunrise Hall</li>
      <li>Room: B-203</li>
      <li>Warden: Mr. John Doe</li>
      <li>Monthly Fee: $200</li>
    </ul>
  `;
  openInfoModal('Hostel', html);
}

function openTransport(){
  const html = `
    <p><strong>Transport</strong></p>
    <table style="width:100%;border-collapse:collapse">
      <thead><tr style="background:#f1f6fb"><th>Route</th><th>Bus No</th><th>Pickup Point</th></tr></thead>
      <tbody>
        <tr><td>North Campus</td><td>Bus-12</td><td>Main St. Stop</td></tr>
        <tr><td>East Campus</td><td>Bus-03</td><td>Elm Park</td></tr>
      </tbody>
    </table>
  `;
  openInfoModal('Transport', html);
}

function openResults(){
  const html = `
    <p><strong>Results</strong></p>
    <table style="width:100%;border-collapse:collapse">
      <thead><tr style="background:#f1f6fb"><th>Course</th><th>Grade</th><th>GPA</th></tr></thead>
      <tbody>
        <tr><td>Mathematics I</td><td>A</td><td>4.0</td></tr>
        <tr><td>Physics</td><td>B+</td><td>3.5</td></tr>
        <tr><td>Computer Science</td><td>A-</td><td>3.7</td></tr>
      </tbody>
    </table>
  `;
  openInfoModal('Results', html);
}

function openStudentReports(){
  const html = `
    <p><strong>Student Reports</strong></p>
    <p>View attendance, profile summaries, and class performance for all students.</p>
    <ul>
      <li>Attendance rate: 89%</li>
      <li>Top performer: Jane Doe</li>
      <li>At-risk student: Rahul K.</li>
    </ul>
  `;
  openInfoModal('Student Reports', html);
}

function openAttendanceTrends(){
  const html = `
    <p><strong>Attendance Trends</strong></p>
    <p>Weekly attendance is currently stable, with higher engagement on Mondays and Wednesdays.</p>
    <ul>
      <li>Average attendance: 91%</li>
      <li>Highest day: Wednesday</li>
      <li>Lowest day: Friday</li>
    </ul>
  `;
  openInfoModal('Attendance Trends', html);
}

// ensure profile modal inputs are disabled by default when opened
document.addEventListener('DOMContentLoaded', ()=>{ setProfileInputsDisabled(true) });

// ---------- Profile editing ----------
function openProfile(){
  const cur = getCurrentUser();
  populateProfile(cur);
  document.getElementById('profileModal').style.display = 'grid';
}

function closeProfile(){ document.getElementById('profileModal').style.display = 'none' }

function populateProfile(cur){
  document.getElementById('p_name').value = (cur && cur.name) || '';
  document.getElementById('p_email').value = (cur && cur.email) || '';
  document.getElementById('p_uid').value = (cur && cur.uid) || '';
  document.getElementById('p_class').value = (cur && cur.class) || '';
  document.getElementById('p_degree').value = (cur && cur.degree) || '';
  document.getElementById('p_parent').value = (cur && cur.parent) || '';
  document.getElementById('p_parent_phone').value = (cur && cur.parent_phone) || '';
}

function saveProfile(){
  const name = document.getElementById('p_name').value.trim();
  const email = document.getElementById('p_email').value.trim();
  if (!email) { alert('Email is required'); return }
  const uid = document.getElementById('p_uid').value.trim();
  const clas = document.getElementById('p_class').value.trim();
  const degree = document.getElementById('p_degree').value.trim();
  const parent = document.getElementById('p_parent').value.trim();
  const parent_phone = document.getElementById('p_parent_phone').value.trim();

  const users = loadUsers();
  let user = users.find(u=>u.email===email) || {};
  user.email = email; user.name = name || email; user.uid = uid; user.class = clas; user.degree = degree; user.parent = parent; user.parent_phone = parent_phone;
  // keep existing photo/descriptor if present
  const existing = users.find(u=>u.email===email);
  if (existing){ user.photo = existing.photo || user.photo; user.descriptor = existing.descriptor || user.descriptor }
  // replace or push
  const idx = users.findIndex(u=>u.email===email);
  if (idx>=0) users[idx] = user; else users.push(user);
  saveUsers(users);
  setCurrentUser(email);
  renderSignedInUser();
  updateHeaderProfile();
  alert('Profile saved');
  // disable editing after save
  setProfileInputsDisabled(true);
  closeProfile();
}

function enableProfileEditing(){
  setProfileInputsDisabled(false);
  document.getElementById('p_email').focus();
}

function setProfileInputsDisabled(flag){
  ['p_name','p_email','p_uid','p_class','p_degree','p_parent','p_parent_phone'].forEach(id=>{ const el=document.getElementById(id); if(el) el.disabled = !!flag });
  const editBtn = document.getElementById('profileEditBtn');
  const saveBtn = document.getElementById('profileSaveBtn');
  if (editBtn) editBtn.style.display = flag ? 'inline-block' : 'none';
  if (saveBtn) saveBtn.style.display = flag ? 'inline-block' : 'inline-block';
}

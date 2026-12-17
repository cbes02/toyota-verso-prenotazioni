const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const STORAGE_KEY = 'verso-family-bookings-v1';
const SUPABASE_URL = 'https://zzddtbiqjggthqoajxkv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_uoHHOz7Am1a0TkACmE1S1g_oyt45276';
const VAPID_PUBLIC_KEY = 'BFev6Ii26D2XcuPTJvTdGOD0pr42R67G932NIQCLGplN-XUp-J_w7HNtREAHG072LubemK0YLSbDOw8BTuKz57s';
const supabaseClient = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY);
let bookings = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let syncReady = false;
let currentMember = '';
let currentPin = '';

const els = {
  selectedDay: document.querySelector('#selectedDay'), picker: document.querySelector('#dayPicker'), title: document.querySelector('#dayTitle'), list: document.querySelector('#bookingList'), count: document.querySelector('#bookingCount'),
  dialog: document.querySelector('#bookingDialog'), form: document.querySelector('#bookingForm'), date: document.querySelector('#bookingDate'), dialogDate: document.querySelector('#dialogDate'),
  name: document.querySelector('#bookingName'), start: document.querySelector('#bookingStart'), end: document.querySelector('#bookingEnd'), reason: document.querySelector('#bookingReason'), notice: document.querySelector('#notificationCard'), loginScreen: document.querySelector('#loginScreen'), appScreen: document.querySelector('#appScreen'), identityName: document.querySelector('#identityName'), identityPin: document.querySelector('#identityPin'), loginButton: document.querySelector('#loginButton'), loginError: document.querySelector('#loginError'), logoutButton: document.querySelector('#logoutButton')
};
const iso = date => date.toISOString().slice(0, 10);
const dateFromIso = value => new Date(`${value}T12:00:00`);
let selectedDate = iso(new Date());
const formatDate = value => dateFromIso(value).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
const formatTime = value => String(value || '').slice(0, 5);
const minDate = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
const maxDate = () => { const d = minDate(); d.setDate(d.getDate() + 21); return d; };
const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
const sortedBookings = () => [...bookings].sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));

async function loadSharedBookings() {
  if (!supabaseClient) return;
  const { data, error } = await supabaseClient.from('bookings').select('*').order('date').order('start');
  if (error) { console.warn('Supabase non ancora configurato:', error.message); return; }
  bookings = data || [];
  syncReady = true;
  save();
  render();
  supabaseClient.channel('verso-bookings').on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, payload => {
    if (payload.eventType === 'INSERT') bookings = [...bookings.filter(item => item.id !== payload.new.id), payload.new];
    if (payload.eventType === 'UPDATE') bookings = bookings.map(item => item.id === payload.new.id ? payload.new : item);
    if (payload.eventType === 'DELETE') bookings = bookings.filter(item => item.id !== payload.old.id);
    save(); render();
    if (payload.eventType === 'INSERT' && payload.new.name) showBookingNotification(payload.new);
  }).subscribe();
}
function showBookingNotification(item) {
  if (Notification.permission === 'granted') new Notification('Nuova prenotazione Verso', { body: `${item.name} · ${formatDate(item.date)} · ${item.start}–${item.end}\n${item.reason}` });
}
function urlBase64ToUint8Array(value) {
  const padding = '='.repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), char => char.charCodeAt(0));
}
function renderIdentity() {
  const loggedIn = Boolean(currentMember && currentPin);
  els.loginScreen.hidden = loggedIn;
  els.appScreen.hidden = !loggedIn;
  els.name.value = currentMember || '';
  if (loggedIn) render();
}
async function login() {
  const name = els.identityName.value;
  const pin = els.identityPin.value.trim();
  els.loginError.hidden = true;
  if (!name || !/^\d{4,6}$/.test(pin)) { els.loginError.textContent = 'Scegli il nome e inserisci un PIN valido.'; els.loginError.hidden = false; return; }
  els.loginButton.disabled = true;
  const { data, error } = await supabaseClient.rpc('verify_family_pin', { p_name: name, p_pin: pin });
  els.loginButton.disabled = false;
  if (error || data !== name) { els.loginError.textContent = 'Nome o PIN non validi.'; els.loginError.hidden = false; return; }
  currentMember = name; currentPin = pin;
  sessionStorage.setItem('verso-member', currentMember); sessionStorage.setItem('verso-pin', currentPin);
  els.identityPin.value = '';
  renderIdentity();
}
function logout() { currentMember = ''; currentPin = ''; sessionStorage.removeItem('verso-member'); sessionStorage.removeItem('verso-pin'); els.identityName.value = ''; els.identityPin.value = ''; renderIdentity(); }
async function deleteBooking(id) {
  if (!currentMember || !currentPin) return alert('Accedi prima di cancellare una prenotazione.');
  if (!confirm('Vuoi cancellare questa prenotazione?')) return;
  const { error } = await supabaseClient.rpc('delete_booking', { p_id: id, p_name: currentMember, p_pin: currentPin });
  if (error) return alert(error.message.includes('non autorizzata') ? error.message : 'Non è possibile cancellare questa prenotazione.');
  bookings = bookings.filter(item => item.id !== id); save(); render();
}

function render() {
  const day = dateFromIso(selectedDate); const dayBookings = bookings.filter(item => item.date === selectedDate).sort((a, b) => a.start.localeCompare(b.start));
  els.title.textContent = day.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  els.picker.value = selectedDate; els.picker.min = iso(minDate()); els.picker.max = iso(maxDate());
  const bookingLabel = dayBookings.length === 1 ? '1 prenotazione' : `${dayBookings.length} prenotazioni`;
  els.selectedDay.innerHTML = `<div class="selected-day-header"><div><p class="section-label">Toyota Verso</p><h3>${formatDate(selectedDate)}</h3></div><span>${dayBookings.length ? bookingLabel : 'libera'}</span></div>${dayBookings.length ? `<div class="day-bookings">${dayBookings.map(item => `<article class="day-booking"><div><strong>${escapeHtml(item.name)}</strong><div class="day-booking-meta">${formatTime(item.start)}–${formatTime(item.end)} · ${escapeHtml(item.reason)}</div></div>${currentMember === item.name ? `<button class="delete-button" data-delete-id="${item.id}" type="button">Elimina</button>` : ''}</article>`).join('')}</div>` : '<p class="day-empty">Nessuna prenotazione. Puoi prenotare questo giorno.</p>'}<button class="button button-primary" id="addBookingForDay" type="button">Prenota questo giorno</button>`;
  document.querySelector('#addBookingForDay').addEventListener('click', () => openDialog(selectedDate));
  els.selectedDay.querySelectorAll('[data-delete-id]').forEach(button => button.addEventListener('click', () => deleteBooking(Number(button.dataset.deleteId))));
  const upcoming = sortedBookings().filter(item => dateFromIso(item.date) >= new Date(new Date().setHours(0, 0, 0, 0)));
  els.count.textContent = upcoming.length;
  els.list.innerHTML = upcoming.length ? upcoming.map(item => `<article class="booking-card"><div><div class="booking-date">${formatDate(item.date)}</div><div class="booking-reason">${escapeHtml(item.reason)}</div><div class="booking-meta">${formatTime(item.start)}–${formatTime(item.end)} · prenotata da ${escapeHtml(item.name)}</div></div>${currentMember === item.name ? `<button class="delete-button" data-delete-id="${item.id}" type="button">Elimina</button>` : ''}</article>`).join('') : '<p class="empty-state">Nessuna prenotazione in programma.</p>';
  els.list.querySelectorAll('[data-delete-id]').forEach(button => button.addEventListener('click', () => deleteBooking(Number(button.dataset.deleteId))));
}
function escapeHtml(value) { return value.replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[char])); }
function openDialog(date) { els.form.reset(); els.date.value = date; els.dialogDate.textContent = formatDate(date); els.dialog.showModal(); }
els.form.addEventListener('submit', async event => { event.preventDefault(); if (!currentMember || !currentPin) return alert('Accedi con il tuo PIN prima di prenotare.'); const date = els.date.value; const data = { date, name: currentMember, start: els.start.value, end: els.end.value, reason: els.reason.value.trim() }; if (data.end <= data.start) return alert('L’orario di fine deve essere successivo a quello di inizio.'); const overlaps = bookings.some(item => item.date === date && data.start < item.end && data.end > item.start); if (overlaps) return alert('Questo intervallo si sovrappone a una prenotazione già esistente.'); if (syncReady) { const { data: inserted, error } = await supabaseClient.rpc('create_booking', { p_name: currentMember, p_pin: currentPin, p_date: date, p_start: data.start, p_end: data.end, p_reason: data.reason }); if (error) return alert(`Prenotazione non salvata: ${error.message}`); bookings.push(inserted); } else { return alert('Database non disponibile: riprova tra poco.'); } save(); els.dialog.close(); render(); });
document.querySelector('#closeDialog').addEventListener('click', () => els.dialog.close());
document.querySelector('#previousDay').addEventListener('click', () => { const d = dateFromIso(selectedDate); d.setDate(d.getDate() - 1); if (d >= minDate()) { selectedDate = iso(d); render(); } });
document.querySelector('#nextDay').addEventListener('click', () => { const d = dateFromIso(selectedDate); d.setDate(d.getDate() + 1); if (d <= maxDate()) { selectedDate = iso(d); render(); } });
els.picker.addEventListener('change', () => { if (els.picker.value) { selectedDate = els.picker.value; render(); } });
document.querySelector('#enableNotifications').addEventListener('click', async () => {
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (isIos && !isStandalone) return alert('Su iPhone le notifiche funzionano dopo l’installazione: premi Condividi → Aggiungi alla schermata Home, poi apri Verso Family dalla nuova icona e riprova.');
  if (!('Notification' in window)) return alert('Le notifiche non sono disponibili in questo browser. Apri Verso Family dalla sua icona sulla schermata Home.');
  if (!currentMember || !currentPin) return alert('Accedi prima con il tuo PIN.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) });
    const json = subscription.toJSON();
    const { error } = await supabaseClient.rpc('save_push_subscription', { p_name: currentMember, p_pin: currentPin, p_endpoint: json.endpoint, p_p256dh: json.keys.p256dh, p_auth: json.keys.auth });
    if (error) return alert('Notifiche non salvate: riprova tra poco.');
    await registration.showNotification('Verso Family', { body: 'Notifiche attivate: riceverai gli aggiornamenti della famiglia.', icon: './icon.svg', badge: './icon.svg' });
    els.notice.remove();
  } catch (error) {
    console.warn('Web Push non disponibile:', error);
    alert('Questo browser non ha completato l’attivazione delle notifiche. Riprova dalla schermata Home.');
  }
});
els.loginButton.addEventListener('click', login);
els.logoutButton.addEventListener('click', logout);
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));
render();
renderIdentity();
loadSharedBookings();

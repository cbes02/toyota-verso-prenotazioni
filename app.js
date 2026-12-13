const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const STORAGE_KEY = 'verso-family-bookings-v1';
let weekOffset = 0;
let bookings = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');

const els = {
  grid: document.querySelector('#weekGrid'), title: document.querySelector('#weekTitle'), list: document.querySelector('#bookingList'), count: document.querySelector('#bookingCount'),
  dialog: document.querySelector('#bookingDialog'), form: document.querySelector('#bookingForm'), date: document.querySelector('#bookingDate'), dialogDate: document.querySelector('#dialogDate'),
  name: document.querySelector('#bookingName'), start: document.querySelector('#bookingStart'), end: document.querySelector('#bookingEnd'), reason: document.querySelector('#bookingReason'), notice: document.querySelector('#notificationCard')
};
const iso = date => date.toISOString().slice(0, 10);
const dateFromIso = value => new Date(`${value}T12:00:00`);
const formatDate = value => dateFromIso(value).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
const startOfWeek = (date) => { const d = new Date(date); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - d.getDay() + 1); return d; };
const weekDays = () => { const start = startOfWeek(new Date()); start.setDate(start.getDate() + weekOffset * 7); return Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; }); };
const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
const sortedBookings = () => [...bookings].sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));

function render() {
  const days = weekDays();
  els.title.textContent = weekOffset === 0 ? 'Questa settimana' : `Settimana del ${days[0].toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}`;
  els.grid.innerHTML = days.map(day => {
    const key = iso(day); const dayBookings = bookings.filter(item => item.date === key).sort((a, b) => a.start.localeCompare(b.start)); const today = key === iso(new Date());
    const summary = dayBookings.length ? dayBookings.slice(0, 2).map(item => `<div class="day-booking"><strong>${escapeHtml(item.name)}</strong><br>${item.start}–${item.end}</div>`).join('') + (dayBookings.length > 2 ? `<span class="day-empty">+${dayBookings.length - 2} altri</span>` : '') : '<span class="day-empty">Disponibile</span>';
    return `<button class="day-card ${today ? 'today' : ''} ${dayBookings.length ? '' : 'empty'}" data-date="${key}"><div class="day-name">${DAY_NAMES[day.getDay()]}</div><div class="day-number">${day.getDate()}</div>${summary}</button>`;
  }).join('');
  els.grid.querySelectorAll('.day-card').forEach(button => button.addEventListener('click', () => openDialog(button.dataset.date)));
  const upcoming = sortedBookings().filter(item => dateFromIso(item.date) >= new Date(new Date().setHours(0, 0, 0, 0)));
  els.count.textContent = upcoming.length;
  els.list.innerHTML = upcoming.length ? upcoming.map(item => `<article class="booking-card"><div><div class="booking-date">${formatDate(item.date)}</div><div class="booking-reason">${escapeHtml(item.reason)}</div><div class="booking-meta">${item.start}–${item.end} · prenotata da ${escapeHtml(item.name)}</div></div></article>`).join('') : '<p class="empty-state">Nessuna prenotazione in programma.</p>';
}
function escapeHtml(value) { return value.replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[char])); }
function openDialog(date) { els.form.reset(); els.date.value = date; els.dialogDate.textContent = formatDate(date); els.dialog.showModal(); }
els.form.addEventListener('submit', event => { event.preventDefault(); const date = els.date.value; const data = { date, name: els.name.value.trim(), start: els.start.value, end: els.end.value, reason: els.reason.value.trim() }; if (data.end <= data.start) return alert('L’orario di fine deve essere successivo a quello di inizio.'); const overlaps = bookings.some(item => item.date === date && data.start < item.end && data.end > item.start); if (overlaps) return alert('Questo intervallo si sovrappone a una prenotazione già esistente.'); bookings.push(data); save(); els.dialog.close(); render(); });
document.querySelector('#closeDialog').addEventListener('click', () => els.dialog.close());
document.querySelector('#previousWeek').addEventListener('click', () => { if (weekOffset > 0) { weekOffset -= 1; render(); } });
document.querySelector('#nextWeek').addEventListener('click', () => { if (weekOffset < 3) { weekOffset += 1; render(); } });
document.querySelector('#enableNotifications').addEventListener('click', async () => {
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (isIos && !isStandalone) return alert('Su iPhone le notifiche funzionano dopo l’installazione: premi Condividi → Aggiungi alla schermata Home, poi apri Verso Family dalla nuova icona e riprova.');
  if (!('Notification' in window)) return alert('Le notifiche non sono disponibili in questo browser. Apri Verso Family dalla sua icona sulla schermata Home.');
  const permission = await Notification.requestPermission();
  if (permission === 'granted') { new Notification('Verso Family', { body: 'Notifiche attivate: riceverai gli aggiornamenti della famiglia.' }); els.notice.remove(); }
});
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));
render();

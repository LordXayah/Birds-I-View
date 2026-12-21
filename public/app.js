const $ = selector => document.querySelector(selector);
const localDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const today = localDate(new Date());
let selected = today;
let month = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, 1);
let resort = null;

function renderCalendar() {
  const calendar = $('#calendar');
  calendar.replaceChildren();
  $('#month-label').textContent = month.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
  const currentMonth = today.slice(0, 7);
  $('#previous-month').disabled = localDate(month).slice(0, 7) <= currentMonth;
  for (let i = 0; i < month.getDay(); i++) calendar.append(document.createElement('span'));
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  for (let day = 1; day <= days; day++) {
    const date = localDate(new Date(month.getFullYear(), month.getMonth(), day));
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = day;
    button.disabled = date < today;
    button.classList.toggle('selected', date === selected);
    button.setAttribute('aria-label', new Date(month.getFullYear(), month.getMonth(), day).toLocaleDateString('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }));
    button.setAttribute('aria-pressed', String(date === selected));
    button.addEventListener('click', () => { selected = date; renderCalendar(); renderSchedule(); });
    calendar.append(button);
  }
}

function renderSchedule() {
  const [year, monthNumber, day] = selected.split('-').map(Number);
  $('#selected-date').textContent = new Date(year, monthNumber - 1, day).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' });
  for (const slot of ['day', 'night']) {
    const status = $(`#${slot}-status`);
    const booked = resort?.bookings[selected]?.[slot];
    status.textContent = !resort ? 'UNKNOWN' : booked ? 'BOOKED' : 'AVAILABLE';
    status.classList.toggle('booked', Boolean(resort && booked));
    status.classList.toggle('unknown', !resort);
  }
  $('#availability-message').textContent = resort ? 'Select a schedule and get in touch to inquire.' : 'Availability could not be loaded. Please contact us to check.';
}

function renderReviews() {
  const list = $('#review-list');
  list.replaceChildren();
  if (!resort?.reviews.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = resort ? 'Be the first to share your experience with us.' : 'Guest stories could not be loaded right now.';
    list.append(empty);
    return;
  }
  for (const review of resort.reviews) {
    const card = document.createElement('article');
    card.className = 'review-card';
    const stars = document.createElement('div');
    stars.className = 'review-stars';
    stars.setAttribute('aria-label', `${review.rating} out of 5 stars`);
    stars.textContent = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
    const quote = document.createElement('blockquote');
    quote.textContent = `“${review.message}”`;
    const author = document.createElement('small');
    author.textContent = `${review.name} · ${review.date}`;
    card.append(stars, quote, author);
    list.append(card);
  }
}

async function loadResort() {
  try {
    const response = await fetch('/api/resort');
    if (!response.ok) throw new Error();
    resort = await response.json();
  } catch {
    resort = null;
  }
  renderSchedule();
  renderReviews();
}

async function post(url, data, headers = {}) {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(data) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Something went wrong. Please try again.');
  return result;
}

$('#previous-month').addEventListener('click', () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); renderCalendar(); });
$('#next-month').addEventListener('click', () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); renderCalendar(); });
$('#staff-toggle').addEventListener('click', () => {
  const form = $('#staff-form');
  form.hidden = !form.hidden;
  $('#staff-toggle').setAttribute('aria-expanded', String(!form.hidden));
  $('#staff-toggle').textContent = form.hidden ? 'Staff access +' : 'Staff access −';
  if (!form.hidden && resort && !resort.staffEnabled) $('#staff-message').textContent = 'Staff access has not been configured.';
});
$('#staff-form').addEventListener('submit', async event => {
  event.preventDefault();
  const message = $('#staff-message');
  const button = event.currentTarget.querySelector('button');
  button.disabled = true;
  message.textContent = 'Updating schedule…';
  try {
    await post('/api/bookings', { date: selected, slot: $('#staff-slot').value, booked: $('#staff-state').value === 'true' }, { 'X-Staff-Password': $('#staff-password').value });
    $('#staff-password').value = '';
    await loadResort();
    message.textContent = 'Schedule updated.';
  } catch (error) {
    message.textContent = error.message || 'Could not update the schedule.';
  } finally { button.disabled = false; }
});
$('#review-form').addEventListener('submit', async event => {
  event.preventDefault();
  const message = $('#review-message-status');
  const button = event.currentTarget.querySelector('button');
  button.disabled = true;
  message.textContent = 'Sharing your note…';
  try {
    await post('/api/reviews', { name: $('#review-name').value, rating: Number($('#review-rating').value), message: $('#review-message').value });
    event.currentTarget.reset();
    await loadResort();
    message.textContent = 'Thank you for sharing your experience.';
  } catch (error) {
    message.textContent = error.message || 'Could not share your note.';
  } finally { button.disabled = false; }
});

const slides = [...document.querySelectorAll('.hero-image')];
const indicators = [...document.querySelectorAll('.slide-indicators button')];
let slide = 0;
function showSlide(index) {
  slide = index;
  slides.forEach((element, i) => element.classList.toggle('active', i === index));
  indicators.forEach((element, i) => {
    element.classList.toggle('active', i === index);
    element.setAttribute('aria-pressed', String(i === index));
  });
}
indicators.forEach((button, index) => button.addEventListener('click', () => showSlide(index)));
showSlide(0);
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => showSlide((slide + 1) % slides.length), 5000);
const galleryDialog = $('.gallery-dialog');
document.querySelectorAll('.gallery-item').forEach(button => button.addEventListener('click', () => {
  const image = button.querySelector('img');
  const preview = galleryDialog.querySelector('img');
  preview.src = image.src;
  preview.alt = image.alt;
  $('.gallery-caption').textContent = image.alt;
  galleryDialog.showModal();
}));
$('.gallery-close').addEventListener('click', () => galleryDialog.close());
galleryDialog.addEventListener('click', event => {
  if (event.target === galleryDialog) galleryDialog.close();
});
$('#year').textContent = new Date().getFullYear();
renderCalendar();
renderSchedule();
loadResort();

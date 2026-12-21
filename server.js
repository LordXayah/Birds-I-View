const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const publicDir = path.join(__dirname, 'public');
const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
const dataFile = path.join(dataDir, 'resort.json');
const port = Number(process.env.PORT || 3000);
const staffPassword = process.env.STAFF_PASSWORD || '';
let writeQueue = Promise.resolve();

async function readData() {
  try {
    const data = JSON.parse(await fs.readFile(dataFile, 'utf8'));
    return { bookings: data.bookings || {}, reviews: data.reviews || [] };
  } catch (error) {
    if (error.code === 'ENOENT') return { bookings: {}, reviews: [] };
    throw error;
  }
}

function updateData(update) {
  const task = writeQueue.then(async () => {
    const data = await readData();
    const result = update(data);
    await fs.mkdir(dataDir, { recursive: true });
    const temporary = `${dataFile}.tmp`;
    await fs.writeFile(temporary, JSON.stringify(data, null, 2), { mode: 0o600 });
    await fs.rename(temporary, dataFile);
    return result;
  });
  writeQueue = task.catch(() => {});
  return task;
}

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(data));
}

async function body(req) {
  let content = '';
  for await (const chunk of req) {
    content += chunk;
    if (Buffer.byteLength(content) > 8192) throw new Error('Request is too large.');
  }
  try { return JSON.parse(content); } catch { throw new Error('Invalid request.'); }
}

function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function authorized(password) {
  if (!staffPassword || typeof password !== 'string') return false;
  const expected = Buffer.from(staffPassword);
  const actual = Buffer.from(password);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      if (req.method === 'GET' && url.pathname === '/api/resort') {
        await writeQueue;
        const data = await readData();
        return send(res, 200, { ...data, staffEnabled: Boolean(staffPassword) });
      }
      if (req.method !== 'POST' || !/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
        return send(res, 405, { error: 'Method not allowed.' });
      }
      const input = await body(req);
      if (!input || typeof input !== 'object' || Array.isArray(input)) return send(res, 400, { error: 'Invalid request.' });
      if (url.pathname === '/api/bookings') {
        if (!authorized(req.headers['x-staff-password'])) return send(res, 401, { error: 'Staff password is incorrect or not configured.' });
        if (!validDate(input.date) || !['day', 'night'].includes(input.slot) || typeof input.booked !== 'boolean') {
          return send(res, 400, { error: 'Choose a valid date and schedule.' });
        }
        await updateData(data => {
          const slots = data.bookings[input.date] || {};
          if (input.booked) slots[input.slot] = true;
          else delete slots[input.slot];
          if (Object.keys(slots).length) data.bookings[input.date] = slots;
          else delete data.bookings[input.date];
        });
        return send(res, 200, { ok: true });
      }
      if (url.pathname === '/api/reviews') {
        const name = typeof input.name === 'string' ? input.name.trim() : '';
        const message = typeof input.message === 'string' ? input.message.trim() : '';
        if (!name || name.length > 60 || !message || message.length > 500 || !Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
          return send(res, 400, { error: 'Please provide your name, a rating, and a message (up to 500 characters).' });
        }
        const review = { name, message, rating: input.rating, date: new Date().toISOString().slice(0, 10) };
        await updateData(data => data.reviews.unshift(review));
        return send(res, 201, review);
      }
      return send(res, 404, { error: 'Not found.' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed.' });
    if (url.pathname === '/faq') {
      res.writeHead(302, { Location: '/#faq' });
      return res.end();
    }
    const files = { '/': ['index.html', 'text/html'], '/style.css': ['style.css', 'text/css'], '/responsive.css': ['responsive.css', 'text/css'], '/app.js': ['app.js', 'text/javascript'] };
    const imageNames = ['Day 1.JPG', 'Day 2.JPG', ...[3, 4, 5, 6, 7, 9, 10, 11, 12, 13].map(number => `Day ${number}.jpg`), ...[1, 2, 3, 4].map(number => `Night ${number}.jpg`), 'LOGO.JPG'];
    const image = imageNames.find(name => url.pathname === `/Images/${encodeURIComponent(name)}`);
    const file = image ? [path.join('Images', image), 'image/jpeg'] : files[url.pathname];
    if (!file) return send(res, 404, { error: 'Not found.' });
    const content = await fs.readFile(path.join(publicDir, file[0]));
    res.writeHead(200, { 'Content-Type': image ? file[1] : `${file[1]}; charset=utf-8`, 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : content);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) send(res, error.message === 'Invalid request.' || error.message === 'Request is too large.' ? 400 : 500, { error: 'Unable to process your request.' });
    else res.end();
  }
});

server.listen(port, () => console.log(`Birds I View is running on http://localhost:${port}`));

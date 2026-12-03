const { validateCover } = require('./book-covers');

// Accepts ISBN-10 (X allowed as check digit) and ISBN-13 (978/979); returns digits only, or null.
function normalizeIsbn(value) {
  const n = String(value ?? '').replace(/[\s-]/g, '').toUpperCase();
  if (/^\d{9}[\dX]$/.test(n)) {
    const sum = [...n].reduce((s, c, i) => s + (c === 'X' ? 10 : Number(c)) * (10 - i), 0);
    return sum % 11 === 0 ? n : null;
  }
  if (/^97[89]\d{10}$/.test(n)) {
    const sum = [...n].reduce((s, c, i) => s + Number(c) * (i % 2 ? 3 : 1), 0);
    return sum % 10 === 0 ? n : null;
  }
  return null;
}

// Fixed host so the server never fetches a URL supplied by the client.
const coverUrl = (isbn) => 'https://covers.openlibrary.org/b/isbn/' + isbn + '-L.jpg?default=false';

async function getJson(url, request) {
  const response = await request(url, { signal: AbortSignal.timeout(8000) });
  return response.ok ? response.json() : null;
}

async function lookupIsbn(isbn, request = fetch) {
  try {
    const open = (await getJson('https://openlibrary.org/api/books?bibkeys=ISBN:' + isbn + '&format=json&jscmd=data', request))?.['ISBN:' + isbn];
    if (open?.title) {
      return {
        title: [open.title, open.subtitle].filter(Boolean).join(': '),
        author: (open.authors || []).map((a) => a.name).join(', '),
        cover: open.cover ? coverUrl(isbn) : null,
      };
    }
    const google = (await getJson('https://www.googleapis.com/books/v1/volumes?q=isbn:' + isbn, request))?.items?.[0]?.volumeInfo;
    if (google?.title) {
      return {
        title: [google.title, google.subtitle].filter(Boolean).join(': '),
        author: (google.authors || []).join(', '),
        cover: null,
      };
    }
  } catch {
    // Offline or gateway error: the officer fills the form by hand.
  }
  return null;
}

async function fetchIsbnCover(isbn, request = fetch) {
  try {
    const response = await request(coverUrl(isbn), { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const file = Buffer.from(await response.arrayBuffer());
    return { file, extension: validateCover(file) };
  } catch {
    return null;
  }
}

module.exports = { normalizeIsbn, lookupIsbn, fetchIsbnCover };

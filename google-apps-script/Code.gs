/** Receives RSVPs from the invitation and writes one row per guest reply. */
// The one spreadsheet replies are saved in (the long code in its address)
const BOOK = '1tnEHeG0KT4MkD5j9LWhRqi06fyC6WlF2woCWQo2D7WA';
const SHEET = 'RSVP';
const HEAD = ['Received', 'Attending', 'Name', 'Phone', 'Pax', 'Vegetarian', 'Non-vegetarian'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const d = JSON.parse(e.postData.contents);
    const yes = d.attending === 'yes';
    const name = String(d.name || '').trim().slice(0, 80);
    const phone = String(d.phone || '').trim().slice(0, 20);
    const id = String(d.id || '').slice(0, 40);
    if (!name || !phone || !/^[a-z0-9]+$/.test(id) || (!yes && d.attending !== 'no')) throw new Error('Incomplete reply');
    const veg = yes ? count(d.veg) : 0, non = yes ? count(d.nonveg) : 0;

    const book = SpreadsheetApp.openById(BOOK);
    const sheet = book.getSheetByName(SHEET) || book.insertSheet(SHEET);
    if (!sheet.getLastRow()) {
      sheet.appendRow(HEAD);
      sheet.setFrozenRows(1);
      sheet.getRange('A1:G1').setFontWeight('bold');
    }
    // The leading apostrophe keeps guests' text as text (phone zeros stay, formulas never run)
    const row = [new Date(), yes ? 'Yes' : 'No', "'" + name, "'" + phone, veg + non, veg, non];
    // A guest who changes their reply updates their own row. The script remembers, outside the
    // sheet, the name and phone each device last sent. If that row was edited or removed, a new row is added.
    const memory = PropertiesService.getScriptProperties();
    const before = JSON.parse(memory.getProperty(id) || 'null');
    const last = sheet.getLastRow();
    const rows = before && last > 1 ? sheet.getRange(2, 3, last - 1, 2).getDisplayValues() : [];
    const at = rows.findIndex(r => r[0] === before[0] && r[1] === before[1]);
    sheet.getRange(at < 0 ? last + 1 : at + 2, 1, 1, row.length).setValues([row]);
    SpreadsheetApp.flush();
    memory.setProperty(id, JSON.stringify([name, phone]));
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

/** Opening the web app address in a browser shows whether it is connected. No guest details are shown. */
function doGet() {
  let text;
  try {
    const sheet = SpreadsheetApp.openById(BOOK).getSheetByName(SHEET);
    text = sheet ? 'Connected to the Puvan & Suganthi RSVP sheet.' : 'The RSVP tab was not found.';
  } catch (err) {
    text = 'This Google account cannot open the RSVP sheet.';
  }
  return ContentService.createTextOutput(text);
}

function count(v) { return Math.max(0, Math.min(50, Math.floor(Number(v)) || 0)); }

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Receives RSVPs from the invitation and writes one row per guest reply. */
const SHEET = 'RSVP';
const HEAD = ['Received', 'Attending', 'Name', 'Phone', 'Pax', 'Vegetarian', 'Non-vegetarian', 'Reply ID'];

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

    const book = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName(SHEET) || book.insertSheet(SHEET);
    if (!sheet.getLastRow()) {
      sheet.appendRow(HEAD);
      sheet.setFrozenRows(1);
      sheet.getRange('A1:H1').setFontWeight('bold');
    }
    // The leading apostrophe keeps guests' text as text (phone zeros stay, formulas never run)
    const row = [new Date(), yes ? 'Yes' : 'No', "'" + name, "'" + phone, veg + non, veg, non, "'" + id];
    // A guest who changes their reply updates their own row
    const last = sheet.getLastRow();
    const ids = last > 1 ? sheet.getRange(2, 8, last - 1, 1).getValues().map(r => String(r[0])) : [];
    const at = ids.indexOf(id);
    sheet.getRange(at < 0 ? last + 1 : at + 2, 1, 1, row.length).setValues([row]);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

/** Opening the web app address in a browser shows whether it is connected. No guest details are shown. */
function doGet() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET);
  return ContentService.createTextOutput(sheet ? 'The RSVP sheet is connected.' : 'The RSVP tab was not found.');
}

function count(v) { return Math.max(0, Math.min(50, Math.floor(Number(v)) || 0)); }

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

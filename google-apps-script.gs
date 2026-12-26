/**
 * Gift Card Zone - Google Sheet receiver for "Check Balance" submissions.
 *
 * SETUP (one time, ~5 minutes):
 * 1. Create a Google Sheet in your Google account (Google Drive > New > Sheets).
 * 2. In that Sheet: Extensions > Apps Script.
 * 3. Delete the default code, paste this entire file, and click Save.
 * 4. Click Deploy > New deployment > (gear) Web app:
 *      Execute as: Me
 *      Who has access: Anyone
 *    Click Deploy and allow the authorization prompts.
 * 5. Copy the "Web app URL" (ends with /exec).
 * 6. Paste that URL into:
 *      PHP hosting:   GOOGLE_SHEET_WEBHOOK in config.php
 *      Static hosting: GOOGLE_SHEET_WEBHOOK in Gift-Card-Preview/index.html
 * 7. Submit one test check on your website; a new row appears in the Sheet.
 *
 * In the Sheet use File > Download > Microsoft Excel (.xlsx) whenever you
 * want the data as an Excel file.
 *
 * NOTE: Keep the /exec URL private (anyone with it can add rows). The Sheet
 * itself stays private to your Google account.
 */

var SHEET_NAME = 'Checks';
var HEADERS = [
  'Time (UTC)',
  'Gift card number',
  'Card PIN',
  'Amount on card',
  'Currency',
  'Brand',
  'Card type',
  'Customer email',
  'Status'
];

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);

    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }

    sheet.appendRow([
      payload['Time (UTC)'] || new Date().toISOString(),
      payload['Gift card number'] || '',
      payload['Card PIN'] || '',
      payload['Amount on card'] || '',
      payload['Currency'] || '',
      payload['Brand'] || '',
      payload['Card type'] || '',
      payload['Customer email'] || '',
      payload['Status'] || 'Submitted'
    ]);

    return ContentService.createTextOutput(JSON.stringify({ success: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, message: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

// Simple health check when you open the /exec URL in a browser.
function doGet() {
  return ContentService.createTextOutput('Gift Card Zone - Sheet receiver is active.')
    .setMimeType(ContentService.MimeType.TEXT);
}

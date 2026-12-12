/**
 * KLAR // Hostel Drop — Google Apps Script Backend (Single-Sheet Architecture)
 *
 * Single Sheet Layout (Sheet 1 only — no extra tabs):
 * - Row 1: DATE banner + Active Question + Row 1 Quick Winner selector (J1 = Roll No/Name, K1 = Checkbox)
 * - Row 2: Column Headers (Date / Timestamp, Name, Roll No, Email ID, Phone Number, Face Photo, Answer, Preferred Treat, WhatsApp Confirmation, Round, Winner, Fair-Play Signals)
 * - Row 3+: Student Submissions (Column K automatically gets a Checkbox for every entry)
 */

const PHOTO_FOLDER_NAME = "KLAR_Hostel_Drop_Photos";
const WINNER_CACHE_KEY = "klar_winners_v2";
const WINNER_CACHE_TTL_SEC = 15;

const COL = {
  TIMESTAMP: 1,
  NAME: 2,
  ROLL_NO: 3,
  EMAIL: 4,
  PHONE: 5,
  PHOTO: 6,
  ANSWER: 7,
  TREAT: 8,
  WHATSAPP: 9,
  ROUND: 10,
  WINNER: 11,
  FAIRPLAY: 12,
};

function doGet(e) {
  const params = (e && e.parameter) || {};
  const callback = params.callback;

  if (params.action === "getWinners") {
    const winners = getWinnersList_();
    return jsonOrJsonp_({ ok: true, winners: winners }, callback);
  }

  return jsonOrJsonp_(
    { ok: true, service: "KLAR Hostel Drop", timestamp: new Date().toISOString() },
    callback
  );
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    const data = JSON.parse(raw);

    if (data.action === "getWinners") {
      return jsonOut_({ ok: true, winners: getWinnersList_() });
    }

    if (data.action === "submit") {
      return handleSubmit_(data);
    }

    return jsonOut_({ ok: false, error: "Unsupported action" });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function handleSubmit_(data) {
  const name = String(data.name || "").trim();
  const rollNo = String(data.rollNo || "").trim().toUpperCase();
  const email = String(data.email || "").trim();
  const phone = String(data.phone || "").replace(/\D/g, "");
  const answer = String(data.answer || "").trim();
  const treat = String(data.treat || "Snickers").trim();
  const roundNum = Number(data.round) || 1;
  const roundLabel = "ROUND " + String(roundNum).padStart(2, "0");
  const questionDate = String(data.questionDate || new Date().toISOString().slice(0, 10));
  const questionText = String(data.questionText || "").trim();

  if (!name || !rollNo || !email || phone.length < 10 || !answer) {
    return jsonOut_({ ok: false, error: "Missing required student entry fields." });
  }

  // Upload face photo to Google Drive BEFORE acquiring LockService so concurrent load stays fast
  const photoUrl = saveFacePhotoToDrive_(data.photoBase64, roundLabel, rollNo, name);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheets()[0];

    ensureSheetHeaders_(sheet, questionDate, roundLabel, questionText);

    const lastRow = sheet.getLastRow();
    const nowStr = Utilities.formatDate(
      new Date(),
      Session.getScriptTimeZone() || "Asia/Kolkata",
      "yyyy-MM-dd HH:mm:ss"
    );

    const waText = encodeURIComponent(
      "Hi " +
        name +
        " (" +
        rollNo +
        "), your KLAR Hostel Drop entry for " +
        roundLabel +
        " has been received!"
    );
    const waFormula =
      '=HYPERLINK("https://wa.me/' +
      phone +
      "?text=" +
      waText +
      '", "Confirm on WhatsApp")';

    const meta = data.meta || {};
    const fairPlay =
      "Time: " +
      (meta.timeSpentSeconds || 0) +
      "s | Pastes: " +
      (meta.pasteAttempts || 0) +
      " | TabSwitches: " +
      (meta.tabSwitches || 0);

    // Check for existing submission in the SAME round to replace cleanly
    let existingRow = -1;
    if (lastRow >= 3) {
      const rows = sheet.getRange(3, 1, lastRow - 2, 12).getValues();
      const normName = normalizeText_(name);
      const phone10 = phone.slice(-10);

      for (let i = 0; i < rows.length; i++) {
        const rowRound = String(rows[i][COL.ROUND - 1] || "").trim().toUpperCase();
        if (rowRound !== roundLabel) continue;

        const rowRoll = String(rows[i][COL.ROLL_NO - 1] || "").trim().toUpperCase();
        const rowName = normalizeText_(rows[i][COL.NAME - 1]);
        const rowPhone10 = String(rows[i][COL.PHONE - 1] || "")
          .replace(/\D/g, "")
          .slice(-10);

        if (rowRoll === rollNo || (rowName === normName && rowPhone10 === phone10)) {
          existingRow = i + 3;
          break;
        }
      }
    }

    const rowValues = [
      nowStr,
      name,
      rollNo,
      email,
      phone,
      photoUrl || "No photo",
      answer,
      treat,
      waFormula,
      roundLabel,
      false, // Winner checkbox (Row 3+)
      fairPlay,
    ];

    let status = "created";
    if (existingRow !== -1) {
      // Preserve winner checkbox value if already marked
      const prevWinVal = sheet.getRange(existingRow, COL.WINNER).getValue() === true;
      rowValues[COL.WINNER - 1] = prevWinVal;
      sheet.getRange(existingRow, 1, 1, 12).setValues([rowValues]);
      sheet.getRange(existingRow, COL.WINNER).insertCheckboxes();
      status = "updated";
    } else {
      const targetRow = Math.max(3, lastRow + 1);
      sheet.getRange(targetRow, 1, 1, 12).setValues([rowValues]);
      sheet.getRange(targetRow, COL.WINNER).insertCheckboxes().setValue(false);
    }

    CacheService.getScriptCache().remove(WINNER_CACHE_KEY);
    return jsonOut_({ ok: true, status: status, round: roundNum });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Ensures Row 1 (DATE + Row 1 Winner Checkbox) and Row 2 (Column Headers) exist.
 * When a new Round arrives, preserves any Row 1 winner selection onto the student's row first!
 */
function ensureSheetHeaders_(sheet, questionDate, roundLabel, questionText) {
  const existingA1 = String(sheet.getRange(1, 1).getValue() || "").trim().toUpperCase();
  const existingC1 = String(sheet.getRange(1, 3).getValue() || "").trim().toUpperCase();

  if (existingA1 !== "DATE") {
    sheet.getRange(1, 1, 1, 12).setValues([
      [
        "DATE",
        questionDate,
        roundLabel,
        questionText,
        "WINNER (ROLL / NAME) →",
        "Type Roll No in J1 & tick K1 — OR tick any student's Winner box in Col K",
        "",
        "",
        "ROW 1 WINNER →",
        "",
        false,
        "SINGLE SHEET MODE",
      ],
    ]);
    sheet.getRange(1, COL.WINNER).insertCheckboxes().setValue(false);

    sheet.getRange(2, 1, 1, 12).setValues([
      [
        "Date / Timestamp",
        "Name",
        "Roll No",
        "Email ID",
        "Phone Number (WhatsApp)",
        "Face Photo",
        "Answer",
        "Preferred Treat",
        "WhatsApp Confirmation",
        "Round",
        "Winner",
        "Fair-Play Signals",
      ],
    ]);

    sheet.getRange(1, 1, 1, 12).setFontWeight("bold").setBackground("#18181A").setFontColor("#F4F0E6");
    sheet.getRange(1, 10, 1, 2).setBackground("#262629").setFontColor("#C8F73B");
    sheet.getRange(2, 1, 1, 12).setFontWeight("bold").setBackground("#F4F0E6").setFontColor("#18181A");
    sheet.setFrozenRows(2);
    return;
  }

  // If the round changed, preserve Row 1 winner into that previous round's matching row first
  if (existingC1 && roundLabel && existingC1 !== roundLabel) {
    const row1WinnerQuery = String(sheet.getRange(1, 10).getValue() || "").trim();
    const row1Checked = sheet.getRange(1, COL.WINNER).getValue() === true;
    if (row1Checked && row1WinnerQuery) {
      persistRow1WinnerToStudentRow_(sheet, existingC1, row1WinnerQuery);
    }

    sheet.getRange(1, 2).setValue(questionDate);
    sheet.getRange(1, 3).setValue(roundLabel);
    if (questionText) sheet.getRange(1, 4).setValue(questionText);
    sheet.getRange(1, 10).setValue("");
    sheet.getRange(1, COL.WINNER).insertCheckboxes().setValue(false);
  }
}

function persistRow1WinnerToStudentRow_(sheet, roundLabel, query) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 3) return;
  const rows = sheet.getRange(3, 1, lastRow - 2, 12).getValues();
  const qUpper = query.trim().toUpperCase();
  const qNorm = normalizeText_(query);

  for (let i = 0; i < rows.length; i++) {
    const rowRound = String(rows[i][COL.ROUND - 1] || "").trim().toUpperCase();
    if (rowRound !== roundLabel) continue;
    const roll = String(rows[i][COL.ROLL_NO - 1] || "").trim().toUpperCase();
    const name = normalizeText_(rows[i][COL.NAME - 1]);
    if (roll === qUpper || name === qNorm) {
      sheet.getRange(i + 3, COL.WINNER).insertCheckboxes().setValue(true);
      break;
    }
  }
}

/**
 * Returns all winners marked either by:
 * 1) Column K Winner checkbox on any student row (works across all rounds!), OR
 * 2) Row 1 Quick Winner selector (J1 = Roll No/Name + K1 = Checkbox checked) for the active round in C1.
 */
function getWinnersList_() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get(WINNER_CACHE_KEY);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (_) {}
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheets()[0];
  const lastRow = sheet.getLastRow();
  const winners = [];
  const seen = {};

  if (lastRow < 3) {
    return winners;
  }

  const row1RoundLabel = String(sheet.getRange(1, 3).getValue() || "").trim().toUpperCase();
  const row1WinnerQuery = String(sheet.getRange(1, 10).getValue() || "").trim();
  const row1Checked = sheet.getRange(1, COL.WINNER).getValue() === true;

  const rows = sheet.getRange(3, 1, lastRow - 2, 12).getValues();

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const rowRoundLabel = String(r[COL.ROUND - 1] || "").trim().toUpperCase();
    const roundNum = parseRoundNumber_(rowRoundLabel);
    if (!roundNum) continue;

    const isRowChecked = r[COL.WINNER - 1] === true || String(r[COL.WINNER - 1]).toUpperCase() === "TRUE";
    let isRow1Match = false;

    if (row1Checked && row1WinnerQuery && rowRoundLabel === row1RoundLabel) {
      const rollUpper = String(r[COL.ROLL_NO - 1] || "").trim().toUpperCase();
      const nameNorm = normalizeText_(r[COL.NAME - 1]);
      if (rollUpper === row1WinnerQuery.toUpperCase() || nameNorm === normalizeText_(row1WinnerQuery)) {
        isRow1Match = true;
      }
    }

    if (isRowChecked || isRow1Match) {
      const name = String(r[COL.NAME - 1] || "").trim();
      const rollNo = String(r[COL.ROLL_NO - 1] || "").trim().toUpperCase();
      const key = roundNum + "::" + rollNo + "::" + name.toLowerCase();
      if (name && !seen[key]) {
        seen[key] = true;
        winners.push({
          round: roundNum,
          name: name,
          rollNo: rollNo,
          treat: String(r[COL.TREAT - 1] || "").trim(),
          photoUrl: toEmbeddableDriveThumb_(String(r[COL.PHOTO - 1] || "")),
        });
      }
    }
  }

  cache.put(WINNER_CACHE_KEY, JSON.stringify(winners), WINNER_CACHE_TTL_SEC);
  return winners;
}

function saveFacePhotoToDrive_(base64DataUrl, roundLabel, rollNo, name) {
  if (!base64DataUrl || String(base64DataUrl).indexOf("data:image/") !== 0) {
    return "";
  }
  const parts = String(base64DataUrl).split(",");
  if (parts.length < 2) return "";

  const mimeMatch = parts[0].match(/data:(image\/[a-zA-Z0-9+.-]+);base64/);
  const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const bytes = Utilities.base64Decode(parts[1]);
  const safeName = (rollNo + "_" + name).replace(/[^a-zA-Z0-9_-]/g, "_");
  const blob = Utilities.newBlob(bytes, mimeType, roundLabel + "_" + safeName + ".jpg");

  const folder = getOrCreatePhotoFolder_();
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return "https://drive.google.com/file/d/" + file.getId() + "/view?usp=sharing";
}

function getOrCreatePhotoFolder_() {
  const folders = DriveApp.getFoldersByName(PHOTO_FOLDER_NAME);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(PHOTO_FOLDER_NAME);
}

function toEmbeddableDriveThumb_(url) {
  const match = String(url || "").match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (!match) return "";
  return "https://drive.google.com/thumbnail?id=" + match[1] + "&sz=w400";
}

function parseRoundNumber_(label) {
  const m = String(label || "").match(/(\d+)/);
  return m ? Number(m[1]) : 0;
}

function normalizeText_(val) {
  return String(val || "").trim().replace(/\s+/g, " ").toLowerCase();
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function jsonOrJsonp_(obj, callback) {
  const json = JSON.stringify(obj);
  if (callback && /^[a-zA-Z0-9_$.]+$/.test(callback)) {
    return ContentService.createTextOutput(callback + "(" + json + ")").setMimeType(
      ContentService.MimeType.JAVASCRIPT
    );
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

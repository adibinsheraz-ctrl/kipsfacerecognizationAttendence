import test from "node:test";
import assert from "node:assert/strict";
import { euclideanDistance, findBestMatch, type MatchCandidate } from "../src/lib/face-match";
import { decryptEmbeddings, encryptEmbeddings } from "../src/lib/crypto";
import { sanitizeCsvCell, sanitizeSheetText, sanitizeText } from "../src/lib/sanitize";
import {
  formatCampusDateKey,
  getCampusDayBounds,
  isCampusOpenDay,
  isPastCutoff,
} from "../src/lib/timezone";
import {
  evaluateUnlockFailures,
  UNLOCK_MAX_FAILURES,
  UNLOCK_WINDOW_MS,
} from "../src/lib/rate-limit";
import { formatDateKeyLabel, ratePercent, standingFor } from "../src/lib/attendance-report";

function makeVector(seed: number): number[] {
  return Array.from({ length: 128 }, (_, i) => (i === 0 ? seed : 0));
}

test("euclideanDistance computes exact distance and rejects mismatched lengths", () => {
  assert.equal(euclideanDistance([0, 0], [3, 4]), 5);
  assert.equal(euclideanDistance([1, 2], [1]), Number.POSITIVE_INFINITY);
});

test("findBestMatch matches within threshold and rejects ambiguous or distant probes", () => {
  const candidates: MatchCandidate[] = [
    {
      personId: "p1",
      name: "Ali",
      rollNumber: "101",
      department: "CS",
      className: "RCSB1",
      thumbnail: null,
      descriptors: [makeVector(1.0)],
    },
    {
      personId: "p2",
      name: "Sara",
      rollNumber: "102",
      department: "CS",
      className: "RCSB1",
      thumbnail: null,
      descriptors: [makeVector(2.0)],
    },
  ];

  const match = findBestMatch(makeVector(1.1), candidates, 0.5);
  assert.ok(match);
  assert.equal(match.person.personId, "p1");
  assert.ok(match.confidence > 0.7);

  // Far beyond threshold
  assert.equal(findBestMatch(makeVector(5.0), candidates, 0.5), null);

  // Ambiguous tie within 0.02 margin
  const tiedCandidates: MatchCandidate[] = [
    { ...candidates[0], descriptors: [makeVector(1.0)] },
    { ...candidates[1], descriptors: [makeVector(1.01)] },
  ];
  assert.equal(findBestMatch(makeVector(1.005), tiedCandidates, 0.5), null);
});

test("encryptEmbeddings and decryptEmbeddings round-trip and detect tampering", () => {
  const vectors = [makeVector(0.25), makeVector(0.75)];
  const encrypted = encryptEmbeddings(vectors);
  assert.notEqual(encrypted, JSON.stringify(vectors));

  const decrypted = decryptEmbeddings(encrypted);
  assert.deepEqual(decrypted, vectors);

  // Flip a byte in base64 payload to verify GCM auth tag fails
  const buf = Buffer.from(encrypted, "base64");
  buf[buf.length - 1] ^= 0xff;
  assert.throws(() => decryptEmbeddings(buf.toString("base64")));
});

test("sanitize helpers strip XSS and neutralize CSV/Excel formula injection", () => {
  assert.equal(sanitizeText("  <script>alert(1)</script>  "), "scriptalert(1)/script");
  assert.equal(sanitizeText("javascript:void(0)"), "void(0)");

  assert.equal(sanitizeCsvCell("=CMD|'/C calc'!A0"), `"'=CMD|'/C calc'!A0"`);
  assert.equal(sanitizeCsvCell("+SUM(A1:A2)"), `"'"+""`.length > 0 ? `"'` + `+SUM(A1:A2)"` : "");
  assert.equal(sanitizeCsvCell('O"Connor'), `"O""Connor"`);
  assert.equal(sanitizeSheetText("@SUM(1,2)"), "'@SUM(1,2)");
  assert.equal(sanitizeSheetText("Normal Name"), "Normal Name");
});

test("evaluateUnlockFailures locks after repeated failures and unlocks after the window", () => {
  const now = 1_000_000_000;
  assert.deepEqual(evaluateUnlockFailures([], now), {
    locked: false,
    remainingSeconds: 0,
    remainingAttempts: UNLOCK_MAX_FAILURES,
  });

  // Two old failures outside the window are ignored
  const old = now - UNLOCK_WINDOW_MS - 1000;
  assert.equal(evaluateUnlockFailures([old, old], now).remainingAttempts, UNLOCK_MAX_FAILURES);

  // Five recent failures cause a lock
  const failures = Array.from({ length: UNLOCK_MAX_FAILURES }, (_, i) => now - 1000 + i * 100);
  const locked = evaluateUnlockFailures(failures, now);
  assert.equal(locked.locked, true);
  assert.ok(locked.remainingSeconds > 0);

  // After the window passes, the lock is gone
  const later = now + UNLOCK_WINDOW_MS + 1;
  assert.equal(evaluateUnlockFailures(failures, later).locked, false);
});

test("attendance report helpers give correct rates and standings", () => {
  assert.equal(ratePercent(3, 4), 75);
  assert.equal(ratePercent(0, 0), 0);
  assert.equal(ratePercent(5, 4), 100);
  assert.equal(ratePercent(-1, 4), 0);
  assert.equal(standingFor(90, true), "Excellent");
  assert.equal(standingFor(80, true), "Satisfactory");
  assert.equal(standingFor(60, true), "Attendance Warning");
  assert.equal(standingFor(40, true), "Critical Shortage");
  assert.equal(standingFor(0, false), "No Data");
  assert.equal(formatDateKeyLabel("2026-12-17"), "17 Dec 2026");
});

test("campus timezone helpers handle midnight PKT vs UTC accurately", () => {
  // 2026-12-16T21:00:00Z is 2026-12-17 02:00:00 in Asia/Karachi (UTC+5)
  const utcLateNight = new Date("2026-12-16T21:00:00.000Z");
  assert.equal(formatCampusDateKey(utcLateNight, "Asia/Karachi"), "2026-12-17");
  assert.equal(formatCampusDateKey(utcLateNight, "UTC"), "2026-12-16");

  const bounds = getCampusDayBounds(utcLateNight, "Asia/Karachi");
  assert.equal(bounds.dateKey, "2026-12-17");
  assert.ok(utcLateNight >= bounds.start && utcLateNight <= bounds.end);

  // 08:29 PKT (03:29 UTC) is on-time for 08:30 cutoff; 08:31 PKT (03:31 UTC) is late
  assert.equal(isPastCutoff(new Date("2026-12-17T03:29:00.000Z"), "08:30", "Asia/Karachi"), false);
  assert.equal(isPastCutoff(new Date("2026-12-17T03:30:00.000Z"), "08:30", "Asia/Karachi"), false);
  assert.equal(isPastCutoff(new Date("2026-12-17T03:31:00.000Z"), "08:30", "Asia/Karachi"), true);
});

test("campus is closed on Sundays and the 1st Saturday of each month", () => {
  assert.equal(isCampusOpenDay("2026-12-18"), true); // Friday
  assert.equal(isCampusOpenDay("2026-12-20"), false); // Sunday
  assert.equal(isCampusOpenDay("2026-12-05"), false); // 1st Saturday
  assert.equal(isCampusOpenDay("2026-12-19"), true); // 3rd Saturday
  assert.equal(isCampusOpenDay("2027-05-01"), false); // 1st Saturday
  assert.equal(isCampusOpenDay("2026-12-07"), true); // Monday
});

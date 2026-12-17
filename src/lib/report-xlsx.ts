import { readFile } from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";
import type { AttendanceReport, ReportLog } from "@/lib/attendance-report";

const PERCENT_FMT = "0%";

function percentValue(rate: number): number {
  return Math.min(100, Math.max(0, rate)) / 100;
}

const C = {
  brand: "FF00447E",
  brandDark: "FF00325C",
  orange: "FFFA6910",
  soft: "FFE6F2FA",
  softAlt: "FFF7FBFE",
  border: "FFD5E3EE",
  ink: "FF1D1D1B",
  white: "FFFFFFFF",
  muted: "FF5C6B78",
  present: "FF2F7D5B",
  presentSoft: "FFEBF5F0",
  late: "FFB7791F",
  lateSoft: "FFFDF5E7",
  absent: "FFB23A3A",
  absentSoft: "FFFBECEC",
};

const FONT = "Calibri";

function fill(argb: string): ExcelJS.Fill {
  return { type: "pattern", pattern: "solid", fgColor: { argb } };
}

function thinBorder(argb: string = C.border): Partial<ExcelJS.Borders> {
  const side = { style: "thin" as const, color: { argb } };
  return { top: side, left: side, bottom: side, right: side };
}

function colLetter(n: number): string {
  let s = "";
  let x = n;
  while (x > 0) {
    const m = (x - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    x = Math.floor((x - 1) / 26);
  }
  return s;
}

function rateTone(rate: number, hasSessions: boolean): { ink: string; soft: string } {
  if (!hasSessions) return { ink: C.muted, soft: C.softAlt };
  if (rate >= 85) return { ink: C.present, soft: C.presentSoft };
  if (rate >= 75) return { ink: C.brand, soft: C.soft };
  if (rate >= 50) return { ink: C.late, soft: C.lateSoft };
  return { ink: C.absent, soft: C.absentSoft };
}

function statusTone(status: string): { ink: string; soft: string } {
  if (status === "late") return { ink: C.late, soft: C.lateSoft };
  if (status === "absent") return { ink: C.absent, soft: C.absentSoft };
  return { ink: C.present, soft: C.presentSoft };
}

function styleRange(
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  fn: (cell: ExcelJS.Cell) => void
) {
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      fn(ws.getCell(r, c));
    }
  }
}

function setupPrint(ws: ExcelJS.Worksheet, report: AttendanceReport, sheetLabel: string) {
  ws.pageSetup = {
    paperSize: 9,
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 },
  };
  ws.headerFooter = {
    oddFooter: `&L${report.collegeName} · ${sheetLabel}&C${report.scopeLabel}&RPage &P of &N`,
  };
}

function setBanner(
  ws: ExcelJS.Worksheet,
  cols: number,
  report: AttendanceReport,
  title: string,
  subtitle: string,
  logoId: number | null
) {
  const last = colLetter(cols);

  if (logoId != null) {
    ws.addImage(logoId, {
      tl: { col: cols - 0.75, row: 0.08 },
      ext: { width: 44, height: 44 },
    });
  }

  ws.mergeCells(`A1:${last}1`);
  ws.mergeCells(`A2:${last}2`);
  ws.mergeCells(`A3:${last}3`);

  const titleCell = ws.getCell("A1");
  titleCell.value = report.collegeName.toUpperCase();
  titleCell.font = { name: FONT, size: 18, bold: true, color: { argb: C.white } };
  titleCell.fill = fill(C.brand);
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  styleRange(ws, 1, 1, 1, cols, (cell) => {
    cell.fill = fill(C.brand);
  });
  ws.getRow(1).height = 40;

  const stripCell = ws.getCell("A2");
  stripCell.value = title;
  stripCell.font = { name: FONT, size: 11, bold: true, color: { argb: C.white } };
  stripCell.fill = fill(C.orange);
  stripCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  styleRange(ws, 2, 1, 2, cols, (cell) => {
    cell.fill = fill(C.orange);
  });
  ws.getRow(2).height = 24;

  const subCell = ws.getCell("A3");
  subCell.value = subtitle;
  subCell.font = { name: FONT, size: 10, bold: true, color: { argb: C.brand } };
  subCell.fill = fill(C.soft);
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  subCell.border = { bottom: { style: "thin", color: { argb: C.border } } };
  styleRange(ws, 3, 1, 3, cols, (cell) => {
    cell.fill = fill(C.soft);
  });
  ws.getRow(3).height = 24;
}

function styleTableHeader(ws: ExcelJS.Worksheet, row: number, cols: number) {
  ws.getRow(row).height = 24;
  for (let c = 1; c <= cols; c++) {
    const cell = ws.getCell(row, c);
    cell.font = { name: FONT, size: 10, bold: true, color: { argb: C.white } };
    cell.fill = fill(C.brandDark);
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: C.brandDark } },
      bottom: { style: "thin", color: { argb: C.orange } },
      left: { style: "thin", color: { argb: C.brandDark } },
      right: { style: "thin", color: { argb: C.brandDark } },
    };
  }
}

function sectionHeader(ws: ExcelJS.Worksheet, row: number, cols: number, label: string) {
  const last = colLetter(cols);
  ws.mergeCells(`A${row}:${last}${row}`);
  const cell = ws.getCell(row, 1);
  cell.value = label;
  cell.font = { name: FONT, size: 10, bold: true, color: { argb: C.brand } };
  cell.fill = fill(C.soft);
  cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  styleRange(ws, row, 1, row, cols, (c) => {
    c.fill = fill(C.soft);
    c.border = { bottom: { style: "thin", color: { argb: C.border } } };
  });
  ws.getRow(row).height = 24;
}

function metaPair(
  ws: ExcelJS.Worksheet,
  row: number,
  labelCol: number,
  valueColStart: number,
  valueColEnd: number,
  label: string,
  value: string
) {
  ws.mergeCells(row, valueColStart, row, valueColEnd);
  const labelCell = ws.getCell(row, labelCol);
  labelCell.value = label.toUpperCase();
  labelCell.font = { name: FONT, size: 8, bold: true, color: { argb: C.muted } };
  labelCell.fill = fill(C.softAlt);
  labelCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  const valueCell = ws.getCell(row, valueColStart);
  valueCell.value = value;
  valueCell.font = { name: FONT, size: 10, bold: true, color: { argb: C.ink } };
  valueCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  styleRange(ws, row, labelCol, row, valueColEnd, (c) => {
    c.border = thinBorder();
    c.fill = fill(C.white);
  });
  labelCell.fill = fill(C.softAlt);
  ws.getRow(row).height = 20;
}

function buildSummarySheet(wb: ExcelJS.Workbook, report: AttendanceReport, logoId: number | null) {
  const cols = 8;
  const ws = wb.addWorksheet("Executive Summary");
  ws.columns = [
    { width: 7 },
    { width: 22 },
    { width: 22 },
    { width: 16 },
    { width: 20 },
    { width: 17 },
    { width: 16 },
    { width: 21 },
  ];

  const scopeWord =
    report.scope === "class" ? "CLASS" : report.scope === "department" ? "DEPARTMENT" : "COLLEGE";
  setBanner(
    ws,
    cols,
    report,
    `OFFICIAL ATTENDANCE PERFORMANCE REPORT  ·  ${scopeWord}`,
    `${report.scopeLabel}   ·   ${report.periodLabel}`,
    logoId
  );

  ws.getRow(4).height = 8;

  // Meta block: labels in A / D, values merged in B:C / E:H
  metaPair(ws, 5, 1, 2, 3, "Report Scope", report.scopeLabel);
  metaPair(ws, 5, 4, 5, 8, "Report Period", report.periodLabel);
  metaPair(ws, 6, 1, 2, 3, "Enrolled Students", String(report.summary.enrolled));
  metaPair(ws, 6, 4, 5, 8, "Sessions Conducted", String(report.summary.totalSessions));
  metaPair(ws, 7, 1, 2, 3, "Generated By", report.generatedBy);
  metaPair(ws, 7, 4, 5, 8, "Generated At", report.generatedAt);
  metaPair(ws, 8, 1, 2, 3, "Campus Timezone", report.timezone);
  metaPair(ws, 8, 4, 5, 8, "Report Status", "Verified Official Record");

  ws.getRow(9).height = 8;

  sectionHeader(ws, 10, cols, "KEY PERFORMANCE INDICATORS");

  const kpis = [
    { value: `${report.summary.attendanceRate}%`, label: "Attendance Rate" },
    { value: String(report.summary.totalSessions), label: "Sessions Conducted" },
    { value: String(report.summary.enrolled), label: "Enrolled Students" },
    { value: String(report.summary.below75), label: "Students Below 75%" },
  ];

  kpis.forEach((kpi, i) => {
    const startCol = 1 + i * 2;
    const endCol = startCol + 1;
    ws.mergeCells(11, startCol, 11, endCol);
    ws.mergeCells(12, startCol, 12, endCol);
    const valueCell = ws.getCell(11, startCol);
    valueCell.value = kpi.value;
    valueCell.font = { name: FONT, size: 22, bold: true, color: { argb: C.brand } };
    valueCell.alignment = { vertical: "middle", horizontal: "center" };
    const labelCell = ws.getCell(12, startCol);
    labelCell.value = kpi.label.toUpperCase();
    labelCell.font = { name: FONT, size: 8, bold: true, color: { argb: C.muted } };
    labelCell.alignment = { vertical: "middle", horizontal: "center" };
    styleRange(ws, 11, startCol, 11, endCol, (c) => {
      c.fill = fill(C.soft);
      c.border = {
        top: { style: "medium", color: { argb: i === 0 ? C.orange : C.brand } },
        left: { style: "thin", color: { argb: C.border } },
        right: { style: "thin", color: { argb: C.border } },
      };
    });
    styleRange(ws, 12, startCol, 12, endCol, (c) => {
      c.fill = fill(C.soft);
      c.border = {
        bottom: { style: "thin", color: { argb: C.border } },
        left: { style: "thin", color: { argb: C.border } },
        right: { style: "thin", color: { argb: C.border } },
      };
    });
  });
  ws.getRow(11).height = 32;
  ws.getRow(12).height = 18;

  ws.getRow(13).height = 8;

  const isClass = report.scope === "class";
  const sectionTitle = isClass
    ? "STUDENT ATTENDANCE SUMMARY"
    : report.scope === "department"
    ? "CLASS BREAKDOWN — ATTENDANCE RATE BY CLASS"
    : "DEPARTMENT BREAKDOWN — ATTENDANCE RATE BY DEPARTMENT";

  sectionHeader(ws, 14, cols, sectionTitle);
  const headerRow = 15;
  const hasSessions = report.summary.totalSessions > 0;

  const headers = isClass
    ? ["Sr. No.", "Roll Number", "Student Name", "Role", "Sessions Attended", "Total Sessions", "Attendance Rate", "Standing"]
    : [
        "Sr. No.",
        report.scope === "department" ? "Class" : "Department",
        "Detail",
        "Students",
        "Sessions",
        "Attended Marks",
        "Attendance Rate",
        "Standing",
      ];
  headers.forEach((h, i) => {
    ws.getCell(headerRow, i + 1).value = h;
  });
  styleTableHeader(ws, headerRow, cols);

  let row = headerRow + 1;
  const firstDataRow = row;

  if (isClass) {
    for (const s of report.students) {
      const tone = rateTone(s.percentage, hasSessions);
      const values: Array<string | number> = [
        row - headerRow,
        s.rollNumber,
        s.name,
        s.role.toUpperCase(),
        s.attendedDays,
        s.totalSessions,
        percentValue(s.percentage),
        s.standing,
      ];
      values.forEach((v, i) => {
        const cell = ws.getCell(row, i + 1);
        cell.value = v;
        cell.font = {
          name: FONT,
          size: 10,
          bold: i === 2 || i === 6,
          color: { argb: i === 2 ? C.ink : i === 6 || i === 7 ? tone.ink : C.muted },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: i === 0 || i === 1 || i === 3 || i === 4 || i === 5 || i === 6 || i === 7 ? "center" : "left",
          indent: i === 2 ? 1 : 0,
        };
        cell.border = thinBorder();
        cell.fill = fill((row - firstDataRow) % 2 === 0 ? C.white : C.softAlt);
        if (i === 6) {
          cell.numFmt = PERCENT_FMT;
          cell.fill = fill(tone.soft);
        }
        if (i === 7) cell.fill = fill(tone.soft);
      });
      ws.getRow(row).height = 20;
      row++;
    }
    if (report.students.length === 0) {
      ws.mergeCells(row, 1, row, cols);
      const empty = ws.getCell(row, 1);
      empty.value = "No active students found for this class.";
      empty.font = { name: FONT, size: 10, italic: true, color: { argb: C.muted } };
      empty.alignment = { vertical: "middle", horizontal: "center" };
      row++;
    }
  } else {
    for (const g of report.breakdown) {
      const tone = rateTone(g.percentage, hasSessions);
      const values: Array<string | number> = [
        row - headerRow,
        g.name,
        g.detail,
        g.students,
        report.summary.totalSessions,
        g.attendedMarks,
        percentValue(g.percentage),
        g.standing,
      ];
      values.forEach((v, i) => {
        const cell = ws.getCell(row, i + 1);
        cell.value = v;
        cell.font = {
          name: FONT,
          size: 10,
          bold: i === 1 || i === 6,
          color: { argb: i === 1 ? C.ink : i === 6 || i === 7 ? tone.ink : C.muted },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: i === 1 || i === 2 ? "left" : "center",
          indent: i === 1 || i === 2 ? 1 : 0,
        };
        cell.border = thinBorder();
        cell.fill = fill((row - firstDataRow) % 2 === 0 ? C.white : C.softAlt);
        if (i === 6) {
          cell.numFmt = PERCENT_FMT;
          cell.fill = fill(tone.soft);
        }
        if (i === 7) cell.fill = fill(tone.soft);
      });
      ws.getRow(row).height = 20;
      row++;
    }
    if (report.breakdown.length === 0) {
      ws.mergeCells(row, 1, row, cols);
      const empty = ws.getCell(row, 1);
      empty.value = "No active students found for this scope.";
      empty.font = { name: FONT, size: 10, italic: true, color: { argb: C.muted } };
      empty.alignment = { vertical: "middle", horizontal: "center" };
      row++;
    } else {
      const overallTone = rateTone(report.summary.attendanceRate, hasSessions);
      const totalValues: Array<string | number> = [
        "",
        "OVERALL",
        report.scopeLabel,
        report.summary.enrolled,
        report.summary.totalSessions,
        report.summary.attendedMarks,
        percentValue(report.summary.attendanceRate),
        "Overall Standing",
      ];
      totalValues.forEach((v, i) => {
        const cell = ws.getCell(row, i + 1);
        cell.value = v;
        cell.font = {
          name: FONT,
          size: 10,
          bold: true,
          color: { argb: i === 6 ? overallTone.ink : C.brand },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: i === 1 || i === 2 ? "left" : "center",
          indent: i === 1 || i === 2 ? 1 : 0,
        };
        cell.fill = fill(C.soft);
        cell.border = {
          top: { style: "thin", color: { argb: C.brand } },
          bottom: { style: "double", color: { argb: C.brand } },
          left: { style: "thin", color: { argb: C.border } },
          right: { style: "thin", color: { argb: C.border } },
        };
        if (i === 6) {
          cell.numFmt = PERCENT_FMT;
          cell.fill = fill(overallTone.soft);
        }
      });
      ws.getRow(row).height = 22;
      row++;
    }
  }

  row += 1;
  const last = colLetter(cols);
  ws.mergeCells(`A${row}:${last}${row}`);
  const legend = ws.getCell(row, 1);
  legend.value =
    "Standing scale:  Excellent ≥ 85%   ·   Satisfactory ≥ 75%   ·   Attendance Warning ≥ 50%   ·   Critical Shortage < 50%";
  legend.font = { name: FONT, size: 9, italic: true, color: { argb: C.muted } };
  legend.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(row).height = 18;
  row++;

  ws.mergeCells(`A${row}:${last}${row}`);
  const note = ws.getCell(row, 1);
  note.value =
    "How rates are calculated: sessions attended ÷ sessions conducted. A session is a unique campus day with at least one attendance mark in this scope and period. Present and Late both count as attended.";
  note.font = { name: FONT, size: 9, italic: true, color: { argb: C.muted } };
  note.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };
  ws.getRow(row).height = 28;
  row++;

  ws.mergeCells(`A${row}:${last}${row}`);
  const credit = ws.getCell(row, 1);
  credit.value = `Generated by ${report.generatedBy} · KIPS Attendance System · ${report.generatedAt}`;
  credit.font = { name: FONT, size: 9, bold: true, color: { argb: C.brand } };
  credit.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  setupPrint(ws, report, "Executive Summary");
}

function buildRosterSheet(wb: ExcelJS.Workbook, report: AttendanceReport, logoId: number | null) {
  const cols = 9;
  const ws = wb.addWorksheet("Student Roster");
  ws.columns = [
    { width: 7 },
    { width: 16 },
    { width: 30 },
    { width: 24 },
    { width: 18 },
    { width: 18 },
    { width: 16 },
    { width: 16 },
    { width: 22 },
  ];

  setBanner(
    ws,
    cols,
    report,
    "STUDENT ATTENDANCE ROSTER",
    `${report.scopeLabel}   ·   ${report.periodLabel}`,
    logoId
  );
  ws.getRow(4).height = 8;

  const headers = [
    "Sr. No.",
    "Roll Number",
    "Student Name",
    "Department",
    "Class",
    "Sessions Attended",
    "Total Sessions",
    "Attendance Rate",
    "Academic Standing",
  ];
  headers.forEach((h, i) => {
    ws.getCell(5, i + 1).value = h;
  });
  styleTableHeader(ws, 5, cols);

  const hasSessions = report.summary.totalSessions > 0;
  let row = 6;
  for (const s of report.students) {
    const tone = rateTone(s.percentage, hasSessions);
    const values: Array<string | number> = [
      row - 5,
      s.rollNumber,
      s.name,
      s.department,
      s.className || "—",
      s.attendedDays,
      s.totalSessions,
      percentValue(s.percentage),
      s.standing,
    ];
    values.forEach((v, i) => {
      const cell = ws.getCell(row, i + 1);
      cell.value = v;
      cell.font = {
        name: FONT,
        size: 10,
        bold: i === 2 || i === 7,
        color: { argb: i === 2 ? C.ink : i === 7 || i === 8 ? tone.ink : C.muted },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: i === 2 || i === 3 || i === 4 ? "left" : "center",
        indent: i === 2 || i === 3 || i === 4 ? 1 : 0,
      };
      cell.border = thinBorder();
      cell.fill = fill((row - 6) % 2 === 0 ? C.white : C.softAlt);
      if (i === 7) {
        cell.numFmt = PERCENT_FMT;
        cell.fill = fill(tone.soft);
      }
      if (i === 8) cell.fill = fill(tone.soft);
    });
    ws.getRow(row).height = 20;
    row++;
  }

  if (report.students.length === 0) {
    ws.mergeCells(row, 1, row, cols);
    const empty = ws.getCell(row, 1);
    empty.value = "No active students found for this scope.";
    empty.font = { name: FONT, size: 10, italic: true, color: { argb: C.muted } };
    empty.alignment = { vertical: "middle", horizontal: "center" };
    row++;
  }

  ws.views = [{ state: "frozen", ySplit: 5 }];
  if (report.students.length > 0) {
    ws.autoFilter = `A5:${colLetter(cols)}${row - 1}`;
  }
  setupPrint(ws, report, "Student Roster");
}

function buildLogsSheet(wb: ExcelJS.Workbook, report: AttendanceReport, logoId: number | null) {
  const cols = 11;
  const ws = wb.addWorksheet("Attendance Logs");
  ws.columns = [
    { width: 7 },
    { width: 14 },
    { width: 13 },
    { width: 16 },
    { width: 28 },
    { width: 22 },
    { width: 16 },
    { width: 12 },
    { width: 24 },
    { width: 12 },
    { width: 32 },
  ];

  setBanner(
    ws,
    cols,
    report,
    "CHRONOLOGICAL ATTENDANCE LOGS",
    `${report.scopeLabel}   ·   ${report.periodLabel}   ·   ${report.logs.length} records`,
    logoId
  );
  ws.getRow(4).height = 8;

  const headers = [
    "Sr. No.",
    "Date",
    "Time",
    "Roll Number",
    "Student Name",
    "Department",
    "Class",
    "Status",
    "Verification Method",
    "Confidence",
    "Remarks / Notes",
  ];
  headers.forEach((h, i) => {
    ws.getCell(5, i + 1).value = h;
  });
  styleTableHeader(ws, 5, cols);

  let row = 6;
  const writeLog = (log: ReportLog, index: number) => {
    const tone = statusTone(log.status);
    const values: Array<string | number> = [
      index,
      log.dateKey,
      log.timeLabel,
      log.rollNumber,
      log.name,
      log.department,
      log.className || "—",
      log.status.toUpperCase(),
      log.method === "face" ? "Face Recognition Kiosk" : "Manual Entry",
      log.confidence != null ? percentValue(log.confidence * 100) : "—",
      log.note || "—",
    ];
    values.forEach((v, i) => {
      const cell = ws.getCell(row, i + 1);
      cell.value = v;
      cell.font = {
        name: FONT,
        size: 10,
        bold: i === 4 || i === 7,
        color: { argb: i === 4 ? C.ink : i === 7 ? tone.ink : C.muted },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: i === 4 || i === 5 || i === 6 || i === 8 || i === 10 ? "left" : "center",
        indent: i === 4 || i === 5 || i === 6 || i === 8 || i === 10 ? 1 : 0,
      };
      cell.border = thinBorder();
      cell.fill = fill((index - 1) % 2 === 0 ? C.white : C.softAlt);
      if (i === 7) cell.fill = fill(tone.soft);
      if (i === 9 && typeof v === "number") cell.numFmt = PERCENT_FMT;
    });
    ws.getRow(row).height = 19;
    row++;
  };

  report.logs.forEach((log, idx) => writeLog(log, idx + 1));

  if (report.logs.length === 0) {
    ws.mergeCells(row, 1, row, cols);
    const empty = ws.getCell(row, 1);
    empty.value = "No attendance logs recorded for this scope and period.";
    empty.font = { name: FONT, size: 10, italic: true, color: { argb: C.muted } };
    empty.alignment = { vertical: "middle", horizontal: "center" };
    row++;
  }

  ws.views = [{ state: "frozen", ySplit: 5 }];
  if (report.logs.length > 0) {
    ws.autoFilter = `A5:${colLetter(cols)}${row - 1}`;
  }
  setupPrint(ws, report, "Attendance Logs");
}

export async function buildReportWorkbook(report: AttendanceReport): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "KIPS Attendance System";
  wb.lastModifiedBy = report.generatedBy;
  wb.created = new Date();
  wb.title = `Attendance Report — ${report.scopeLabel}`;
  wb.company = report.collegeName;
  wb.subject = report.periodLabel;

  let logoId: number | null = null;
  try {
    const logo = await readFile(path.join(process.cwd(), "public", "kips-logo.png"));
    logoId = wb.addImage({ base64: logo.toString("base64"), extension: "png" });
  } catch {
    logoId = null;
  }

  buildSummarySheet(wb, report, logoId);
  buildRosterSheet(wb, report, logoId);
  buildLogsSheet(wb, report, logoId);

  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

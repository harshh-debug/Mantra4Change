import { readFileSync } from "node:fs";
import type { Source } from "../src/lib/data/types.ts";

type CsvRecord = { row: number; fields: string[] };

export function parseCsv(text: string, file: string): CsvRecord[] {
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|[\r\n]|$)/y;
  const records: CsvRecord[] = [];
  let record: CsvRecord = { row: 1, fields: [] };
  let offset = 0;
  let line = 1;

  while (offset < text.length || record.fields.length > 0) {
    field.lastIndex = offset;
    const match = field.exec(text);
    if (!match) throw new Error(`${file}:${line}: invalid CSV field`);

    const [, quoted, unquoted, delimiter] = match;
    record.fields.push(quoted === undefined ? unquoted : quoted.replaceAll('""', '"'));
    offset = field.lastIndex;
    line += (match[0].match(/\r\n|[\r\n]/g) ?? []).length;
    if (delimiter !== ",") {
      records.push(record);
      record = { row: line, fields: [] };
    }
  }

  return records;
}

export class Row {
  readonly source: Source;
  private readonly values: Map<string, string>;

  constructor(source: Source, values: Map<string, string>) {
    this.source = source;
    this.values = values;
  }

  fail(message: string): never {
    throw new Error(`${this.source.file}:${this.source.row}: ${message}`);
  }

  text(column: string): string {
    const value = this.values.get(column)?.trim();
    if (!value) this.fail(`missing value for "${column}"`);
    return value;
  }

  choice<T extends string>(column: string, choices: readonly T[]): T {
    const value = this.text(column);
    const choice = choices.find((option) => option === value);
    return choice ?? this.fail(`invalid "${column}": ${value}`);
  }

  count(column: string): number {
    const value = this.text(column);
    const count = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(count)) {
      this.fail(`expected nonnegative whole units for "${column}", got ${value}`);
    }
    return count;
  }

  rate(column: string, maximum = 1): number {
    const value = this.text(column);
    const rate = Number(value);
    if (!/^\d+(?:\.\d+)?$/.test(value) || !Number.isFinite(rate) || rate > maximum) {
      this.fail(`invalid rate for "${column}": ${value}`);
    }
    return rate;
  }

  month(column: string): string {
    const value = this.text(column);
    if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(value)) this.fail(`invalid month for "${column}": ${value}`);
    return value;
  }

  date(column: string): string {
    const value = this.text(column);
    if (!validDate(value)) this.fail(`invalid date for "${column}": ${value}`);
    return value;
  }

  timestamp(column: string): string {
    const value = this.text(column);
    const [date, time, ...rest] = value.split(" ");
    if (!validDate(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time ?? "") || rest.length) {
      this.fail(`invalid timestamp for "${column}": ${value}`);
    }
    return value;
  }
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function readCsv(rootFile: string, file: string, required: readonly string[]): Row[] {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(rootFile));
  } catch (error) {
    throw new Error(`${file}: unable to read as UTF-8 CSV`, { cause: error });
  }
  const [header, ...records] = parseCsv(text, file);
  if (!header || !records.length) throw new Error(`${file}: expected a header and data rows`);
  if (new Set(header.fields).size !== header.fields.length) {
    throw new Error(`${file}:1: duplicate column headers`);
  }
  const missing = required.filter((column) => !header.fields.includes(column));
  if (missing.length) throw new Error(`${file}:1: missing headers: ${missing.join(", ")}`);
  return records.map(({ row, fields }) => {
    if (fields.length !== header.fields.length) {
      throw new Error(`${file}:${row}: expected ${header.fields.length} fields, got ${fields.length}`);
    }
    return new Row({ file, row }, new Map(header.fields.map((column, index) => [column, fields[index]])));
  });
}

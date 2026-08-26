import fs from 'node:fs';
import ExcelJS from 'exceljs';

import { FIELD_DEFINITIONS } from '../constants/field-definitions.js';
import { normalizeHeader } from '../utils/string.utils.js';

function getCellDisplayValue(cell) {
  if (
    cell.value === null ||
    cell.value === undefined
  ) {
    return '';
  }

  return String(
    cell.text ?? cell.value
  ).trim();
}

function resolveColumns(headers) {
  const normalizedHeaderMap =
    new Map();

  for (
    let index = 0;
    index < headers.length;
    index++
  ) {
    normalizedHeaderMap.set(
      normalizeHeader(headers[index]),
      index + 1
    );
  }

  const resolvedColumns = {};

  for (
    const definition
    of FIELD_DEFINITIONS
  ) {
    let resolvedColumn = null;

    for (
      const alias
      of definition.excelHeaders
    ) {
      const column =
        normalizedHeaderMap.get(
          normalizeHeader(alias)
        );

      if (column) {
        resolvedColumn = column;
        break;
      }
    }

    if (!resolvedColumn) {
      throw new Error(
        `Unable to resolve Excel column "${definition.key}". ` +
          `Available columns: ${headers.join(', ')}`
      );
    }

    resolvedColumns[
      definition.key
    ] = resolvedColumn;
  }

  return resolvedColumns;
}

function isRecordEmpty(record) {
  return FIELD_DEFINITIONS.every(
    definition =>
      record[definition.key] === ''
  );
}

export class ExcelService {
  async read(filePath) {
    if (!fs.existsSync(filePath)) {
      throw new Error(
        `Excel file not found: ${filePath}`
      );
    }

    const workbook =
      new ExcelJS.Workbook();

    await workbook.xlsx.readFile(
      filePath
    );

    const worksheet =
      workbook.worksheets[0];

    if (!worksheet) {
      throw new Error(
        'Workbook does not contain any worksheets.'
      );
    }

    const headerRow =
      worksheet.getRow(1);

    const headers = [];

    for (
      let columnIndex = 1;
      columnIndex <=
      headerRow.cellCount;
      columnIndex++
    ) {
      headers.push(
        getCellDisplayValue(
          headerRow.getCell(
            columnIndex
          )
        )
      );
    }

    const columns =
      resolveColumns(headers);

    const records = [];

    for (
      let rowIndex = 2;
      rowIndex <=
      worksheet.rowCount;
      rowIndex++
    ) {
      const row =
        worksheet.getRow(
          rowIndex
        );

      const record = {
        rowNumber: rowIndex
      };

      for (
        const definition
        of FIELD_DEFINITIONS
      ) {
        record[
          definition.key
        ] =
          getCellDisplayValue(
            row.getCell(
              columns[
                definition.key
              ]
            )
          );
      }

      if (!isRecordEmpty(record)) {
        records.push(record);
      }
    }

    if (records.length === 0) {
      throw new Error(
        'Excel worksheet does not contain any data rows.'
      );
    }

    return records;
  }
}
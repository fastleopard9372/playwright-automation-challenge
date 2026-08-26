import fs from 'node:fs';
import path from 'node:path';

import { firstVisible } from '../utils/locator.utils.js';

export class DownloadService {
  constructor(page) {
    this.page = page;
  }

  async downloadExcelIfMissing(
    destination
  ) {
    if (
      fs.existsSync(destination)
    ) {
      return destination;
    }

    const downloadButton =
      await firstVisible(
        this.page.getByText(
          /download\s*excel\s*spreadsheet/i
        )
      );

    if (!downloadButton) {
      throw new Error(
        `Excel file does not exist at "${destination}" and download button was not found.`
      );
    }

    fs.mkdirSync(
      path.dirname(destination),
      {
        recursive: true
      }
    );

    const [download] =
      await Promise.all([
        this.page.waitForEvent(
          'download'
        ),

        downloadButton.click()
      ]);

    await download.saveAs(
      destination
    );

    return destination;
  }
}
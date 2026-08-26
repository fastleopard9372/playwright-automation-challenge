// src/index.js

import { chromium } from 'playwright';

import { config } from './config.js';

import { LoginPage } from './pages/login.page.js';
import { ChallengePage } from './pages/challenge.page.js';

import { ExcelService } from './services/excel.service.js';
import { CaptchaService } from './services/captcha.service.js';
import { DownloadService } from './services/download.service.js';
import { ArtifactService } from './services/artifact.service.js';

async function run() {
  const startedAt = performance.now();

  const browser = await chromium.launch({
    headless: config.headless,
    slowMo: 0
  });

  const context = await browser.newContext({
    viewport: {
      width: 1760,
      height: 900
    },
    acceptDownloads: true
  });

  const page = await context.newPage();

  page.setDefaultTimeout(
    config.timeouts.default
  );

  page.setDefaultNavigationTimeout(
    config.timeouts.navigation
  );

  const loginPage = new LoginPage(
    page,
    config
  );

  const challengePage = new ChallengePage(
    page,
    config
  );

  const captchaService = new CaptchaService(
    page,
    config
  );

  const excelService = new ExcelService();

  const downloadService = new DownloadService(
    page
  );

  const artifactService = new ArtifactService(
    page
  );

  try {
    console.log(
      `[START] ${config.baseUrl}`
    );

    await page.goto(
      config.baseUrl,
      {
        waitUntil: 'domcontentloaded'
      }
    );

    await loginPage.loginIfRequired();

    await downloadService.downloadExcelIfMissing(
      config.excelPath
    );

    const records = await excelService.read(
      config.excelPath
    );

    console.log(
      `[DATA] ${records.length} records loaded.`
    );

    console.log(
      '[CHALLENGE] Clicking Start...'
    );

    await challengePage.start();

    console.log(
      '[CHALLENGE] Started.'
    );

    for (
      let index = 0;
      index < records.length;
      index++
    ) {
      const record = records[index];

      console.log(
        `[ROW] ${index + 1}/${records.length}`
      );

      await captchaService.handleIfPresent();

      await challengePage.fillRecord(
        record
      );

      await challengePage.submit();

      await captchaService.handleIfPresent();

      if (
        index <
        records.length - 1
      ) {
        const state =
          await challengePage.waitForNextIteration();

        if (state === 'complete') {
          throw new Error(
            `Challenge completed early after ${index + 1}/${records.length} records.`
          );
        }
      }
    }

    await captchaService.handleIfPresent();

    const completed =
      await challengePage.waitForCompletion();

    const elapsed =
      performance.now() - startedAt;

    await artifactService.captureSuccess();

    console.log(
      `[TIME] ${(elapsed / 1000).toFixed(2)} seconds`
    );

    if (
      elapsed >= config.maxExecutionTime
    ) {
      throw new Error(
        `Execution exceeded the maximum allowed time: ${(elapsed / 1000).toFixed(2)} seconds.`
      );
    }

    if (!completed) {
      throw new Error(
        'All rows were submitted, but challenge completion was not detected.'
      );
    }

    console.log(
      '[SUCCESS] Challenge completed successfully.'
    );
  } catch (error) {
    await artifactService.captureFailure();

    throw error;
  } finally {
    await context.close();
    await browser.close();
  }
}

run().catch(error => {
  console.error(
    '[FAILED]',
    error instanceof Error
      ? error.stack
      : error
  );

  process.exitCode = 1;
});
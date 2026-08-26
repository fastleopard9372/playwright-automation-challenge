// src/services/captcha.service.js

import { firstVisible } from '../utils/locator.utils.js';
import { poll } from '../utils/wait.utils.js';

export class CaptchaService {
  constructor(page, config) {
    this.page = page;
    this.config = config;
  }

  async getRecaptchaFrames() {
    return this.page.frames().filter(frame =>
      /recaptcha/i.test(frame.url())
    );
  }

  async isVisible() {
    const iframe = await firstVisible(
      this.page.locator(
        [
          'iframe[src*="recaptcha"]',
          'iframe[title*="reCAPTCHA" i]',
          'iframe[name*="recaptcha" i]'
        ].join(',')
      )
    );

    if (iframe) {
      return true;
    }

    const dialog = await firstVisible(
      this.page.locator(
        [
          '[role="dialog"]:has-text("reCAPTCHA")',
          '[class*="captcha" i]',
          '[id*="captcha" i]'
        ].join(',')
      )
    );

    return Boolean(dialog);
  }

  async hasResponseToken() {
    const tokenSelectors = [
      'textarea[name="g-recaptcha-response"]',
      'textarea[id*="g-recaptcha-response"]',
      'input[name="g-recaptcha-response"]'
    ];

    for (const selector of tokenSelectors) {
      const fields = this.page.locator(selector);
      const count = await fields.count();

      for (let index = 0; index < count; index++) {
        const field = fields.nth(index);

        const value = await field
          .inputValue()
          .catch(async () =>
            field.textContent().catch(() => '')
          );

        if (String(value ?? '').trim().length > 20) {
          return true;
        }
      }
    }

    return false;
  }

  async isCheckboxVerified() {
    const frames = await this.getRecaptchaFrames();

    for (const frame of frames) {
      try {
        const checkbox = frame.locator(
          [
            '#recaptcha-anchor',
            '[role="checkbox"]'
          ].join(',')
        );

        const count = await checkbox.count();

        for (let index = 0; index < count; index++) {
          const element = checkbox.nth(index);

          const checked = await element
            .getAttribute('aria-checked')
            .catch(() => null);

          if (checked === 'true') {
            return true;
          }

          const classes = await element
            .getAttribute('class')
            .catch(() => '');

          if (
            classes &&
            /recaptcha-checkbox-checked/i.test(classes)
          ) {
            return true;
          }
        }
      } catch {
        // reCAPTCHA frames can be replaced while verification completes.
      }
    }

    return false;
  }

  async isChallengeWindowGone() {
    const challengeFrames = this.page.locator(
      [
        'iframe[src*="/recaptcha/api2/bframe"]',
        'iframe[title*="challenge" i]'
      ].join(',')
    );

    const count = await challengeFrames.count();

    if (count === 0) {
      return false;
    }

    for (let index = 0; index < count; index++) {
      if (
        await challengeFrames
          .nth(index)
          .isVisible()
          .catch(() => false)
      ) {
        return false;
      }
    }

    return true;
  }

  async waitForVerification() {
    return poll({
      timeout: this.config.timeouts.captcha,
      interval: 250,

      timeoutMessage:
        'Timed out waiting for reCAPTCHA completion.',

      condition: async () => {
        if (await this.hasResponseToken()) {
          return true;
        }

        if (await this.isCheckboxVerified()) {
          return true;
        }

        if (!(await this.isVisible())) {
          return true;
        }

        return false;
      }
    });
  }

  async handleIfPresent() {
    if (!(await this.isVisible())) {
      return;
    }

    if (this.config.headless) {
      throw new Error(
        'reCAPTCHA detected in headless mode. ' +
          'Run the automation with HEADLESS=false.'
      );
    }

    console.log(
      '[CAPTCHA] reCAPTCHA detected. Complete it manually in the browser.'
    );

    await waitForBrowserFocus(this.page);

    await this.waitForVerification();

    console.log(
      '[CAPTCHA] Verification detected. Resuming automation.'
    );

    await this.page.waitForTimeout(500);
  }
}

async function waitForBrowserFocus(page) {
  try {
    await page.bringToFront();
  } catch {
    // Browser is already focused.
  }
}
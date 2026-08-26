
import { firstVisible } from '../utils/locator.utils.js';

export class LoginPage {
  constructor(page, config) {
    this.page = page;
    this.config = config;
  }

  async clickLoginNavigationIfPresent() {
    const patterns = [
      /^login$/i,
      /^log\s*in$/i,
      /^sign\s*in$/i
    ];

    for (const pattern of patterns) {
      const candidates = [
        this.page.getByRole(
          'button',
          {
            name: pattern
          }
        ),

        this.page.getByRole(
          'link',
          {
            name: pattern
          }
        )
      ];

      for (
        const candidate
        of candidates
      ) {
        const visible =
          await firstVisible(
            candidate
          );

        if (visible) {
          await visible.click();

          await this.page
            .waitForLoadState(
              'domcontentloaded'
            )
            .catch(() => {});

          return;
        }
      }
    }
  }

  async isLoginFormVisible() {
    return Boolean(
      await firstVisible(
        this.page.locator(
          'input[type="password"]'
        )
      )
    );
  }

  async getUsernameField() {
    return (
      (await firstVisible(
        this.page.getByLabel(
          /email|username|user\s*name/i
        )
      )) ??
      (await firstVisible(
        this.page.locator(
          [
            'input[type="email"]',
            'input[name*="email" i]',
            'input[name*="username" i]'
          ].join(',')
        )
      ))
    );
  }

  async getPasswordField() {
    return (
      (await firstVisible(
        this.page.getByLabel(
          /password/i
        )
      )) ??
      (await firstVisible(
        this.page.locator(
          'input[type="password"]'
        )
      ))
    );
  }

  async submitLogin() {
    const submitPatterns = [
      /^login$/i,
      /^log\s*in$/i,
      /^sign\s*in$/i,
      /^continue$/i
    ];

    for (
      const pattern
      of submitPatterns
    ) {
      const button =
        await firstVisible(
          this.page.getByRole(
            'button',
            {
              name: pattern
            }
          )
        );

      if (button) {
        await button.click();
        return true;
      }
    }

    return false;
  }

  async loginIfRequired() {
    await this
      .clickLoginNavigationIfPresent();

    if (
      !(await this.isLoginFormVisible())
    ) {
      return;
    }

    const {
      email,
      password
    } = this.config.credentials;

    if (!email || !password) {
      throw new Error(
        'Login form detected but LOGIN_EMAIL or LOGIN_PASSWORD is missing.'
      );
    }

    const emailField =
      await this.getUsernameField();

    const passwordField =
      await this.getPasswordField();

    if (
      !emailField ||
      !passwordField
    ) {
      throw new Error(
        'Unable to locate authentication fields.'
      );
    }

    await emailField.fill(email);

    await passwordField.fill(
      password
    );

    const submitted =
      await this.submitLogin();

    if (!submitted) {
      await passwordField.press(
        'Enter'
      );
    }

    await this.page
      .waitForLoadState(
        'domcontentloaded'
      )
      .catch(() => {});
  }
}
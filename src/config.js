import 'dotenv/config';
import path from 'node:path';

function parseBoolean(value, fallback) {
  if (value === undefined) {
    return fallback;
  }

  return String(value).trim().toLowerCase() === 'true';
}

function parseNumber(value, fallback) {
  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : fallback;
}

export const config = Object.freeze({
  baseUrl:
    process.env.BASE_URL ??
    'https://www.theautomationchallenge.com/',

  credentials: Object.freeze({
    email:
      process.env.LOGIN_EMAIL?.trim() ?? '',

    password:
      process.env.LOGIN_PASSWORD ?? ''
  }),

  excelPath: path.resolve(
    process.argv[2] ??
      process.env.EXCEL_PATH ??
      './data/challenge.xlsx'
  ),

  headless: parseBoolean(
    process.env.HEADLESS,
    false
  ),

  timeouts: Object.freeze({
    default: parseNumber(
      process.env.DEFAULT_TIMEOUT_MS,
      10_000
    ),

    navigation: parseNumber(
      process.env.NAVIGATION_TIMEOUT_MS,
      30_000
    ),

    captcha: parseNumber(
      process.env.CAPTCHA_TIMEOUT_MS,
      120_000
    ),

    nextForm: parseNumber(
      process.env.NEXT_FORM_TIMEOUT_MS,
      10_000
    ),

    completion: parseNumber(
      process.env.COMPLETION_TIMEOUT_MS,
      15_000
    )
  }),

  maxExecutionTime: parseNumber(
    process.env.MAX_EXECUTION_TIME_MS,
    240_000
  )
});
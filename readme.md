# The Automation Challenge - Playwright Node.js

Senior-level Playwright automation solution for:

`https://www.theautomationchallenge.com/`

## Features

- Playwright with Node.js
- ExcelJS spreadsheet processing
- Dynamic semantic field resolution
- No dependency on field position
- No dependency on generated IDs
- No dependency on CSS classes
- No dependency on field order
- Per-record locator re-resolution
- Input value verification
- Login handling
- Excel auto-download
- reCAPTCHA detection
- Manual reCAPTCHA continuation
- Runtime validation
- Failure screenshots
- Success screenshots
- Environment-based configuration
- Page Object Model
- Service layer separation

## Project Structure

```text
automation-challenge/
├── data/
│   └── challenge.xlsx
├── artifacts/
├── src/
│   ├── constants/
│   │   └── field-definitions.js
│   ├── pages/
│   │   ├── challenge.page.js
│   │   └── login.page.js
│   ├── services/
│   │   ├── artifact.service.js
│   │   ├── captcha.service.js
│   │   ├── download.service.js
│   │   └── excel.service.js
│   ├── utils/
│   │   ├── locator.utils.js
│   │   ├── string.utils.js
│   │   └── wait.utils.js
│   ├── config.js
│   └── index.js
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Prerequisites

- Node.js 20+
- npm

Verify:

```bash
node --version
npm --version
```

## Installation

```bash
npm install
```

Install Chromium:

```bash
npx playwright install chromium
```

## Environment Setup

Copy:

```bash
cp .env.example .env
```

Windows:

```cmd
copy .env.example .env
```

Configure:

```env
BASE_URL=https://www.theautomationchallenge.com/

LOGIN_EMAIL=your-email@example.com
LOGIN_PASSWORD=your-password

EXCEL_PATH=./data/challenge.xlsx

HEADLESS=false

DEFAULT_TIMEOUT_MS=10000
NAVIGATION_TIMEOUT_MS=30000
CAPTCHA_TIMEOUT_MS=120000
NEXT_FORM_TIMEOUT_MS=10000
COMPLETION_TIMEOUT_MS=15000

MAX_EXECUTION_TIME_MS=240000
```

## Excel File

Default location:

```text
data/challenge.xlsx
```

The script supports the expected spreadsheet columns:

```text
employer_identification_number
company_name
sector
company_address
automation_tool
annual_automation_saving
date_of_first_project
```

Header matching is normalized.

For example:

```text
company_name
company name
```

are treated as equivalent.

If the Excel file does not exist locally, the script attempts to download it from the website automatically.

## Run

```bash
npm start
```

Run with a specific Excel file:

```bash
npm start -- ./data/challenge.xlsx
```

Headed:

```bash
npm run start:headed
```

Headless:

```bash
npm run start:headless
```

## Dynamic Form Handling

The challenge changes field:

- position
- size
- order
- selector
- label placement

after submission.

The implementation does not use positional selectors.

Fields are resolved every iteration using semantic information.

Locator strategies are attempted in this order:

1. Playwright accessible label
2. ARIA textbox name
3. HTML `label[for]`
4. Input nested inside label
5. Input inside nearest form field wrapper

Example:

```javascript
page.getByLabel(/^company\s*name$/i)
```

The locator is rebuilt for every field on every spreadsheet row.

## Data Accuracy

After filling every input, the script verifies the actual browser value:

```javascript
const actualValue =
  await input.inputValue();

if (actualValue !== expectedValue) {
  throw new Error(
    'Value verification failed.'
  );
}
```

This prevents silent incorrect submissions.

## Excel Formatting

ExcelJS reads the cell's displayed text.

This preserves values such as:

```text
80-1579069
$282317.42
25/07/2019
```

rather than unnecessarily converting them into numeric or date representations.

## reCAPTCHA

The script does not bypass or defeat a real reCAPTCHA.

If a reCAPTCHA appears:

1. The script detects it.
2. Execution waits.
3. Complete the CAPTCHA manually.
4. The script detects completion.
5. Automation automatically resumes.

Use:

```env
HEADLESS=false
```

when CAPTCHA can appear.

## Performance

The maximum execution time is:

```text
240 seconds
```

The script uses Playwright auto-waiting and short condition-based polling instead of unnecessary fixed delays.

The runtime is validated automatically.

## Artifacts

Successful execution creates:

```text
artifacts/challenge-result.png
```

Failed execution creates:

```text
artifacts/challenge-error.png
```

## Assumptions

- The first worksheet contains challenge records.
- Row 1 contains column names.
- Dynamic visual positions are not stable.
- Field labels remain semantically meaningful.
- Credentials are supplied through environment variables.
- reCAPTCHA is completed legitimately when presented.
- All spreadsheet records must be submitted before completion.

## GitHub Submission

```bash
git init

git add .

git commit -m "Add Playwright automation challenge solution"

git branch -M main

git remote add origin https://github.com/YOUR_USERNAME/automation-challenge.git

git push -u origin main
```
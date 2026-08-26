export const FIELD_DEFINITIONS = Object.freeze([
  Object.freeze({
    key: 'companyName',

    labels: Object.freeze([
      /^company\s*name$/i
    ]),

    excelHeaders: Object.freeze([
      'company_name',
      'company name'
    ])
  }),

  Object.freeze({
    key: 'address',

    labels: Object.freeze([
      /^address$/i,
      /^company\s*address$/i
    ]),

    excelHeaders: Object.freeze([
      'company_address',
      'company address',
      'address'
    ])
  }),

  Object.freeze({
    key: 'ein',

    labels: Object.freeze([
      /^ein$/i,
      /^employer\s*identification\s*number$/i
    ]),

    excelHeaders: Object.freeze([
      'employer_identification_number',
      'employer_identification_numbe',
      'employer identification number',
      'ein'
    ])
  }),

  Object.freeze({
    key: 'sector',

    labels: Object.freeze([
      /^sector$/i
    ]),

    excelHeaders: Object.freeze([
      'sector'
    ])
  }),

  Object.freeze({
    key: 'automationTool',

    labels: Object.freeze([
      /^automation\s*tool$/i
    ]),

    excelHeaders: Object.freeze([
      'automation_tool',
      'automation tool'
    ])
  }),

  Object.freeze({
    key: 'annualSaving',

    labels: Object.freeze([
      /^annual\s*saving$/i,
      /^annual\s*automation\s*saving$/i
    ]),

    excelHeaders: Object.freeze([
      'annual_automation_saving',
      'annual automation saving',
      'annual_saving',
      'annual saving'
    ])
  }),

  Object.freeze({
    key: 'date',

    labels: Object.freeze([
      /^date$/i,
      /^date\s*of\s*first\s*project$/i
    ]),

    excelHeaders: Object.freeze([
      'date_of_first_project',
      'date of first project',
      'date'
    ])
  })
]);
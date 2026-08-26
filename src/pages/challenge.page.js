// src/pages/challenge.page.js

import { FIELD_DEFINITIONS } from '../constants/field-definitions.js';
import { firstVisible } from '../utils/locator.utils.js';
import { poll } from '../utils/wait.utils.js';

const FIELD_LABELS = Object.freeze({
  companyName: [
    'company name'
  ],

  address: [
    'address',
    'company address'
  ],

  ein: [
    'ein',
    'employer identification number'
  ],

  sector: [
    'sector'
  ],

  automationTool: [
    'automation tool'
  ],

  annualSaving: [
    'annual saving',
    'annual automation saving'
  ],

  date: [
    'date',
    'date of first project'
  ]
});

export class ChallengePage {
  constructor(page, config) {
    this.page = page;
    this.config = config;
  }

  getFrames() {
    return this.page.frames();
  }

  async findAcrossFrames(factory) {
    for (const frame of this.getFrames()) {
      try {
        const locator = factory(frame);
        const element = await firstVisible(locator);

        if (element) {
          return element;
        }
      } catch {
        // Dynamic DOM/frame replacement is expected on this site.
      }
    }

    return null;
  }

  /**
   * The site deliberately separates labels and inputs in the DOM.
   *
   * Instead of relying on parent/child relationships, IDs, classes,
   * generated selectors or stale Locator chains, this method:
   *
   * 1. Reads all visible semantic labels.
   * 2. Reads all visible editable inputs.
   * 3. Calculates their screen positions.
   * 4. Finds the optimal one-to-one label/input assignment.
   * 5. Adds our own temporary data-qa-field attribute.
   *
   * The mapping is rebuilt for every Excel row.
   */
  async tagDynamicFields() {
    const result = await this.page.evaluate(fieldLabels => {
      const normalize = value =>
        String(value ?? '')
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase();

      const isVisible = element => {
        if (!(element instanceof Element)) {
          return false;
        }

        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);

        return (
          rect.width > 0 &&
          rect.height > 0 &&
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          style.opacity !== '0'
        );
      };

      const isEditable = element => {
        if (
          !(
            element instanceof HTMLInputElement ||
            element instanceof HTMLTextAreaElement
          )
        ) {
          return false;
        }

        if (!isVisible(element)) {
          return false;
        }

        if (element.disabled || element.readOnly) {
          return false;
        }

        if (element instanceof HTMLTextAreaElement) {
          return true;
        }

        const type = normalize(
          element.getAttribute('type') || 'text'
        );

        return ![
          'hidden',
          'submit',
          'button',
          'reset',
          'checkbox',
          'radio',
          'file',
          'image'
        ].includes(type);
      };

      document
        .querySelectorAll('[data-qa-field]')
        .forEach(element => {
          element.removeAttribute('data-qa-field');
        });

      const editableInputs = [
        ...document.querySelectorAll('input, textarea')
      ].filter(isEditable);

      if (editableInputs.length < 7) {
        return {
          success: false,
          reason: `Expected at least 7 editable inputs, found ${editableInputs.length}.`
        };
      }

      const labelElements = [
        ...document.querySelectorAll(
          'label, span, p, div'
        )
      ].filter(isVisible);

      const fields = [];

      for (const [key, acceptedLabels] of Object.entries(fieldLabels)) {
        const normalizedAcceptedLabels =
          acceptedLabels.map(normalize);

        const candidates =
          labelElements.filter(element => {
            const ownText = normalize(
              element.textContent
            );

            return normalizedAcceptedLabels.includes(
              ownText
            );
          });

        if (candidates.length === 0) {
          return {
            success: false,
            reason: `Label not found for field "${key}".`
          };
        }

        /*
         * Parent DIVs may contain the same text as a nested label.
         * Prefer the smallest matching visible element.
         */
        candidates.sort((a, b) => {
          const aRect =
            a.getBoundingClientRect();

          const bRect =
            b.getBoundingClientRect();

          return (
            aRect.width * aRect.height -
            bRect.width * bRect.height
          );
        });

        fields.push({
          key,
          label: candidates[0]
        });
      }

      const center = rect => ({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2
      });

      /*
       * Calculate the visual relationship between one label and one input.
       *
       * Labels are commonly above the input on this challenge.
       * The algorithm still permits left/right positioning.
       */
      const calculateCost = (
        labelElement,
        inputElement
      ) => {
        const labelRect =
          labelElement.getBoundingClientRect();

        const inputRect =
          inputElement.getBoundingClientRect();

        const labelCenter =
          center(labelRect);

        const inputCenter =
          center(inputRect);

        const dx =
          Math.abs(
            labelCenter.x -
            inputCenter.x
          );

        const dy =
          Math.abs(
            labelCenter.y -
            inputCenter.y
          );

        let cost =
          Math.sqrt(
            dx * dx +
            dy * dy
          );

        const inputBelowLabel =
          inputRect.top >=
          labelRect.bottom - 5;

        const inputRightOfLabel =
          inputRect.left >=
          labelRect.right - 5;

        /*
         * Strong preference for normal form relationships:
         *
         * label
         * [ input ]
         *
         * or:
         *
         * label [ input ]
         */
        if (inputBelowLabel) {
          cost -= 150;
        }

        if (
          inputBelowLabel &&
          dx < 120
        ) {
          cost -= 200;
        }

        if (
          inputRightOfLabel &&
          dy < 80
        ) {
          cost -= 120;
        }

        /*
         * Penalize clearly unrelated inputs.
         */
        if (dy > 300) {
          cost += 500;
        }

        if (dx > 500) {
          cost += 500;
        }

        return cost;
      };

      const costs =
        fields.map(field =>
          editableInputs.map(input =>
            calculateCost(
              field.label,
              input
            )
          )
        );

      /*
       * Exact assignment.
       *
       * There are only seven fields:
       *
       * 7! = 5040
       *
       * Testing every permutation is inexpensive and avoids the errors
       * possible with a greedy "nearest input" algorithm.
       */
      let bestAssignment = null;
      let bestCost =
        Number.POSITIVE_INFINITY;

      const usedInputs =
        new Set();

      const assignment =
        new Array(fields.length);

      const search = (
        fieldIndex,
        runningCost
      ) => {
        if (
          runningCost >=
          bestCost
        ) {
          return;
        }

        if (
          fieldIndex ===
          fields.length
        ) {
          bestCost =
            runningCost;

          bestAssignment =
            [...assignment];

          return;
        }

        for (
          let inputIndex = 0;
          inputIndex <
          editableInputs.length;
          inputIndex++
        ) {
          if (
            usedInputs.has(
              inputIndex
            )
          ) {
            continue;
          }

          usedInputs.add(
            inputIndex
          );

          assignment[
            fieldIndex
          ] = inputIndex;

          search(
            fieldIndex + 1,
            runningCost +
              costs[
                fieldIndex
              ][
                inputIndex
              ]
          );

          usedInputs.delete(
            inputIndex
          );
        }
      };

      search(0, 0);

      if (!bestAssignment) {
        return {
          success: false,
          reason:
            'Unable to calculate field/input mapping.'
        };
      }

      const mapping = {};

      fields.forEach(
        (field, fieldIndex) => {
          const inputIndex =
            bestAssignment[
              fieldIndex
            ];

          const input =
            editableInputs[
              inputIndex
            ];

          input.setAttribute(
            'data-qa-field',
            field.key
          );

          mapping[field.key] = {
            inputIndex,
            labelText:
              normalize(
                field.label.textContent
              )
          };
        }
      );

      return {
        success: true,
        mapping
      };
    }, FIELD_LABELS);

    if (!result.success) {
      throw new Error(
        `Dynamic field mapping failed: ${result.reason}`
      );
    }

    return result.mapping;
  }

  getTaggedField(fieldKey) {
    return this.page.locator(
      `[data-qa-field="${fieldKey}"]`
    );
  }

  async fillField(fieldKey, value) {
    const expected =
      String(value ?? '');

    const input =
      this.getTaggedField(
        fieldKey
      );

    await input.waitFor({
      state: 'visible',
      timeout:
        this.config.timeouts.default
    });

    await input.fill(
      expected,
      {
        timeout:
          this.config.timeouts.default
      }
    );

    /*
     * Use evaluate() instead of inputValue() on a complex ancestor
     * locator chain. This locator is our simple temporary attribute
     * and therefore does not become stale due to changing labels.
     */
    const actual =
      await input.evaluate(
        element => element.value
      );

    if (actual === expected) {
      return;
    }

    await input.fill('');

    await input.fill(expected);

    const retryValue =
      await input.evaluate(
        element => element.value
      );

    if (
      retryValue !== expected
    ) {
      throw new Error(
        `Field "${fieldKey}" failed verification. ` +
          `Expected="${expected}", Actual="${retryValue}".`
      );
    }
  }

  async fillRecord(record) {
    /*
     * Recalculate the complete relationship after every Submit because
     * field position, selector, size and order are intentionally changed.
     */
    await this.tagDynamicFields();

    for (
      const definition
      of FIELD_DEFINITIONS
    ) {
      await this.fillField(
        definition.key,
        record[
          definition.key
        ]
      );
    }
  }

  async getStartButton() {
    const candidates = [
      this.page.getByRole(
        'button',
        {
          name: /^start$/i
        }
      ),

      this.page.locator(
        'button'
      ).filter({
        hasText: /^start$/i
      }),

      this.page.locator(
        'input[value="Start" i]'
      ),

      this.page.locator(
        '[role="button"]'
      ).filter({
        hasText: /^start$/i
      })
    ];

    for (
      const candidate
      of candidates
    ) {
      const button =
        await firstVisible(
          candidate
        );

      if (button) {
        return button;
      }
    }

    return null;
  }

  async clickStartByDom() {
    const clicked =
      await this.page.evaluate(() => {
        const normalize = value =>
          String(value ?? '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();

        const isVisible =
          element => {
            const rect =
              element.getBoundingClientRect();

            const style =
              window.getComputedStyle(
                element
              );

            return (
              rect.width > 0 &&
              rect.height > 0 &&
              style.display !==
                'none' &&
              style.visibility !==
                'hidden'
            );
          };

        const candidates = [
          ...document.querySelectorAll(
            'button, input, a, [role="button"], div, span'
          )
        ];

        const start =
          candidates.find(
            element => {
              if (
                !isVisible(element)
              ) {
                return false;
              }

              const text =
                element instanceof
                HTMLInputElement
                  ? element.value
                  : element.textContent;

              return (
                normalize(text) ===
                'start'
              );
            }
          );

        if (!start) {
          return false;
        }

        start.click();

        return true;
      });

    return clicked;
  }

  async start() {
    const button =
      await this.getStartButton();

    if (button) {
      await button
        .scrollIntoViewIfNeeded()
        .catch(() => {});

      await button.click({
        timeout:
          this.config.timeouts.default
      });

      await this.page.waitForTimeout(
        300
      );

      return;
    }

    if (
      await this.clickStartByDom()
    ) {
      await this.page.waitForTimeout(
        300
      );

      return;
    }

    /*
     * Final fallback for the site's static instruction panel.
     * The Start button itself does not participate in dynamic shuffling.
     */
    const viewport =
      this.page.viewportSize();

    if (!viewport) {
      throw new Error(
        'Unable to determine viewport for Start button fallback.'
      );
    }

    await this.page.mouse.click(
      Math.min(
        190,
        viewport.width - 1
      ),
      Math.min(
        486,
        viewport.height - 1
      )
    );

    await this.page.waitForTimeout(
      500
    );
  }

async getSubmitButton() {
  /*
   * The challenge can change the Submit control's:
   * - selector
   * - position
   * - size
   * - HTML structure
   *
   * Do not depend only on <button> or type="submit".
   * Search semantically first, then identify the clickable ancestor,
   * then use a DOM-based fallback.
   */

  const directCandidates = [
    this.page.getByRole('button', {
      name: /^submit$/i
    }),

    this.page.locator('button').filter({
      hasText: /^\s*submit\s*$/i
    }),

    this.page.locator(
      'input[type="submit"]'
    ),

    this.page.locator(
      'input[type="button"][value*="submit" i]'
    ),

    this.page.locator(
      '[role="button"]'
    ).filter({
      hasText: /^\s*submit\s*$/i
    }),

    this.page.locator(
      '[aria-label*="submit" i]'
    ),

    this.page.locator(
      '[title*="submit" i]'
    )
  ];

  for (const candidate of directCandidates) {
    const element =
      await firstVisible(candidate);

    if (element) {
      return element;
    }
  }

  /*
   * Submit text may exist inside:
   *
   * <button>
   *   <span>Submit</span>
   * </button>
   *
   * getByText() returns the <span>, not necessarily the clickable button.
   */
  const textCandidates =
    this.page.getByText(
      /^submit$/i,
      {
        exact: true
      }
    );

  const textCount =
    await textCandidates.count();

  for (
    let index = 0;
    index < textCount;
    index++
  ) {
    const textElement =
      textCandidates.nth(index);

    if (
      !(await textElement
        .isVisible()
        .catch(() => false))
    ) {
      continue;
    }

    const clickableAncestor =
      textElement.locator(
        'xpath=ancestor-or-self::*[' +
          'self::button ' +
          'or self::a ' +
          'or @role="button" ' +
          'or self::input' +
          '][1]'
      );

    if (
      await clickableAncestor
        .isVisible()
        .catch(() => false)
    ) {
      return clickableAncestor;
    }

    /*
     * Some implementations attach the click handler to a DIV.
     */
    const clickableParent =
      textElement.locator(
        'xpath=ancestor-or-self::*[' +
          '@onclick ' +
          'or @tabindex ' +
          'or contains(@class,"btn") ' +
          'or contains(@class,"button")' +
          '][1]'
      );

    if (
      await clickableParent
        .isVisible()
        .catch(() => false)
    ) {
      return clickableParent;
    }
  }

  /*
   * Last DOM-based fallback.
   *
   * Walk through the real rendered DOM and locate an element whose own
   * visible text/value is exactly "Submit". The element itself or its
   * nearest clickable ancestor is tagged temporarily.
   */
  const found =
    await this.page.evaluate(() => {
      const normalize = value =>
        String(value ?? '')
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase();

      const isVisible = element => {
        if (
          !(element instanceof Element)
        ) {
          return false;
        }

        const rect =
          element.getBoundingClientRect();

        const style =
          window.getComputedStyle(
            element
          );

        return (
          rect.width > 0 &&
          rect.height > 0 &&
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          style.opacity !== '0'
        );
      };

      const isDisabled = element =>
        Boolean(
          element.disabled ||
            element.getAttribute(
              'aria-disabled'
            ) === 'true'
        );

      const isClickable = element => {
        if (!element) {
          return false;
        }

        if (
          element instanceof
            HTMLButtonElement
        ) {
          return true;
        }

        if (
          element instanceof
            HTMLAnchorElement
        ) {
          return true;
        }

        if (
          element instanceof
            HTMLInputElement
        ) {
          return [
            'submit',
            'button'
          ].includes(
            normalize(element.type)
          );
        }

        if (
          normalize(
            element.getAttribute(
              'role'
            )
          ) === 'button'
        ) {
          return true;
        }

        if (
          element.hasAttribute(
            'onclick'
          )
        ) {
          return true;
        }

        if (
          element.hasAttribute(
            'tabindex'
          )
        ) {
          return true;
        }

        const className =
          normalize(
            typeof element.className ===
              'string'
              ? element.className
              : ''
          );

        return (
          className.includes('button') ||
          className.includes('btn')
        );
      };

      document
        .querySelectorAll(
          '[data-qa-submit]'
        )
        .forEach(element =>
          element.removeAttribute(
            'data-qa-submit'
          )
        );

      /*
       * First inspect explicit input values because input elements
       * do not expose their button label through textContent.
       */
      const inputs = [
        ...document.querySelectorAll(
          'input'
        )
      ];

      for (const input of inputs) {
        if (
          !isVisible(input) ||
          isDisabled(input)
        ) {
          continue;
        }

        if (
          normalize(input.value) ===
          'submit'
        ) {
          input.setAttribute(
            'data-qa-submit',
            'true'
          );

          return true;
        }
      }

      /*
       * Prefer small elements so a large container whose text includes
       * "Submit" does not win over the actual text element.
       */
      const elements = [
        ...document.querySelectorAll(
          'button, a, [role="button"], span, div, p'
        )
      ]
        .filter(isVisible)
        .filter(
          element =>
            normalize(
              element.textContent
            ) === 'submit'
        )
        .sort((a, b) => {
          const aRect =
            a.getBoundingClientRect();

          const bRect =
            b.getBoundingClientRect();

          return (
            aRect.width *
              aRect.height -
            bRect.width *
              bRect.height
          );
        });

      for (const element of elements) {
        let clickable = element;

        while (
          clickable &&
          clickable !==
            document.body
        ) {
          if (
            isClickable(clickable) &&
            isVisible(clickable) &&
            !isDisabled(clickable)
          ) {
            clickable.setAttribute(
              'data-qa-submit',
              'true'
            );

            return true;
          }

          clickable =
            clickable.parentElement;
        }
      }

      return false;
    });

  if (found) {
    const tagged =
      this.page.locator(
        '[data-qa-submit="true"]'
      );

    if (
      await tagged
        .isVisible()
        .catch(() => false)
    ) {
      return tagged;
    }
  }

  return null;
}

async submit() {
  let button =
    await this.getSubmitButton();

  if (!button) {
    /*
     * The dynamic page may still be completing its DOM update after
     * the final field was populated. Retry briefly instead of failing
     * immediately.
     */
    try {
      button = await poll({
        timeout: 5_000,
        interval: 100,

        timeoutMessage:
          'Submit button was not found.',

        condition: async () =>
          (await this.getSubmitButton()) ||
          false
      });
    } catch {
      throw new Error(
        'Submit button was not found after filling the current record.'
      );
    }
  }

  await button
    .scrollIntoViewIfNeeded()
    .catch(() => {});

  await button.waitFor({
    state: 'visible',
    timeout:
      this.config.timeouts.default
  });

  /*
   * Playwright click is preferred because it preserves realistic user
   * interaction and waits for actionability.
   */
  try {
    await button.click({
      timeout:
        this.config.timeouts.default
    });

    return;
  } catch {
    /*
     * The challenge can rebuild the element between locating and clicking.
     * Re-resolve it once instead of using a stale locator.
     */
  }

  button =
    await this.getSubmitButton();

  if (!button) {
    throw new Error(
      'Submit control disappeared before it could be clicked.'
    );
  }

  try {
    await button.click({
      timeout: 5_000,
      force: true
    });

    return;
  } catch {
    /*
     * Final fallback for a custom clickable container.
     */
  }

  const clicked =
    await button.evaluate(element => {
      if (
        typeof element.click ===
        'function'
      ) {
        element.click();
        return true;
      }

      element.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
          view: window
        })
      );

      return true;
    });

  if (!clicked) {
    throw new Error(
      'Unable to activate the Submit control.'
    );
  }
}

  async areFieldsEmpty() {
    try {
      /*
       * The previous attributes disappear when the site recreates
       * the form. Build the mapping again before checking values.
       */
      await this.tagDynamicFields();

      for (
        const definition
        of FIELD_DEFINITIONS
      ) {
        const input =
          this.getTaggedField(
            definition.key
          );

        const value =
          await input.evaluate(
            element =>
              element.value
          );

        if (
          String(value).trim() !== ''
        ) {
          return false;
        }
      }

      return true;
    } catch {
      return false;
    }
  }

  async isCompleted() {
    const patterns = [
      /100\s*%/i,
      /100\s*%\s*accuracy/i,
      /congratulations/i,
      /challenge\s*completed/i,
      /certificate\s*of\s*completion/i
    ];

    for (
      const pattern
      of patterns
    ) {
      const element =
        await firstVisible(
          this.page.getByText(
            pattern
          )
        );

      if (element) {
        return true;
      }
    }

    return false;
  }

  async waitForNextIteration() {
    /*
     * Do not use old locators after Submit.
     * The application intentionally destroys/recreates the dynamic fields.
     */
    return poll({
      timeout:
        this.config.timeouts.nextForm,

      interval: 100,

      timeoutMessage:
        'Dynamic form did not reset after submission.',

      condition: async () => {
        if (
          await this.isCompleted()
        ) {
          return 'complete';
        }

        try {
          await this.tagDynamicFields();

          const allEmpty =
            await Promise.all(
              FIELD_DEFINITIONS.map(
                async definition => {
                  const input =
                    this.getTaggedField(
                      definition.key
                    );

                  if (
                    !(await input
                      .isVisible()
                      .catch(
                        () => false
                      ))
                  ) {
                    return false;
                  }

                  const value =
                    await input.evaluate(
                      element =>
                        element.value
                    );

                  return (
                    String(
                      value ?? ''
                    ).trim() === ''
                  );
                }
              )
            );

          return allEmpty.every(
            Boolean
          )
            ? 'ready'
            : false;
        } catch {
          return false;
        }
      }
    });
  }

  async waitForCompletion() {
    try {
      await poll({
        timeout:
          this.config.timeouts.completion,

        interval: 100,

        timeoutMessage:
          'Challenge completion was not detected.',

        condition: () =>
          this.isCompleted()
      });

      return true;
    } catch {
      return false;
    }
  }
}
// src/utils/locator.utils.js

export async function firstVisible(
  locator
) {
  let count = 0;

  try {
    count = await locator.count();
  } catch {
    return null;
  }

  for (
    let index = 0;
    index < count;
    index++
  ) {
    try {
      const candidate =
        locator.nth(index);

      if (
        await candidate.isVisible()
      ) {
        return candidate;
      }
    } catch {
      // DOM is intentionally dynamic.
    }
  }

  return null;
}
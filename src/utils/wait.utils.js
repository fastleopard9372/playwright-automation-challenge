// src/utils/wait.utils.js

export async function poll({
  condition,
  timeout,
  interval = 100,
  timeoutMessage =
    'Condition was not satisfied before timeout.'
}) {
  const deadline =
    Date.now() + timeout;

  let lastError = null;

  while (Date.now() < deadline) {
    try {
      const result =
        await condition();

      if (result) {
        return result;
      }
    } catch (error) {
      lastError = error;
    }

    await new Promise(resolve =>
      setTimeout(resolve, interval)
    );
  }

  if (lastError) {
    throw new Error(
      `${timeoutMessage} Last error: ${lastError.message}`
    );
  }

  throw new Error(timeoutMessage);
}
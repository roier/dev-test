export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Ensures an async operation takes at least `ms` milliseconds so loading
 * animations play smoothly instead of flickering on fast local responses.
 */
export async function minDelay(promise, ms) {
  const [result] = await Promise.allSettled([promise, sleep(ms)]);
  if (result.status === 'rejected') {
    throw result.reason;
  }
  return result.value;
}

async function runStartupTask(label, task, logger = console.error) {
  try {
    return { ok: true, value: await task() };
  } catch (error) {
    logger(`ShotDeck startup task failed: ${label}`, error);
    return { ok: false, error };
  }
}

module.exports = { runStartupTask };

'use strict';

// Gioi han so request chay song song, tranh bi Discord rate-limit dot ngot
function createLimiter(concurrency) {
  const max = Math.max(1, concurrency || 1);
  let active = 0;
  const queue = [];

  function pump() {
    while (active < max && queue.length > 0) {
      const job = queue.shift();
      active += 1;
      Promise.resolve()
        .then(job.fn)
        .then(job.resolve, job.reject)
        .finally(() => {
          active -= 1;
          pump();
        });
    }
  }

  return function limit(fn) {
    return new Promise((resolve, reject) => {
      queue.push({ fn, resolve, reject });
      pump();
    });
  };
}

function isRateLimit(err) {
  if (!err) return false;
  const status = err.status || err.httpStatus || (err.rawError && err.rawError.status);
  return status === 429;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = { createLimiter, isRateLimit, sleep };

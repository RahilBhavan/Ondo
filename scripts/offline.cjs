// Isolate browser regression tests from provider uptime.
const original = globalThis.fetch;
globalThis.fetch = async function (input, init) {
  const url = new URL(input.url || input);
  if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
    throw Error('Offline test fixture for ' + url.hostname);
  }
  return original(input, init);
};

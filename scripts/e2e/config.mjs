// config.mjs — ports and hosts shared by the local e2e scripts (the emulator's own port is also in firebase.json)
export const EMULATOR_HOST = "127.0.0.1";
export const EMULATOR_PORT = 9099;
export const E2E_PORT = 3100;
/** Loopback by address, matching the e2e server, which listens on nothing else. */
export const E2E_BASE_URL = `http://${EMULATOR_HOST}:${E2E_PORT}`;
/** Screenshots and other run output; git-ignored. */
export const E2E_OUT_DIR = ".e2e";
/** Reserved for testing (RFC 2606): the reset route deletes any profile with such an address. */
export const TEST_EMAIL_DOMAIN = "students.studynaksha.test";

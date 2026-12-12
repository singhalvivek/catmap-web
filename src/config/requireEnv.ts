// requireEnv — the one "this env var must be set" check, shared by the public and server-only env readers

export function required(name: string, value?: string): string {
  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

/**
 * For server-only secrets, read when used rather than at import. Reading them at import
 * would make every module that talks to Resend unloadable in tests and
 * in any route that never sends.
 */
export function requiredServerEnv(name: string): string {
  return required(name, process.env[name]);
}

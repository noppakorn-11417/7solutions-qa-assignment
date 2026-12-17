/**
 * `npm run auth`: log in with LINE now and save the session for the member tests (see src/setup/member-login.ts).
 * Uses LINE_EMAIL / LINE_PASSWORD from .env when set; otherwise waits for a manual login in the window.
 */
import { logInMember } from '../setup/member-login';

void logInMember().then((loggedIn) => {
  process.exitCode = loggedIn ? 0 : 1;
});

/* Compatibility stub (2026-12-15): Monaco 0.44 worker path, removed in
   the 0.58 upgrade. Stale cached clients (release 293) still fetch /
   importScripts this file; a no-op keeps them error-free (language
   features silently unavailable) until they refresh onto 0.58.
   Current code never requests this path (hashed worker chunks). */

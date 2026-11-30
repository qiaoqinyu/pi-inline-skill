# Changelog

## Unreleased

- A stale session (a replaced or reloaded `pi` whose command list throws) no
  longer breaks the prompt or the completion menu: a failed skill read leaves
  the prompt untouched and is retried by the next one.
- Rename the repository and the package to `pi-inline-skill`, matching the
  `pi-` prefix of the other Pi packages. GitHub redirects the old name.
- Add the test suite (42 tests) and `npm run typecheck`, with the host packages
  stubbed for tests and symlinked from the local Pi install for typechecking.

## 0.1.0

First release as a standalone Pi package, extracted from the personal
`~/.pi/agent/extensions/inline-skill.ts` file.

- Expands `/skill:name` anywhere in a prompt into the same skill block Pi's
  leading `/skill:name` form produces, so a skill can sit inside a sentence.
- Keeps the token in the prompt where it stood. The token is what the
  transcript shows about which skill a run used and where, so removing it left
  the user's own text looking truncated.
- Completes skill names with Tab: `/as` matches word starts, `/skill:as` uses
  fuzzy matching, and a bare `/op` lists both skills and paths so a path is
  never silently replaced.

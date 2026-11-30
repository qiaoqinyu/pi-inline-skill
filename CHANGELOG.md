# Changelog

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

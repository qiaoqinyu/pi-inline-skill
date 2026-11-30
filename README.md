# inline-skill

Invokes Pi skills anywhere in a prompt with `/skill:name`, not only at the
start of the message.

```
调用/skill:ask-matt 1
```

The token expands into the same `<skill name="…">` block that Pi's leading
`/skill:name args` form produces, so the model sees the skill body first and
your sentence after it. Several tokens in one prompt stack their blocks in
order.

## Completion

Press Tab after `/`, `/as` or `/skill:as` to search skill names, and keep
typing to narrow the menu.

- `/as` matches word starts, so `ask-matt` and `x-ask` both show up, and paths
  such as `/opt` keep their path completion.
- `/skill:as` uses fuzzy matching across every skill name.
- A bare `/op` lists matching skills and matching paths together, so a lone
  skill match is never inserted over a path you meant.

## What stays in the prompt

The tokens stay where they stand. They are what the transcript shows about
which skill a run used and at which point in the sentence: dropping them left
the user's own text looking truncated, `调用/skill:ask-matt 1` rendering as
`调用 1`. The model receives the token as one extra line ahead of your text,
which is harmless.

A token that opens the prompt (`/skill:ask-matt 调用 1`) still goes to Pi's
built-in form, which removes the token and shows the usual `[skill]` card.

Pi's transcript draws only the first stacked skill block as a card; the rest
appear as plain `<skill …>` text. Model input is unaffected.

## Install

```sh
pi install git:github.com/qiaoqinyu/inline-skill@main
```

A token only expands when its name matches a loaded skill; unknown names and
paths stay untouched.

## Disable

There is no state and nothing to uninstall.

- One run: `pi -ne -e <path>/index.ts`
- All extensions off: `pi -ne`
- Remove it: `pi remove git:github.com/qiaoqinyu/inline-skill@main`

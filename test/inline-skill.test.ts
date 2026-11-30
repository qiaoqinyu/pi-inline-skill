import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { createHarness, fixtureSkill } from "./harness.ts";

const fixtures = resolve(import.meta.dirname, "fixtures");

const skillBlock = (name: string) => {
	const title = name[0]?.toUpperCase() + name.slice(1);
	return new RegExp(
		`^<skill name="${name}" location="[^"]*/${name}/SKILL\\.md">\\nReferences are relative to [^\\n]*/${name}\\.\\n\\n# ${title}\\n\\n${title} body\\.\\n</skill>`,
	);
};

/** The block that follows the skill blocks: the prompt exactly as it was typed. */
const sentPrompt = (text: string) => new RegExp(`</skill>\\n\\n${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);

// ---------------------------------------------------------------------------
// Sending a prompt with an inline skill token
// ---------------------------------------------------------------------------

test("an inline skill expands to a block and the prompt keeps the token", async () => {
	const harness = createHarness();
	const result = await harness.input("please /skill:alpha review this");

	assert.equal(result.action, "transform");
	assert.match(result.text ?? "", skillBlock("alpha"));
	assert.match(result.text ?? "", sentPrompt("please /skill:alpha review this"));
});

test("the blocks come first, separated from the prompt by one blank line", async () => {
	const harness = createHarness();
	const result = await harness.input("use /skill:alpha");

	assert.match(result.text ?? "", /^<skill name="alpha"[^]*<\/skill>\n\nuse \/skill:alpha$/);
	assert.doesNotMatch(result.text ?? "", /<\/skill>\n\n\n/);
});

test("two inline skills produce two blocks in the order they appear", async () => {
	const harness = createHarness();
	const result = await harness.input("use /skill:beta then /skill:alpha");

	const names = [...(result.text ?? "").matchAll(/<skill name="([^"]+)"/g)].map((match) => match[1]);
	assert.deepEqual(names, ["beta", "alpha"]);
	assert.match(result.text ?? "", sentPrompt("use /skill:beta then /skill:alpha"));
});

test("repeating the same skill expands it once", async () => {
	const harness = createHarness();
	const result = await harness.input("x /skill:alpha y /skill:alpha");

	assert.equal((result.text ?? "").match(/<skill name="alpha"/g)?.length, 1);
	assert.match(result.text ?? "", sentPrompt("x /skill:alpha y /skill:alpha"));
});

test("an unknown skill token expands nothing", async () => {
	const harness = createHarness();
	const result = await harness.input("use /skill:ghost here");

	assert.equal(result.action, "continue");
	assert.equal(result.text, undefined);
});

test("a known skill expands while an unknown token beside it is left in the prompt", async () => {
	const harness = createHarness();
	const result = await harness.input("use /skill:ghost and /skill:alpha");

	assert.match(result.text ?? "", skillBlock("alpha"));
	assert.match(result.text ?? "", sentPrompt("use /skill:ghost and /skill:alpha"));
});

test("a token next to CJK text is expanded", async () => {
	const harness = createHarness();
	const result = await harness.input("调用/skill:alpha 写代码");

	assert.match(result.text ?? "", skillBlock("alpha"));
	assert.match(result.text ?? "", sentPrompt("调用/skill:alpha 写代码"));
});

test("a prompt whose only token is not at position zero is expanded here", async () => {
	const harness = createHarness();
	const result = await harness.input("   /skill:alpha");

	assert.equal(result.action, "transform");
	assert.match(result.text ?? "", sentPrompt("   /skill:alpha"));
});

test("leading whitespace before the token is expanded here, not by pi", async () => {
	const harness = createHarness();
	const result = await harness.input("  /skill:alpha why");

	assert.equal(result.action, "transform");
	assert.match(result.text ?? "", skillBlock("alpha"));
	assert.match(result.text ?? "", sentPrompt("  /skill:alpha why"));
});

test("a leading skill token at position zero is left to pi's built-in expansion", async () => {
	const harness = createHarness();
	const result = await harness.input("/skill:alpha why");

	assert.equal(result.action, "continue");
});

test("paths that merely contain a skill token are left alone", async () => {
	const harness = createHarness();
	for (const text of ["see foo/skill:alpha", "open /opt/skill:alpha now", "./skill:alpha"]) {
		const result = await harness.input(text);
		assert.equal(result.action, "continue", text);
	}
});

test("messages sent by an extension are not rewritten", async () => {
	const harness = createHarness();
	const result = await harness.input("use /skill:alpha", "extension");

	assert.equal(result.action, "continue");
});

test("an unreadable skill file notifies and the other skill still expands", async () => {
	const harness = createHarness({
		skills: [
			fixtureSkill("alpha"),
			fixtureSkill("broken", { filePath: resolve(fixtures, "skills", "missing", "SKILL.md") }),
		],
	});
	const result = await harness.input("use /skill:alpha and /skill:broken");

	assert.match(result.text ?? "", skillBlock("alpha"));
	assert.match(result.text ?? "", sentPrompt("use /skill:alpha and /skill:broken"));
	assert.equal(harness.notifications.length, 1);
	assert.equal(harness.notifications[0]?.type, "error");
	assert.match(harness.notifications[0]?.message ?? "", /inline-skill: cannot read .*missing\/SKILL\.md/);
});

test("a prompt with no skill token passes through untouched", async () => {
	const harness = createHarness();
	const result = await harness.input("plain words");

	assert.equal(result.action, "continue");
});

// ---------------------------------------------------------------------------
// The prompt is sent exactly as typed
// ---------------------------------------------------------------------------

test("spacing around the token is preserved", async () => {
	const harness = createHarness();
	const result = await harness.input("please   /skill:alpha   review");

	assert.match(result.text ?? "", sentPrompt("please   /skill:alpha   review"));
});

test("a token followed by punctuation keeps the punctuation", async () => {
	const harness = createHarness();
	const result = await harness.input("read /skill:alpha, then stop");

	assert.match(result.text ?? "", sentPrompt("read /skill:alpha, then stop"));
});

test("column alignment in a multi-line prompt is preserved", async () => {
	const harness = createHarness();
	const text = "col1    col2\nkey     /skill:alpha";
	const result = await harness.input(text);

	assert.match(result.text ?? "", sentPrompt(text));
});

test("indentation on a continuation line is preserved", async () => {
	const harness = createHarness();
	const text = "rules:\n    - /skill:alpha\n    - keep indent";
	const result = await harness.input(text);

	assert.match(result.text ?? "", sentPrompt(text));
});

test("indentation on the first line is preserved", async () => {
	const harness = createHarness();
	const result = await harness.input("    indented /skill:alpha");

	assert.match(result.text ?? "", sentPrompt("    indented /skill:alpha"));
});

test("a CRLF prompt is sent back with its CRLF line breaks", async () => {
	const harness = createHarness();
	const text = "rules:\r\n  - /skill:alpha\r\n  - keep";
	const result = await harness.input(text);

	assert.match(result.text ?? "", sentPrompt(text));
	// Only the block uses bare LF; the prompt keeps both CRLF line breaks.
	assert.equal((result.text ?? "").match(/\r\n/g)?.length, 2);
	assert.doesNotMatch(result.text ?? "", /rules:[^\r]\n/);
});

test("a long prompt with many tokens expands each skill once and keeps every token", async () => {
	const harness = createHarness();
	const text = Array.from({ length: 200 }, (_, index) => `line ${index} /skill:${index % 2 === 0 ? "alpha" : "beta"}`).join("\n");
	const result = await harness.input(text);

	assert.equal((result.text ?? "").match(/<skill name="alpha"/g)?.length, 1);
	assert.equal((result.text ?? "").match(/<skill name="beta"/g)?.length, 1);
	assert.equal((result.text ?? "").match(/\/skill:/g)?.length, 200);
	assert.match(result.text ?? "", sentPrompt(text));
});

// ---------------------------------------------------------------------------
// Autocomplete: which token the menu completes
// ---------------------------------------------------------------------------

const commandMenu = [
	{ value: "/model", label: "model", description: "builtin" },
	{ value: "/ml", label: "ml", description: "builtin" },
];

const values = (suggestions: { items: { value: string }[] } | null) =>
	(suggestions?.items ?? []).map((item) => item.value);

test("a slash token at the very start of the prompt keeps the built-in command menu", async () => {
	const harness = createHarness({ baseSuggestions: commandMenu });
	await harness.startSession();

	const suggestions = await harness.suggest(["/m"], 0, 2);

	assert.equal(harness.baseRequests.length, 1, "the built-in provider should be asked");
	assert.deepEqual(values(suggestions), ["/model", "/ml"]);
});

test("leading whitespace on the first line still keeps the built-in command menu", async () => {
	const harness = createHarness({ baseSuggestions: commandMenu });
	await harness.startSession();

	const suggestions = await harness.suggest(["  /m"], 0, 4);

	assert.equal(harness.baseRequests.length, 1);
	assert.deepEqual(values(suggestions), ["/model", "/ml"]);
});

test("empty lines before the token still keep the built-in command menu", async () => {
	const harness = createHarness({ baseSuggestions: commandMenu });
	await harness.startSession();

	await harness.suggest(["", "  /m"], 1, 4);

	assert.equal(harness.baseRequests.length, 1);
});

test("a slash token on a later line searches skills instead of the command menu", async () => {
	const harness = createHarness({ baseSuggestions: commandMenu });
	await harness.startSession();

	const suggestions = await harness.suggest(["first line", "/al"], 1, 3);

	assert.deepEqual(values(suggestions), ["/skill:alpha"]);
});

test("a slash token mid-line searches skills", async () => {
	const harness = createHarness({ baseSuggestions: commandMenu });
	await harness.startSession();

	const suggestions = await harness.suggest(["why /al"], 0, 7);

	assert.deepEqual(values(suggestions), ["/skill:alpha"]);
});

// ---------------------------------------------------------------------------
// Autocomplete: which punctuation may sit before the token
// ---------------------------------------------------------------------------

test("a token after ASCII punctuation is completed", async () => {
	const harness = createHarness({ baseSuggestions: commandMenu });
	await harness.startSession();

	for (const line of ["see (/al", 'see "/al', "see [/al"]) {
		const suggestions = await harness.suggest([line], 0, line.length);
		assert.deepEqual(values(suggestions), ["/skill:alpha"], line);
	}
});

test("a token after CJK text is completed", async () => {
	const harness = createHarness({ baseSuggestions: commandMenu });
	await harness.startSession();

	const suggestions = await harness.suggest(["调用/al"], 0, 5);

	assert.deepEqual(values(suggestions), ["/skill:alpha"]);
});

test("an inline token after ASCII punctuation is expanded", async () => {
	const harness = createHarness();
	for (const text of ["(/skill:alpha)", '"/skill:alpha"', "[/skill:alpha]", "—/skill:alpha"]) {
		const result = await harness.input(text);
		assert.equal(result.action, "transform", text);
		assert.equal((result.text ?? "").match(/<skill name="alpha"/g)?.length, 1, text);
	}
});

// ---------------------------------------------------------------------------
// Skill list lifecycle
// ---------------------------------------------------------------------------

test("the skill list is read once per session, not per keystroke or prompt", async () => {
	const harness = createHarness({ baseSuggestions: commandMenu });
	await harness.startSession();
	await harness.input("use /skill:alpha");
	await harness.input("use /skill:alpha again");
	await harness.suggest(["why /al"], 0, 7);
	await harness.suggest(["why /skill:b"], 0, 13);

	assert.equal(harness.getCommandsCalls, 1);
});

test("a new session re-reads the skill list", async () => {
	const harness = createHarness();
	await harness.startSession("startup");
	await harness.startSession("reload");

	assert.equal(harness.getCommandsCalls, 2);
});

test("a stale session cannot break the prompt or the menu", async () => {
	// The first call already throws: a session behind pi was replaced before any
	// session_start populated the cache.
	const harness = createHarness({
		getCommandsThrows: true,
		baseSuggestions: commandMenu,
	});

	assert.equal(
		(await harness.input("use /skill:alpha")).action,
		"continue",
	);
	await harness.startSession();
	assert.equal(await harness.suggest(["why /al"], 0, 7), null);
});

test("completion keeps working after the session behind pi was replaced", async () => {
	const harness = createHarness({ baseSuggestions: commandMenu });
	await harness.startSession();
	harness.invalidatePi();

	const suggestions = await harness.suggest(["why /al"], 0, 7);

	assert.deepEqual(values(suggestions), ["/skill:alpha"]);
});

test("prompts keep expanding after the session behind pi was replaced", async () => {
	const harness = createHarness();
	await harness.startSession();
	harness.invalidatePi();

	const result = await harness.input("why /skill:alpha");

	assert.match(result.text ?? "", skillBlock("alpha"));
});

// ---------------------------------------------------------------------------
// Autocomplete: which items are offered, and what applying one does
// ---------------------------------------------------------------------------

test("explicit /skill: search matches by subsequence", async () => {
	const harness = createHarness({ baseSuggestions: commandMenu });
	await harness.startSession();

	const suggestions = await harness.suggest(["why /skill:bt"], 0, 13);

	assert.deepEqual(values(suggestions), ["/skill:beta"]);
});

test("explicit /skill: search with no match falls back to the built-in menu", async () => {
	const harness = createHarness({ baseSuggestions: commandMenu });
	await harness.startSession();

	await harness.suggest(["why /skill:zzz"], 0, 15);

	assert.equal(harness.baseRequests.length, 1);
});

test("bare slash completion offers skills first, then paths", async () => {
	const harness = createHarness({ baseSuggestions: [{ value: "/opt", label: "/opt" }] });
	await harness.startSession();

	const suggestions = await harness.suggest(["见 /"], 0, 3);

	assert.deepEqual(values(suggestions), ["/skill:alpha", "/skill:beta", "/opt"]);
});

test("a token with a second slash stays a path", async () => {
	const harness = createHarness({ baseSuggestions: [{ value: "/etc/hosts", label: "/etc/hosts" }] });
	await harness.startSession();

	const suggestions = await harness.suggest(["cat /etc/ho"], 0, 11);

	assert.deepEqual(values(suggestions), ["/etc/hosts"]);
	assert.equal(harness.baseRequests.length, 1);
});

test("@-file completion is left to the built-in provider", async () => {
	const harness = createHarness({ baseSuggestions: [{ value: "@src/foo.ts", label: "@src/foo.ts" }] });
	await harness.startSession();

	const tokens = ["see @src/fo", "see @src/"];

	const seen = await Promise.all(tokens.map((line) => harness.suggest([line], 0, line.length)));

	assert.equal(harness.baseRequests.length, 2);
	assert.deepEqual(seen.map(values), [["@src/foo.ts"], ["@src/foo.ts"]]);
});

test("applying a skill completion replaces the token and leaves one trailing space", async () => {
	const harness = createHarness();
	await harness.startSession();

	const applied = harness.apply(["see /al more"], 0, 7, { value: "/skill:alpha", label: "alpha" }, "/al");

	assert.deepEqual(applied, { lines: ["see /skill:alpha more"], cursorLine: 0, cursorCol: 17 });
});

test("applying a skill completion at the end of a line appends nothing extra", async () => {
	const harness = createHarness();
	await harness.startSession();

	const applied = harness.apply(["first", "why /al"], 1, 7, { value: "/skill:alpha", label: "alpha" }, "/al");

	assert.deepEqual(applied, { lines: ["first", "why /skill:alpha "], cursorLine: 1, cursorCol: 17 });
});

test("applying a path completion is left to the built-in provider", async () => {
	const harness = createHarness();
	await harness.startSession();

	const applied = harness.apply(["see /op more"], 0, 7, { value: "/opt", label: "/opt" }, "/op");

	assert.deepEqual(applied, { lines: ["see /opt more"], cursorLine: 0, cursorCol: 8 });
});

// ---------------------------------------------------------------------------
// Edge cases
// ---------------------------------------------------------------------------

test("with no skills installed, prompts and completion pass through", async () => {
	const harness = createHarness({ skills: [] });
	await harness.startSession();

	assert.equal((await harness.input("use /skill:alpha")).action, "continue");
	assert.equal(await harness.suggest(["why /al"], 0, 7), null);
});
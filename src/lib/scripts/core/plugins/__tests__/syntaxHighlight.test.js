// RED PHASE (#83) — the implementation lands tomorrow.
// Contract: buildCodeBlockDecorations(doc) returns a ProseMirror DecorationSet
// with inline token spans for every `code_block` that carries a known language.

import { describe, it, expect } from "vitest";
import { Schema } from "@milkdown/prose/model";
import { buildCodeBlockDecorations } from "../syntaxHighlightPlugin.js";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { group: "block", content: "inline*" },
    text: { group: "inline" },
    code_block: {
      group: "block",
      content: "text*",
      marks: "",
      code: true,
      defining: true,
      attrs: { language: { default: "" } },
    },
  },
});

function docWithCode(code, language = "javascript") {
  return schema.node("doc", null, [
    schema.node("code_block", { language }, code ? [schema.text(code)] : []),
  ]);
}

describe("buildCodeBlockDecorations (#83)", () => {
  it("returns inline decorations for a javascript code block", () => {
    const set = buildCodeBlockDecorations(docWithCode("const answer = 42;"));

    expect(set).toBeTruthy();
    expect(typeof set.find).toBe("function");

    const decorations = set.find();
    expect(decorations.length).toBeGreaterThan(0);
    for (const decoration of decorations) {
      expect(decoration.from).toBeLessThan(decoration.to);
    }
  });

  it("emits no decorations when the language is unknown", () => {
    const set = buildCodeBlockDecorations(docWithCode("const answer = 42;", "not-a-language"));
    expect(set.find()).toHaveLength(0);
  });

  it("emits no decorations for an empty code block", () => {
    const set = buildCodeBlockDecorations(docWithCode("", "javascript"));
    expect(set.find()).toHaveLength(0);
  });

  it("emits nothing for a document without code blocks", () => {
    const doc = schema.node("doc", null, [schema.node("paragraph", null, [schema.text("plain")])]);
    expect(buildCodeBlockDecorations(doc).find()).toHaveLength(0);
  });
});

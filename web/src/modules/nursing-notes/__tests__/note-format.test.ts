import { describe, expect, it } from "vitest";
import {
  buildNoteFromForm,
  buildNoteText,
  emptyNoteForm,
  noteFormFromText,
  parseNoteText,
  type ParsedNote,
} from "../domain/note-format";

const BLOCK = "[SINAIS_VITAIS]\nPA: 120/80\nFC: 72 bpm\n[/SINAIS_VITAIS]";

const parsed = (patch: Partial<ParsedNote> = {}): ParsedNote => ({
  category: null,
  consciousness: null,
  generalCondition: null,
  text: "",
  legacyVitalsBlock: null,
  ...patch,
});

describe("parseNoteText", () => {
  it("reads the three tags and the free text", () => {
    const note =
      "[CATEGORIA]clinical_incident[/CATEGORIA]\n[CONSCIENCIA]drowsy[/CONSCIENCIA]\n[ESTADO_GERAL]compromised[/ESTADO_GERAL]\nQueda leve.";
    expect(parseNoteText(note)).toEqual({
      category: "clinical_incident",
      consciousness: "drowsy",
      generalCondition: "compromised",
      text: "Queda leve.",
      legacyVitalsBlock: null,
    });
  });

  it("a missing tag is null, never a default such as lucid", () => {
    const result = parseNoteText("Apenas texto livre");
    expect(result.category).toBeNull();
    expect(result.consciousness).toBeNull();
    expect(result.generalCondition).toBeNull();
    expect(result.text).toBe("Apenas texto livre");
  });

  it("an unknown tag value reads as null and stays visible in the text", () => {
    const result = parseNoteText("[CONSCIENCIA]confused[/CONSCIENCIA]\nTexto");
    expect(result.consciousness).toBeNull();
    expect(result.text).toContain("[CONSCIENCIA]confused[/CONSCIENCIA]");
  });

  it("extracts the legacy block byte for byte and keeps it out of the text", () => {
    const result = parseNoteText(`[CATEGORIA]routine[/CATEGORIA]\n${BLOCK}\nTexto livre`);
    expect(result.legacyVitalsBlock).toBe(BLOCK);
    expect(result.text).toBe("Texto livre");
  });
});

describe("buildNoteText (new note)", () => {
  it("writes tags in the fixed order, then the text, omitting null tags", () => {
    expect(
      buildNoteText(parsed({ category: "routine", generalCondition: "good", consciousness: "lucid", text: "Ok" })),
    ).toBe("[CATEGORIA]routine[/CATEGORIA]\n[CONSCIENCIA]lucid[/CONSCIENCIA]\n[ESTADO_GERAL]good[/ESTADO_GERAL]\nOk");
    expect(buildNoteText(parsed({ category: "routine", text: "Ok" }))).toBe("[CATEGORIA]routine[/CATEGORIA]\nOk");
    expect(buildNoteText(parsed({ text: "Só texto" }))).toBe("Só texto");
  });

  it("only the category tag is a valid non-empty note", () => {
    expect(buildNoteText(parsed({ category: "routine" }))).toBe("[CATEGORIA]routine[/CATEGORIA]\n");
  });
});

describe("round trip with the original text", () => {
  const notes: [string, string][] = [
    ["free text without tags", "Paciente calmo e colaborativo."],
    ["multi-line free text", "Linha 1\n\nLinha 3  \n"],
    ["standard order", "[CATEGORIA]routine[/CATEGORIA]\n[CONSCIENCIA]lucid[/CONSCIENCIA]\nTexto"],
    ["tags out of the default order", "[CONSCIENCIA]agitated[/CONSCIENCIA]\n[ESTADO_GERAL]regular[/ESTADO_GERAL]\n[CATEGORIA]other[/CATEGORIA]\nTexto"],
    ["legacy block at the start", `${BLOCK}\n[CATEGORIA]routine[/CATEGORIA]\nTexto`],
    ["legacy block in the middle", `[CATEGORIA]routine[/CATEGORIA]\n${BLOCK}\n[CONSCIENCIA]lucid[/CONSCIENCIA]\nTexto`],
    ["legacy block at the end", `[CATEGORIA]routine[/CATEGORIA]\nTexto\n${BLOCK}`],
    ["legacy block with CRLF", "[SINAIS_VITAIS]\r\nPA: 120/80\r\n[/SINAIS_VITAIS]\r\nTexto"],
    ["only the legacy block", BLOCK],
    ["two legacy blocks", `${BLOCK}\nTexto\n${BLOCK}`],
    ["unknown tag value", "[CONSCIENCIA]confused[/CONSCIENCIA]\nTexto"],
    ["tags glued to the text", "[CATEGORIA]routine[/CATEGORIA]Texto colado"],
  ];

  it.each(notes)("buildNoteText(parseNoteText(x), x) is identical: %s", (_label, note) => {
    expect(buildNoteText(parseNoteText(note), note)).toBe(note);
  });

  it.each(notes)("opening and saving the form without changes keeps the text: %s", (_label, note) => {
    expect(buildNoteFromForm(noteFormFromText(note), note)).toBe(note);
  });

  it("a note made only of the legacy block never becomes an empty note", () => {
    const form = noteFormFromText(BLOCK);
    expect(form.text).toBe("");
    expect(buildNoteFromForm(form, BLOCK)).toBe(BLOCK);
    expect(buildNoteFromForm({ ...form, text: "" }, BLOCK)).not.toBe("");
  });

  it("changing only the consciousness changes only that tag", () => {
    const note = `[CATEGORIA]routine[/CATEGORIA]\n[CONSCIENCIA]lucid[/CONSCIENCIA]\n${BLOCK}\nTexto`;
    const changed = buildNoteText({ ...parseNoteText(note), consciousness: "drowsy" }, note);
    expect(changed).toBe(note.replace("lucid", "drowsy"));
  });

  it("removing a tag removes its line only", () => {
    const note = "[CATEGORIA]routine[/CATEGORIA]\n[CONSCIENCIA]lucid[/CONSCIENCIA]\nTexto";
    expect(buildNoteText({ ...parseNoteText(note), consciousness: null }, note)).toBe(
      "[CATEGORIA]routine[/CATEGORIA]\nTexto",
    );
  });

  it("adds only the new tag, after the previous ones, leaving the rest untouched", () => {
    const note = `[CATEGORIA]routine[/CATEGORIA]\n${BLOCK}\nTexto`;
    expect(buildNoteText({ ...parseNoteText(note), generalCondition: "good" }, note)).toBe(
      `[CATEGORIA]routine[/CATEGORIA]\n[ESTADO_GERAL]good[/ESTADO_GERAL]\n${BLOCK}\nTexto`,
    );
    expect(buildNoteText({ ...parseNoteText("Texto"), consciousness: "lucid" }, "Texto")).toBe(
      "[CONSCIENCIA]lucid[/CONSCIENCIA]\nTexto",
    );
  });

  it("changing the text keeps the tags and the legacy block exactly where they are", () => {
    const crlf = "[SINAIS_VITAIS]\r\nPA: 120/80\r\n[/SINAIS_VITAIS]";
    const note = `[CATEGORIA]routine[/CATEGORIA]\n${crlf}\nTexto livre`;
    expect(buildNoteText({ ...parseNoteText(note), text: "Texto novo" }, note)).toBe(
      `[CATEGORIA]routine[/CATEGORIA]\n${crlf}\nTexto novo`,
    );
  });

  it("editing text before the legacy block keeps the text after it in place", () => {
    const note = `Antes\n${BLOCK}\nDepois`;
    const shown = parseNoteText(note).text;
    expect(shown).toBe("Antes\n\nDepois");
    expect(buildNoteText({ ...parseNoteText(note), text: shown.replace("Antes", "Antes corrigido") }, note)).toBe(
      `Antes corrigido\n${BLOCK}\nDepois`,
    );
  });

  it("editing text after the legacy block keeps the text before it in place", () => {
    const note = `Antes\n${BLOCK}\nDepois`;
    const shown = parseNoteText(note).text;
    expect(buildNoteText({ ...parseNoteText(note), text: shown.replace("Depois", "Depois corrigido") }, note)).toBe(
      `Antes\n${BLOCK}\nDepois corrigido`,
    );
  });

  it("appending at the end keeps the block between both texts", () => {
    const note = `[CATEGORIA]routine[/CATEGORIA]\nAntes\n${BLOCK}\nDepois`;
    const shown = parseNoteText(note).text;
    expect(buildNoteText({ ...parseNoteText(note), text: `${shown} e mais` }, note)).toBe(
      `[CATEGORIA]routine[/CATEGORIA]\nAntes\n${BLOCK}\nDepois e mais`,
    );
  });

  it("an edit spanning both sides never moves or drops the legacy block", () => {
    const note = `Antes\n${BLOCK}\nDepois`;
    const out = buildNoteText({ ...parseNoteText(note), text: "Tudo novo" }, note);
    expect(out).toContain(BLOCK);
    expect(out.replace(BLOCK, "").replace(/\s+/g, " ").trim()).toBe("Tudo novo");
  });

  it("adds free text to a note that had none", () => {
    expect(buildNoteText({ ...parseNoteText(BLOCK), text: "Novo" }, BLOCK)).toBe(`${BLOCK}\nNovo`);
  });

  it("an unknown tag value is kept when another field changes", () => {
    const note = "[CONSCIENCIA]confused[/CONSCIENCIA]\nTexto";
    expect(buildNoteText({ ...parseNoteText(note), generalCondition: "good" }, note)).toContain(
      "[CONSCIENCIA]confused[/CONSCIENCIA]",
    );
  });
});

describe("form state", () => {
  it("a new form starts with category routine written and no assessment selected", () => {
    const form = emptyNoteForm();
    expect(form).toMatchObject({ category: "routine", consciousness: null, generalCondition: null, hadCategoryTag: true });
    expect(buildNoteFromForm({ ...form, text: "Ok" })).toBe("[CATEGORIA]routine[/CATEGORIA]\nOk");
  });

  it("an old free text note shows routine but only writes the category if the selector changes", () => {
    const form = noteFormFromText("Texto antigo");
    expect(form.category).toBe("routine");
    expect(form.hadCategoryTag).toBe(false);
    expect(form.consciousness).toBeNull();
    expect(buildNoteFromForm({ ...form, text: "Texto novo" }, "Texto antigo")).toBe("Texto novo");
    expect(buildNoteFromForm({ ...form, category: "other", hadCategoryTag: true }, "Texto antigo")).toBe(
      "[CATEGORIA]other[/CATEGORIA]\nTexto antigo",
    );
  });
});

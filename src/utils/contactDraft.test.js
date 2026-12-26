import { beforeEach, describe, expect, it } from "vitest";
import { clearDraft, readDraft, saveDraft } from "./contactDraft.js";

const values = {
  name: "Ana Prueba",
  email: "ana@example.com",
  phone: "8112345678",
  message: "Hola",
  method: "phone",
  service: "shiatsu",
  duration: "90",
  consent: true,
};

/**
 * A storage that refuses every call, as a browser with storage blocked does.
 * @returns {Storage} The storage.
 */
function blockedStorage() {
  const refuse = () => {
    throw new Error("blocked");
  };
  return /** @type {Storage} */ (
    /** @type {unknown} */ ({
      getItem: refuse,
      setItem: refuse,
      removeItem: refuse,
    })
  );
}

describe("contact draft", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("gives back what was saved, without the consent box", () => {
    saveDraft(values);
    expect(readDraft()).toEqual({
      name: "Ana Prueba",
      email: "ana@example.com",
      phone: "8112345678",
      message: "Hola",
      method: "phone",
      service: "shiatsu",
      duration: "90",
    });
    expect(sessionStorage.getItem("contact-draft")).not.toContain("consent");
  });

  it("keeps nothing when the visitor typed nothing", () => {
    saveDraft(values);
    saveDraft({ ...values, name: "", email: "", phone: "", message: "" });
    expect(sessionStorage.getItem("contact-draft")).toBeNull();
    expect(readDraft()).toEqual({});
  });

  it("is empty after it is cleared", () => {
    saveDraft(values);
    clearDraft();
    expect(readDraft()).toEqual({});
  });

  it("ignores saved text that is not a draft", () => {
    for (const saved of ["not json", "null", "[1]", '"text"', "7"]) {
      sessionStorage.setItem("contact-draft", saved);
      expect(readDraft()).toEqual({});
    }
    sessionStorage.setItem(
      "contact-draft",
      JSON.stringify({ name: 7, message: "Hola", consent: true, other: "x" }),
    );
    expect(readDraft()).toEqual({ message: "Hola" });
  });

  it("cuts a text that is far too long", () => {
    sessionStorage.setItem(
      "contact-draft",
      JSON.stringify({ message: "a".repeat(9000) }),
    );
    expect(readDraft().message).toHaveLength(5000);
  });

  it("does nothing, without failing, when storage is blocked or missing", () => {
    const blocked = blockedStorage();
    expect(() => saveDraft(values, blocked)).not.toThrow();
    expect(() => clearDraft(blocked)).not.toThrow();
    expect(readDraft(blocked)).toEqual({});
    expect(() => saveDraft(values, null)).not.toThrow();
    expect(readDraft(null)).toEqual({});
  });
});

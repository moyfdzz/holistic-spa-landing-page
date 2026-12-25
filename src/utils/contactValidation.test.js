import { describe, expect, it } from "vitest";
import {
  MESSAGE_MAX_LENGTH,
  NAME_MAX_LENGTH,
  isValidEmail,
  normalizePhone,
  parsePhone,
  suggestEmail,
  validateContactForm,
} from "./contactValidation.js";

/** @type {import("./contactValidation.js").ContactValues} */
const valid = {
  name: "Ana García",
  email: "ana@example.com",
  phone: "81 8017 1904",
  message: "Hola",
  method: "email",
  consent: true,
};

// Invisible marks that come along when a number is pasted from a contact card or a chat.
const LRE = "\u202a";
const PDF = "\u202c";
const LRM = "\u200e";
const ZWSP = "\u200b";

describe("parsePhone", () => {
  it.each([
    ["81 8017 1904", "8180171904"],
    ["(81) 8017-1904", "8180171904"],
    ["81.8017.1904", "8180171904"],
    ["81\u20118017\u20111904", "8180171904"],
    ["81 8017\u20131904", "8180171904"],
    ["81\u22128017\u22121904", "8180171904"],
    ["81/8017/1904", "8180171904"],
    ["+52 81 8017 1904", "8180171904"],
    ["528180171904", "8180171904"],
    ["+52 1 81 8017 1904", "8180171904"],
    ["5218180171904", "8180171904"],
    ["0052 81 8017 1904", "8180171904"],
    ["044 81 8017 1904", "8180171904"],
    ["045 81 8017 1904", "8180171904"],
    ["01 81 8017 1904", "8180171904"],
    [`${LRE}+52 81 8017 1904${PDF}`, "8180171904"],
    [`${LRM}81 8017 1904`, "8180171904"],
    [`81${ZWSP}8017${ZWSP}1904`, "8180171904"],
    ["81\u00a08017\u00a01904", "8180171904"],
    ["８１８０１７１９０４", "8180171904"],
    ["81 8017 1904 ext 2", "8180171904 ext. 2"],
    ["81 8017 1904 Ext. 23", "8180171904 ext. 23"],
    ["+1 (415) 555-0132", "+14155550132"],
    ["+34 612 345 678", "+34612345678"],
    ["+44 7700 900123", "+447700900123"],
    ["0034 612 345 678", "+34612345678"],
  ])("accepts %j as %s", (typed, number) => {
    expect(parsePhone(typed)).toEqual({ valid: true, number });
  });

  it.each([
    "",
    "12345",
    "81 80ab 1904",
    "0000000000",
    "1111111111",
    "+52 00 0000 0000",
    "+52 81 8017",
    "+52 1 81 8017 190",
    "521 81 8017 190",
    "1 81 8017 1904",
    "1 415 555 0132",
    "0180171904",
    "+0 612 345 678",
    "+1234567890123456",
    "81 8017 1904 5",
    "ext 2",
  ])("refuses %j", (typed) => {
    expect(parsePhone(typed)).toEqual({ valid: false, number: "" });
  });
});

describe("normalizePhone", () => {
  it("gives the number to send, or the text as typed when it is not a phone", () => {
    expect(normalizePhone(" 044 81 8017 1904 ")).toBe("8180171904");
    expect(normalizePhone(" 12345 ")).toBe("12345");
    expect(normalizePhone("")).toBe("");
  });
});

describe("isValidEmail", () => {
  it("accepts and rejects", () => {
    expect(isValidEmail("a@b.co")).toBe(true);
    expect(isValidEmail("ana.maria@mail.example.com.mx")).toBe(true);
    expect(isValidEmail("a@b")).toBe(false);
    expect(isValidEmail("a b@c.com")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });

  it("rejects two dots in a row and a dot at the edge of the domain", () => {
    expect(isValidEmail("ana@gmail..com")).toBe(false);
    expect(isValidEmail("ana..maria@gmail.com")).toBe(false);
    expect(isValidEmail("ana@.gmail.com")).toBe(false);
    expect(isValidEmail("ana@gmail.com.")).toBe(false);
  });
});

describe("suggestEmail", () => {
  it.each([
    ["ana@gmail.con", "ana@gmail.com"],
    ["ana@gmail.cmo", "ana@gmail.com"],
    ["ana@gmial.com", "ana@gmail.com"],
    ["Ana.Garcia@GMIAL.CON", "Ana.Garcia@gmail.com"],
    ["ana@hotmial.com", "ana@hotmail.com"],
    ["ana@gmial.com.mx", "ana@gmail.com.mx"],
  ])("suggests a fix for %s", (typed, suggestion) => {
    expect(suggestEmail(typed)).toBe(suggestion);
  });

  it.each(["ana@gmail.com", "ana@example.co", "ana@gmail", "nope", ""])(
    "suggests nothing for %j",
    (typed) => {
      expect(suggestEmail(typed)).toBe("");
    },
  );
});

describe.each(["es", "en"])("validateContactForm (%s)", (lang) => {
  const check = (/** @type {Partial<typeof valid>} */ changes) =>
    validateContactForm(
      { ...valid, ...changes },
      /** @type {"es" | "en"} */ (lang),
    );

  it("accepts a complete form", () => {
    expect(check({})).toEqual({ valid: true, errors: {} });
  });

  it("requires a name and limits its length", () => {
    expect(check({ name: "  " }).errors.name).toBeTruthy();
    expect(
      check({ name: "x".repeat(NAME_MAX_LENGTH + 1) }).errors.name,
    ).toBeTruthy();
  });

  it("requires a well formed email when the method is email", () => {
    expect(check({ email: "" }).errors.email).toBeTruthy();
    expect(check({ email: "nope" }).errors.email).toBeTruthy();
    expect(check({ email: "ana@gmail..com" }).errors.email).toBeTruthy();
  });

  it("never blocks an email that only has a suggestion", () => {
    expect(check({ email: "ana@gmail.con" }).valid).toBe(true);
  });

  it("does not require the email for WhatsApp or calls, but checks it when filled in", () => {
    expect(
      check({ method: "whatsapp", email: "" }).errors.email,
    ).toBeUndefined();
    expect(check({ method: "phone", email: "nope" }).errors.email).toBeTruthy();
  });

  it("requires a real phone for WhatsApp and calls", () => {
    for (const method of /** @type {const} */ (["whatsapp", "phone"])) {
      expect(check({ method, phone: "" }).errors.phone).toBeTruthy();
      expect(check({ method, phone: "12345" }).errors.phone).toBeTruthy();
      expect(
        check({ method, phone: "81 80ab 1904" }).errors.phone,
      ).toBeTruthy();
      expect(check({ method, phone: "0000000000" }).errors.phone).toBeTruthy();
      expect(check({ method, phone: "+52 81 8017 1904" }).valid).toBe(true);
      expect(check({ method, phone: "+34 612 345 678" }).valid).toBe(true);
      expect(check({ method, phone: "044 81 8017 1904" }).valid).toBe(true);
    }
  });

  it("does not require the phone for email, but checks it when filled in", () => {
    expect(check({ phone: "" }).errors.phone).toBeUndefined();
    expect(check({ phone: "123" }).errors.phone).toBeTruthy();
    expect(check({ phone: "+44 7700 900123" }).valid).toBe(true);
  });

  it("limits the message length", () => {
    expect(
      check({ message: "x".repeat(MESSAGE_MAX_LENGTH + 1) }).errors.message,
    ).toBeTruthy();
    expect(
      check({ message: "x".repeat(MESSAGE_MAX_LENGTH) }).errors.message,
    ).toBeUndefined();
  });

  it("requires the privacy consent", () => {
    expect(check({ consent: false }).errors.consent).toBeTruthy();
  });
});

describe("error messages", () => {
  it("are written in the requested language", () => {
    const es = validateContactForm({ ...valid, name: "" }, "es").errors.name;
    const en = validateContactForm({ ...valid, name: "" }, "en").errors.name;
    expect(es).not.toBe(en);
    expect(en).toMatch(/name/i);
  });
});

import { describe, expect, test } from "bun:test";
import { conversionRate, normalizePhone, parseIncluded, passwordStrength, slugify, validateIban, validateImageUpload, validateNewPassword, validateOib, validatePhone, validateSlug } from "../src/lib/settings";
import { effectiveOfferStatus, groupClientOffers, offerActionsFor } from "../src/lib/offers";

describe("Settings rules", () => {
  test("phone must be a Croatian number and is stored as +385", () => {
    expect(validatePhone("+385 99 835 8317")).toBeNull();
    expect(validatePhone("099 835 8317")).toBeNull();
    expect(validatePhone("")).toBeNull();
    expect(validatePhone("+49 151 1234567")).not.toBeNull();
    expect(validatePhone("12345")).not.toBeNull();
    expect(normalizePhone("099/835-8317")).toBe("+385998358317");
    expect(normalizePhone("00385 1 234 5678")).toBe("+38512345678");
  });
  test("new password needs at least 8 characters and a matching confirmation", () => {
    expect(validateNewPassword("kratka1", "kratka1").next).toBeDefined();
    expect(validateNewPassword("dovoljno8", "drugacije").confirm).toBeDefined();
    expect(validateNewPassword("dovoljno8", "dovoljno8")).toEqual({});
    expect(validateNewPassword("ista-lozinka", "ista-lozinka", "ista-lozinka").next).toBeDefined();
  });
  test("password strength grows with length and variety", () => {
    expect(passwordStrength("abc").score).toBe(0);
    expect(passwordStrength("abcdefgh").score).toBe(1);
    expect(passwordStrength("Abcdefgh1!xyz").score).toBe(4);
  });
  test("OIB is 11 digits with a valid check digit", () => {
    expect(validateOib("")).toBeNull();
    expect(validateOib("69435151530")).toBeNull();
    expect(validateOib("69435151531")).not.toBeNull();
    expect(validateOib("1234567890")).not.toBeNull();
  });
  test("IBAN passes the control check; Croatian IBAN has 21 characters", () => {
    expect(validateIban("HR12 1001 0051 8630 0016 0")).toBeNull();
    expect(validateIban("HR1210010051863000161")).not.toBeNull();
    expect(validateIban("HR12100100518630001")).not.toBeNull();
    expect(validateIban("")).toBeNull();
  });
  test("avatar and stamp: JPG or PNG up to 5 MB", () => {
    expect(validateImageUpload({ type: "image/png", size: 1000 })).toBeNull();
    expect(validateImageUpload({ type: "image/webp", size: 1000 })).not.toBeNull();
    expect(validateImageUpload({ type: "image/jpeg", size: 5 * 1024 * 1024 + 1 })).not.toBeNull();
  });
  test("conversion rate is converted enquiries over all enquiries", () => {
    expect(conversionRate(0, 0)).toBe(0);
    expect(conversionRate(8, 2)).toBe(25);
  });
});

describe("Public portfolio rules", () => {
  test("slug is built from the title with Croatian letters transliterated", () => {
    expect(slugify("Kompletna renovacija stana – Trešnjevka 68 m²")).toBe("kompletna-renovacija-stana-tresnjevka-68-m");
    expect(slugify("  Čađava Šuma  ")).toBe("cadava-suma");
    expect(validateSlug(slugify("Kupaonica Špansko"))).toBeNull();
    expect(validateSlug("Ne Valja")).not.toBeNull();
    expect(validateSlug("ab")).not.toBeNull();
  });
  test("included items are one per line", () => {
    expect(parseIncluded("Kupaonica\n\n  Kuhinja  \n")).toEqual(["Kupaonica", "Kuhinja"]);
  });
});

describe("Offer expiry", () => {
  const today = "2026-12-21";
  test("a sent offer past its valid-until date shows as expired", () => {
    expect(effectiveOfferStatus({ status: "poslano", valid_until: "2026-12-20" }, today)).toBe("isteklo");
    expect(effectiveOfferStatus({ status: "poslano", valid_until: "2026-12-21" }, today)).toBe("poslano");
    expect(effectiveOfferStatus({ status: "poslano", valid_until: null }, today)).toBe("poslano");
  });
  test("accepted, rejected and draft offers keep their status after the date", () => {
    for (const status of ["prihvaceno", "odbijeno", "draft", "otkazano"]) expect(effectiveOfferStatus({ status, valid_until: "2020-01-01" }, today)).toBe(status);
  });
  test("an expired offer cannot be re-sent and no longer waits for the client", () => {
    expect(offerActionsFor({ status: "poslano", valid_until: "2026-12-01" }, today)).toEqual(["pdf", "copy", "cancel"]);
    expect(offerActionsFor({ status: "poslano", valid_until: "2027-01-01" }, today)).toContain("resend");
    const shown = [{ status: "poslano", valid_until: "2026-12-01" }].map(o => ({ ...o, status: effectiveOfferStatus(o, today) }));
    expect(groupClientOffers(shown).pending).toHaveLength(0);
    expect(groupClientOffers(shown).other).toHaveLength(1);
  });
});

import { isExpired } from "../src/lib/documents";
describe("Document expiry", () => {
  test("a document cannot be signed after its valid-until day", () => {
    const today = new Date(2026, 11, 21);
    expect(isExpired({ valid_until: "2026-12-20" }, today)).toBe(true);
    expect(isExpired({ valid_until: "2026-12-21" }, today)).toBe(false);
    expect(isExpired({ valid_until: null }, today)).toBe(false);
  });
});

import { durationWeeks, monthYear, placeLine } from "../src/lib/portfolio";
describe("Public portfolio labels", () => {
  test("month, place and duration", () => {
    expect(monthYear("2026-12-18")).toBe("prosinac 2026");
    expect(monthYear(null)).toBe("");
    expect(placeLine({ place: "Trešnjevka", area_sqm: 68 })).toBe("Trešnjevka · 68 m²");
    expect(placeLine({ place: null, area_sqm: null })).toBe("");
    expect(durationWeeks("2026-11-01", "2026-12-13")).toBe(6);
    expect(durationWeeks(null, "2026-12-13")).toBeNull();
  });
});

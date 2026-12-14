import { describe, expect, test } from "bun:test";
import { attachmentPath, countUnread, dateLabel, filterConversations, formatListTime, formatMessageTime, groupMessagesByDate, isReadByOtherSide, startsSeries, validateAttachment, validateMessage } from "../src/lib/chat";

const now = new Date(2026, 9, 21, 15, 0); // srijeda 21. 10. 2026.
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m, d, h, min).toISOString();

describe("Chat rules", () => {
  test("attachments: images and PDF only, max 10 MB", () => {
    expect(validateAttachment({ type: "image/jpeg", size: 10 * 1024 * 1024 })).toBeNull();
    expect(validateAttachment({ type: "application/pdf", size: 1000 })).toBeNull();
    expect(validateAttachment({ type: "image/png", size: 10 * 1024 * 1024 + 1 })).not.toBeNull();
    expect(validateAttachment({ type: "application/zip", size: 1000 })).not.toBeNull();
    expect(validateAttachment({ type: "video/mp4", size: 1000 })).not.toBeNull();
  });
  test("a message needs text or an attachment", () => {
    expect(validateMessage("   ", false)).not.toBeNull();
    expect(validateMessage("", true)).toBeNull();
    expect(validateMessage("Dobar dan", false)).toBeNull();
    expect(validateMessage("a".repeat(4001), false)).not.toBeNull();
  });
  test("message time: danas / jučer / datum", () => {
    expect(formatMessageTime(at(2026, 9, 21, 14, 30), now)).toBe("danas 14:30");
    expect(formatMessageTime(at(2026, 9, 20, 9, 5), now)).toBe("jučer 09:05");
    expect(formatMessageTime(at(2026, 9, 15, 14, 30), now)).toBe("15. 10. 14:30");
  });
  test("list time: sat / Jučer / dan / datum", () => {
    expect(formatListTime(at(2026, 9, 21, 10, 41), now)).toBe("10:41");
    expect(formatListTime(at(2026, 9, 20, 23, 59), now)).toBe("Jučer");
    expect(formatListTime(at(2026, 9, 19), now)).toBe("Pon");
    expect(formatListTime(at(2026, 9, 1), now)).toBe("1. 10.");
  });
  test("date separators: Danas, Jučer, weekday, then full date", () => {
    expect(dateLabel(at(2026, 9, 21, 0, 1), now)).toBe("Danas");
    expect(dateLabel(at(2026, 9, 20), now)).toBe("Jučer");
    expect(dateLabel(at(2026, 9, 16), now)).toBe("Petak");
    expect(dateLabel(at(2026, 9, 14), now)).toBe("14. listopada");
    expect(dateLabel(at(2025, 11, 3), now)).toBe("3. prosinca 2025.");
  });
  test("messages are grouped per calendar day in order", () => {
    const groups = groupMessagesByDate([{ created_at: at(2026, 9, 20, 8) }, { created_at: at(2026, 9, 20, 22) }, { created_at: at(2026, 9, 21, 9) }], now);
    expect(groups.map(g => [g.label, g.messages.length])).toEqual([["Jučer", 2], ["Danas", 1]]);
  });
  test("a new series starts on sender change or after 5 minutes", () => {
    const a = { sender_id: "a", created_at: at(2026, 9, 21, 10, 0) };
    expect(startsSeries(undefined, a)).toBe(true);
    expect(startsSeries(a, { sender_id: "a", created_at: at(2026, 9, 21, 10, 4) })).toBe(false);
    expect(startsSeries(a, { sender_id: "a", created_at: at(2026, 9, 21, 10, 6) })).toBe(true);
    expect(startsSeries(a, { sender_id: "b", created_at: at(2026, 9, 21, 10, 1) })).toBe(true);
  });
  test("attachment path stays inside the conversation folder", () => {
    expect(attachmentPath("conv-1", "Tlocrt kupaonice.PDF", "abc")).toBe("conv-1/abc.pdf");
    expect(attachmentPath("conv-1", "../../etc/passwd", "abc")).toBe("conv-1/abc");
  });
  test("read receipt: only the other side's later read counts", () => {
    const sent = at(2026, 9, 21, 10);
    const staffMsg = { sender_role: "staff", created_at: sent };
    const clientMsg = { sender_role: "client", created_at: sent };
    const later = at(2026, 9, 21, 11); const earlier = at(2026, 9, 21, 9);
    expect(isReadByOtherSide(staffMsg, [{ user_id: "client", last_read_at: later }], "client")).toBe(true);
    expect(isReadByOtherSide(staffMsg, [{ user_id: "client", last_read_at: earlier }], "client")).toBe(false);
    expect(isReadByOtherSide(staffMsg, [{ user_id: "other-staff", last_read_at: later }], "client")).toBe(false);
    expect(isReadByOtherSide(clientMsg, [{ user_id: "staff-1", last_read_at: later }], "client")).toBe(true);
    expect(isReadByOtherSide(clientMsg, [{ user_id: "client", last_read_at: later }], "client")).toBe(false);
  });
  test("unread counts only the other side's messages after my last read", () => {
    const msgs = [
      { sender_role: "client", created_at: at(2026, 9, 21, 9), deleted_at: null },
      { sender_role: "client", created_at: at(2026, 9, 21, 11), deleted_at: null },
      { sender_role: "staff", created_at: at(2026, 9, 21, 12), deleted_at: null },
    ];
    expect(countUnread(msgs, "staff", at(2026, 9, 21, 10))).toBe(1);
    expect(countUnread(msgs, "staff", null)).toBe(2);
    expect(countUnread(msgs, "client", at(2026, 9, 21, 10))).toBe(1);
  });
  test("search matches name, project and last message", () => {
    const list = [
      { otherPartyName: "Ivana Kovač", subtitle: "Stan Trešnjevka", last_message_preview: "Vidimo se sutra" },
      { otherPartyName: "Petar Horvat", subtitle: "Kuća Sesvete", last_message_preview: "Pločice su stigle" },
    ];
    expect(filterConversations(list, "kovač").length).toBe(1);
    expect(filterConversations(list, "sesvete")[0].otherPartyName).toBe("Petar Horvat");
    expect(filterConversations(list, "pločice").length).toBe(1);
    expect(filterConversations(list, " ").length).toBe(2);
  });
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { CRM_STATUSES, contactSchema, crmRows, filterSortCrmRows, statusCounts, validateField, type CrmContact, type CrmNote } from "./model.ts";

const contact = (id: string, over: Partial<CrmContact>): CrmContact => ({ id, name: id, phone: "", email: "", status: "New lead", createdAt: "2026-01-01", updatedAt: "2026-01-01", ...over });
const contacts = [
  contact("a", { name: "Maria Lopez", phone: "512-555-0101", email: "maria@example.org", status: "Won" }),
  contact("b", { name: "Ben Carter", phone: "512-555-0199", email: "", status: "Contacted" }),
  contact("c", { name: "Ana Diaz", status: "New lead" }),
];
const notes: CrmNote[] = [
  { id: "n2", contactId: "a", body: "Signed the contract", createdAt: "2026-02-02" },
  { id: "n1", contactId: "a", body: "Left a voicemail", createdAt: "2026-02-01" },
];

test("has the eight progress statuses", () => {
    assert.deepEqual(CRM_STATUSES, ["New lead", "Contacted", "Site visit scheduled", "Proposal sent", "Negotiating", "Won", "Lost", "On hold"]);
});
test("requires a name and accepts a blank or valid email only", () => {
    assert.deepEqual(validateField("name", "   "), { ok: false, error: "Enter a contact name" });
    assert.deepEqual(validateField("email", ""), { ok: true, value: "" });
    assert.equal(validateField("email", "not-an-email").ok, false);
    assert.deepEqual(validateField("email", " a@b.org "), { ok: true, value: "a@b.org" });
    assert.equal(contactSchema.safeParse({ name: "X", phone: "", email: "", status: "Maybe" }).success, false);
});
test("keeps each contact's notes oldest first", () => {
    const rows = crmRows(contacts, notes);
    assert.deepEqual(rows[0].notes.map(n => n.id), ["n1", "n2"]);
    assert.deepEqual(rows[1].notes, []);
});
test("searches any column and combines searches", () => {
    const rows = crmRows(contacts, notes);
    assert.deepEqual(filterSortCrmRows(rows, { phone: "0199" }, null, "asc").map(r => r.id), ["b"]);
    assert.deepEqual(filterSortCrmRows(rows, { notes: "VOICEMAIL" }, null, "asc").map(r => r.id), ["a"]);
    assert.deepEqual(filterSortCrmRows(rows, { name: "a", status: "new" }, null, "asc").map(r => r.id), ["c"]);
});
test("sorts by name and sorts status in pipeline order", () => {
    const rows = crmRows(contacts, notes);
    assert.deepEqual(filterSortCrmRows([...rows], {}, "name", "asc").map(r => r.id), ["c", "b", "a"]);
    assert.deepEqual(filterSortCrmRows([...rows], {}, "status", "asc").map(r => r.id), ["c", "b", "a"]);
    assert.deepEqual(filterSortCrmRows([...rows], {}, "status", "desc").map(r => r.id), ["a", "b", "c"]);
});
test("counts contacts per status", () => {
    assert.deepEqual(statusCounts(contacts).filter(s => s.count).map(s => [s.status, s.count]), [["New lead", 1], ["Contacted", 1], ["Won", 1]]);
});

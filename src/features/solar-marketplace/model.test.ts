import { test } from "node:test";
import assert from "node:assert/strict";
import { canContact, firstError, formatPrice, inquiryPayload, inquirySchema, listingPrice, listingSchema, searchTerm } from "./model.ts";

const listing = { seller_name: "Dana", title: "Ten 360W panels", description: "", category: "panels", condition: "used_working", free: false, price: "1,250", area: "South Austin", photos: [] };
const inquiry = { buyer_name: "Sam", buyer_email: "sam@example.com", buyer_phone: "", message: "Still available?", wants_install_help: false, install_notes: "" };

test("a listing needs a price unless it is marked free", () => {
  assert.equal(firstError(listingSchema.safeParse(listing)), null);
  assert.equal(listingPrice(listing), 1250);
  assert.match(firstError(listingSchema.safeParse({ ...listing, price: "" }))!, /price/i);
  assert.match(firstError(listingSchema.safeParse({ ...listing, price: "-5" }))!, /price/i);
  assert.equal(firstError(listingSchema.safeParse({ ...listing, free: true, price: "" })), null);
  assert.equal(listingPrice({ free: true, price: "40" }), 0);
  assert.equal(formatPrice(0), "Free");
  assert.equal(formatPrice(1250), "$1,250");
});

test("a listing takes at most six photos and a known category", () => {
  assert.ok(firstError(listingSchema.safeParse({ ...listing, photos: Array(7).fill("a/b.jpg") })));
  assert.equal(firstError(listingSchema.safeParse({ ...listing, photos: Array(6).fill("a/b.jpg") })), null);
  assert.ok(firstError(listingSchema.safeParse({ ...listing, category: "cars" })));
});

test("a private message needs a name, a reply email and a message", () => {
  assert.equal(firstError(inquirySchema.safeParse(inquiry)), null);
  assert.ok(firstError(inquirySchema.safeParse({ ...inquiry, buyer_name: " " })));
  assert.ok(firstError(inquirySchema.safeParse({ ...inquiry, buyer_email: "sam" })));
  assert.ok(firstError(inquirySchema.safeParse({ ...inquiry, message: "  " })));
});

test("installation notes are kept only when the buyer asks for install help", () => {
  assert.equal(inquiryPayload({ ...inquiry, install_notes: "Roof mount" }).install_notes, "");
  const asked = inquiryPayload({ ...inquiry, wants_install_help: true, install_notes: " Roof mount " });
  assert.equal(asked.wants_install_help, true);
  assert.equal(asked.install_notes, "Roof mount");
});

test("buyers cannot message about sold items or their own listing", () => {
  assert.equal(canContact({ seller_id: "s", status: "active" }, "b"), true);
  assert.equal(canContact({ seller_id: "s", status: "pending" }, "b"), true);
  assert.equal(canContact({ seller_id: "s", status: "sold" }, "b"), false);
  assert.equal(canContact({ seller_id: "s", status: "active" }, "s"), false);
});

test("search text cannot break out of the listing filter", () => {
  assert.equal(searchTerm(" 360W, panels) or (id.neq.1% "), "360W panels or id.neq.1");
});

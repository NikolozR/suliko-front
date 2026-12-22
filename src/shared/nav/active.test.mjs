import test from "node:test";
import assert from "node:assert/strict";
import { activeEntry } from "./active.ts";

test("Translate's addresses light up Translate's entries", () => {
  assert.deepEqual(activeEntry("/ka/text"), { half: "translate", href: "/text" });
  assert.deepEqual(activeEntry("/en/document"), { half: "translate", href: "/text" });
  assert.deepEqual(activeEntry("/ka/projects/7"), { half: "translate", href: "/projects" });
  assert.deepEqual(activeEntry("/ka/translations/9"), { half: "translate", href: "/history" });
});

test("Office's addresses light up its modules, whatever the address calls them", () => {
  assert.deepEqual(activeEntry("/ka/clients/2"), { half: "office", href: "clients" });
  assert.deepEqual(activeEntry("/ka/orders/12"), { half: "office", href: "translations" });
  assert.deepEqual(activeEntry("/app/ka/translations/12"), { half: "office", href: "translations" });
  assert.deepEqual(activeEntry("/ka/admin/workspaces/billing"), { half: "office", href: "admin" });
});

test("no entry for a bare language address or none at all", () => {
  assert.equal(activeEntry("/ka"), null);
  assert.equal(activeEntry(null), null);
});

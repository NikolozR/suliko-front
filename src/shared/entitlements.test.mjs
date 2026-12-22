import test from "node:test";
import assert from "node:assert/strict";
import {
  accountTier,
  featureOfPermission,
  hasNoModules,
  personalWorkspaceTier,
  tierModuleAccess,
  workspaceModuleAccess,
  FEATURE_MIN_TIER,
} from "./entitlements.ts";

const MODULES = Object.keys(FEATURE_MIN_TIER);
const shown = (tier, access) => MODULES.filter((module) => tierModuleAccess(module, tier) === access).sort();

test("the Suliko tier decides, and the Office plan fills in when there is none", () => {
  assert.equal(accountTier({ sulikoTier: "payg", officePlan: "bureau" }, "suliko"), "free");
  assert.equal(accountTier({ sulikoTier: null, officePlan: "bureau" }, "suliko"), "bureau");
  assert.equal(accountTier({}, "suliko"), "free");
});

test("switched over, the Office plan decides, and the Suliko tier fills in", () => {
  assert.equal(accountTier({ sulikoTier: "payg", officePlan: "bureau" }, "office"), "bureau");
  assert.equal(accountTier({ sulikoTier: "freelancer" }, "office"), "freelancer");
});

test("without an Office session, a tier's own modules are open and never locked", () => {
  assert.deepEqual(shown("bureau", "open"), [...MODULES].sort());
  assert.deepEqual(shown("bureau", "locked"), []);
  assert.deepEqual(shown("freelancer", "open"), ["calculator", "clients", "dashboard", "finances", "translations"]);
  assert.deepEqual(shown("freelancer", "locked"), ["reports", "translators"]);
});

test("without an Office session, lower tiers see the five locked modules", () => {
  for (const tier of ["free", "starter20", "starter50"]) {
    assert.deepEqual(shown(tier, "open"), []);
    assert.deepEqual(shown(tier, "locked"), ["clients", "finances", "reports", "translations", "translators"]);
  }
});

test("in a bureau, what Office grants is open, whatever the person's own tier", () => {
  assert.equal(workspaceModuleAccess("clients", { granted: true, officePlan: "bureau", tier: "free" }), "open");
});

test("a module the person's role lacks is hidden, not offered as an upgrade", () => {
  assert.equal(workspaceModuleAccess("reports", { granted: false, officePlan: "bureau", tier: "free" }), "hidden");
  assert.equal(workspaceModuleAccess("settings", { granted: false, officePlan: "freelancer", tier: "free" }), "hidden");
});

test("a module the workspace's plan lacks is locked only when the person's tier lacks it too", () => {
  assert.equal(workspaceModuleAccess("translators", { granted: false, officePlan: "freelancer", tier: "freelancer" }), "locked");
  assert.equal(workspaceModuleAccess("translators", { granted: false, officePlan: "freelancer", tier: "bureau" }), "open");
});

test("a personal workspace has modules only on the owner's own Freelancer or Bureau tier", () => {
  const locked = (reading, source) => hasNoModules(personalWorkspaceTier(reading, "freelancer", source));
  for (const sulikoTier of ["payg", "starter20", "starter50"]) assert.equal(locked({ sulikoTier }, "suliko"), true);
  for (const sulikoTier of ["freelancer", "bureau"]) assert.equal(locked({ sulikoTier }, "suliko"), false);
});

test("signed out of suliko.ge a personal workspace is locked; an outage there locks nobody out", () => {
  assert.equal(personalWorkspaceTier("signedOut", "freelancer", "suliko"), "free");
  assert.equal(personalWorkspaceTier("unavailable", "freelancer", "suliko"), "freelancer");
  assert.equal(personalWorkspaceTier({ sulikoTier: "payg" }, "freelancer", "office"), "freelancer");
});

test("the permissions that go with the modules are told from those that do not", () => {
  assert.equal(featureOfPermission("orders.write"), "translations");
  assert.equal(featureOfPermission("finance.read"), "finances");
  assert.equal(featureOfPermission("settings.manage"), undefined);
  assert.equal(featureOfPermission("tenant.billing"), undefined);
});

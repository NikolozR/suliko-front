import test from "node:test";
import assert from "node:assert/strict";
import { isLeftoverOfficeSignIn, sulikoUserId } from "./owner.ts";

const jwt = (claims) => `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;
const ana = jwt({ sub: "ana", unique_name: "ანა", exp: 1 });
const leftover = (cookies, site = "same-origin") => isLeftoverOfficeSignIn((name) => cookies[name], site);

test("the user id is read from either kind of token, and never throws", () => {
  assert.equal(sulikoUserId(ana), "ana");
  assert.equal(sulikoUserId(jwt({ UserId: "ana" })), "ana");
  for (const bad of [null, undefined, "", "abc", "a.b.c", jwt({})]) assert.equal(sulikoUserId(bad), null);
});

test("kept for the person who started it, also once the access token has run out", () => {
  assert.equal(leftover({ suliko_office_owner: "ana", token: ana }), false);
});

test("dropped for another person, wherever the request comes from", () => {
  for (const site of ["same-origin", "cross-site", null]) {
    assert.equal(leftover({ suliko_office_owner: "ana", token: jwt({ sub: "beka" }) }, site), true);
  }
});

test("dropped once nobody is signed in", () => {
  for (const site of ["same-origin", "same-site", "none"]) {
    assert.equal(leftover({ suliko_office_owner: "ana" }, site), true);
  }
});

test("kept when there is no telling", () => {
  // From another site the browser withholds the SameSite=Strict token cookie.
  assert.equal(leftover({ suliko_office_owner: "ana" }, "cross-site"), false);
  assert.equal(leftover({ suliko_office_owner: "ana" }, null), false);
  assert.equal(leftover({ suliko_session: "x" }), false);
  assert.equal(leftover({ suliko_office_owner: "ana", token: "unreadable" }), false);
});

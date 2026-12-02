import assert from "node:assert/strict";
import { test } from "node:test";
import { getPerson, insertPerson, savePerson, setMemory } from "../app/lib/store.mjs";
import {
  ATTRIBUTE_TAG_IDS,
  attributeTagById,
  normalizeTags,
} from "../app/lib/tags.mjs";

const person = {
  id: "pat-example",
  name: "Pat Example",
  category: "notable",
  event_date: "2026-01-02",
  tags: ["official"],
  events: [],
};

test("Paul USAID Amdt. is in the tag catalog", () => {
  assert.equal(ATTRIBUTE_TAG_IDS.includes("paul_usaid_amdt"), true);
  const def = attributeTagById("paul_usaid_amdt");
  assert.equal(def.nav, "Paul USAID Amdt.");
  assert.equal(def.path, "/tags/paul-usaid-amdt");
  assert.deepEqual(normalizeTags(["paul_usaid_amdt"]), ["paul_usaid_amdt"]);
});

test("a card can be saved with Paul USAID Amdt.", async () => {
  setMemory({ people: [] });
  await insertPerson({ ...person });
  const before = await getPerson("pat-example");
  assert.deepEqual(before.tags, ["official"]);

  await savePerson({ ...before, tags: ["official", "paul_usaid_amdt"] });
  const saved = await getPerson("pat-example");
  assert.deepEqual(saved.tags, ["official", "paul_usaid_amdt"]);
});

test("an unknown tag is still rejected", async () => {
  assert.deepEqual(normalizeTags(["paul_usaid_amdt", "nope"]), ["paul_usaid_amdt"]);
  assert.deepEqual(normalizeTags(["not_a_catalog_tag"]), []);

  setMemory({ people: [] });
  await insertPerson({ ...person, tags: ["official", "paul_usaid_amdt"] });
  const before = await getPerson("pat-example");
  await savePerson({ ...before, tags: ["official", "paul_usaid_amdt", "not_a_catalog_tag"] });
  const saved = await getPerson("pat-example");
  assert.deepEqual(saved.tags, ["official", "paul_usaid_amdt"]);
});

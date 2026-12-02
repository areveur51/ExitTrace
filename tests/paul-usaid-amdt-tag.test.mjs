import assert from "node:assert/strict";
import { test } from "node:test";
import { personMenuDate } from "../app/lib/menu-date.mjs";
import { handle } from "../app/server.mjs";
import { getPerson, insertPerson, savePerson, setMemory } from "../app/lib/store.mjs";
import {
  ATTRIBUTE_TAG_IDS,
  attributeTagById,
  normalizeTags,
} from "../app/lib/tags.mjs";

function requestPage(pathname) {
  return new Promise((resolve, reject) => {
    const req = { method: "GET", url: pathname, headers: { host: "127.0.0.1" } };
    const chunks = [];
    const res = {
      headersSent: false,
      statusCode: 0,
      writeHead(status) {
        this.statusCode = status;
      },
      end(body) {
        if (body) chunks.push(body);
        resolve({
          status: this.statusCode || 200,
          body: Buffer.concat(
            chunks.map((c) => (Buffer.isBuffer(c) ? c : Buffer.from(c || ""))),
          ).toString("utf8"),
        });
      },
    };
    handle(req, res).catch(reject);
  });
}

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

test("a card with a different event date files under 2025-03-14 on the Paul USAID Amdt. menu", async () => {
  const card = {
    id: "nay-example",
    name: "Nay Example",
    category: "notable",
    event_date: "2020-01-01",
    tags: ["paul_usaid_amdt"],
    events: [{ kind: "notable", event_date: "2020-01-01", sources: [] }],
  };
  assert.equal(card.event_date, "2020-01-01");
  assert.equal(personMenuDate(card, { tag: "paul_usaid_amdt" }), "2025-03-14");
  setMemory({ people: [card] });
  const page = await requestPage("/tags/paul-usaid-amdt");
  assert.equal(page.status, 200);
  assert.match(page.body, /<h2 class="tui-group-h">2025<\/h2>/);
  assert.match(page.body, /datetime="2025-03-14"/);
  assert.doesNotMatch(page.body, /datetime="2020-01-01"/);
  assert.doesNotMatch(page.body, /<h2 class="tui-group-h">2020<\/h2>/);
});

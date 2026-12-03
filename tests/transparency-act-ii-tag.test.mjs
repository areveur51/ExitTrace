import assert from "node:assert/strict";
import { test } from "node:test";
import { keymapFooter, tagMenuItem } from "../app/lib/html.mjs";
import { personMenuDate } from "../app/lib/menu-date.mjs";
import { projectPerson } from "../app/lib/promote.mjs";
import { handle } from "../app/server.mjs";
import { setMemory } from "../app/lib/store.mjs";
import {
  ATTRIBUTE_TAG_IDS,
  attributeTagById,
  attributeTagByPath,
  normalizeTags,
  personTags,
} from "../app/lib/tags.mjs";
import { rollById, VOTE_FACT_KINDS } from "../app/lib/vote-rolls.mjs";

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
          body: Buffer.concat(chunks.map((c) => (Buffer.isBuffer(c) ? c : Buffer.from(c || "")))).toString("utf8"),
        });
      },
    };
    handle(req, res).catch(reject);
  });
}

const nay = {
  id: "tom-mcclintock",
  name: "Tom McClintock",
  category: "notable",
  event_date: "2024-04-20",
  role: "U.S. Representative (R), California",
  tags: ["ukraine_aid_flags", "epstein_transparency_act_ii"],
  events: [
    {
      kind: "notable",
      event_date: "2024-04-20",
      comments:
        "On April 20, 2024, the House passed H.R. 8035, the Ukraine Security Supplemental Appropriations Act, 2024.",
      sources: [{ url: "https://clerk.house.gov/Votes/2024151", publisher: "clerk.house.gov", date: "2024-04-20" }],
    },
    {
      kind: "epstein_transparency_act_ii",
      event_date: "2026-12-01",
      position: "U.S. Representative (R), California",
      organization: "U.S. House of Representatives",
      comments:
        "On December 1, 2026, voted nay on H.R. 185, the Epstein Files Transparency Act II (House Roll Call 333). The House passed the bill 419-4, with 10 not voting.",
      sources: [
        {
          url: "https://clerk.house.gov/Votes/2026333",
          publisher: "clerk.house.gov",
          title: "Roll Call 333",
          date: "2026-12-01",
        },
        {
          url: "https://www.congress.gov/bill/119th-congress/house-bill/185/all-actions",
          publisher: "congress.gov",
          title: "H.R. 185 all actions",
          date: "2026-12-01",
        },
      ],
    },
  ],
};

const other = {
  id: "sam-sample",
  name: "Sam Sample",
  category: "firings",
  event_date: "2017-11-21",
  tags: ["official"],
  events: [{ kind: "firings", event_date: "2017-11-21", sources: [] }],
};

test("Transparency Act II is a Tags-menu fact sitting under Transparency Act", () => {
  assert.ok(ATTRIBUTE_TAG_IDS.includes("epstein_transparency_act_ii"));
  assert.ok(VOTE_FACT_KINDS.has("epstein_transparency_act_ii"));
  assert.deepEqual(
    normalizeTags(["official", "epstein_transparency_act_ii", "nope"]),
    ["official", "epstein_transparency_act_ii"],
  );
  assert.deepEqual(
    personTags({ id: "tom-mcclintock", tags: ["epstein_transparency_act_ii"] }),
    ["epstein_transparency_act_ii"],
  );
  const def = attributeTagById("epstein_transparency_act_ii");
  assert.equal(def.nav, "Transparency Act II");
  assert.equal(def.path, "/tags/transparency-act-ii");
  assert.equal(def.menu, undefined);
  assert.equal(def.keymapKey, undefined);
  assert.match(def.lede, /H\.R\. 185/);
  assert.match(def.lede, /419-4/);
  assert.doesNotMatch(def.lede, /identity filter|not a charge/i);
  assert.equal(attributeTagByPath("/tags/transparency-act-ii")?.id, "epstein_transparency_act_ii");
  const item = tagMenuItem(def);
  assert.equal(item.label, "Transp. Act II");
  assert.equal(item.title, "Transparency Act II");
  const html = keymapFooter("/tags/transparency-act-ii");
  assert.match(
    html,
    /href="\/tags\/transparency-act">Transparency Act<\/a><a class="keychip keymap-tag" href="\/tags\/transparency-act-ii" aria-current="page" title="Transparency Act II">Transp. Act II</,
  );
  assert.equal(rollById("H-119-2-333").tally, "419-4, 10 not voting");
  assert.equal(rollById("H-119-2-333").measure, "H.R. 185");
});

test("the nay event does not replace a stored category or its date", () => {
  const projected = projectPerson(nay);
  assert.equal(projected.category, "notable");
  assert.equal(projected.event_date, "2024-04-20");
  assert.ok(projected.tags.includes("epstein_transparency_act_ii"));
  assert.equal(personMenuDate(nay, { tag: "epstein_transparency_act_ii" }), "2026-12-01");
  assert.equal(personMenuDate(other, { tag: "epstein_transparency_act_ii" }), "");
});

test("/tags/transparency-act-ii lists only people who store the tag", async () => {
  setMemory({ people: [nay, other] });
  const page = await requestPage("/tags/transparency-act-ii");
  assert.equal(page.status, 200);
  assert.match(page.body, /H\.R\. 185/);
  assert.match(page.body, /419-4/);
  assert.match(page.body, /href="\/people\/tom-mcclintock"/);
  assert.doesNotMatch(page.body, /href="\/people\/sam-sample"/);
  assert.doesNotMatch(page.body, /identity filter|not a charge/i);
  const detail = await requestPage("/people/tom-mcclintock");
  assert.equal(detail.status, 200);
  assert.match(detail.body, /data-kind="epstein_transparency_act_ii"/);
  assert.match(detail.body, /<h3 class="event-h">H\.R\. 185<\/h3>/);
  assert.match(detail.body, /Position · U\.S\. Representative \(R\), California/);
  assert.match(
    detail.body,
    /class="person-tags"[\s\S]*?<a class="keychip" href="\/tags\/transparency-act-ii">Transparency Act II<\/a>/,
  );
  assert.match(detail.body, /datetime="2024-04-20"/);
  assert.match(detail.body, /datetime="2026-12-01"/);
  assert.match(detail.body, /voted nay on H\.R\. 185/);
});

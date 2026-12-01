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

const stepdown = {
  id: "ada-example",
  name: "Ada Example",
  category: "government_stepdowns",
  event_date: "2017-01-20",
  role: "44th President of the United States",
  tags: ["official", "wikileaks"],
  events: [
    {
      kind: "government_stepdowns",
      event_date: "2017-01-20",
      sources: [{ url: "https://apnews.com/example-stepdown", publisher: "Associated Press", date: "2017-01-20" }],
    },
    {
      kind: "wikileaks",
      event_date: "2018-06-16",
      position: "ABC correspondent",
      comments:
        "A stored graphic names Ada Example as ABC on Q drop 1515, which lists reporters WikiLeaks named as having colluded with the DNC or Hillary campaign during the 2016 election cycle.",
      sources: [
        {
          url: "https://wikileaks.org/dnc-emails/",
          publisher: "WikiLeaks",
          title: "DNC email database",
          snippet: "",
          date: "2016-07-22",
        },
        {
          url: "https://x.com/AndreaWaddell25/status/2126914650922959124",
          publisher: "Supporting post",
          title: "",
          snippet: "",
          date: "2026-11-29",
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

const fresh = {
  id: "new-reporter",
  name: "New Reporter",
  category: "notable",
  event_date: "2018-06-16",
  tags: ["wikileaks"],
  events: [
    {
      kind: "notable",
      event_date: "2018-06-16",
      position: "CNN correspondent",
      comments:
        "A stored graphic names New Reporter as CNN on Q drop 1515, which lists reporters WikiLeaks named as having colluded with the DNC or Hillary campaign during the 2016 election cycle.",
      sources: [
        {
          url: "https://wikileaks.org/dnc-emails/",
          publisher: "WikiLeaks",
          title: "DNC email database",
          date: "2016-07-22",
        },
      ],
    },
  ],
};

test("the tag is a Tags-menu fact, with the full name on the card", () => {
  assert.ok(ATTRIBUTE_TAG_IDS.includes("wikileaks"));
  assert.deepEqual(
    normalizeTags(["official", "wikileaks", "nope"]),
    ["official", "wikileaks"],
  );
  assert.deepEqual(normalizeTags("WikiLeaks"), ["wikileaks"]);
  assert.deepEqual(
    personTags({ id: "ada-example", tags: ["official", "wikileaks"] }),
    ["official", "wikileaks"],
  );
  const def = attributeTagById("wikileaks");
  assert.equal(def.nav, "WikiLeaks");
  assert.equal(def.path, "/tags/wikileaks");
  assert.equal(def.menu, undefined);
  assert.equal(def.keymapKey, undefined);
  assert.equal(
    def.lede,
    "People named on Q drop 1515 as reporters WikiLeaks listed as having colluded with the DNC or Hillary campaign during the 2016 election cycle.",
  );
  assert.equal(attributeTagByPath("/tags/wikileaks")?.id, "wikileaks");
  const item = tagMenuItem(def);
  assert.equal(item.label, "WikiLeaks");
  assert.equal(item.title, undefined);
  const html = keymapFooter("/tags/wikileaks");
  assert.match(
    html,
    /class="keychip keymap-tag" href="\/tags\/wikileaks" aria-current="page">WikiLeaks</,
  );
  assert.doesNotMatch(html, /keymap-comm" href="\/tags\/wikileaks"/);
});

test("the fact event does not replace a stored category or its date", () => {
  const projected = projectPerson(stepdown);
  assert.equal(projected.category, "government_stepdowns");
  assert.equal(projected.event_date, "2017-01-20");
  assert.ok(projected.tags.includes("wikileaks"));
  assert.ok(projected.tags.includes("official"));
  assert.equal(personMenuDate(stepdown, { tag: "wikileaks" }), "2018-06-16");
  assert.equal(personMenuDate(other, { tag: "wikileaks" }), "");
  assert.equal(personMenuDate(fresh, { tag: "wikileaks" }), "2018-06-16");
});

test("/tags/wikileaks lists only people who store the tag", async () => {
  setMemory({ people: [stepdown, other, fresh] });
  const page = await requestPage("/tags/wikileaks");
  assert.equal(page.status, 200);
  assert.match(
    page.body,
    /People named on Q drop 1515 as reporters WikiLeaks listed as having colluded with the DNC or Hillary campaign during the 2016 election cycle\./,
  );
  assert.match(page.body, /href="\/people\/ada-example"/);
  assert.match(page.body, /href="\/people\/new-reporter"/);
  assert.doesNotMatch(page.body, /href="\/people\/sam-sample"/);
  assert.match(
    page.body,
    /class="keychip keymap-tag" href="\/tags\/wikileaks" aria-current="page">WikiLeaks</,
  );
  const detail = await requestPage("/people/ada-example");
  assert.equal(detail.status, 200);
  assert.match(detail.body, /data-kind="wikileaks"/);
  assert.match(detail.body, /<h3 class="event-h">WikiLeaks<\/h3>/);
  assert.match(detail.body, /Position · ABC correspondent/);
  assert.match(detail.body, /class="person-tags"[\s\S]*?<a class="keychip" href="\/tags\/wikileaks">WikiLeaks<\/a>/);
  assert.match(detail.body, /datetime="2017-01-20"/);
  assert.match(detail.body, /datetime="2018-06-16"/);
  const notable = await requestPage("/people/new-reporter");
  assert.equal(notable.status, 200);
  assert.match(notable.body, /Q drop 1515/);
  assert.match(notable.body, /href="\/tags\/wikileaks">WikiLeaks<\/a>/);
});

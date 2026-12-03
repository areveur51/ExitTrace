import assert from "node:assert/strict";
import { test } from "node:test";
import { peopleList, shotCatalogList } from "../app/lib/html.mjs";
import { personMenuDate } from "../app/lib/menu-date.mjs";
import { handle } from "../app/server.mjs";
import { setMemory } from "../app/lib/store.mjs";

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

const rogers = {
  id: "mike-rogers",
  name: "Mike Rogers",
  category: "corona_comms",
  event_date: "2021-01-03",
  tags: ["endorsements", "official"],
  events: [
    { kind: "corona_comms", event_date: "2021-01-03", sources: [] },
    { kind: "endorsement", event_date: "2026-05-18", comments: "Endorsed.", sources: [] },
  ],
};

test("a menu date is the event that menu is about", () => {
  assert.equal(personMenuDate(rogers, { tag: "endorsements" }), "2026-05-18");
  assert.equal(personMenuDate(rogers, { kinds: ["corona_comms"] }), "2021-01-03");
  assert.equal(personMenuDate(rogers, { tag: "masks" }), "");
  assert.equal(personMenuDate(rogers, { tag: "former_intel_agency_personnel" }), "");
  assert.equal(personMenuDate(rogers, { tag: "refuse_illegal_orders" }), "");
  assert.equal(personMenuDate(rogers, { tag: "fraud" }), "");
  assert.equal(personMenuDate(rogers, { tag: "red_folder" }), "");
  assert.equal(personMenuDate(rogers, { tag: "not_a_fact_tag" }), "2021-01-03");
  const list = peopleList([rogers], {
    listDate: (row) => personMenuDate(row, { tag: "endorsements" }),
  });
  assert.match(list, /<h2 class="tui-group-h">2026<\/h2>/);
  assert.match(list, /datetime="2026-05-18"/);
  assert.doesNotMatch(list, /<h2 class="tui-group-h">2021<\/h2>/);
  const stored = peopleList([rogers]);
  assert.match(stored, /<h2 class="tui-group-h">2021<\/h2>/);
});

test("nickname, file, transparency, and flight menus ignore the other event year", () => {
  const biden = {
    id: "joe-biden",
    name: "Joe Biden",
    category: "government_stepdowns",
    event_date: "2024-07-21",
    tags: ["trump_nickname", "masks"],
    events: [{ kind: "government_stepdowns", event_date: "2024-07-21", sources: [] }],
    nicknames: [
      {
        name: "Sleepy Joe",
        by: "Donald Trump",
        sources: [
          { url: "https://apnews.com/article/sleepy-a", publisher: "AP", date: "2019-06-11" },
          { url: "https://www.reuters.com/world/us/sleepy-b", publisher: "Reuters", date: "2026-09-21" },
        ],
      },
    ],
  };
  assert.equal(personMenuDate(biden, { tag: "trump_nickname" }), "2026-09-21");
  assert.equal(personMenuDate(biden, { tag: "masks" }), "");
  assert.equal(personMenuDate(biden, { tag: "former_intel_agency_personnel" }), "");
  assert.equal(personMenuDate(biden, { tag: "refuse_illegal_orders" }), "");
  assert.equal(personMenuDate(biden, { tag: "fraud" }), "");
  assert.equal(personMenuDate(biden, { tag: "red_folder" }), "");
  assert.equal(personMenuDate(biden, { tag: "not_a_fact_tag" }), "2024-07-21");

  const withSupporting = {
    ...biden,
    nicknames: [
      {
        ...biden.nicknames[0],
        sources: [
          ...biden.nicknames[0].sources,
          { url: "https://x.com/realDonaldTrump/status/2111516431141540160", date: "2026-12-01" },
          { url: "https://www.foxnews.com/live-news/sleepy", publisher: "Fox News", date: "2010-01-01" },
        ],
      },
    ],
  };
  assert.equal(personMenuDate(withSupporting, { tag: "trump_nickname" }), "2026-09-21");

  const scott = {
    id: "austin-scott",
    name: "Austin Scott",
    category: "corona_comms",
    event_date: "2021-01-03",
    tags: ["epstein_transparency_act"],
    events: [
      { kind: "corona_comms", event_date: "2021-01-03", sources: [] },
      {
        kind: "notable",
        event_date: "2025-07-17",
        comments:
          "On July 17, 2025, the House Rules Committee defeated a motion on H.R. 4405, the Epstein Files Transparency Act.",
        sources: [],
      },
    ],
  };
  assert.equal(personMenuDate(scott, { tag: "epstein_transparency_act" }), "2025-07-17");

  const higgins = {
    id: "clay-higgins",
    name: "Clay Higgins",
    category: "notable",
    event_date: "2025-11-18",
    tags: ["epstein_transparency_act", "epstein_transparency_act_ii"],
    events: [
      {
        kind: "notable",
        event_date: "2025-11-18",
        comments:
          "On November 18, 2025, the House passed H.R. 4405, the Epstein Files Transparency Act, 427-1.",
        sources: [],
      },
      {
        kind: "epstein_transparency_act_ii",
        event_date: "2026-12-01",
        comments:
          "On December 1, 2026, voted nay on H.R. 185, the Epstein Files Transparency Act II (House Roll Call 333).",
        sources: [],
      },
    ],
  };
  assert.equal(personMenuDate(higgins, { tag: "epstein_transparency_act" }), "2025-11-18");
  assert.equal(personMenuDate(higgins, { tag: "epstein_transparency_act_ii" }), "2026-12-01");

  const adams = {
    id: "alma-adams",
    name: "Alma Adams",
    category: "notable",
    event_date: "2019-01-03",
    tags: ["harassment_records"],
    events: [
      { kind: "notable", event_date: "2019-01-03", comments: "Earlier record.", sources: [] },
      {
        kind: "harassment_records",
        event_date: "2026-03-04",
        comments:
          "On March 4, 2026, voted yea to refer H. Res. 1100 to the Committee on Ethics (House Roll Call 83).",
        sources: [],
      },
    ],
  };
  assert.equal(personMenuDate(adams, { tag: "harassment_records" }), "2026-03-04");
  assert.equal(personMenuDate(adams, { tag: "masks" }), "");
  assert.equal(personMenuDate(adams, { tag: "former_intel_agency_personnel" }), "");
  assert.equal(personMenuDate(adams, { tag: "refuse_illegal_orders" }), "");
  assert.equal(personMenuDate(adams, { tag: "fraud" }), "");
  assert.equal(personMenuDate(adams, { tag: "red_folder" }), "");
  assert.equal(personMenuDate(adams, { tag: "not_a_fact_tag" }), "2019-01-03");

  const stanton = {
    id: "greg-stanton",
    name: "Greg Stanton",
    category: "notable",
    event_date: "2026-03-04",
    tags: ["ukraine_aid_flags"],
    events: [
      { kind: "notable", event_date: "2026-03-04", comments: "Later record.", sources: [] },
      {
        kind: "ukraine_aid_flags",
        event_date: "2024-04-20",
        comments:
          "On April 20, 2024, voted yea on H.R. 8035, the Ukraine Security Supplemental Appropriations Act, 2024.",
        sources: [],
      },
    ],
  };
  assert.equal(personMenuDate(stanton, { tag: "ukraine_aid_flags" }), "2024-04-20");

  const bill = {
    id: "vote-example",
    name: "Vote Example",
    category: "notable",
    event_date: "2019-01-03",
    tags: ["big_beautiful_bill_act"],
    events: [
      { kind: "notable", event_date: "2019-01-03", comments: "Earlier record.", sources: [] },
      {
        kind: "big_beautiful_bill_act",
        event_date: "2025-05-22",
        roll_call: "H-119-1-145",
        sources: [],
      },
      {
        kind: "big_beautiful_bill_act",
        event_date: "2025-07-03",
        roll_call: "H-119-1-190",
        sources: [],
      },
    ],
  };
  assert.equal(personMenuDate(bill, { tag: "big_beautiful_bill_act" }), "2025-07-03");

  const rubio = {
    id: "marco-rubio",
    name: "Marco Rubio",
    category: "nickname",
    event_date: "2016-05-09",
    tags: ["epstein_files"],
    events: [
      {
        kind: "notable",
        event_date: "2017-10-26",
        sources: [{ url: "https://www.justice.gov/epstein/files/DataSet%209/EFTA00975176.pdf" }],
      },
    ],
  };
  assert.equal(personMenuDate(rubio, { tag: "epstein_files" }), "2017-10-26");

  const andrew = {
    id: "prince-andrew",
    name: "Prince Andrew",
    category: "resignations",
    event_date: "2019-11-20",
    tags: ["epstein_clients"],
    events: [{ kind: "resignations", event_date: "2019-11-20", sources: [] }],
  };
  assert.equal(
    personMenuDate(andrew, { tag: "epstein_clients", flightDate: "2000-05-12" }),
    "2000-05-12",
  );
  const logged = {
    ...andrew,
    events: [
      { kind: "resignations", event_date: "2019-11-20", sources: [] },
      { kind: "epstein_clients", event_date: "2000-05-12", sources: [] },
    ],
  };
  assert.equal(personMenuDate(logged, { tag: "epstein_clients", flightDate: "1999-01-01" }), "2000-05-12");
});

test("fact-tag and category pages group cards by that menu's event year", async () => {
  process.env.DATABASE_URL = "";
  setMemory({
    people: [
      rogers,
      {
        id: "other-person",
        name: "Other Person",
        category: "firings",
        event_date: "2020-01-01",
        tags: [],
        events: [
          { kind: "firings", event_date: "2020-01-01", sources: [] },
          { kind: "endorsement", event_date: "2024-06-01", sources: [] },
        ],
      },
    ],
  });
  const endorsements = await requestPage("/tags/endorsements");
  assert.equal(endorsements.status, 200);
  assert.match(endorsements.body, /<h2 class="tui-group-h">2026<\/h2>/);
  assert.match(endorsements.body, /datetime="2026-05-18"/);
  assert.doesNotMatch(endorsements.body, /<h2 class="tui-group-h">2021<\/h2>/);
  const firings = await requestPage("/firings");
  assert.match(firings.body, /<h2 class="tui-group-h">2020<\/h2>/);
  assert.match(firings.body, /datetime="2020-01-01"/);
  assert.doesNotMatch(firings.body, /<h2 class="tui-group-h">2024<\/h2>/);
});

test("a shot person card uses the post year, not the person's other event", () => {
  const html = shotCatalogList(
    [
      {
        id: "shot-1",
        posted_at: "2026-10-07T17:00:00Z",
        handle: "@example",
        snapshot: { person_ids: ["joe-biden"], named: ["Joe Biden"] },
      },
    ],
    [
      {
        id: "joe-biden",
        name: "Joe Biden",
        category: "government_stepdowns",
        event_date: "2024-07-21",
      },
    ],
  );
  assert.match(html, /<h2 class="tui-group-h">2026<\/h2>/);
  assert.match(html, /datetime="2026-10-07"/);
  assert.doesNotMatch(html, /datetime="2024-07-21"/);
});

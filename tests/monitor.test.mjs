import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { test } from "node:test";
import { checkSource, compare, fingerprint, publicAddress } from "../scripts/lib/monitor.mjs";
import { officialUrl } from "../scripts/lib/official-url.mjs";

test("allowlists exact authorities, rejects credentials and non-public IPs", () => {
  assert.throws(() => officialUrl("https://www.planalto.gov.br.example.com/"));
  assert.throws(() => officialUrl("https://guest@www.planalto.gov.br/"));
  assert.equal(publicAddress("127.0.0.1"), false);
  assert.equal(publicAddress("::ffff:10.0.0.1"), false);
  assert.equal(publicAddress("169.254.1.2"), false);
  assert.equal(publicAddress("8.8.8.8"), true);
});

test("normalizes navigation, recognizes missing identities and checks PDF signatures", () => {
  const text = "Esta é uma fonte oficial com texto normativo suficiente para o teste de integridade.";
  const html = (nav) => Buffer.from(`<nav>${nav}</nav><main>${text}</main>`);
  const headers = { "content-type": "text/html; charset=utf-8" };
  assert.equal(fingerprint(headers, html("a"), ["texto normativo"]).sha256,
    fingerprint(headers, html("b"), ["texto normativo"]).sha256);
  assert.equal(fingerprint(headers, html("b"), ["artigo inexistente"]).category, "identity_mismatch");
  assert.equal(fingerprint(headers, Buffer.from("Access denied"), []).category, "waf");
  assert.equal(fingerprint({ "content-type": "application/pdf" }, html("a"), []).category, "identity_mismatch");
});

test("uses declared legacy encodings and rejects corrupt visible text", () => {
  const article = "<p>Art. 18. A lei descreve a confirmação do tratamento e a correção de dados pessoais.</p>";
  const body = Buffer.from(article, "latin1");
  assert.equal(fingerprint({ "content-type": "text/html; charset=iso-8859-1" }, body,
    ["correção de dados"]).category, "ok");
  assert.equal(fingerprint({ "content-type": "text/html; charset=utf-8" }, body, []).category, "unexpected_content");
});

test("simulated HTTP covers safe redirects, rate limits, broken links and blocked redirects", async (t) => {
  let count = 0;
  const server = createServer((req, res) => {
    if (req.url === "/start") { res.writeHead(302, { Location: "/page" }).end(); return; }
    if (req.url === "/redirect") { res.writeHead(301, { Location: "https://www.bcb.gov.br/" }).end(); return; }
    if (req.url === "/missing") { res.writeHead(404).end(); return; }
    if (req.url === "/timeout") return;
    if (++count === 1) { res.writeHead(429, { "Retry-After": "0" }).end(); return; }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end("<p>Texto oficial simulado do artigo de teste, com extensão suficiente para fingerprint.</p>");
  }).listen(0, "127.0.0.1");
  t.after(() => { server.closeAllConnections(); server.close(); });
  await once(server, "listening");
  const mock = { transport: async (url, signal) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${url.pathname}`, { redirect: "manual", signal });
    return { status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer()) };
  } };
  const check = (path, retries = 1) => checkSource({ url: "https://www.planalto.gov.br/" + path, markers: ["artigo de teste"] },
    { timeoutMs: retries ? 2000 : 35, retries, maxBytes: 1024 }, mock);
  const positive = await check("start");
  assert.equal(positive.category, "ok");
  assert.equal(positive.attempts, 2);
  assert.equal(positive.finalUrl, "https://www.planalto.gov.br/page");
  assert.equal((await check("redirect")).category, "unsafe_redirect");
  assert.equal((await check("missing")).category, "broken");
  assert.equal((await check("timeout", 0)).category, "timeout");
  const baseline = compare(positive);
  assert.equal(compare({ ...positive, sha256: "changed" }, baseline).change, "review_required");
  assert.deepEqual(compare({ category: "timeout" }, baseline).lastGood, baseline.lastGood);
});

test("tracks changed article headings without persisting page text", () => {
  const headers = { "content-type": "text/html" };
  const render = (b) => Buffer.from(`<p>Art. 1º Disposição sintética estável para regressão do monitor.</p><p>Art. 2-A ${b}</p>`);
  const a = compare(fingerprint(headers, render("primeira redação."), []));
  const b = compare(fingerprint(headers, render("segunda redação."), []), a);
  assert.equal(b.change, "review_required");
  assert.deepEqual(b.changedProvisions, ["2-A"]);
  assert.equal(JSON.stringify(b).includes("segunda redação"), false);
});

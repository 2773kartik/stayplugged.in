import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, before, test } from "node:test";

import { parseConnectionString, sendWithAzure } from "./azure-email.ts";

const key = Buffer.from("test-only-key").toString("base64");
const message = { from: "a@news.test", to: "b@example.com", subject: "Hi", text: "नमस्ते", html: "<p>नमस्ते</p>", messageId: "8540c0de-899f-4cce-acb5-3ec493af3800" };
let server, connection, received, reply;

before(async () => {
  server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request.setEncoding("utf8")) body += chunk;
    received = { request, body };
    response.writeHead(reply.status).end(reply.body);
  }).listen(0, "localhost");
  await once(server, "listening");
  connection = `endpoint=http://localhost:${server.address().port}/;accesskey=${key}`;
});
after(() => server.close());

test("connection strings are split, and bad ones refused without repeating them", () => {
  assert.deepEqual(parseConnectionString("endpoint=https://x.test/;accesskey=abc=="), {
    endpoint: "https://x.test/",
    key: "abc==",
  });
  assert.throws(() => parseConnectionString("accesskey=secret"), (error) => !error.message.includes("secret"));
});

test("an email is sent with a signature that covers its content", async () => {
  reply = { status: 202, body: "{}" };
  await sendWithAzure(connection, { ...message, replyTo: "c@example.com", headers: { "List-Unsubscribe": "<x>" } });
  const { request, body } = received;
  const { headers } = request;
  const hash = createHash("sha256").update(body).digest("base64");
  const signed = `POST\n${request.url}\n${headers["x-ms-date"]};${headers.host};${hash}`;
  const signature = createHmac("sha256", Buffer.from(key, "base64")).update(signed).digest("base64");
  assert.equal(headers["x-ms-content-sha256"], hash);
  assert.ok(headers.authorization.endsWith(`&Signature=${signature}`));

  assert.equal(headers["operation-id"], message.messageId);
  const sent = JSON.parse(body);
  assert.deepEqual(sent.recipients, { to: [{ address: "b@example.com" }] });
  assert.deepEqual(sent.replyTo, [{ address: "c@example.com" }]);
  assert.equal(sent.content.plainText, message.text);
  assert.equal(sent.headers["List-Unsubscribe"], "<x>");
});

test("a refusal is an error with Azure's reason and not the key", async () => {
  reply = { status: 404, body: '{"error":{"code":"DomainNotLinked"}}' };
  await assert.rejects(sendWithAzure(connection, message), (error) => {
    assert.match(error.message, /404.*DomainNotLinked/);
    return !error.message.includes(key);
  });
});

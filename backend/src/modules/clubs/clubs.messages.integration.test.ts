import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  serializerCompiler,
  validatorCompiler
} from "fastify-type-provider-zod";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authPlugin } from "../../plugins/auth.js";
import { errorHandlerPlugin } from "../../plugins/error-handler.js";
import { registerClubsRoutes } from "./clubs.routes.js";

const connectionString = process.env.CHAT_TEST_DATABASE_URL;
const REDIS_URL = process.env.CHAT_TEST_REDIS_URL;

describe.runIf(connectionString && REDIS_URL)(
  "club chat with PostgreSQL and Redis",
  () => {
    const app = Fastify();
    const owner = randomUUID();
    const member = randomUUID();
    const admin = randomUUID();
    const outsider = randomUUID();
    const clubId = randomUUID();
    const otherClub = randomUUID();
    const url = `/api/v1/clubs/${clubId}/messages`;
    const headers = (id: string) => ({ authorization: `Bearer ${id}` });
    const post = (id: string, clientMessageId = randomUUID(), path = url) =>
      app.inject({
        method: "POST",
        url: path,
        headers: headers(id),
        payload: { body: "  hello  ", clientMessageId }
      });
    const remove = (id: string, messageId: string, path = url) =>
      app.inject({
        method: "DELETE",
        url: `${path}/${messageId}`,
        headers: headers(id)
      });
    let db: PrismaClient;

    beforeAll(async () => {
      db = new PrismaClient({
        adapter: new PrismaPg({ connectionString: connectionString! })
      });
      app.setValidatorCompiler(validatorCompiler);
      app.setSerializerCompiler(serializerCompiler);
      app.decorate("prisma", db);
      app.decorate("config", {
        NODE_ENV: "test",
        REDIS_URL: REDIS_URL!,
        DATABASE_URL: connectionString!,
        HOST: "localhost",
        PORT: 3344,
        LOG_LEVEL: "silent"
      });
      await app.register(errorHandlerPlugin);
      await app.register(authPlugin, {
        verifyAuthToken: async (token: string) => ({ sub: token }),
        verifyClerkUserExists: async () => true
      });
      await app.register(registerClubsRoutes, { prefix: "/api/v1/clubs" });
      await app.ready();
      await db.user.createMany({
        data: [owner, member, admin, outsider].map((id) => ({
          id,
          clerkUserId: id,
          email: id + "@example.org"
        }))
      });
      await db.user.update({
        where: { id: outsider },
        data: { role: "PLATFORM_ADMIN" }
      });
      for (const id of [clubId, otherClub]) {
        await db.club.create({
          data: {
            id,
            slug: id,
            name: id,
            description: "test",
            email: "chat@example.org",
            country: "BR",
            address: "Test",
            ownerId: owner,
            members: {
              create: [
                { userId: owner, role: "OWNER" },
                { userId: admin, role: "ADMIN" },
                { userId: member, role: "MEMBER" }
              ]
            }
          }
        });
      }
    }, 30000);

    afterAll(async () => {
      await app.close();
      await db.club.deleteMany({ where: { id: { in: [clubId, otherClub] } } });
      await db.user.deleteMany({
        where: { id: { in: [owner, member, admin, outsider] } }
      });
      await db.$disconnect();
    });

    it("guards routes, retries safely, scopes deletion and hides tombstones", async () => {
      expect((await app.inject({ url })).statusCode).toBe(401);
      expect(
        (
          await app.inject({
            url: url + "?cursor=invalid",
            headers: headers(member)
          })
        ).statusCode
      ).toBe(400);
      expect((await post(outsider)).statusCode).toBe(403);
      const key = randomUUID();
      const first = await post(owner, key);
      expect(first.statusCode, first.body).toBe(201);
      const { id } = first.json();
      expect(first.json()).toMatchObject({ body: "hello", canDelete: true });
      expect((await post(owner, key)).json().id).toBe(id);
      const read = await app.inject({ url, headers: headers(outsider) });
      expect(read.json()).toMatchObject({
        canSend: false,
        items: [{ id, canDelete: false, clientMessageId: null }]
      });
      expect((await remove(outsider, id)).statusCode).toBe(403);
      expect((await remove(member, id)).statusCode).toBe(403);
      expect(
        (await remove(owner, id, url.replace(clubId, otherClub))).statusCode
      ).toBe(404);
      expect((await remove(admin, id)).statusCode).toBe(204);
      expect(
        (await db.clubMessage.findUniqueOrThrow({ where: { id } })).deletedAt
      ).toBeTruthy();
      expect((await post(owner, key)).statusCode).toBe(409);
      expect(
        (await app.inject({ url, headers: headers(owner) })).json().items
      ).toEqual([]);
    });

    it("paginates tied timestamps even if the cursor row is deleted", async () => {
      const createdAt = new Date();
      await db.clubMessage.createMany({
        data: ["a", "b", "c"].map((suffix) => ({
          id: clubId + suffix,
          clubId,
          authorId: member,
          body: suffix,
          createdAt,
          clientMessageId: randomUUID()
        }))
      });
      const first = (
        await app.inject({ url: url + "?limit=2", headers: headers(member) })
      ).json();
      expect(first.items.map((item: { body: string }) => item.body)).toEqual([
        "c",
        "b"
      ]);
      expect((await remove(member, clubId + "b")).statusCode).toBe(204);
      const next = await app.inject({
        url: url + "?cursor=" + first.nextCursor,
        headers: headers(member)
      });
      expect(next.json()).toMatchObject({
        items: [{ body: "a" }],
        nextCursor: null
      });
      await db.clubMember.update({
        where: { clubId_userId: { clubId, userId: member } },
        data: { status: "REMOVED" }
      });
      expect(
        (await app.inject({ url, headers: headers(member) })).statusCode
      ).toBe(403);
      expect((await remove(member, clubId + "c")).statusCode).toBe(403);
    });

    it("atomically admits ten concurrent sends per user and club", async () => {
      const results = await Promise.all(
        Array.from({ length: 11 }, () => post(admin))
      );
      expect(results.filter((r) => r.statusCode === 201)).toHaveLength(10);
      const limited = results.find((r) => r.statusCode === 429);
      expect(Number(limited?.headers["retry-after"])).toBeGreaterThan(0);
      expect(
        (await post(admin, randomUUID(), url.replace(clubId, otherClub)))
          .statusCode
      ).toBe(201);
      expect((await post(owner)).statusCode).toBe(201);
    }, 15000);
  }
);

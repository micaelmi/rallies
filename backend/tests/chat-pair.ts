import type {} from "../src/types/fastify.js";
import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  serializerCompiler,
  validatorCompiler
} from "fastify-type-provider-zod";
import { authPlugin } from "../src/plugins/auth.js";
import { errorHandlerPlugin } from "../src/plugins/error-handler.js";
import { registerClubsRoutes } from "../src/modules/clubs/clubs.routes.js";

export async function chatPair() {
  const connectionString = process.env.CHAT_TEST_DATABASE_URL!;
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const app = Fastify();
  const owner = randomUUID(),
    member = randomUUID(),
    club = randomUUID();
  const url = "/clubs/" + club + "/messages";
  const close = async () => {
    await app.close();
    await db.club.deleteMany({ where: { id: club } });
    await db.user.deleteMany({ where: { id: { in: [owner, member] } } });
    await db.$disconnect();
  };
  try {
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
    app.decorate("prisma", db);
    app.decorate("config", {
      NODE_ENV: "test",
      REDIS_URL: process.env.CHAT_TEST_REDIS_URL!,
      DATABASE_URL: connectionString,
      HOST: "localhost",
      PORT: 3344,
      LOG_LEVEL: "silent"
    });
    await app.register(errorHandlerPlugin);
    await app.register(authPlugin, {
      verifyAuthToken: async (token: string) => {
        if (token !== owner && token !== member)
          throw new Error("Unknown test identity");
        return { sub: token };
      },
      verifyClerkUserExists: async () => true
    });
    await app.register(registerClubsRoutes, { prefix: "/clubs" });
    await app.ready();
    await db.user.createMany({
      data: [owner, member].map((id) => ({
        id,
        clerkUserId: id,
        fullName: id === owner ? "Coach" : "Player",
        email: id + "@example.org"
      }))
    });
    await db.club.create({
      data: {
        id: club,
        slug: club,
        name: "Chat pair",
        description: "test",
        email: "chat@example.org",
        country: "BR",
        address: "Test",
        ownerId: owner,
        members: {
          create: [
            { userId: owner, role: "OWNER" },
            { userId: member, role: "MEMBER" }
          ]
        }
      }
    });
    return {
      owner,
      member,
      close,
      revoke: () =>
        db.clubMember.update({
          where: { clubId_userId: { clubId: club, userId: member } },
          data: { status: "REMOVED" }
        }),
      request: (
        id: string,
        method: "GET" | "POST" | "DELETE",
        suffix = "",
        body?: string
      ) =>
        app.inject({
          url: url + suffix,
          method,
          headers: { authorization: "Bearer " + id },
          ...(body ? { payload: JSON.parse(body) } : {})
        })
    };
  } catch (error) {
    await close();
    throw error;
  }
}

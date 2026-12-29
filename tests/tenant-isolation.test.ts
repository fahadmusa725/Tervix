import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import mongoose, { Types } from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { Organization } from "../src/models/Organization";
import { AgencyPayment } from "../src/models/AgencyPayment";
import { PlatformAdmin } from "../src/models/PlatformAdmin";
import { User } from "../src/models/User";
import { Lead } from "../src/models/Lead";
import { LeadActivity } from "../src/models/LeadActivity";
import { FollowUp } from "../src/models/FollowUp";
import { Property } from "../src/models/Property";
import {
  leadScopeFilter,
  requireAdmin,
  requirePlatformAdmin,
  tenantFilter,
  type PlatformSession,
  type TenantSession,
} from "../src/lib/tenant";
import { isValidAgencyPhotoUrl } from "../src/lib/cloudinary";

let mongod: MongoMemoryReplSet;

let orgA: Types.ObjectId;
let orgB: Types.ObjectId;
let agentA1: Types.ObjectId;
let agentA2: Types.ObjectId;
let leadA1: Types.ObjectId;
let leadA2: Types.ObjectId;
let leadB1: Types.ObjectId;

function makeSession(
  userId: Types.ObjectId,
  orgId: Types.ObjectId,
  role: "admin" | "agent"
): TenantSession {
  return {
    userId: userId.toString(),
    orgId: orgId.toString(),
    role,
    name: "Test User",
    email: "test@example.com",
  };
}

before(async () => {
  mongod = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongod.getUri());
});

after(async () => {
  await mongoose.disconnect();
  await mongod?.stop();
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();

  const [createdOrgA, createdOrgB] = await Organization.create([
    { name: "Org A", slug: "org-a", city: "Lahore" },
    { name: "Org B", slug: "org-b", city: "Karachi" },
  ]);
  orgA = createdOrgA._id as Types.ObjectId;
  orgB = createdOrgB._id as Types.ObjectId;

  const [uA1, uA2, uB1] = await User.create([
    {
      orgId: orgA,
      name: "Agent A1",
      email: "a1@test.pk",
      passwordHash: "hash",
      role: "agent",
    },
    {
      orgId: orgA,
      name: "Agent A2",
      email: "a2@test.pk",
      passwordHash: "hash",
      role: "agent",
    },
    {
      orgId: orgB,
      name: "Admin B1",
      email: "b1@test.pk",
      passwordHash: "hash",
      role: "admin",
    },
  ]);
  agentA1 = uA1._id as Types.ObjectId;
  agentA2 = uA2._id as Types.ObjectId;

  const [lA1, lA2, lB1] = await Lead.create([
    {
      orgId: orgA,
      assignedTo: agentA1,
      name: "Lead A1",
      phone: "03001111111",
    },
    {
      orgId: orgA,
      assignedTo: agentA2,
      name: "Lead A2",
      phone: "03002222222",
    },
    {
      orgId: orgB,
      assignedTo: uB1._id,
      name: "Lead B1",
      phone: "03003333333",
    },
  ]);
  leadA1 = lA1._id as Types.ObjectId;
  leadA2 = lA2._id as Types.ObjectId;
  leadB1 = lB1._id as Types.ObjectId;
});

describe("Tenant isolation plugin", () => {
  it("throws when orgId is missing, null, undefined, or an operator", async () => {
    await assert.rejects(() => Lead.find({}), /requires a concrete orgId/);
    await assert.rejects(() => Lead.findOne({ phone: "03001111111" }), /requires a concrete orgId/);
    await assert.rejects(() => Lead.findById(leadA1), /requires a concrete orgId/);
    await assert.rejects(
      () => Lead.find({ orgId: undefined }),
      /requires a concrete orgId/
    );
    await assert.rejects(
      () => Lead.find({ orgId: null }),
      /requires a concrete orgId/
    );
    await assert.rejects(
      () => Lead.find({ orgId: { $ne: orgA } }),
      /requires a concrete orgId/
    );
    await assert.rejects(
      () => Lead.find({ orgId: { $in: [orgA, orgB] } }),
      /requires a concrete orgId/
    );
    await assert.rejects(
      () => Lead.updateOne({ _id: leadA1 }, { $set: { name: "X" } }),
      /requires a concrete orgId/
    );
    await assert.rejects(
      () => Lead.deleteMany({}),
      /requires a concrete orgId/
    );
    await assert.rejects(
      () => Lead.countDocuments({}),
      /requires a concrete orgId/
    );
    await assert.rejects(
      () => Lead.exists({ _id: leadA1 }),
      /requires a concrete orgId/
    );
    await assert.rejects(
      () => Lead.distinct("status"),
      /requires a concrete orgId/
    );
    await assert.rejects(
      () => Lead.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      /leading \$match stage/
    );
    await assert.rejects(
      () => Lead.aggregate([{ $match: { status: "New" } }]),
      /leading \$match stage/
    );
    await assert.rejects(
      () => Property.find({}),
      /requires a concrete orgId/
    );
    await assert.rejects(
      () => FollowUp.find({}),
      /requires a concrete orgId/
    );
    await assert.rejects(
      () => LeadActivity.find({}),
      /requires a concrete orgId/
    );
    await assert.rejects(
      () => User.find({ email: "a1@test.pk" }),
      /requires a concrete orgId/
    );
  });

  it("allows explicit opt-out with allowCrossTenant", async () => {
    const user = await User.findOne({ email: "a1@test.pk" })
      .setOptions({ allowCrossTenant: true })
      .lean();
    assert.equal(user?.email, "a1@test.pk");
  });

  it("prevents one agency from reading or updating another agency's lead", async () => {
    const orgASession = makeSession(agentA1, orgA, "admin");

    const readCross = await Lead.findOne(
      tenantFilter(orgASession, { _id: leadB1 })
    ).lean();
    assert.equal(readCross, null);

    const updatedCross = await Lead.findOneAndUpdate(
      tenantFilter(orgASession, { _id: leadB1 }),
      { $set: { name: "Hacked" } },
      { returnDocument: "after" }
    ).lean();
    assert.equal(updatedCross, null);

    const verifyOrgB = await Lead.findOne({
      orgId: orgB,
      _id: leadB1,
    }).lean();
    assert.equal(verifyOrgB?.name, "Lead B1");
  });

  it("prevents an agent from reading another agent's lead in the same org", async () => {
    const agentSession = makeSession(agentA1, orgA, "agent");

    const own = await Lead.findOne(
      leadScopeFilter(agentSession, { _id: leadA1 })
    ).lean();
    assert.equal(own?.name, "Lead A1");

    const other = await Lead.findOne(
      leadScopeFilter(agentSession, { _id: leadA2 })
    ).lean();
    assert.equal(other, null);

    const list = await Lead.find(leadScopeFilter(agentSession)).lean();
    assert.equal(list.length, 1);
    assert.equal(list[0]._id.toString(), leadA1.toString());
  });

  it("denies agency sessions from platform, billing, and demo request APIs with 404", () => {
    const denied = requirePlatformAdmin(null);
    assert.equal(denied?.status, 404);

    const platformSession: PlatformSession = {
      adminId: new Types.ObjectId().toString(),
      name: "Owner",
      email: "owner@example.com",
    };
    assert.equal(requirePlatformAdmin(platformSession), null);
  });

  it("marks deactivated agency inactive while keeping missing isActive active", async () => {
    const activeOrg = await Organization.findById(orgA).select("isActive").lean();
    assert.notEqual(activeOrg?.isActive, false);

    await Organization.updateOne({ _id: orgA }, { $set: { isActive: false } });
    const deactivated = await Organization.findById(orgA).select("isActive").lean();
    assert.equal(deactivated?.isActive, false);
  });

  it("deleting one agency in a transaction leaves another agency intact and keeps payments", async () => {
    const owner = await PlatformAdmin.create({
      name: "Owner",
      email: "owner@test.pk",
      passwordHash: "hash",
    });

    await AgencyPayment.create({
      orgId: orgA,
      amount: 5000,
      receivedAt: new Date(),
      method: "Cash",
      paidUntil: new Date(Date.now() + 30 * 86_400_000),
      agencyName: "Org A",
      recordedBy: owner._id,
    });

    const dbSession = await mongoose.startSession();
    try {
      await dbSession.withTransaction(async () => {
        await LeadActivity.deleteMany({ orgId: orgA }, { session: dbSession });
        await FollowUp.deleteMany({ orgId: orgA }, { session: dbSession });
        await Lead.deleteMany({ orgId: orgA }, { session: dbSession });
        await Property.deleteMany({ orgId: orgA }, { session: dbSession });
        await User.deleteMany({ orgId: orgA }, { session: dbSession });
        await AgencyPayment.updateMany(
          { orgId: orgA },
          { $set: { agencyName: "Org A", agencyDeleted: true } },
          { session: dbSession }
        );
        await Organization.deleteOne({ _id: orgA }, { session: dbSession });
      });
    } finally {
      await dbSession.endSession();
    }

    assert.equal(await Organization.findById(orgA).lean(), null);
    assert.equal(await Lead.countDocuments({ orgId: orgA }), 0);
    assert.equal(await Lead.countDocuments({ orgId: orgB }), 1);

    const keptPayment = await AgencyPayment.findOne({ orgId: orgA }).lean();
    assert.equal(keptPayment?.agencyDeleted, true);
    assert.equal(keptPayment?.agencyName, "Org A");
    assert.equal(keptPayment?.amount, 5000);
  });

  it("public registration route and page are removed", () => {
    const apiPath = path.resolve(process.cwd(), "src/app/api/auth/register/route.ts");
    const pagePath = path.resolve(process.cwd(), "src/app/register/page.tsx");
    assert.equal(fs.existsSync(apiPath), false);
    assert.equal(fs.existsSync(pagePath), false);
  });

  it("agency session cannot create an agency via requirePlatformAdmin", () => {
    const denied = requirePlatformAdmin(null);
    assert.equal(denied?.status, 404);
  });

  it("rejects another agency's Cloudinary photo URL and denies agent upload signature", () => {
    const env = process.env.NODE_ENV === "production" ? "prod" : "dev";
    const ownUrl = `https://res.cloudinary.com/demo-cloud/image/upload/v123/tervix/${env}/${orgA.toString()}/photo.jpg`;
    const otherUrl = `https://res.cloudinary.com/demo-cloud/image/upload/v123/tervix/${env}/${orgB.toString()}/photo.jpg`;
    const otherCloudUrl = `https://res.cloudinary.com/other-cloud/image/upload/v123/tervix/${env}/${orgA.toString()}/photo.jpg`;

    assert.equal(isValidAgencyPhotoUrl(ownUrl, orgA.toString(), "demo-cloud"), true);
    assert.equal(isValidAgencyPhotoUrl(otherUrl, orgA.toString(), "demo-cloud"), false);
    assert.equal(isValidAgencyPhotoUrl(otherCloudUrl, orgA.toString(), "demo-cloud"), false);

    const agentSession = makeSession(agentA1, orgA, "agent");
    assert.equal(requireAdmin(agentSession)?.status, 403);
  });
});

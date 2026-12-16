import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { Organization } from "../models/Organization";
import { User } from "../models/User";
import { Property } from "../models/Property";
import { Lead, LEAD_SOURCES, LEAD_STATUSES, LEAD_PROPERTY_TYPES } from "../models/Lead";
import { LeadActivity } from "../models/LeadActivity";
import { FollowUp } from "../models/FollowUp";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

const PAKISTANI_NAMES = [
  "Usman Tariq", "Bilal Ahmed", "Ayesha Khan", "Hamza Raza", "Zainab Malik",
  "Saad Mahmood", "Fatima Noor", "Ali Hassan", "Hira Siddiqui", "Umar Farooq",
  "Sana Javed", "Kamran Akmal", "Nadia Hussain", "Faisal Qureshi", "Mariam Nawaz",
  "Tariq Mehmood", "Amna Sheikh", "Imran Butt", "Sadia Iqbal", "Waqas Ali",
  "Mehwish Hayat", "Salman Haider", "Kiran Shah", "Adnan Sami", "Rabia Basri",
  "Junaid Jamshed", "Noorulain", "Asadullah", "Mahira Khan", "Fahad Mustafa",
  "Areeba Habib", "Danish Taimoor", "Yumna Zaidi", "Wahaj Ali", "Hania Aamir",
  "Sajal Aly", "Ahad Raza", "Maya Ali", "Sheheryar Munawar", "Kubra Khan",
];

const CITIES_AREAS = [
  { city: "Lahore", area: "DHA Phase 6" },
  { city: "Lahore", area: "Bahria Town" },
  { city: "Lahore", area: "Gulberg III" },
  { city: "Islamabad", area: "F-10" },
  { city: "Islamabad", area: "DHA Phase 2" },
  { city: "Karachi", area: "Clifton Block 5" },
  { city: "Karachi", area: "DHA Phase 8" },
  { city: "Rawalpindi", area: "Bahria Town Phase 7" },
];

async function seed() {
  loadEnvLocal();
  if (process.env.NODE_ENV === "production") {
    console.error("Refusing to run seed in production (NODE_ENV=production).");
    process.exit(1);
  }
  if (process.env.SEED_ALLOW !== "true") {
    console.error("Refusing to run seed: set SEED_ALLOW=true to confirm.");
    process.exit(1);
  }
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set in environment or .env.local");
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  const slug = "pak-estates-demo";
  let org = await Organization.findOne({ slug });
  if (!org) {
    org = await Organization.create({
      name: "Pak Estates Lahore",
      slug,
      city: "Lahore",
      phone: "042-35712345",
      address: "Main Boulevard, Gulberg III, Lahore",
      currency: "PKR",
    });
  }

  await Promise.all([
    Lead.deleteMany({ orgId: org._id }),
    LeadActivity.deleteMany({ orgId: org._id }),
    FollowUp.deleteMany({ orgId: org._id }),
    Property.deleteMany({ orgId: org._id }),
    User.deleteMany({ orgId: org._id }),
  ]);

  const passwordHash = await bcrypt.hash("Demo1234!", 10);

  const [admin, agent1, agent2] = await User.create([
    {
      orgId: org._id,
      name: "Tariq Mahmood",
      email: "admin@pakestates.pk",
      passwordHash,
      role: "admin",
      isActive: true,
    },
    {
      orgId: org._id,
      name: "Hamza Raza",
      email: "hamza@pakestates.pk",
      passwordHash,
      role: "agent",
      isActive: true,
    },
    {
      orgId: org._id,
      name: "Ayesha Khan",
      email: "ayesha@pakestates.pk",
      passwordHash,
      role: "agent",
      isActive: true,
    },
  ]);

  const propertySeed = [
    { title: "1 Kanal Modern House", type: "house", city: "Lahore", area: "DHA Phase 6", sizeValue: 1, sizeUnit: "kanal", price: 95000000, status: "Available" },
    { title: "10 Marla Brand New House", type: "house", city: "Lahore", area: "Bahria Town", sizeValue: 10, sizeUnit: "marla", price: 38500000, status: "Available" },
    { title: "5 Marla Corner Plot", type: "plot", city: "Lahore", area: "LDA Avenue 1", sizeValue: 5, sizeUnit: "marla", price: 11500000, status: "Reserved" },
    { title: "2 Bed Luxury Apartment", type: "flat", city: "Lahore", area: "Gulberg III", sizeValue: 1450, sizeUnit: "sq ft", price: 28000000, status: "Available" },
    { title: "4 Marla Commercial Plaza", type: "commercial", city: "Lahore", area: "Johar Town", sizeValue: 4, sizeUnit: "marla", price: 75000000, status: "Available" },
    { title: "10 Marla Residential Plot", type: "plot", city: "Islamabad", area: "DHA Phase 2", sizeValue: 10, sizeUnit: "marla", price: 32000000, status: "Available" },
    { title: "1 Kanal Designer Villa", type: "house", city: "Islamabad", area: "F-10", sizeValue: 1, sizeUnit: "kanal", price: 145000000, status: "Sold" },
    { title: "3 Bed Sea-Facing Flat", type: "flat", city: "Karachi", area: "Clifton Block 5", sizeValue: 2200, sizeUnit: "sq ft", price: 62000000, status: "Available" },
    { title: "500 Sq Yd Plot", type: "plot", city: "Karachi", area: "DHA Phase 8", sizeValue: 4500, sizeUnit: "sq ft", price: 110000000, status: "Available" },
    { title: "7 Marla Double Unit House", type: "house", city: "Rawalpindi", area: "Bahria Town Phase 7", sizeValue: 7, sizeUnit: "marla", price: 26500000, status: "Reserved" },
    { title: "8 Marla Commercial Shop", type: "commercial", city: "Rawalpindi", area: "Saddar", sizeValue: 8, sizeUnit: "marla", price: 54000000, status: "Available" },
    { title: "5 Marla House", type: "house", city: "Lahore", area: "Wapda Town", sizeValue: 5, sizeUnit: "marla", price: 21500000, status: "Sold" },
    { title: "1 Kanal Plot", type: "plot", city: "Lahore", area: "DHA Phase 8", sizeValue: 1, sizeUnit: "kanal", price: 68000000, status: "Available" },
    { title: "1 Bed Studio Flat", type: "flat", city: "Islamabad", area: "E-11", sizeValue: 850, sizeUnit: "sq ft", price: 14500000, status: "Available" },
    { title: "10 Marla Semi-Commercial Plot", type: "commercial", city: "Karachi", area: "Gulshan-e-Iqbal", sizeValue: 10, sizeUnit: "marla", price: 48000000, status: "Available" },
  ];

  const properties = await Property.insertMany(
    propertySeed.map((p) => ({ ...p, orgId: org._id, images: [] }))
  );

  const agents = [agent1._id, agent2._id];
  const leadsToCreate = PAKISTANI_NAMES.map((name, i) => {
    const loc = CITIES_AREAS[i % CITIES_AREAS.length];
    const status = LEAD_STATUSES[i % LEAD_STATUSES.length];
    const source = LEAD_SOURCES[i % LEAD_SOURCES.length];
    const propertyType = LEAD_PROPERTY_TYPES[i % LEAD_PROPERTY_TYPES.length];
    const budget = (15 + (i % 20) * 4) * 1_000_000;

    return {
      orgId: org._id,
      assignedTo: agents[i % agents.length],
      name,
      phone: `0300${String(1000000 + i * 137).slice(0, 7)}`,
      email: `${name.toLowerCase().replace(/[^a-z]/g, ".")}@example.pk`,
      source,
      budget,
      interestedCity: loc.city,
      interestedArea: loc.area,
      propertyType,
      status,
      notes: `Interested in ${propertyType} in ${loc.area}, ${loc.city}.`,
      linkedPropertyIds: i % 3 === 0 ? [properties[i % properties.length]._id] : [],
    };
  });

  const leads = await Lead.insertMany(leadsToCreate);

  const now = new Date();
  const followUpsToCreate = leads.slice(0, 10).map((lead, idx) => {
    const dueAt = new Date(now);
    if (idx < 4) {
      dueAt.setHours(now.getHours() + 2);
    } else if (idx < 7) {
      dueAt.setDate(now.getDate() - 2);
    } else {
      dueAt.setDate(now.getDate() + 3);
    }

    return {
      orgId: org._id,
      leadId: lead._id,
      assignedTo: lead.assignedTo || agent1._id,
      dueAt,
      note: `Follow up with ${lead.name} regarding ${lead.interestedArea}`,
      completedAt: null,
    };
  });

  await FollowUp.insertMany(followUpsToCreate);

  await LeadActivity.insertMany(
    leads.slice(0, 12).map((lead) => ({
      orgId: org._id,
      leadId: lead._id,
      userId: admin._id,
      type: "call",
      content: `Initial discovery call completed with ${lead.name}.`,
    }))
  );

  console.log("\nSeed completed successfully!");
  console.log("Demo Credentials:");
  console.log("  Admin : admin@pakestates.pk / Demo1234!");
  console.log("  Agent1: hamza@pakestates.pk / Demo1234!");
  console.log("  Agent2: ayesha@pakestates.pk / Demo1234!");

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

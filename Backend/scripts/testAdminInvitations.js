import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, "..");

process.env.BEPLANR_SKIP_LISTEN = "1";
process.env.NODE_ENV = "test";
process.env.REDIS_URL = "";
process.env.CLIENT_URL = "https://beplanr.com";
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test_jwt_secret_for_ci_at_least_32_characters_long_2026";

globalThis._mongoose = {
  conn: mongoose.connection,
  promise: Promise.resolve(mongoose.connection),
};

await import(pathToFileURL(path.join(BACKEND_ROOT, "index.js")).href);
process.env.REDIS_URL = "";

const {
  getAdminInvitations,
  createAdminInvitation,
  updateAdminInvitation,
  publishAdminInvitation,
  toggleAdminInvitationStatus,
  deleteAdminInvitation,
  getAdminInvitationCatalog,
  createAdminInvitationTemplate,
} = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "controllers", "adminInvitationController.js")).href
);
const { listPublicShowcaseInvitations } = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "controllers", "invitationController.js")).href
);

const Invitation = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Invitation.js")).href)).default;
const InvitationTemplate = (
  await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "InvitationTemplate.js")).href)
).default;
const InvitationPackage = (
  await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "InvitationPackage.js")).href)
).default;
const User = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "User.js")).href)).default;

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(k, v) {
      this.headers[k] = v;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function makeChain(result) {
  const chain = {
    select() { return chain; },
    populate() { return chain; },
    sort() { return chain; },
    limit() { return chain; },
    lean() { return Promise.resolve(result); },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
  };
  return chain;
}

const adminUserId = new mongoose.Types.ObjectId();
const tplId = new mongoose.Types.ObjectId();
const pkgId = new mongoose.Types.ObjectId();

const tplDoc = {
  _id: tplId,
  templateId: "tpl_plum_velvet",
  slug: "plum-velvet-couture",
  name: "Plum Velvet Couture",
  category: "Royal",
  layoutKey: "plum-velvet-envelope",
  animationStyle: "envelope",
  previewImage: "https://res.cloudinary.com/demo/image/upload/v1/sample.jpg",
  supportedPackages: ["basic", "premium", "luxury"],
  minPackageCode: "basic",
  designConfig: { palette: { primaryWine: "#5E1935" } },
  sampleContent: {},
  active: true,
};

const pkgDoc = {
  _id: pkgId,
  code: "luxury",
  name: "Luxury",
  priceInr: 699,
  pricePaise: 69900,
  limits: { maxEvents: 12, maxGalleryPhotos: 15, allowCustomSlug: true, allowRsvp: true, allowGuestWishes: true },
  active: true,
};

const invitationsStore = [];
const templatesStore = [tplDoc];

InvitationTemplate.findOne = (query) => {
  const found = templatesStore.find((t) => !query?.slug || t.slug === query.slug);
  return makeChain(found || null);
};
InvitationTemplate.find = () => makeChain(templatesStore);
InvitationTemplate.countDocuments = async (query) => {
  if (query?.active === true) return templatesStore.filter((t) => t.active).length;
  return templatesStore.length;
};
InvitationTemplate.create = async (data) => {
  const created = { _id: new mongoose.Types.ObjectId(), ...data, toObject() { return this; } };
  templatesStore.push(created);
  return created;
};

InvitationPackage.findOne = (query) => {
  const found = query?.code === pkgDoc.code ? pkgDoc : pkgDoc;
  return makeChain(found);
};
InvitationPackage.find = () => makeChain([pkgDoc]);
InvitationPackage.countDocuments = async () => 1;

Invitation.findOne = (query) => {
  const found = invitationsStore.find((inv) => {
    if (query?.slug && inv.slug !== query.slug) return false;
    if (query?._id?.$ne && String(inv._id) === String(query._id.$ne)) return false;
    return Boolean(query?.slug);
  });
  return makeChain(found || null);
};

Invitation.create = async (data) => {
  const doc = {
    _id: new mongoose.Types.ObjectId(),
    ...data,
    viewCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    async save() { return this; },
  };
  invitationsStore.push(doc);
  return doc;
};

Invitation.findById = (id) => {
  const found = invitationsStore.find((i) => String(i._id) === String(id));
  if (!found) return makeChain(null);
  return makeChain({
    ...found,
    owner: { _id: adminUserId, name: "Beplanr Admin", email: "admin@beplanr.com", role: "admin" },
    package: pkgDoc,
    template: tplDoc,
    async save() {
      const idx = invitationsStore.findIndex((i) => String(i._id) === String(this._id));
      if (idx >= 0) invitationsStore[idx] = { ...invitationsStore[idx], ...this };
      return this;
    },
  });
};

User.find = () => makeChain([{ _id: adminUserId }]);

Invitation.find = (query = {}) =>
  makeChain(
    invitationsStore
      .filter((inv) => {
        if (query.status && inv.status !== query.status) return false;
        if (Array.isArray(query.$or)) {
          return query.$or.some((cond) => {
            if (cond.showInCustomerGallery === true) return inv.showInCustomerGallery === true;
            if (cond.createdByAdmin === true) return inv.createdByAdmin === true && inv.showInCustomerGallery !== false;
            return false;
          });
        }
        return true;
      })
      .map((inv) => ({
        ...inv,
        owner: { _id: adminUserId, name: "Beplanr Admin", email: "admin@beplanr.com", role: "admin" },
        package: pkgDoc,
        template: tplDoc,
      }))
  );
Invitation.aggregate = async () => [
  { _id: "PUBLISHED", count: invitationsStore.filter((i) => i.status === "PUBLISHED").length },
  { _id: "DRAFT", count: invitationsStore.filter((i) => i.status === "DRAFT").length },
];
Invitation.findByIdAndDelete = (id) => {
  const idx = invitationsStore.findIndex((i) => String(i._id) === String(id));
  if (idx < 0) return makeChain(null);
  const [removed] = invitationsStore.splice(idx, 1);
  return makeChain(removed);
};

// 1. Admin creates & immediately free-publishes an invitation
{
  const req = {
    user: { id: String(adminUserId), role: "admin" },
    body: {
      templateSlug: "plum-velvet-couture",
      selectedPackageCode: "luxury",
      slug: "raushanwedsrumi",
      publishImmediately: true,
      content: {
        groomName: "Raushan",
        brideName: "Rumi",
        weddingDate: "2027-02-27",
        primaryVenue: { venueName: "The Velvet Heritage Courtyard" },
      },
    },
  };
  const res = mockRes();
  await createAdminInvitation(req, res);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.data.invitation.status, "PUBLISHED");
  assert.equal(res.body.data.invitation.slug, "raushanwedsrumi");
  assert.equal(res.body.data.invitation.publicUrl, "https://beplanr.com/i/raushanwedsrumi");
  console.log("PASS: Admin creates & publishes digital invitation free on beplanr.com");
}

// 2. Admin lists, edits, creates a draft + publishes free, archives, deletes
{
  const listRes = mockRes();
  await getAdminInvitations({ query: {} }, listRes);
  assert.equal(listRes.statusCode, 200);
  assert.equal(listRes.body.data.invitations.length, 1);

  const firstId = listRes.body.data.invitations[0].id;
  const updRes = mockRes();
  await updateAdminInvitation(
    { params: { id: firstId }, body: { content: { weddingTime: "08:00 PM" } } },
    updRes
  );
  assert.equal(updRes.statusCode, 200);
  assert.equal(updRes.body.data.invitation.content.weddingTime, "08:00 PM");

  // Draft -> Free Publish
  const draftRes = mockRes();
  await createAdminInvitation(
    {
      user: { id: String(adminUserId), role: "admin" },
      body: {
        templateSlug: "plum-velvet-couture",
        publishImmediately: false,
        content: { groomName: "Aarav", brideName: "Meera" },
      },
    },
    draftRes
  );
  assert.equal(draftRes.statusCode, 201);
  assert.equal(draftRes.body.data.invitation.status, "DRAFT");

  const pubRes = mockRes();
  await publishAdminInvitation(
    { params: { id: draftRes.body.data.invitation.id }, body: { packageCode: "luxury", slug: "aarav-meera" } },
    pubRes
  );
  assert.equal(pubRes.statusCode, 200);
  assert.equal(pubRes.body.data.status, "PUBLISHED");
  assert.equal(pubRes.body.data.publicUrl, "https://beplanr.com/i/aarav-meera");

  const toggleRes = mockRes();
  await toggleAdminInvitationStatus({ params: { id: firstId } }, toggleRes);
  assert.equal(toggleRes.statusCode, 200);
  assert.equal(toggleRes.body.data.status, "ARCHIVED_BY_ADMIN");

  const delRes = mockRes();
  await deleteAdminInvitation({ params: { id: firstId } }, delRes);
  assert.equal(delRes.statusCode, 200);
  console.log("PASS: Admin invitations list, update, free publish, archive toggle, and delete work cleanly");
}

// 3. Admin catalog (templates + packages)
{
  const catRes = mockRes();
  await getAdminInvitationCatalog({}, catRes);
  assert.equal(catRes.statusCode, 200);
  assert.equal(catRes.body.data.templates.length, 1);

  const tplRes = mockRes();
  await createAdminInvitationTemplate(
    {
      body: {
        name: "Emerald Royal Mandala",
        category: "Royal",
        layoutKey: "royal-palace-gates",
        animationStyle: "gates",
        previewImage: "https://res.cloudinary.com/demo/image/upload/v1/sample.jpg",
        supportedPackages: ["premium", "luxury"],
        minPackageCode: "premium",
      },
    },
    tplRes
  );
  assert.equal(tplRes.statusCode, 201);
  assert.equal(tplRes.body.data.template.slug, "emerald-royal-mandala");
  console.log("PASS: Admin invitation templates & packages catalog management verified");
}

// 4. Public showcase endpoint exposes admin-published cards safely without leaking private customer cards
{
  invitationsStore.push({
    _id: new mongoose.Types.ObjectId(),
    owner: new mongoose.Types.ObjectId(),
    template: tplId,
    templateSlug: "plum-velvet-couture",
    layoutKeySnapshot: "plum-velvet-envelope",
    selectedPackageCode: "luxury",
    paidPackageCode: "luxury",
    status: "PUBLISHED",
    slug: "private-customer-card",
    createdByAdmin: false,
    showInCustomerGallery: false,
    initialPayment: new mongoose.Types.ObjectId(),
    content: { groomName: "Private", brideName: "Customer" },
  });

  const showcaseRes = mockRes();
  await listPublicShowcaseInvitations({}, showcaseRes);
  assert.equal(showcaseRes.statusCode, 200);
  const slugs = showcaseRes.body.data.invitations.map((c) => c.slug);
  assert.ok(slugs.includes("aarav-meera"), "Admin-published card must appear on customer showcase");
  assert.ok(!slugs.includes("private-customer-card"), "Private customer card must stay hidden from showcase");
  assert.equal(showcaseRes.body.data.invitations[0].owner, undefined, "Public showcase must not expose owner PII");
  console.log("PASS: Public showcase exposes admin cards on customer side safely without private customer leak");
}

console.log("\nALL ADMIN DIGITAL INVITATIONS TESTS PASSED!");

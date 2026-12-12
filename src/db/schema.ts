import {
  boolean,
  customType,
  date,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const constituencies = pgTable("constituencies", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 16 }).notNull().unique(),
  name: text("name").notNull(),
  region: text("region").notNull(),
  type: varchar("type", { length: 24 }).notNull().default("National"),
  seats: integer("seats").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const pollingStations = pgTable(
  "polling_stations",
  {
    id: serial("id").primaryKey(),
    constituencyId: integer("constituency_id")
      .notNull()
      .references(() => constituencies.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 24 }).notNull().unique(),
    name: text("name").notNull(),
    address: text("address").notNull().default(""),
    capacity: integer("capacity").notNull().default(1000),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("polling_stations_constituency_idx").on(t.constituencyId)],
);

export const voters = pgTable(
  "voters",
  {
    id: serial("id").primaryKey(),
    voterNo: varchar("voter_no", { length: 32 }).notNull().unique(),

    // Identity (CNIC)
    nationalId: varchar("national_id", { length: 32 }).notNull().unique(), // CNIC 12345-1234567-1
    cnicIssueDate: date("cnic_issue_date", { mode: "string" }),
    cnicExpiryDate: date("cnic_expiry_date", { mode: "string" }),
    ntn: varchar("ntn", { length: 20 }).notNull().default(""),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    fatherName: text("father_name").notNull().default(""),
    gender: varchar("gender", { length: 12 }).notNull(),
    dateOfBirth: date("date_of_birth", { mode: "string" }).notNull(),

    // Contact
    phone: varchar("phone", { length: 32 }).notNull().default(""), // mobile number
    email: text("email").notNull().default(""),

    // Addresses
    permanentStreet: varchar("permanent_street", { length: 64 }).notNull().default(""),
    permanentHouse: varchar("permanent_house", { length: 64 }).notNull().default(""),
    permanentAddress: text("permanent_address").notNull().default(""),
    currentStreet: varchar("current_street", { length: 64 }).notNull().default(""),
    currentHouse: varchar("current_house", { length: 64 }).notNull().default(""),
    currentAddress: text("current_address").notNull().default(""),

    // Residence (Pakistan / abroad)
    residence: varchar("residence", { length: 12 }).notNull().default("pakistan"),
    abroadCountry: text("abroad_country").notNull().default(""),
    abroadCity: text("abroad_city").notNull().default(""),

    // Background
    education: varchar("education", { length: 48 }).notNull().default(""),
    occupation: text("occupation").notNull().default(""),
    businessName: text("business_name").notNull().default(""),

    // Disability (معذوری)
    isDisabled: boolean("is_disabled").notNull().default(false),
    disabilityType: varchar("disability_type", { length: 48 }).notNull().default(""),
    disabilityNote: text("disability_note").notNull().default(""),

    // Family & electoral assignment
    familyNo: varchar("family_no", { length: 24 }).notNull().default(""),
    constituencyId: integer("constituency_id")
      .notNull()
      .references(() => constituencies.id, { onDelete: "restrict" }),
    pollingStationId: integer("polling_station_id").references(() => pollingStations.id, { onDelete: "set null" }),
    memberSince: date("member_since", { mode: "string" }),

    // Lifecycle
    status: varchar("status", { length: 16 }).notNull().default("pending"),
    dateOfDeath: date("date_of_death", { mode: "string" }),
    hasVoted: boolean("has_voted").notNull().default(false),
    votedAt: timestamp("voted_at"),

    // Verification
    nadraStatus: varchar("nadra_status", { length: 16 }).notNull().default("unverified"),
    nadraVerifiedAt: timestamp("nadra_verified_at"),
    nadraReference: varchar("nadra_reference", { length: 64 }).notNull().default(""),
    nadraMode: varchar("nadra_mode", { length: 12 }).notNull().default(""),
    hasFacePhoto: boolean("has_face_photo").notNull().default(false),
    hasThumb: boolean("has_thumb").notNull().default(false),
    biometricStatus: varchar("biometric_status", { length: 16 }).notNull().default("not_enrolled"),
    biometricCheckedAt: timestamp("biometric_checked_at"),
    biometricMethod: varchar("biometric_method", { length: 12 }).notNull().default(""),

    registeredAt: timestamp("registered_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("voters_constituency_idx").on(t.constituencyId),
    index("voters_station_idx").on(t.pollingStationId),
    index("voters_status_idx").on(t.status),
    index("voters_last_name_idx").on(t.lastName),
    index("voters_family_idx").on(t.familyNo),
  ],
);

export const voterMedia = pgTable(
  "voter_media",
  {
    id: serial("id").primaryKey(),
    voterId: integer("voter_id")
      .notNull()
      .references(() => voters.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 8 }).notNull(), // face | thumb
    mime: varchar("mime", { length: 32 }).notNull(),
    size: integer("size").notNull(),
    data: bytea("data").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [unique("voter_media_voter_kind").on(t.voterId, t.kind)],
);

export const familyMembers = pgTable(
  "family_members",
  {
    id: serial("id").primaryKey(),
    voterId: integer("voter_id")
      .notNull()
      .references(() => voters.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    relation: varchar("relation", { length: 24 }).notNull(),
    cnic: varchar("cnic", { length: 32 }).notNull().default(""),
    dateOfBirth: date("date_of_birth", { mode: "string" }),
    linkedVoterId: integer("linked_voter_id").references(() => voters.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("family_members_voter_idx").on(t.voterId)],
);

export const voterTransfers = pgTable(
  "voter_transfers",
  {
    id: serial("id").primaryKey(),
    voterId: integer("voter_id")
      .notNull()
      .references(() => voters.id, { onDelete: "cascade" }),
    fromConstituencyId: integer("from_constituency_id")
      .notNull()
      .references(() => constituencies.id, { onDelete: "restrict" }),
    toConstituencyId: integer("to_constituency_id")
      .notNull()
      .references(() => constituencies.id, { onDelete: "restrict" }),
    fromStationId: integer("from_station_id"),
    toStationId: integer("to_station_id"),
    reason: varchar("reason", { length: 32 }).notNull(),
    remarks: text("remarks").notNull().default(""),
    effectiveDate: date("effective_date", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("voter_transfers_voter_idx").on(t.voterId)],
);

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  action: varchar("action", { length: 32 }).notNull(),
  entity: varchar("entity", { length: 32 }).notNull(),
  entityId: integer("entity_id"),
  description: text("description").notNull(),
  actor: varchar("actor", { length: 80 }).notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Constituency = typeof constituencies.$inferSelect;
export type PollingStation = typeof pollingStations.$inferSelect;
export type Voter = typeof voters.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;

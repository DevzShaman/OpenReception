export type Fields = Record<string, string>;
export type Rights = Record<string, string[]>;
export type Config = {
  datePattern?: string;
  clock?: string;
  weekStart?: string;
  zone?: string;
  grouping?: string;
  groups?: Record<string, Rights>;
  extras?: Record<string, import("./forms").Extra[]>;
  "Print fields"?: string;
  "Print header"?: string;
  Organization: string;
  backupLocation?: string;
  backupHours?: number;
  backupKeep?: number;
  backupExit?: boolean;
  Industry: string;
  Host: string;
  Entity: string;
  Prefix: string;
  Desk: string;
  Hours: string;
  Currency: string;
  Logo?: string;
  "Print footer"?: string;
  modules: Record<string, boolean>;
  fields: Fields;
  labels: Fields;
};
export type Row = {
  kind: string;
  id: number;
  created: string;
  updated: string;
  owner: string;
  deleted: number;
  data: Fields;
};
export type Account = {
  rights: Rights;
  active: boolean;
  Receptionist: string;
  Shift: string;
  "Employee ID": string;
  PIN?: string;
};
export type State = {
  user?: string;
  org: string;
  people: { name: string; id: string; shift: string }[];
  setup: boolean;
  draft?: Config;
  backupError?: boolean;
  name: string;
  cfg: Config;
  admin: boolean;
  demo: boolean;
  rows: Row[];
  accounts: Account[];
  audit: Row[];
  rights: Rights;
};
export const schema: Record<string, [string, string]> = {
  Visits: [
    "Phone,Category,Assigned,Department,Purpose,Company,Email,Address,Expected,Vehicle",
    "Checked in,Checked out",
  ],
  Appointments: [
    "Assigned,Start,End,Phone,Department,Purpose",
    "Scheduled,Confirmed,Arrived,Waiting,In progress,Completed,Cancelled,No-show,Rescheduled",
  ],
  Queue: [
    "Assigned,Department,Priority,Phone",
    "Waiting,Called,Held,Skipped,Completed,Cancelled",
  ],
  Calls: [
    "Phone,Direction,Company,Duration,Assigned,Department,Purpose,Due",
    "Callback,Missed,Completed",
  ],
  Couriers: [
    "Tracking,Carrier,Direction,Sender,Recipient,Department,Storage,Due,Acknowledgment",
    "Received,Dispatched,Collected",
  ],
  Documents: [
    "Reference,Direction,Category,Sender,Recipient,Assigned,Department,Classification,Due,Acknowledgment",
    "Pending,Received,Dispatched,Delivered",
  ],
  Contacts: ["Phone,Email,Address,Company,Category,Tags", "Active,Archived"],
  Enquiries: [
    "Phone,Source,Category,Priority,Assigned,Department,Due",
    "Open,Follow up,Converted,Closed",
  ],
  Employees: [
    "Employee ID,Department,Designation,Phone,Email,Extension,Location,Hours",
    "Available,Busy,Away,Inactive",
  ],
  Departments: ["Phone,Location,Extension", "Open,Closed"],
  Rooms: ["Capacity,Location,Facilities", "Available,Unavailable"],
  Bookings: [
    "Assigned,Start,End,Organizer,Attendees,Purpose",
    "Reserved,Completed,Cancelled",
  ],
  Tasks: ["Due,Priority,Assigned", "Pending,Completed,Cancelled"],
  Notes: ["Category,Assigned", "Current,Pinned,Archived"],
  "Lost and found": [
    "Category,Location,Reported by,Found by,Storage,Claimant,Acknowledgment",
    "Lost,Found,Claimed",
  ],
  Restrictions: ["Phone,Reason,Expiry,Review", "Active,Removed"],
  Services: ["Price,Tax %", "Active,Inactive"],
  Bills: ["Service,Price,Quantity,Discount,Tax %", "Due,Paid"],
  Payments: ["Bill ID,Amount,Method", "Received,Refund"],
  Cash: ["Opening,Counted,Assigned", "Open,Reconciled"],
  Shifts: ["Handover", "Active,Ended"],
};
export const profiles = [
  [
    "Doctor’s clinic",
    "Patient",
    "Doctor",
    "Consultation,Visit type",
    "Queue Bills Payments Services Cash",
  ],
  [
    "Hospital",
    "Patient",
    "Doctor",
    "Ward,Attendant",
    "Queue Bills Payments Services Cash Documents",
  ],
  [
    "Corporate office",
    "Visitor",
    "Employee",
    "Badge",
    "Rooms Bookings Couriers Documents",
  ],
  [
    "Construction company",
    "Contractor",
    "Site manager",
    "Site,Permit",
    "Documents Couriers Enquiries",
  ],
  [
    "Real estate office",
    "Buyer",
    "Agent",
    "Property,Budget",
    "Enquiries Rooms Bookings",
  ],
  [
    "Legal office",
    "Client",
    "Advocate",
    "Matter reference",
    "Documents Enquiries",
  ],
  [
    "Educational institution",
    "Parent",
    "Teacher",
    "Student,Class",
    "Enquiries Documents",
  ],
  [
    "Factory and warehouse",
    "Driver",
    "Supervisor",
    "Material,Gate",
    "Couriers Documents",
  ],
  [
    "Hotel and guest house",
    "Guest",
    "Manager",
    "Room,Reservation",
    "Enquiries Couriers",
  ],
  ["Other business", "Visitor", "Host", "Reference", "Enquiries"],
  ["Custom profile", "Visitor", "Host", "", ""],
];
export const modules = Object.keys(schema).filter((k) => k != "Shifts");
export const operations = [
  "view",
  "create",
  "edit",
  "delete",
  "restore",
  "export",
  "print",
  "sensitive",
  "approve",
  "refund",
];
export function defaults(i: number, all = false) {
  const [Industry, Entity, Host, fields, extra] = profiles[i];
  return {
    Industry,
    Entity,
    Host,
    Organization: "",
    Currency: "INR",
    Desk: "Front desk",
    Prefix: "VIS",
    Hours: "09:00 – 18:00",
    modules: Object.fromEntries(
      modules.map((k) => [
        k,
        all ||
          [
            "Visits",
            "Appointments",
            "Contacts",
            "Calls",
            "Tasks",
            "Notes",
            "Employees",
            "Departments",
            ...extra.split(" "),
            ...(i === 8 ? ["Lost and found"] : []),
          ].includes(k),
      ]),
    ),
    fields: { Visits: fields },
    labels: {},
  } as unknown as Config;
}
export const rights = Object.fromEntries(
  modules.map((k) => [
    k,
    k === "Restrictions" ? ["view"] : ["view", "create", "edit", "print"],
  ]),
);
export function demo() {
  let cfg = defaults(0, true);
  cfg.Organization = "Riverbend Family Clinic";
  const today = localDate();
  const seed = modules
    .filter((k) => !["Payments", "Restrictions"].includes(k))
    .map((kind, i) => ({
      kind,
      data: {
        Name: [
          "Mira Shah",
          "Neha Rao",
          "Aarav Sen",
          "Ali Khan",
          "Lab parcel",
          "Referral letter",
          "Nina Roy",
          "Room enquiry",
          "Dr Iyer",
          "Outpatient",
          "Room 2",
          "Team review",
          "Check supplies",
          "Shift briefing",
          "Blue umbrella",
          "Consultation",
          "Aarav Sen",
          "Drawer",
        ][i],
        Assigned: kind === "Bookings" ? "Room 2" : "Dr Iyer",
        Status: schema[kind][1].split(",")[0],
        ...(["Appointments", "Bookings"].includes(kind)
          ? { Start: today + "T11:00", End: today + "T11:30" }
          : {}),
        ...(kind === "Cash" ? { Opening: "0" } : {}),
        ...(kind === "Bills"
          ? { Price: "500", Discount: "0", "Tax %": "0", Quantity: "1" }
          : {}),
      },
    }));
  return { op: "demo", cfg, seed };
}
export function localDate() {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export function fields(cfg: Config, k: string) {
  return Array.from(
    new Set(
      [
        "Name",
        ...schema[k][0].split(","),
        ...(cfg.fields[k] || "")
          .split(",")
          .map((x) => x.trim().replace(/\*$/, "")),
        "Notes",
      ].filter(Boolean),
    ),
  );
}
export function visitorLabel(c: Config) {
  return /^(receptionist|admin|administrator)$/i.test(c.Entity.trim())
    ? "Visitor"
    : c.Entity || "Visitor";
}
export function title(cfg: Config, k: string) {
  return (
    cfg.labels[k] ||
    (k === "Visits"
      ? visitorLabel(cfg) + " register"
      : k === "Employees"
        ? (/^(admin|administrator)$/i.test(cfg.Host.trim())
            ? "Employee"
            : cfg.Host) + " directory"
        : k)
  );
}
export function code(c: Config, r: Row) {
  return (
    (r.kind === "Visits"
      ? c.Prefix
      : r.kind === "Queue"
        ? "T"
        : r.kind.slice(0, 3).toUpperCase()) +
    "-" +
    String(r.id).padStart(4, "0")
  );
}
export const orgFields = [
  "Organization",
  "Desk",
  "Address",
  "Phone",
  "Email",
  "Website",
  "Registration",
  "Working days",
  "Hours",
  "Holidays",
  "Currency",
  "Entity",
  "Host",
  "Prefix",
  "Print header",
  "Print fields",
  "Print footer",
];
export const choices: Record<string, string[]> = {
  Priority: ["Normal", "High"],
  Direction: ["Incoming", "Outgoing", "Missed"],
  Classification: ["Ordinary", "Confidential"],
  Method: [
    "Cash",
    "UPI",
    "Debit card",
    "Credit card",
    "Bank transfer",
    "Cheque",
    "Other",
  ],
};

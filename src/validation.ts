import { tr } from "./translations";
import type { Fields } from "./model";
let sequence = 0;
function clear(el: HTMLElement) {
  const id = el.dataset.errorId;
  if (!id) return;
  document.getElementById(id)?.remove();
  delete el.dataset.errorId;
  el.removeAttribute("aria-errormessage");
  el.removeAttribute("aria-invalid");
}
export function issue(el: HTMLElement | null, message: string, focus = true) {
  if (!el) return false;
  clear(el);
  const node = document.createElement("span");
  node.id = "field-error-" + ++sequence;
  node.className = "field-error";
  node.role = "alert";
  node.textContent = tr(message);
  el.dataset.errorId = node.id;
  el.setAttribute("aria-invalid", "true");
  el.setAttribute("aria-errormessage", node.id);
  el.after(node);
  if (focus) {
    for (
      let group = el.closest("details");
      group;
      group = group.parentElement?.closest("details") ?? null
    )
      group.open = true;
    el.focus();
    el.scrollIntoView({ block: "nearest" });
  }
  return true;
}
export function field(name: string, root: ParentNode = document) {
  return (
    Array.from(root.querySelectorAll<HTMLElement>("[data-field]")).find(
      (el) => el.dataset.field === name,
    ) ?? null
  );
}
let invalid = false;
document.addEventListener(
  "invalid",
  (e) => {
    const el = e.target;
    if (
      el instanceof HTMLInputElement ||
      el instanceof HTMLSelectElement ||
      el instanceof HTMLTextAreaElement
    ) {
      e.preventDefault();
      issue(el, el.validationMessage, !invalid);
      invalid = true;
      queueMicrotask(() => (invalid = false));
    }
  },
  true,
);
for (const event of ["input", "change"])
  document.addEventListener(
    event,
    (e) => {
      if (e.target instanceof HTMLElement) clear(e.target);
    },
    true,
  );
export function recordIssue(
  k: string,
  d: Fields,
  keys: string[],
  required: string[],
  items: number,
) {
  const get = (x: string) => String(d[x] ?? "").trim();
  for (const x of keys) {
    if ((x === "Name" || required.includes(x)) && !get(x))
      return [x, "Required"];
  }
  if (["Bookings", "Appointments"].includes(k) && d.Status !== "Cancelled") {
    for (const x of ["Assigned", "Start", "End"])
      if (!get(x)) return [x, "Required"];
    if (get("End") <= get("Start")) return ["End", "End must be after start."];
  }
  if (k === "Payments" && !get("Method"))
    return ["Method", "Choose a payment method."];
  if (k === "Payments" && d.Status === "Refund" && !get("Notes"))
    return ["Notes", "Enter the refund reason."];
  if (k === "Payments" && !/^[1-9]\d*$/.test(get("Bill ID")))
    return ["Bill ID", "Choose a bill."];
  for (let i = 1; i <= items; i++) {
    const suffix = i === 1 ? "" : " " + i;
    for (const x of keys) {
      if (
        ![
          "Opening",
          "Counted",
          "Price",
          "Discount",
          "Tax %",
          "Amount",
          "Quantity",
        ].includes(x)
      )
        continue;
      const key = x + suffix,
        v = get(key);
      if (x === "Quantity") {
        if (!/^\d+$/.test(v) || +v < 1 || +v > 10000)
          return [key, "Enter a quantity from 1 to 10,000."];
      } else if (!/^\d+(\.\d{1,2})?$/.test(v) || +v > 100000000)
        return [
          key,
          "Enter a nonnegative amount with up to two decimal places.",
        ];
      else if (x === "Tax %" && +v > 100)
        return [key, "Tax cannot exceed 100%."];
      else if (x === "Amount" && +v === 0)
        return [key, "Enter an amount above zero."];
    }
    if (
      k === "Bills" &&
      +get("Discount" + suffix) >=
        +get("Quantity" + suffix) * +get("Price" + suffix)
    )
      return [
        "Discount" + suffix,
        "Discount must be less than the line total.",
      ];
  }
}

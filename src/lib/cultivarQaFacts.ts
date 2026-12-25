// Keep references attached to the exact fact. Never ask a model to infer
// attribution from a profile-wide bibliography or write the displayed answer.
export function cultivarFacts(context: string) {
  const fields = new Map(
    context.split("\n").map((line) => {
      const index = line.indexOf(": ");
      return [line.slice(0, index), line.slice(index + 2)] as const;
    }),
  );
  const name = fields.get("Cultivar") ?? "";
  const sources = fields.get("Source keys") ?? "";
  const facts = new Map<string, string>();
  function add(id: string, field: string, label: string, keys: string[]) {
    const value = fields.get(field);
    if (!value || /^(unknown|information limited|not sourced)$/i.test(value)) return;
    if (keys.some((key) => !sources.includes("[" + key + "]"))) return;
    const citations = keys.length
      ? keys.map((key) => "[" + key + "]").join(" ")
      : "(Verdant profile)";
    facts.set(id, name + " " + label + ": " + value + " " + citations + ".");
  }

  if (sources.includes("[sd-danko-top-ten-2005]")) {
    // sourDieselVerifiedProfile.ts: flowering, lineageClaims and terpeneSourceKey.
    add("window", "Reported flower window", "reported timing", ["sd-danko-top-ten-2005"]);
    add("lineage", "Reported lineage", "reported lineage", [
      "sd-sourdiesel-com",
      "sd-leaf-nation-2023",
    ]);
    add("terpenes", "Commonly reported terpene directions", "reported terpenes", [
      "sd-sourdiesel-com",
    ]);
    // Editorial metadata has no individual external source assignment.
    add("cycle", "Life cycle (reported)", "reported life cycle", []);
    add("difficulty", "Reported difficulty", "reported difficulty", []);
    add("breeder", "Reported breeder/source", "reported source", []);
    add("aliases", "Also searched as", "search aliases", []);
  } else {
    const key = sources.match(/\[([a-z0-9-]+-public-profile|sour-stomper-product-info)\]/)?.[1];
    if (!key) return { name, facts };
    const profile = [key];
    add("window", "Reported flower window", "reported timing", profile);
    add("lineage", "Reported lineage", "reported lineage", profile);
    add("terpenes", "Commonly reported terpene directions", "reported terpenes", profile);
    add("breeder", "Reported breeder/source", "reported source", profile);
    add("cycle", "Life cycle (reported)", "reported life cycle", profile);
    add("difficulty", "Reported difficulty", "reported difficulty", profile);
    add("classification", "Market classification (reported)", "reported classification", profile);
    add("aliases", "Also searched as", "search aliases", profile);
  }
  return { name, facts };
}

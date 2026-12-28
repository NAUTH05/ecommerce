import { defaults } from "../../shared/store.js";
import { addLicensePresets } from "../../shared/licensing.js";
import {
  agreementMetadata,
  agreementText,
  licensingContact,
} from "../../shared/licenseAgreement.js";
import { ensure, settings } from "../../server/domain.js";
export const creatorProductIds = [
  "modular-tactical-backpack",
  "modular-tactical-battle-belt",
  "modular-tactical-combat-boots",
  "modular-tactical-carrier",
  "vesper-cyber-wings",
  "vesper-v2-ascension",
];
export function licenseSetupPlan(store, products) {
  ensure(!store || store.kind === "digital", "Store settings ID is reserved.");
  const config = settings.parse({
    ...defaults,
    ...store,
    contactEmail: store?.contactEmail || licensingContact,
    policies: {
      ...defaults.policies,
      ...store?.policies,
      license: agreementText,
    },
    licenseAgreement: { ...agreementMetadata },
  });
  const settingsChanged =
    !store ||
    store.policies?.license !== agreementText ||
    Object.keys(agreementMetadata).some(
      (key) => store.licenseAgreement?.[key] !== agreementMetadata[key],
    ) ||
    config.contactEmail !== store.contactEmail;
  const listings = products.map(({ id, data }) => {
    ensure(creatorProductIds.includes(id), "Unexpected product ID.");
    if (!data || data.kind !== "digital" || data.status !== "draft")
      return { id, title: data?.title || id, action: "preserve" };
    const licenses = addLicensePresets(data.licenses || []);
    ensure(licenses.length <= 20, "Too many product licenses.");
    return {
      id,
      title: data.title,
      action:
        licenses.length === (data.licenses || []).length
          ? "preserve"
          : "add draft licenses",
      licenses,
    };
  });
  return { settings: config, settingsChanged, products: listings };
}

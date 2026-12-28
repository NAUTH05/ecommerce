export const emptyAgreementMetadata = {
  version: "",
  effectiveDate: "",
  licensor: "",
};
export const licensePresets = [
  {
    id: "personal",
    name: "Personal License",
    restrictions:
      "Personal and non-commercial projects, private VRChat avatars, personal modifications and standard monetized videos or livestreams are permitted. No paid commissions, commercial games, asset sharing, or public or cloneable avatars. No standalone resale, AI training or NFTs. Subject to the NAUTH Digital Asset License Agreement.",
  },
  {
    id: "commercial",
    name: "Commercial License",
    restrictions:
      "Includes Personal License permissions, paid commissions, commercial projects and substantially developed avatars. The asset must be integrated and must not be the sole or primary product being resold. Take reasonable measures against extraction. Editable source files require every recipient to hold an appropriate license or written authorization. Creator attribution is required for commercial digital products. Public or cloneable avatars require separate written permission. No standalone resale, AI training or NFTs. Shared team or studio use requires a separate agreement. Subject to the NAUTH Digital Asset License Agreement.",
  },
];
export const isLicensePriced = (license) =>
  !!license &&
  license.pricingConfigured !== false &&
  Number.isSafeInteger(license.extraPrice) &&
  license.extraPrice >= 0;
export const hasLicensePreset = (licenses, preset) =>
  licenses.some(
    (license) =>
      license.tier === preset.id ||
      license.id === preset.id ||
      [preset.id, preset.name.toLowerCase()].includes(
        license.name.trim().toLowerCase(),
      ),
  );
export function createLicensePreset(tier) {
  const preset = licensePresets.find((item) => item.id === tier);
  if (!preset) throw Error("Unknown license preset.");
  return {
    ...preset,
    tier,
    extraPrice: 0,
    pricingConfigured: false,
  };
}
export function addLicensePresets(licenses) {
  return [
    ...licenses,
    ...licensePresets
      .filter((preset) => !hasLicensePreset(licenses, preset))
      .map((preset) => createLicensePreset(preset.id)),
  ];
}

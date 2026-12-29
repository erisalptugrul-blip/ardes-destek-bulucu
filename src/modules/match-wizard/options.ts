import { getFormOptions } from "@/modules/company/queries";
import { loadFactReferences } from "@/modules/matching/service";
import { dataController } from "@/modules/leads/config";
import type { WizardOptions } from "./components/Steps";

/** Formun il, NACE ve ek soru seçenekleri (ana sayfa ve /eslestir ortak kullanır) */
export async function getWizardOptions(now: Date): Promise<WizardOptions> {
  const [options, refs] = await Promise.all([getFormOptions(), loadFactReferences(now)]);
  return {
    provinces: options.provinces.map((p) => ({ ...p, region: refs.regionByProvince[p.code] ?? null })),
    naceCodes: options.naceGroups.flatMap((g) => g.codes),
    extraFields: options.extraFields.map((f) => ({ name: f.name, label: f.label, dataType: f.dataType, unit: f.unit, description: f.description })),
    smeThresholds: refs.smeThresholds,
    leadForm: dataController() !== null,
  };
}

import { describe, expect, it } from "vitest"

import { createReport } from "./report"
import type { FormState } from "./types"

// Figure 4 in Etminan et al. 2015: 13 points for repair, 7 for conservative management.
const publishedCase: FormState = {
  age: 47,
  population: "na_eur_non_finnish",
  riskFactors: ["hypertension"],
  maximumDiameter: 7.6,
  morphology: ["irregular_lobulated", "hw_ratio_gt_1.6"],
  location: "acom_pcom",
  aneurysmComplexity: "low_complexity",
}

// 3 (age) to 6 (age, constant)
const base: FormState = {
  age: 50,
  population: "na_eur_non_finnish",
  maximumDiameter: 3,
  location: "ica",
  aneurysmComplexity: "low_complexity",
}

describe("createReport", () => {
  it("reports a treatment recommendation", () => {
    expect(createReport(publishedCase, "de")).toBe(
      "Der UIATS beträgt 13 (Behandlung) zu 7 (konservativ) und empfiehlt somit eine Behandlung. Der PHASES-Score beträgt 8 (geschätztes 5-Jahres-Rupturrisiko: 3,2 %).",
    )
    expect(createReport(publishedCase, "en")).toBe(
      "The UIATS is 13 (treatment) to 7 (conservative) and therefore recommends treatment. The PHASES score is 8 (estimated 5-year risk of rupture: 3.2%).",
    )
  })

  it("reports a conservative recommendation", () => {
    expect(createReport(base, "de")).toBe(
      "Der UIATS beträgt 3 (Behandlung) zu 6 (konservativ) und empfiehlt somit ein konservatives Vorgehen. Der PHASES-Score beträgt 0 (geschätztes 5-Jahres-Rupturrisiko: 0,4 %).",
    )
    expect(createReport(base, "en")).toContain(
      "The UIATS is 3 (treatment) to 6 (conservative) and therefore recommends conservative management.",
    )
  })

  it.each<[string, FormState, string]>([
    ["two points towards conservative", { symptoms: ["seizures"] }, "4 (Behandlung) zu 6"],
    ["a tie", { riskFactors: ["smoker"] }, "6 (Behandlung) zu 6"],
    ["two points towards treatment", { riskFactors: ["smoker", "hypertension"] }, "8 (Behandlung) zu 6"],
  ])("reports no definitive recommendation for %s", (_, change, scores) => {
    const formState = { ...base, ...change }
    expect(createReport(formState, "de")).toContain(
      `${scores} (konservativ) und ergibt somit keine eindeutige Empfehlung (Punktdifferenz ≤ 2); sowohl eine Behandlung als auch ein konservatives Vorgehen sind vertretbar.`,
    )
    expect(createReport(formState, "en")).toContain(
      "does not yield a definitive recommendation (point difference ≤ 2); either treatment or conservative management could be supported.",
    )
  })

  it("recommends treatment from a three-point lead", () => {
    expect(
      createReport({ ...base, riskFactors: ["smoker", "family"] }, "de"),
    ).toContain("9 (Behandlung) zu 6 (konservativ) und empfiehlt somit eine Behandlung.")
  })

  it("reports PHASES alone while UIATS is incomplete", () => {
    const formState = { ...base, aneurysmComplexity: undefined }
    expect(createReport(formState, "de")).toBe(
      "Der UIATS ist nicht bestimmbar (fehlende Angaben: Komplexität). Der PHASES-Score beträgt 0 (geschätztes 5-Jahres-Rupturrisiko: 0,4 %).",
    )
    expect(createReport(formState, "en")).toContain(
      "The UIATS cannot be determined (missing information: complexity).",
    )
  })

  it.each<FormState>([
    {},
    { ...base, age: undefined },
    { ...base, population: undefined },
    { ...base, maximumDiameter: undefined },
    { ...base, maximumDiameter: 0 },
    { ...base, location: undefined },
  ])("creates no report while PHASES is incomplete: %o", (formState) => {
    expect(createReport(formState, "de")).toBeNull()
    expect(createReport(formState, "en")).toBeNull()
  })

  it("withholds both scores below 18 years only", () => {
    expect(createReport({ ...base, age: 17 }, "de")).toBe(
      "Der UIATS ist bei einem Alter unter 18 Jahren nicht anwendbar. Der PHASES-Score wird bei einem Alter unter 18 Jahren nicht angegeben.",
    )
    expect(createReport({ ...base, age: 17 }, "en")).toBe(
      "The UIATS is not applicable to patients younger than 18 years. The PHASES score is not reported for patients younger than 18 years.",
    )
    expect(createReport({ ...base, age: 18 }, "de")).toContain("Der UIATS beträgt")
  })

  it("flags the Inuit population for PHASES", () => {
    const formState: FormState = { ...base, population: "inuit" }
    expect(createReport(formState, "de")).toContain(
      "Die Population der Inuit ist im PHASES-Score nicht abgebildet und wurde mit 0 Punkten gewertet.",
    )
    expect(createReport(formState, "en")).toContain(
      "The Inuit population is not represented in the PHASES score and was assigned 0 points.",
    )
  })

  it("limits the assessment to one aneurysm if there are several", () => {
    const formState: FormState = {
      ...base,
      otherUiatsFactors: ["multiple_aneurysms"],
    }
    expect(createReport(formState, "de")).toContain(
      "Bei multiplen Aneurysmen bezieht sich die Bewertung nur auf das hier beurteilte Aneurysma.",
    )
    expect(createReport(formState, "en")).toContain(
      "this assessment applies only to the aneurysm evaluated here.",
    )
  })
})

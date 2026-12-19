import { calculatePhasesScore } from "./phases"
import type { FormState } from "./types"
import { calculateUiatsRecommendation, calculateUiatsScores } from "./uiats"

export type ReportLanguage = "de" | "en"

type RequiredField =
  | "age"
  | "population"
  | "maximumDiameter"
  | "location"
  | "aneurysmComplexity"

const PHASES_FIELDS: RequiredField[] = [
  "age",
  "population",
  "maximumDiameter",
  "location",
]
// Life expectancy is optional: UIATS only scores it for chronic or malignant disease.
const UIATS_FIELDS: RequiredField[] = [...PHASES_FIELDS, "aneurysmComplexity"]

const MINIMUM_AGE = 18

const texts = {
  de: {
    fields: {
      age: "Alter",
      population: "Population",
      maximumDiameter: "maximaler Durchmesser",
      location: "Lokalisation",
      aneurysmComplexity: "Komplexität",
    } satisfies Record<RequiredField, string>,
    uiats: {
      score: (intervention: number, conservative: number) =>
        `Der UIATS beträgt ${intervention} (Behandlung) zu ${conservative} (konservativ)`,
      interventional: "und empfiehlt somit eine Behandlung.",
      conservative: "und empfiehlt somit ein konservatives Vorgehen.",
      "not-definitive":
        "und ergibt somit keine eindeutige Empfehlung (Punktdifferenz ≤ 2); sowohl eine Behandlung als auch ein konservatives Vorgehen sind vertretbar.",
      missing: (fields: string) =>
        `Der UIATS ist nicht bestimmbar (fehlende Angaben: ${fields}).`,
      minor: "Der UIATS ist bei einem Alter unter 18 Jahren nicht anwendbar.",
    },
    phases: {
      score: (score: number, risk: string) =>
        `Der PHASES-Score beträgt ${score} (geschätztes 5-Jahres-Rupturrisiko: ${risk.replace(".", ",").replace("%", " %")}).`,
      minor:
        "Der PHASES-Score wird bei einem Alter unter 18 Jahren nicht angegeben.",
      inuit:
        "Die Population der Inuit ist im PHASES-Score nicht abgebildet und wurde mit 0 Punkten gewertet.",
    },
    multiple:
      "Bei multiplen Aneurysmen bezieht sich die Bewertung nur auf das hier beurteilte Aneurysma.",
  },
  en: {
    fields: {
      age: "age",
      population: "population",
      maximumDiameter: "maximum diameter",
      location: "location",
      aneurysmComplexity: "complexity",
    } satisfies Record<RequiredField, string>,
    uiats: {
      score: (intervention: number, conservative: number) =>
        `The UIATS is ${intervention} (treatment) to ${conservative} (conservative)`,
      interventional: "and therefore recommends treatment.",
      conservative: "and therefore recommends conservative management.",
      "not-definitive":
        "and therefore does not yield a definitive recommendation (point difference ≤ 2); either treatment or conservative management could be supported.",
      missing: (fields: string) =>
        `The UIATS cannot be determined (missing information: ${fields}).`,
      minor: "The UIATS is not applicable to patients younger than 18 years.",
    },
    phases: {
      score: (score: number, risk: string) =>
        `The PHASES score is ${score} (estimated 5-year risk of rupture: ${risk}).`,
      minor:
        "The PHASES score is not reported for patients younger than 18 years.",
      inuit:
        "The Inuit population is not represented in the PHASES score and was assigned 0 points.",
    },
    multiple:
      "As multiple aneurysms are present, this assessment applies only to the aneurysm evaluated here.",
  },
}

function getMissingFields(formState: FormState, fields: RequiredField[]) {
  return fields.filter((field) => {
    const value = formState[field]
    return typeof value === "number" ? value <= 0 : !value
  })
}

// PHASES needs a subset of the UIATS fields, so null means neither score can be determined.
export function createReport(
  formState: FormState,
  language: ReportLanguage,
): string | null {
  const text = texts[language]
  const isMinor =
    formState.age !== undefined &&
    formState.age > 0 &&
    formState.age < MINIMUM_AGE

  if (isMinor) {
    return `${text.uiats.minor} ${text.phases.minor}`
  }

  const missingPhases = getMissingFields(formState, PHASES_FIELDS)
  const missingUiats = getMissingFields(formState, UIATS_FIELDS)
  if (missingPhases.length > 0) return null

  const listFields = (fields: RequiredField[]) =>
    fields.map((field) => text.fields[field]).join(", ")
  const sentences: string[] = []

  if (missingUiats.length > 0) {
    sentences.push(text.uiats.missing(listFields(missingUiats)))
  } else {
    const scores = calculateUiatsScores(formState)
    sentences.push(
      `${text.uiats.score(scores.intervention, scores.conservative)} ${text.uiats[calculateUiatsRecommendation(scores)]}`,
    )
  }

  const { score, risk } = calculatePhasesScore(formState)
  sentences.push(text.phases.score(score, risk))
  if (formState.population === "inuit") sentences.push(text.phases.inuit)

  if (formState.otherUiatsFactors?.includes("multiple_aneurysms")) {
    sentences.push(text.multiple)
  }

  return sentences.join(" ")
}

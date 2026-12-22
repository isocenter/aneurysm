"use client"

import { useRef, useState } from "react"
import { Check, Copy } from "lucide-react"

import { createReport, type ReportLanguage } from "@/lib/report"
import type { FormState } from "@/lib/types"

const languages: { value: ReportLanguage; label: string }[] = [
  { value: "de", label: "German" },
  { value: "en", label: "English" },
]

export function ReportSection({ formState }: { formState: FormState }) {
  return (
    <section className="mx-auto mt-8 max-w-[1200px] px-4 sm:px-8">
      <h2 className="mb-1 text-xl font-bold">Report text</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        Unchecked boxes count as absent. UIATS applies to saccular aneurysms
        only. Check the text before using it in a report.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {languages.map(({ value, label }) => (
          <ReportCard
            key={value}
            language={value}
            label={label}
            report={createReport(formState, value)}
          />
        ))}
      </div>
    </section>
  )
}

type ReportCardProps = {
  language: ReportLanguage
  label: string
  report: string | null
}

function ReportCard({ language, label, report }: ReportCardProps) {
  const textRef = useRef<HTMLParagraphElement>(null)
  const [result, setResult] = useState<{
    report: string
    copied: boolean
  } | null>(null)
  const status = result?.report === report ? result : null

  const handleCopy = async () => {
    if (!report) return

    try {
      await navigator.clipboard.writeText(report)
      setResult({ report, copied: true })
    } catch {
      // The clipboard API is unavailable without HTTPS.
      if (textRef.current) {
        window.getSelection()?.selectAllChildren(textRef.current)
      }
      setResult({ report, copied: false })
    }
  }

  return (
    <div className="rounded-lg border p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-bold text-muted-foreground">{label}</h3>
        <button
          type="button"
          onClick={handleCopy}
          disabled={!report}
          aria-label={
            status?.copied
              ? `Copied ${label} report text`
              : `Copy ${label} report text`
          }
          className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {status?.copied ? (
            <Check className="size-4" />
          ) : (
            <Copy className="size-4" />
          )}
          {status?.copied ? "Copied" : "Copy"}
        </button>
      </div>
      {report ? (
        <p ref={textRef} lang={language} className="leading-relaxed">
          {report}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Enter age, population, maximum diameter and location for PHASES, plus
          aneurysm complexity for UIATS.
        </p>
      )}
      <p role="status" className="mt-2 text-sm text-muted-foreground empty:hidden">
        {status
          ? status.copied
            ? `${label} report text copied to clipboard.`
            : "Copying failed. The text is selected; copy it manually."
          : ""}
      </p>
    </div>
  )
}

import { ChevronDown } from "lucide-react";

export function ProjectFaqs({ faqs }: { faqs: { question: string; answer: string }[] }) {
  return (
    <div className="space-y-3">
      {faqs.map(({ question, answer }) => (
        <details key={question} name="project-questions" className="group rounded-xl border border-zinc-200 bg-white">
          <summary className="flex cursor-pointer items-center justify-between gap-4 rounded-xl px-6 py-4 font-medium text-zinc-900 hover:bg-zinc-50">
            {question}
            <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-zinc-500 group-open:rotate-180" />
          </summary>
          <p className="px-6 pb-5 leading-relaxed text-zinc-700">{answer}</p>
        </details>
      ))}
    </div>
  );
}

import { Icon } from "@/components/Icon";

const out = "underline underline-offset-2 hover:text-primary";

const QUESTIONS: [string, React.ReactNode][] = [
  [
    "What is an LEI?",
    <>
      A Legal Entity Identifier: a 20-character ID for one company, the same in every country. Think of it as a company registration number
      that works worldwide. An approved issuer checks the company against official records, and the company renews it every year.{" "}
      <a className={out} href="https://www.gleif.org/en/about-lei/introducing-the-legal-entity-identifier-lei" target="_blank" rel="noreferrer">
        More at GLEIF
      </a>
    </>,
  ],
  [
    "What is GLEIF?",
    <>
      The Global Legal Entity Identifier Foundation, the non-profit that runs the LEI system. Its register is public and free, so{" "}
      <a className={out} href="https://search.gleif.org" target="_blank" rel="noreferrer">
        anyone can look a company up
      </a>
      . Drawee reads company names from it. GLEIF does not run or endorse Drawee.
    </>,
  ],
  [
    "My vendor has no LEI. Is it a scam?",
    <>
      No. Many real companies have none: in Indonesia only about 1,050 have an active one (GLEIF, 27 Dec 2026). Drawee cannot check a company
      without an LEI yet. Confirm the address with someone you know there, using a phone number you had before the email.
    </>,
  ],
  [
    "Does an LEI prove the address is theirs?",
    <>
      No. An LEI only says which company it is. Drawee links it to an address after a verifier and the address itself have both signed, and a new
      address has to wait in public. In this testnet demo the addresses are ours, not the companies&apos;.
    </>,
  ],
];

/** The words people get stuck on, for the landing page and /app. */
export const Faq = () => (
  <div className="divide-y divide-line">
    {QUESTIONS.map(([question, answer]) => (
      <details key={question} className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold [&::-webkit-details-marker]:hidden">
          {question}
          <Icon name="chevron-down" className="size-5 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <p className="max-w-[44rem] pb-5 text-ink-2">{answer}</p>
      </details>
    ))}
  </div>
);

import { z } from 'zod';
import { CONDITION_CATEGORIES } from '@/lib/conditionCategories';

/* -------------------------------------------------------------------------- */
/*  Wspólne typy                                                              */
/* -------------------------------------------------------------------------- */

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug: małe litery, cyfry i myślniki (kebab-case).');

const species = z.enum(['dog', 'cat']);

/** Przedział kwot w PLN. Liczby całkowite, max >= min. */
const plnRange = z
  .object({
    min: z.number().int().nonnegative(),
    max: z.number().int().positive(),
  })
  .refine((r) => r.max >= r.min, { message: 'max musi być >= min' });

/* -------------------------------------------------------------------------- */
/*  Kolekcja: breeds                                                          */
/* -------------------------------------------------------------------------- */

const condition = z.object({
  /** Nazwa potoczna, używana w nagłówkach i tabeli. */
  name: z.string().min(3),
  /** Termin medyczny i/lub typowa procedura (łacina, angielski skrót). */
  medicalTerm: z.string().min(3),
  /**
   * Orientacyjne widełki kosztów leczenia w Polsce.
   * Liczby zamiast stringa: pozwalają liczyć "max koszt leczenia", sortować
   * i formatować kwoty jednolicie (font mono, Intl.NumberFormat pl-PL).
   */
  avgTreatmentCostPLN: plnRange,
  /** 'one-off' = jednorazowy zabieg/leczenie, 'annual' = koszt roczny leczenia przewlekłego. */
  costBasis: z.enum(['one-off', 'annual']),
  /** Czy typowa polisa kosztów leczenia zwykle obejmuje to schorzenie. */
  coveredUsually: z.boolean(),
  /** Karencja, wyłączenia, warunki — konkretnie, 1–2 zdania. */
  waitingPeriodNote: z.string().min(10),
  /** Slug strony w klastrze /choroby/ — gdy ustawiony, nazwa w tabeli rasy linkuje do tej strony. */
  conditionSlug: slug.optional(),
});

const faqItem = z.object({
  question: z.string().min(10).max(160),
  answer: z.string().min(40).max(900),
});

export const breedSchema = z.object({
    slug,
    name: z.string().min(2),
    /** Forma w dopełniaczu do nagłówków: "Najczęstsze choroby buldoga francuskiego". */
    nameGenitive: z.string().min(2),
    species,
    sizeCategory: z.enum(['small', 'medium', 'large', 'giant']),
    riskScore: z.number().int().min(1).max(5),
    avgLifespan: z.string().regex(/^\d{1,2}[–-]\d{1,2} lat$/, 'Format: "10–12 lat"'),
    estimatedMonthlyPremiumPLN: plnRange,
    commonConditions: z.array(condition).min(3).max(8),
    owuTraps: z
      .array(
        z.object({
          title: z.string().min(5).max(90),
          detail: z.string().min(40).max(500),
        }),
      )
      .min(2)
      .max(3),
    relatedBreeds: z.array(slug).max(8).default([]),
    /** Inne nazwy i potoczne określenia rasy — używane przez wyszukiwarkę, nie są renderowane. */
    searchAliases: z.array(z.string().min(2)).max(10).default([]),
    faq: z.array(faqItem).min(3).max(4),
    /**
     * Zdjęcie rasy (plik public/images/rasy/[slug].jpg, pobierany skryptem scripts/fetch-breed-photos.mjs).
     * Metadane licencji pozwalają wyświetlić wymagany podpis autora (CC BY / CC BY-SA).
     */
    photo: z
      .object({
        alt: z.string().min(10).max(140),
        credit: z.string().min(2).max(120),
        license: z.string().min(2).max(40),
        licenseUrl: z.url().optional(),
        sourceUrl: z.url(),
        /** Wartość CSS object-position, np. "center 30%", żeby kadr nie ucinał głowy. */
        objectPosition: z.string().regex(/^(center|top|bottom|left|right|\d{1,3}%)( (center|top|bottom|\d{1,3}%))?$/).default('center'),
      })
      .optional(),
    /** Opcjonalne nadpisanie automatycznie generowanych meta tagów. */
    seo: z
      .object({
        title: z.string().max(65).optional(),
        description: z.string().min(70).max(160).optional(),
      })
      .prefault({}),
    /** Data ostatniej weryfikacji danych — trafia do dateModified i do UI. */
    updatedAt: z.coerce.date(),
  });

/* -------------------------------------------------------------------------- */
/*  Kolekcja: insurers                                                        */
/* -------------------------------------------------------------------------- */

const deductible = z.discriminatedUnion('type', [
  z.object({ type: z.literal('none') }),
  z.object({ type: z.literal('percent'), value: z.number().min(1).max(50) }),
  z.object({ type: z.literal('fixed'), valuePLN: z.number().int().positive() }),
  /** Procent od części rachunku ponad próg, np. 10% powyżej 2000 zł. */
  z.object({ type: z.literal('percent-above'), value: z.number().min(1).max(50), thresholdPLN: z.number().int().positive() }),
  /** Kupujący wybiera kwotę na okres ubezpieczenia i procent zwrotu. */
  z.object({ type: z.literal('choice'), annualPLN: z.array(z.number().int().nonnegative()).min(1), reimbursementPercent: z.array(z.number().int().min(1).max(100)).min(1) }),
]);

/** Pola polisy, które mogą czekać na weryfikację z OWU — lista kontrolna przed publikacją. */
export const INSURER_VERIFIABLE_FIELDS = [
  'insurerName',
  'productName',
  'species',
  'monthlyPremiumFromPLN',
  'sumInsuredPLN',
  'deductible',
  'waitingPeriodDays',
  'entryBeforeBirthday',
  'coversChronicConditions',
  'coversCongenitalConditions',
  'thirdPartyLiability',
  'medicationLimitPLN',
  'affiliateUrl',
  'owuUrl',
] as const;

export const insurerSchema = z.object({
    slug,
    /** Zakład ubezpieczeń (podmiot niosący ryzyko). */
    insurerName: z.string().min(2),
    /** Nazwa produktu widoczna w porównywarce. */
    productName: z.string().min(2),
    /** Agent/multiagencja, jeśli polisa jest sprzedawana przez pośrednika. */
    distributor: z.string().optional(),
    species: z.array(species).min(1),
    monthlyPremiumFromPLN: z
      .object({ dog: z.number().positive().optional(), cat: z.number().positive().optional() })
      .default({}),
    /** `unlimitedOption`: ubezpieczyciel sprzedaje też wariant bez rocznego limitu. */
    sumInsuredPLN: z.object({ min: z.number().int().nonnegative(), max: z.number().int().positive(), unlimitedOption: z.boolean().optional() }).refine((r) => r.max >= r.min, { message: 'max musi być >= min' }).nullable(),
    deductible: deductible.nullable(),
    /** `null`: źródła nie podają wartości. */
    waitingPeriodDays: z.object({
      accident: z.number().int().nonnegative().nullable(),
      illness: z.number().int().nonnegative().nullable(),
      /** Odrębna karencja na schorzenia ortopedyczne (dysplazja, więzadła), jeśli OWU ją przewidują. */
      orthopedic: z.number().int().nonnegative().optional(),
    }),
    /** Umowę trzeba zawrzeć przed tymi urodzinami zwierzęcia: 8 oznacza, że ośmiolatek już się nie kwalifikuje. */
    entryBeforeBirthday: z.object({
      dog: z.number().int().positive().optional(),
      cat: z.number().int().positive().optional(),
    }),
    /** `null`: dokument nie rozstrzyga, temat do wyjaśnienia z ubezpieczycielem. */
    coversChronicConditions: z.boolean().nullable(),
    coversCongenitalConditions: z.boolean().nullable(),
    /** OC opiekuna: w cenie, za dopłatą albo brak. */
    thirdPartyLiability: z.enum(['included', 'optional', 'none']).nullable(),
    /** Polisa ubezpieczeniowa (zwrot kosztów leczenia) albo abonament weterynaryjny (pakiet usług w placówkach partnerskich). */
    productType: z.enum(['insurance', 'vet-subscription']),
    /** Konkretne zalety oparte na OWU / karcie produktu. */
    pros: z.array(z.string().min(3).max(160)).max(6),
    /** Haczyki i ograniczenia OWU. */
    cons: z.array(z.string().min(3).max(180)).max(6),
    /** Jedno zdanie: dla jakiego opiekuna i zwierzęcia produkt ma największy sens. */
    bestFor: z.string().max(220),
    /** Dwa zdania o zgłaszaniu szkody i rozliczeniu. */
    claimProcessSummary: z.string().max(400),
    faq: z.array(faqItem).max(6),
    /** Symbol marki w panelu, 1–3 znaki. */
    mark: z.string().min(1).max(3).default('?'),
    /** Przykład wyliczenia, np. ile zwróci polisa przy konkretnym rachunku. */
    example: z.string().max(2000).default(''),
    /** Opłaty poza składką, np. abonament albo opłata za raty. */
    additionalCosts: z.string().max(1000).default(''),
    /** Odrębny limit na leki, jeśli występuje w OWU. */
    medicationLimitPLN: z.number().int().positive().optional(),
    /** Link afiliacyjny — renderowany z rel="sponsored nofollow noopener". */
    affiliateUrl: z.url({ protocol: /^https$/ }),
    owuUrl: z.url({ protocol: /^https$/ }).optional(),
    /** Dopiski do parametrów, gdy wartość zależy od wariantu, np. „od wariantu Plus”. */
    notes: z.partialRecord(z.enum(INSURER_VERIFIABLE_FIELDS), z.string().min(3).max(120)).default({}),
    verification: z
      .object({
        /** Pola, których wartości nie potwierdzono w źródle: do ręcznej weryfikacji. */
        pendingFields: z.array(z.enum(INSURER_VERIFIABLE_FIELDS)).default([]),
        checkedAt: z.coerce.date().optional(),
        /** Źródła, z których pochodzą potwierdzone wartości. */
        sources: z.array(z.url({ protocol: /^https$/ })).max(10).default([]),
        /** Kontekst dla redakcji (nie jest renderowany na stronie). */
        notes: z.string().max(2000).default(''),
      })
      // Status wynika z danych: „sprawdzona” wymaga potwierdzenia wszystkich pól i daty.
      .transform((v) => ({ ...v, status: v.pendingFields.length === 0 && v.checkedAt ? ('verified' as const) : ('pending' as const) })),
  });

/* -------------------------------------------------------------------------- */
/*  Kolekcja: conditions (klaster /choroby/)                                  */
/* -------------------------------------------------------------------------- */


const costItem = z.object({
  /** Pozycja rachunku, np. „Echo serca z konsultacją kardiologiczną”. */
  item: z.string().min(5).max(90),
  costPLN: plnRange,
  basis: z.enum(['jednorazowo', 'rocznie', 'miesiecznie']),
  /** Alternatywa dla poprzedniej pozycji (np. endoproteza zamiast resekcji) — w sumie liczy się droższa z nich. */
  alternative: z.boolean().default(false),
  /** Zabieg planowy lub profilaktyczny, pokazywany w tabeli, ale nie wliczany do kosztu leczenia. */
  prevention: z.boolean().default(false),
});

export const conditionSchema = z.object({
    slug,
    /** Polska nazwa choroby. */
    name: z.string().min(3).max(80),
    /** Nazwa w bierniku do nagłówków: „Rasy szczególnie narażone na <nameAccusative>”. */
    nameAccusative: z.string().min(3).max(80),
    medicalTerm: z.string().min(3).max(120),
    species: z.enum(['dog', 'cat', 'both']),
    category: z.enum(CONDITION_CATEGORIES),
    /** Mechanizm choroby: 2–3 zdania, bez wstępów. */
    summary: z.string().min(150).max(700),
    costBreakdown: z.array(costItem).min(3).max(4),
    insuranceCoverage: z.object({
      usuallyCovered: z.boolean(),
      typicalWaitingPeriodNote: z.string().min(40).max(400),
      /** Najczęstsza podstawa odmowy wypłaty w OWU. */
      keyOwuRisk: z.string().min(40).max(400),
    }),
    /** Dokładnie 3 pytania pod FAQPage. */
    faq: z.array(faqItem).length(3),
    seo: z
      .object({
        title: z.string().max(65).optional(),
        description: z.string().min(70).max(160).optional(),
      })
      .default({}),
    updatedAt: z.coerce.date(),
  });

export type BreedData = z.infer<typeof breedSchema>;
export type InsurerData = z.infer<typeof insurerSchema>;
export type ConditionData = z.infer<typeof conditionSchema>;

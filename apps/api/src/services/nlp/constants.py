DEFAULT_TENANT_ID = "00000000-0000-0000-0000-000000000001"
MAX_CHUNK_TOKENS = 300
CHUNK_OVERLAP_TOKENS = 50
METADATA_TOP_CHUNKS = 6

FRENCH_MONTHS = {
  "janvier": 1,
  "fevrier": 2,
  "février": 2,
  "mars": 3,
  "avril": 4,
  "mai": 5,
  "juin": 6,
  "juillet": 7,
  "aout": 8,
  "août": 8,
  "septembre": 9,
  "octobre": 10,
  "novembre": 11,
  "decembre": 12,
  "décembre": 12,
}

TASK_KEYWORDS: dict[str, list[str]] = {
  "deadline": [
    "date limite",
    "date limite de remise",
    "date de remise",
    "soumission avant",
    "au plus tard",
    "avant le",
    "deadline",
    "closing date",
  ],
  "budget": [
    "budget",
    "montant",
    "montant estime",
    "valeur estimee",
    "prix estime",
    "enveloppe",
    "cout total",
  ],
  "country": [
    "france",
    "algerie",
    "maroc",
    "tunisie",
    "senegal",
    "canada",
    "cote d ivoire",
    "cameroun",
  ],
  "category": [
    "construction",
    "travaux",
    "informatique",
    "logiciel",
    "consulting",
    "conseil",
    "transport",
    "logistique",
    "sante",
    "formation",
  ],
}

# A budget is only read next to words that announce one. Plain "montant" is left out on purpose:
# tenders use it for the bid security and penalties far more often than for the contract value.
BUDGET_CONTEXT_KEYWORDS: list[str] = [
  "budget",
  "montant estime",
  "montant previsionnel",
  "montant global estime",
  "valeur estimee",
  "valeur du marche",
  "prix estime",
  "cout estime",
  "cout total",
  "enveloppe budgetaire",
  "enveloppe financiere",
  "estimated value",
  "estimated budget",
  "estimated cost",
  "contract value",
]

# The tender's subject is stated on its first pages; the category is read there first.
CATEGORY_OPENING_CHUNKS = 3

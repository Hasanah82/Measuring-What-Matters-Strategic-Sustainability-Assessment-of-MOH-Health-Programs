/**
 * The assessment framework: five sustainability domains, three guided
 * questions each, and the five response options. Copied word for word
 * from BRIEF.md section 5. Change it here (and in BRIEF.md) only.
 * A test checks this file still matches BRIEF.md exactly.
 */

export const DOMAINS = [
  {
    number: 1,
    name: "Sustained Outcomes",
    questions: [
      { id: "1.1", text: "Is there evidence that the programme achieves its intended outcomes?" },
      { id: "1.2", text: "Are programme benefits and continuity of care sustained over time?" },
      { id: "1.3", text: "Is the programme reaching its intended population equitably?" },
    ],
  },
  {
    number: 2,
    name: "Financial Sustainability",
    questions: [
      { id: "2.1", text: "Are programme costs affordable within available resources?" },
      { id: "2.2", text: "Is there evidence that programme expenditure delivers intended value?" },
      { id: "2.3", text: "Can the programme be supported financially over the longer term?" },
    ],
  },
  {
    number: 3,
    name: "Service Delivery and Capacity",
    questions: [
      { id: "3.1", text: "Can existing service delivery arrangements support intended outcomes?" },
      { id: "3.2", text: "Is workforce and operational capacity sufficient?" },
      { id: "3.3", text: "Can service delivery be sustained or expanded without compromising quality?" },
    ],
  },
  {
    number: 4,
    name: "Institutional and Stakeholder Support",
    questions: [
      { id: "4.1", text: "Are programme ownership and accountability clearly defined?" },
      { id: "4.2", text: "Are governance and coordination arrangements adequate?" },
      { id: "4.3", text: "Is there sufficient stakeholder commitment to sustain the programme?" },
    ],
  },
  {
    number: 5,
    name: "Data, Learning and Adaptation",
    questions: [
      { id: "5.1", text: "Is existing data sufficient to assess programme outcomes?" },
      { id: "5.2", text: "Are monitoring and evaluation findings used to inform decisions?" },
      { id: "5.3", text: "Can the programme adapt to emerging evidence and changing needs?" },
    ],
  },
] as const;

/**
 * The five response options. The id is what is saved; the label is what
 * is shown. An unanswered question is saved as null, never as one of
 * these. There is no number or weight attached to any option.
 */
export const RESPONSE_IDS = [
  "supported",
  "partial",
  "not_supported",
  "insufficient",
  "not_applicable",
] as const;

export type ResponseId = (typeof RESPONSE_IDS)[number];

export const RESPONSE_OPTIONS: readonly { id: ResponseId; label: string }[] = [
  { id: "supported", label: "Supported by evidence" },
  { id: "partial", label: "Partially supported" },
  { id: "not_supported", label: "Not supported by evidence" },
  { id: "insufficient", label: "Insufficient evidence" },
  { id: "not_applicable", label: "Not applicable" },
];
export type QuestionId = (typeof DOMAINS)[number]["questions"][number]["id"];

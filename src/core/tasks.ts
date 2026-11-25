import type { Task, TaskId } from './types';

export const MED_LIST_SCHEMA = {
  type: 'object',
  properties: {
    medications: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          dose: { type: 'string' },
          frequency: { type: 'string' },
          notes: { type: 'string' },
        },
        required: ['name', 'dose', 'frequency', 'notes'],
      },
    },
  },
  required: ['medications'],
} as const;

export const TASKS: Task[] = [
  {
    id: 'patient_summary',
    label: 'Patient-friendly summary',
    short: 'Plain-language visit summary for the patient',
    weight: 'light',
    output: 'text',
    instruction:
      'Rewrite these clinical notes as a short visit summary addressed to the patient, at a grade-6 reading level. Use three headed sections with bullet points: "What we found", "What to do at home", "Come back sooner if". Use only facts from the notes. No medical jargon.',
  },
  {
    id: 'med_list',
    label: 'Medication list',
    short: 'Structured list of every medication mentioned',
    weight: 'light',
    output: 'json',
    jsonSchema: MED_LIST_SCHEMA as unknown as Record<string, unknown>,
    instruction:
      'Extract every medication mentioned in these notes. For each, give name, dose, frequency and notes (route, duration, or "" if none). Use "" for anything not stated. Do not add medications that are not in the notes.',
  },
  {
    id: 'referral_letter',
    label: 'Referral letter',
    short: 'Formal letter to a specialist',
    weight: 'heavy',
    output: 'text',
    instruction:
      'Write a formal referral letter from the treating clinician to the specialist named in the notes (or "Dear Colleague" if none). Include: reason for referral, relevant history, examination findings, current management, and the specific question for the specialist. Keep it under 350 words. Sign off with the treating clinician exactly as referenced in the notes.',
  },
  {
    id: 'soap_note',
    label: 'SOAP note',
    short: 'Structure rough notes into S/O/A/P',
    weight: 'heavy',
    output: 'text',
    instruction:
      'Restructure these rough notes into a SOAP note with the headings Subjective, Objective, Assessment, Plan. Use concise clinical language. Do not invent findings; write "[not documented]" where information is missing.',
  },
];

export const taskById = (id: TaskId) => TASKS.find((t) => t.id === id)!;

export const buildPrompt = (task: Task, notes: string) => `${task.instruction}\n\nNotes:\n"""\n${notes}\n"""`;

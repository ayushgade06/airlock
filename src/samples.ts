import type { TaskId } from './core/types';

/** Synthetic notes. Any resemblance to real persons is coincidental. */
export interface Sample {
  id: string;
  title: string;
  task: TaskId;
  text: string;
}

export const SAMPLES: Sample[] = [
  {
    id: 'referral',
    title: 'Knee: ortho referral',
    task: 'referral_letter',
    text: `Physio visit 12/03/2026. Patient: Rahul Deshpande, 34 M, UHID PN-448812, ph +91 98201 44321.
Lives in Kothrud, Pune 411038. Works as a delivery rider for Swiftbite.
Referred by Dr. Meera Kulkarni (physiotherapist, Kulkarni Physio Clinic).

Hx: twisting injury L knee during football 3 weeks ago. Swelling settled, but Rahul reports giving way on stairs and locking twice this week. No previous knee surgery.
O/E: mild effusion, medial joint line tenderness, McMurray +ve medially, Lachman firm end-feel, ROM 0-110.
Mx so far: quads strengthening, ice, Tab Etoricoxib 60 mg OD x 5 days.
Plan: refer to Dr. Anand Joshi, orthopaedics at Sahyadri Hospital, for MRI and opinion re medial meniscus tear. Wife Sunita Deshpande (9822012345) will bring him.`,
  },
  {
    id: 'soap',
    title: 'Low back pain: rough notes',
    task: 'soap_note',
    text: `pt Priya Nair 41F, seen 2026-11-20 at clinic, Baner Road. email priya.nair@example.com
c/o LBP x 10 days after lifting her son Aarav. pain 6/10, worse sitting, no leg pain, no bladder/bowel sx.
works as accountant at Kale & Co, sits 9 hrs.
o/e: lumbar flexion limited 50%, SLR neg bilat, neuro intact, tender L4-5 paraspinals.
tx: McKenzie ext exercises, heat, posture advice. Tab Paracetamol 650 mg TDS PRN.
review 1 wk. if numbness or weakness → urgent. Dr. Meera Kulkarni`,
  },
  {
    id: 'summary',
    title: 'Ankle sprain: patient summary',
    task: 'patient_summary',
    text: `Visit 25 November 2026. Mrs. Lakshmi Iyer, 67F, MRN 77120345.
Inversion sprain R ankle yesterday stepping off a bus near Deccan Gymkhana. Able to bear weight with pain. Ottawa rules negative, X-ray not needed.
Advice: RICE 48 h, ankle pumps, crepe bandage. Tab Paracetamol 500 mg 1-2 tabs up to 4 times daily, max 8 tabs/day.
Return if unable to walk 4 steps, numbness, or calf pain/swelling. Daughter Kavya Iyer will call on 020-2565 1180 if needed.
Follow up in 1 week with Dr. Meera Kulkarni.`,
  },
  {
    id: 'meds',
    title: 'Post-op shoulder: medications',
    task: 'med_list',
    text: `Post-op review, 3 Dec 2026. Mr. Imran Shaikh (DOB 14/08/1979), Aadhaar 4821 7730 9912.
Arthroscopic rotator cuff repair R shoulder on 18/11/2026 at Jehangir Hospital by Dr. Sameer Patil.
Current meds: Tab Pantoprazole 40 mg once daily before breakfast; Tab Aceclofenac 100 mg twice daily after food for 5 more days; Tab Tramadol 50 mg at night only if severe pain; Cap Vitamin D3 60000 IU once weekly x 8 weeks.
Sling for 4 more weeks, pendulum exercises 3x/day. Contact: imran.s@example.org`,
  },
];

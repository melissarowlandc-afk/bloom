export const CHECKLIST_CHECKED_DATE = '2026-12-18';

export const CHECKLISTS = [
  {
    id: 'safe',
    title: 'Healthy & safe',
    groups: [
      {
        id: 'safe-early',
        title: 'Weeks 4 to 13',
        fromWeek: 4,
        toWeek: 13,
        items: [
          {
            id: 'hs-vitamin',
            title: 'Start a prenatal vitamin with folic acid',
            note: 'Aim for at least 400 mcg of folic acid a day.',
            sources: [
              {
                name: 'MotherToBaby, Folic acid',
                url: 'https://mothertobaby.org/fact-sheets/folic-acid/',
              },
              {
                name: 'NHS, Vitamins and supplements',
                url: 'https://www.nhs.uk/pregnancy/keeping-well/pregnancy-vitamins-and-supplements/',
              },
            ],
          },
          {
            id: 'hs-prenatal-care',
            title: 'Book your prenatal visits',
            note: 'Regular checkups help your care team spot problems early.',
            sources: [
              {
                name: 'MedlinePlus, Prenatal care',
                url: 'https://medlineplus.gov/prenatalcare.html',
              },
            ],
          },
          {
            id: 'hs-medicines',
            title: 'Review medicines and supplements with your care team',
            note: 'Include over-the-counter medicines, vitamins and herbal products.',
            sources: [
              {
                name: 'CDC, Medicine and pregnancy',
                url: 'https://www.cdc.gov/medicine-and-pregnancy/about/index.html',
              },
            ],
          },
          {
            id: 'hs-alcohol-smoking',
            title: 'Stop alcohol, smoking and vaping',
            note: 'No amount of alcohol is known to be safe in pregnancy.',
            sources: [
              {
                name: 'CDC, Alcohol and pregnancy',
                url: 'https://www.cdc.gov/alcohol-pregnancy/about/index.html',
              },
              {
                name: 'MotherToBaby, E-cigarettes',
                url: 'https://mothertobaby.org/fact-sheets/e-cigarettes/',
              },
            ],
          },
          {
            id: 'hs-food',
            title: 'Read the food safety list in Safe?',
            note: 'Some foods carry risks like listeria. The Safe? tab lists them.',
            sources: [
              {
                name: 'FDA, Food safety in pregnancy',
                url: 'https://www.fda.gov/food/people-risk-foodborne-illness/food-safety-pregnant-women-and-their-unborn-babies',
              },
              {
                name: 'CDC, Listeria prevention',
                url: 'https://www.cdc.gov/listeria/prevention/index.html',
              },
            ],
          },
          {
            id: 'hs-warning-signs',
            title: 'Learn the urgent warning signs',
            note: 'Know which symptoms mean call now or get emergency care, during and after pregnancy.',
            sources: [
              {
                name: 'CDC, Hear Her warning signs',
                url: 'https://www.cdc.gov/hearher/maternal-warning-signs/index.html',
              },
            ],
          },
          {
            id: 'hs-seat-belt',
            title: 'Wear your seat belt below the bump',
            note: 'The lap belt sits low on your hip bones, below your belly.',
            sources: [
              {
                name: 'ACOG, Travel during pregnancy',
                url: 'https://www.acog.org/womens-health/faqs/travel-during-pregnancy',
              },
            ],
          },
        ],
      },
      {
        id: 'safe-middle',
        title: 'Weeks 14 to 27',
        fromWeek: 14,
        toWeek: 27,
        items: [
          {
            id: 'hs-anatomy',
            title: 'Have the anatomy ultrasound',
            note: 'Usually done at 18 to 22 weeks.',
            sources: [
              {
                name: 'ACOG, Ultrasound exams',
                url: 'https://www.acog.org/womens-health/faqs/ultrasound-exams',
              },
            ],
          },
          {
            id: 'hs-glucose',
            title: 'Have the glucose screening test',
            note: 'Usually done at 24 to 28 weeks, unless your care team tests earlier.',
            sources: [
              {
                name: 'ACOG, Gestational diabetes',
                url: 'https://www.acog.org/womens-health/faqs/gestational-diabetes',
              },
            ],
          },
          {
            id: 'hs-flu',
            title: 'Ask about the flu shot',
            note: 'Usually offered during flu season.',
            sources: [
              {
                name: 'CDC, Vaccines during pregnancy',
                url: 'https://www.cdc.gov/vaccines-pregnancy/recommended-vaccines/index.html',
              },
              {
                name: 'MotherToBaby, Flu shot',
                url: 'https://mothertobaby.org/fact-sheets/seasonal-influenza-vaccine-flu-shot-pregnancy/',
              },
            ],
          },
          {
            id: 'hs-activity',
            title: 'Make an activity plan with your care team',
            note: 'ACOG suggests at least 150 minutes of moderate activity a week, if you\'re cleared.',
            sources: [
              {
                name: 'ACOG, Exercise during pregnancy',
                url: 'https://www.acog.org/womens-health/faqs/exercise-during-pregnancy',
              },
            ],
          },
        ],
      },
      {
        id: 'safe-late',
        title: 'Weeks 28 to 42',
        fromWeek: 28,
        toWeek: 42,
        items: [
          {
            id: 'hs-tdap',
            title: 'Ask about the Tdap vaccine',
            note: 'Recommended at 27 to 36 weeks to help protect baby from whooping cough.',
            sources: [
              {
                name: 'CDC, Vaccines during pregnancy',
                url: 'https://www.cdc.gov/vaccines-pregnancy/recommended-vaccines/index.html',
              },
              {
                name: 'MotherToBaby, Tdap',
                url: 'https://mothertobaby.org/fact-sheets/tetanus-diphtheria-pertussis-tdap-vaccine-pregnancy/',
              },
            ],
          },
          {
            id: 'hs-rsv',
            title: 'Ask about the RSV vaccine',
            note: 'Offered at 32 to 36 weeks, from September to January.',
            sources: [
              {
                name: 'CDC, Vaccines during pregnancy',
                url: 'https://www.cdc.gov/vaccines-pregnancy/recommended-vaccines/index.html',
              },
              {
                name: 'MotherToBaby, RSV vaccine',
                url: 'https://mothertobaby.org/fact-sheets/respiratory-syncytial-virus-rsv-vaccine-abrysvo/',
              },
            ],
          },
          {
            id: 'hs-side-sleep',
            title: 'Go to sleep on your side',
            note: 'After 28 weeks, the NHS advises going to sleep on your side, not your back.',
            sources: [
              {
                name: 'NHS, Stillbirth',
                url: 'https://www.nhs.uk/conditions/stillbirth/',
              },
            ],
          },
          {
            id: 'hs-movements',
            title: 'Get to know baby\'s movements',
            note: 'If movements slow down or change, call your care team right away.',
            sources: [
              {
                name: 'NHS, Your baby\'s movements',
                url: 'https://www.nhs.uk/pregnancy/keeping-well/your-babys-movements/',
              },
            ],
          },
          {
            id: 'hs-gbs',
            title: 'Have the group B strep test',
            note: 'Usually done at 36 to 37 weeks.',
            sources: [
              {
                name: 'ACOG, Group B strep',
                url: 'https://www.acog.org/womens-health/faqs/group-b-strep-and-pregnancy',
              },
            ],
          },
          {
            id: 'hs-labor',
            title: 'Learn the signs of labor and when to call',
            note: 'Ask your care team how to reach them after hours.',
            sources: [
              {
                name: 'ACOG, When labor begins',
                url: 'https://www.acog.org/womens-health/faqs/how-to-tell-when-labor-begins',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ready',
    title: 'Getting ready',
    groups: [
      {
        id: 'ready-middle',
        title: 'Weeks 14 to 27',
        fromWeek: 14,
        toWeek: 27,
        items: [
          {
            id: 'gr-registry',
            title: 'Start a baby registry',
            note: 'List what you need and what friends can help with.',
            sources: [],
          },
          {
            id: 'gr-leave',
            title: 'Plan leave from work',
            note: 'Check your employer\'s policy and whether FMLA covers you.',
            sources: [
              {
                name: 'US Department of Labor, FMLA',
                url: 'https://www.dol.gov/agencies/whd/fmla',
              },
            ],
          },
          {
            id: 'gr-insurance',
            title: 'Learn how to add baby to your insurance',
            note: 'Ask your plan for the deadline. HealthCare.gov plans allow 60 days after birth.',
            sources: [
              {
                name: 'HealthCare.gov, Special enrollment',
                url: 'https://www.healthcare.gov/glossary/special-enrollment-period/',
              },
            ],
          },
          {
            id: 'gr-classes',
            title: 'Sign up for childbirth and feeding classes',
            note: 'Many hospitals offer them. Book early, as they can fill up.',
            sources: [],
          },
          {
            id: 'gr-pediatrician',
            title: 'Choose baby\'s doctor',
            note: 'The AAP suggests meeting pediatricians in the final months of pregnancy.',
            sources: [
              {
                name: 'AAP, Finding a pediatrician',
                url: 'https://www.healthychildren.org/English/ages-stages/prenatal/decisions-to-make/Pages/finding-a-pediatrician.aspx',
              },
            ],
          },
          {
            id: 'gr-alarms',
            title: 'Test smoke and carbon monoxide alarms',
            note: 'Test each alarm once a month.',
            sources: [
              {
                name: 'US Fire Administration, Smoke alarms',
                url: 'https://www.usfa.fema.gov/prevention/home-fires/prepare-for-fire/smoke-alarms/',
              },
            ],
          },
        ],
      },
      {
        id: 'ready-late',
        title: 'Weeks 28 to 42',
        fromWeek: 28,
        toWeek: 42,
        items: [
          {
            id: 'gr-hospital',
            title: 'Tour or pre-register where you\'ll give birth',
            note: 'Ask about parking, check-in and visitor rules.',
            sources: [],
          },
          {
            id: 'gr-birth-prefs',
            title: 'Write down your birth preferences',
            note: 'Share them with your care team. It\'s fine if plans change.',
            sources: [],
          },
          {
            id: 'gr-safe-sleep',
            title: 'Set up a safe sleep space',
            note: 'A firm, flat crib or bassinet with a fitted sheet and nothing else.',
            sources: [
              {
                name: 'NIH, Safe to Sleep',
                url: 'https://safetosleep.nichd.nih.gov/',
              },
            ],
          },
          {
            id: 'gr-car-seat',
            title: 'Install the car seat and get it checked',
            note: 'Babies ride rear-facing. NHTSA lists car seat inspection stations.',
            sources: [
              {
                name: 'NHTSA, Car seats',
                url: 'https://www.nhtsa.gov/equipment/car-seats-and-booster-seats',
              },
            ],
          },
          {
            id: 'gr-bag',
            title: 'Pack your hospital bag',
            note: 'The NHS suggests packing at least 3 weeks before your due date.',
            sources: [
              {
                name: 'NHS, Hospital bag checklist',
                url: 'https://www.nhs.uk/best-start-in-life/pregnancy/preparing-for-labour-and-birth/hospital-bag-checklist/',
              },
            ],
          },
          {
            id: 'gr-ride',
            title: 'Plan your ride and who to call',
            note: 'Include backups for pets, home and work.',
            sources: [],
          },
          {
            id: 'gr-help',
            title: 'Line up help for the first weeks',
            note: 'Meals, chores and rest. Write down who can help with what.',
            sources: [],
          },
          {
            id: 'gr-supplies',
            title: 'Stock newborn and recovery basics',
            note: 'Diapers, wipes, pads, comfy clothes and a baby thermometer.',
            sources: [],
          },
          {
            id: 'gr-postpartum',
            title: 'Plan your postpartum checkup',
            note: 'ACOG advises contact with your care team within 3 weeks after birth.',
            sources: [
              {
                name: 'ACOG, Optimizing postpartum care',
                url: 'https://www.acog.org/clinical/guidance/committee-opinion/2018/05/optimizing-postpartum-care/',
              },
            ],
          },
        ],
      },
    ],
  },
];

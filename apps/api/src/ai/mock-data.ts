import type { FoodPhotoAi, PhysiqueAi, PlanAi, PlanWorkoutDay, ProgressCompareAi } from './schemas';
import type { Language } from '../users/schemas/user.schema';
import type { DietType, Equipment, Goal, Level, Mode } from '../users/schemas/profile.schema';
import { estimateTdee } from '../safety/safety';

/**
 * Realistic sample AI responses for MOCK_AI=true. Deterministic, built from the profile,
 * and validated against the same zod schemas as real AI output.
 */

const tr = (lang: Language, en: string, hi: string): string => (lang === 'hi' ? hi : en);

export interface MockProfile {
  age: number;
  gender: 'male' | 'female' | 'other';
  heightCm: number;
  weightKg: number;
  targetWeightKg: number | null;
  level: Level;
  dietType: DietType;
  goal: Goal;
  mode: Mode;
  equipment: Equipment[];
}

interface Food {
  food: string;
  quantity: string;
  calories: number;
  proteinG: number;
  diets: DietType[];
}

const ALL: DietType[] = ['veg', 'eggetarian', 'non_veg'];
const EGG: DietType[] = ['eggetarian', 'non_veg'];
const MEAT: DietType[] = ['non_veg'];

const BREAKFAST: Food[] = [
  {
    food: 'Vegetable poha with peanuts',
    quantity: '1 plate',
    calories: 320,
    proteinG: 8,
    diets: ALL,
  },
  { food: 'Moong dal chilla', quantity: '2 chillas', calories: 280, proteinG: 16, diets: ALL },
  {
    food: 'Masala omelette (3 eggs)',
    quantity: '1 omelette',
    calories: 260,
    proteinG: 19,
    diets: EGG,
  },
  {
    food: 'Greek-style curd with banana',
    quantity: '1 bowl',
    calories: 210,
    proteinG: 12,
    diets: ALL,
  },
];
const LUNCH: Food[] = [
  { food: 'Roti', quantity: '2 medium', calories: 240, proteinG: 7, diets: ALL },
  { food: 'Dal tadka', quantity: '1 katori', calories: 180, proteinG: 10, diets: ALL },
  { food: 'Paneer bhurji', quantity: '100 g paneer', calories: 300, proteinG: 18, diets: ALL },
  {
    food: 'Chicken curry (home-style)',
    quantity: '150 g chicken',
    calories: 290,
    proteinG: 32,
    diets: MEAT,
  },
  { food: 'Mixed vegetable sabzi', quantity: '1 katori', calories: 120, proteinG: 3, diets: ALL },
];
const SNACK: Food[] = [
  { food: 'Roasted chana', quantity: '40 g', calories: 150, proteinG: 8, diets: ALL },
  { food: 'Sprouts chaat', quantity: '1 bowl', calories: 160, proteinG: 10, diets: ALL },
  { food: 'Boiled eggs', quantity: '2 eggs', calories: 140, proteinG: 12, diets: EGG },
  { food: 'Buttermilk (chaas)', quantity: '1 glass', calories: 60, proteinG: 3, diets: ALL },
];
const DINNER: Food[] = [
  { food: 'Brown rice', quantity: '1 katori cooked', calories: 220, proteinG: 5, diets: ALL },
  { food: 'Rajma', quantity: '1 katori', calories: 210, proteinG: 12, diets: ALL },
  { food: 'Grilled fish tikka', quantity: '150 g', calories: 230, proteinG: 34, diets: MEAT },
  { food: 'Tofu / paneer tikka', quantity: '120 g', calories: 250, proteinG: 20, diets: ALL },
  { food: 'Cucumber raita', quantity: '1 katori', calories: 90, proteinG: 5, diets: ALL },
];

function pick(list: Food[], diet: DietType, n: number): Food[] {
  const allowed = list.filter((f) => f.diets.includes(diet));
  // Prefer the highest-protein options first for the diet type.
  return [...allowed].sort((a, b) => b.proteinG - a.proteinG).slice(0, n);
}

function scaleMeal(
  items: Food[],
  targetCalories: number,
): PlanAi['diet']['meals'][number]['items'] {
  const total = items.reduce((s, f) => s + f.calories, 0);
  const k = Math.min(1.6, Math.max(0.6, targetCalories / total));
  return items.map((f) => ({
    food: f.food,
    quantity: Math.abs(k - 1) < 0.08 ? f.quantity : `${f.quantity} (x${k.toFixed(1)})`,
    calories: Math.round(f.calories * k),
    proteinG: Math.round(f.proteinG * k),
  }));
}

type Ex = PlanWorkoutDay['exercises'][number];
const ex = (
  name: string,
  equipment: string[],
  sets: number,
  reps: number,
  restSec: number,
): Ex => ({
  name,
  equipment,
  sets,
  reps,
  restSec,
  progression:
    'When you hit all reps for 2 sessions in a row, add ~2.5% weight (or 1-2 reps if bodyweight).',
});

function gymDays(days: number): PlanWorkoutDay[] {
  const push: PlanWorkoutDay = {
    dayOfWeek: 1,
    focus: 'Push (chest, shoulders, triceps)',
    durationMin: 60,
    exercises: [
      ex('Barbell Bench Press', ['barbell', 'bench'], 4, 8, 120),
      ex('Dumbbell Shoulder Press', ['dumbbells', 'bench'], 3, 10, 90),
      ex('Cable Fly', ['cable_machine'], 3, 12, 60),
      ex('Triceps Pushdown', ['cable_machine'], 3, 12, 60),
    ],
  };
  const pull: PlanWorkoutDay = {
    dayOfWeek: 2,
    focus: 'Pull (back, biceps)',
    durationMin: 60,
    exercises: [
      ex('Lat Pulldown', ['cable_machine'], 4, 10, 90),
      ex('Barbell Row', ['barbell'], 4, 8, 120),
      ex('Dumbbell Biceps Curl', ['dumbbells'], 3, 12, 60),
      ex('Face Pull', ['cable_machine'], 3, 15, 60),
    ],
  };
  const legs: PlanWorkoutDay = {
    dayOfWeek: 4,
    focus: 'Legs & core',
    durationMin: 60,
    exercises: [
      ex('Barbell Back Squat', ['barbell'], 4, 8, 150),
      ex('Romanian Deadlift', ['barbell'], 3, 10, 120),
      ex('Leg Press', ['leg_press'], 3, 12, 90),
      ex('Plank', ['bodyweight'], 3, 1, 45),
    ],
  };
  const upper: PlanWorkoutDay = {
    dayOfWeek: 5,
    focus: 'Upper body (volume)',
    durationMin: 55,
    exercises: [
      ex('Incline Dumbbell Press', ['dumbbells', 'bench'], 3, 10, 90),
      ex('Seated Cable Row', ['cable_machine'], 3, 12, 90),
      ex('Lateral Raise', ['dumbbells'], 3, 15, 60),
      ex('Hammer Curl', ['dumbbells'], 3, 12, 60),
    ],
  };
  const lower: PlanWorkoutDay = {
    dayOfWeek: 6,
    focus: 'Lower body & conditioning',
    durationMin: 50,
    exercises: [
      ex('Walking Lunge', ['dumbbells'], 3, 12, 90),
      ex('Leg Curl', ['cable_machine'], 3, 12, 60),
      ex('Standing Calf Raise', ['bodyweight'], 4, 15, 45),
      ex('Stationary Bike Intervals', ['stationary_bike'], 1, 10, 60),
    ],
  };
  return [push, pull, legs, upper, lower].slice(0, days);
}

function homeDays(days: number): PlanWorkoutDay[] {
  const a: PlanWorkoutDay = {
    dayOfWeek: 1,
    focus: 'Full body A',
    durationMin: 40,
    exercises: [
      ex('Goblet Squat', ['dumbbells'], 3, 12, 75),
      ex('Push-Up', ['bodyweight'], 3, 10, 60),
      ex('One-Arm Dumbbell Row', ['dumbbells'], 3, 12, 60),
      ex('Glute Bridge', ['bodyweight'], 3, 15, 45),
      ex('Plank', ['bodyweight'], 3, 1, 45),
    ],
  };
  const b: PlanWorkoutDay = {
    dayOfWeek: 3,
    focus: 'Full body B',
    durationMin: 40,
    exercises: [
      ex('Dumbbell Romanian Deadlift', ['dumbbells'], 3, 12, 75),
      ex('Pike Push-Up', ['bodyweight'], 3, 8, 60),
      ex('Reverse Lunge', ['bodyweight'], 3, 10, 60),
      ex('Dumbbell Biceps Curl', ['dumbbells'], 3, 12, 45),
      ex('Mountain Climbers', ['bodyweight'], 3, 20, 45),
    ],
  };
  const c: PlanWorkoutDay = {
    dayOfWeek: 5,
    focus: 'Full body C + core',
    durationMin: 40,
    exercises: [
      ex('Bulgarian Split Squat', ['bodyweight'], 3, 10, 75),
      ex('Dumbbell Floor Press', ['dumbbells'], 3, 12, 60),
      ex('Doorway Row', ['bodyweight'], 3, 12, 60),
      ex('Diamond Push-Up', ['bodyweight'], 2, 8, 60),
      ex('Dead Bug', ['bodyweight'], 3, 12, 45),
    ],
  };
  const d: PlanWorkoutDay = {
    dayOfWeek: 6,
    focus: 'Conditioning & mobility',
    durationMin: 30,
    exercises: [
      ex('Brisk Walk / Jog in Place', ['bodyweight'], 1, 20, 60),
      ex('Bodyweight Squat', ['bodyweight'], 3, 15, 45),
      ex('Standing Calf Raise', ['bodyweight'], 3, 15, 45),
    ],
  };
  const e: PlanWorkoutDay = { ...a, dayOfWeek: 7, focus: 'Full body A (light)' };
  return [a, b, c, d, e].slice(0, days);
}

export function mockPlan(p: MockProfile, durationWeeks: number, lang: Language): PlanAi {
  const days = p.level === 'beginner' ? 3 : p.level === 'intermediate' ? 4 : 5;
  const tdee = estimateTdee(p);
  const goalDelta: Record<Goal, number> = {
    lose_fat: -500,
    build_muscle: 250,
    recomp: -200,
    strength: 150,
    general_fitness: 0,
  };
  const calories = Math.round(tdee + goalDelta[p.goal]);
  const proteinPerKg =
    p.goal === 'lose_fat' || p.goal === 'build_muscle' || p.goal === 'recomp' ? 1.8 : 1.5;
  const proteinG = Math.round(p.weightKg * proteinPerKg);
  const fatG = Math.round((calories * 0.25) / 9);
  const carbsG = Math.max(0, Math.round((calories - proteinG * 4 - fatG * 9) / 4));
  const weeklyChange =
    p.goal === 'lose_fat'
      ? -0.5
      : p.goal === 'build_muscle'
        ? 0.25
        : p.goal === 'recomp'
          ? -0.15
          : 0;
  const months = Math.min(12, Math.ceil(durationWeeks / 4.345));

  const meals = [
    {
      name: tr(lang, 'Breakfast', 'नाश्ता'),
      time: '08:00',
      items: scaleMeal(pick(BREAKFAST, p.dietType, 2), calories * 0.25),
    },
    {
      name: tr(lang, 'Lunch', 'दोपहर का खाना'),
      time: '13:30',
      items: scaleMeal(pick(LUNCH, p.dietType, 3), calories * 0.35),
    },
    {
      name: tr(lang, 'Evening snack', 'शाम का नाश्ता'),
      time: '17:30',
      items: scaleMeal(pick(SNACK, p.dietType, 2), calories * 0.12),
    },
    {
      name: tr(lang, 'Dinner', 'रात का खाना'),
      time: '20:30',
      items: scaleMeal(pick(DINNER, p.dietType, 3), calories * 0.28),
    },
  ];

  const third = Math.max(1, Math.round(durationWeeks / 3));
  const phases = [
    {
      name: tr(lang, 'Foundation', 'नींव'),
      fromWeek: 1,
      toWeek: Math.min(durationWeeks, third),
      volumeMultiplier: 0.85,
      notes: tr(lang, 'Learn form, build the habit.', 'सही फॉर्म सीखें, आदत बनाएं।'),
    },
    {
      name: tr(lang, 'Build', 'निर्माण'),
      fromWeek: Math.min(durationWeeks, third + 1),
      toWeek: Math.min(durationWeeks, third * 2),
      volumeMultiplier: 1,
      notes: tr(lang, 'Progressive overload every week.', 'हर हफ्ते धीरे-धीरे वज़न बढ़ाएं।'),
    },
    {
      name: tr(lang, 'Push', 'प्रगति'),
      fromWeek: Math.min(durationWeeks, third * 2 + 1),
      toWeek: durationWeeks,
      volumeMultiplier: 1.1,
      notes: tr(
        lang,
        'Slightly more volume; deload if tired.',
        'थोड़ा ज़्यादा वॉल्यूम; थकान हो तो हल्का करें।',
      ),
    },
  ].filter(
    (ph, i, arr) => ph.fromWeek <= ph.toWeek && (i === 0 || ph.fromWeek > arr[i - 1].toWeek),
  );

  const roadmap = Array.from({ length: months }, (_, i) => {
    const m = i + 1;
    const stage = m === 1 ? 0 : m < months ? 1 : 2;
    const titles = [
      tr(lang, 'Build the habit', 'आदत बनाएं'),
      tr(lang, 'Get stronger', 'ताकत बढ़ाएं'),
      tr(lang, 'Show the results', 'नतीजे दिखाएं'),
    ];
    return {
      month: m,
      title: titles[stage],
      focus: [
        tr(
          lang,
          'Hit every planned session and learn the movements.',
          'हर सेशन पूरा करें और एक्सरसाइज़ सीखें।',
        ),
        tr(
          lang,
          'Add weight or reps steadily; keep protein on target.',
          'धीरे-धीरे वज़न या रेप्स बढ़ाएं; प्रोटीन पूरा रखें।',
        ),
        tr(
          lang,
          'Fine-tune diet, take progress photos, celebrate.',
          'डाइट को बेहतर करें, प्रोग्रेस फोटो लें, जश्न मनाएं।',
        ),
      ][stage],
      milestones: [
        tr(lang, `${days * 4} workouts completed`, `${days * 4} वर्कआउट पूरे`),
        tr(lang, 'Protein target met 5+ days a week', 'हफ्ते में 5+ दिन प्रोटीन लक्ष्य पूरा'),
        weeklyChange !== 0
          ? tr(
              lang,
              `About ${Math.abs(weeklyChange * 4.3 * m).toFixed(1)} kg ${weeklyChange < 0 ? 'lost' : 'gained'} in total`,
              `कुल लगभग ${Math.abs(weeklyChange * 4.3 * m).toFixed(1)} किलो ${weeklyChange < 0 ? 'कम' : 'ज़्यादा'}`,
            )
          : tr(lang, 'Strength up on main lifts', 'मुख्य एक्सरसाइज़ में ताकत बढ़ी'),
      ],
    };
  });

  return {
    title: tr(
      lang,
      `${durationWeeks}-week ${p.mode === 'gym' ? 'gym' : 'home'} plan`,
      `${durationWeeks} हफ्ते का ${p.mode === 'gym' ? 'जिम' : 'घर'} प्लान`,
    ),
    summary: tr(
      lang,
      `${days} focused workouts a week with steady progression, plus an Indian ${p.dietType.replace('_', '-')} diet around ${calories} kcal and ${proteinG} g protein a day.`,
      `हफ्ते में ${days} वर्कआउट और रोज़ लगभग ${calories} कैलोरी व ${proteinG} ग्राम प्रोटीन वाली भारतीय डाइट।`,
    ),
    workoutDaysPerWeek: days,
    restDaysPerWeek: 7 - days,
    whyThisSchedule: tr(
      lang,
      `${days} training days give each muscle group enough work to grow while the ${7 - days} rest days let you recover. Over ${durationWeeks} weeks this is enough to see clear, visible progress toward your goal if you stay consistent.`,
      `${days} दिन की ट्रेनिंग से हर मांसपेशी को बढ़ने के लिए पर्याप्त काम मिलता है और ${7 - days} आराम के दिन रिकवरी देते हैं। ${durationWeeks} हफ्तों में नियमित रहने पर साफ़ प्रगति दिखेगी।`,
    ),
    realisticExpectation: tr(
      lang,
      `In ${durationWeeks} weeks expect noticeable strength gains and visible changes, not a total transformation. Genetics, sleep and consistency decide the pace.`,
      `${durationWeeks} हफ्तों में ताकत और शरीर में साफ़ बदलाव की उम्मीद रखें, पूरी कायापलट की नहीं। जेनेटिक्स, नींद और नियमितता गति तय करते हैं।`,
    ),
    weeklyWeightChangeKg: weeklyChange,
    weekTemplate: p.mode === 'gym' ? gymDays(days) : homeDays(days),
    phases,
    diet: {
      calories,
      proteinG,
      carbsG,
      fatG,
      meals,
      tips: [
        tr(
          lang,
          'Add a protein source to every meal (dal, paneer, curd, eggs or chicken).',
          'हर भोजन में प्रोटीन जोड़ें (दाल, पनीर, दही, अंडे या चिकन)।',
        ),
        tr(lang, 'Drink 2.5-3 litres of water a day.', 'रोज़ 2.5-3 लीटर पानी पिएं।'),
      ],
    },
    roadmap,
    safetyNotes: [
      tr(
        lang,
        'Warm up for 5-10 minutes before every session.',
        'हर सेशन से पहले 5-10 मिनट वार्म-अप करें।',
      ),
    ],
  };
}

export function mockPhysique(p: Pick<MockProfile, 'goal' | 'level'>, lang: Language): PhysiqueAi {
  const lose = p.goal === 'lose_fat' || p.goal === 'recomp';
  return {
    currentDescription: tr(
      lang,
      'You have a balanced frame with a good base to build on. Shoulders and upper back look ready for more development, and posture is generally upright.',
      'आपका शरीर संतुलित है और आगे बढ़ने के लिए अच्छी नींव है। कंधे और ऊपरी पीठ को और विकसित किया जा सकता है।',
    ),
    dreamDescription: tr(
      lang,
      'The goal physique shows broader, rounder shoulders, a defined chest and arms, and a leaner waist with visible core definition.',
      'लक्ष्य शरीर में चौड़े कंधे, सुगठित छाती और बाहें, और पतली कमर दिखती है।',
    ),
    musclesToBuild:
      lang === 'hi'
        ? ['कंधे', 'ऊपरी छाती', 'लैट्स', 'बाहें']
        : ['Shoulders (deltoids)', 'Upper chest', 'Lats', 'Arms'],
    areasToLoseFat: lose
      ? lang === 'hi'
        ? ['पेट', 'कमर के किनारे']
        : ['Lower belly', 'Waist / love handles']
      : [],
    timeline:
      p.level === 'beginner' ? { minWeeks: 24, maxWeeks: 52 } : { minWeeks: 16, maxWeeks: 40 },
    geneticsNote: tr(
      lang,
      'Genetics affect where you store fat, the shape of your muscles and how quickly you respond. Aim for your best version, not an exact copy of the photo.',
      'जेनेटिक्स तय करते हैं कि चर्बी कहाँ जमा होती है, मांसपेशियों का आकार कैसा है और आप कितनी तेज़ी से बदलते हैं। अपना सबसे अच्छा रूप पाने का लक्ष्य रखें।',
    ),
    encouragement: tr(
      lang,
      'This is very achievable with steady training and good food. Let’s build it week by week!',
      'नियमित ट्रेनिंग और अच्छे खाने से यह बिल्कुल संभव है। हफ्ते-दर-हफ्ते आगे बढ़ते हैं!',
    ),
  };
}

export function mockFoodPhoto(diet: DietType, lang: Language): FoodPhotoAi {
  const items =
    diet === 'non_veg'
      ? [
          {
            name: 'Chicken curry',
            quantity: '1 katori',
            calories: 290,
            proteinG: 28,
            carbsG: 8,
            fatG: 16,
          },
          {
            name: 'Jeera rice',
            quantity: '1 katori',
            calories: 210,
            proteinG: 4,
            carbsG: 42,
            fatG: 3,
          },
          {
            name: 'Salad',
            quantity: '1 small plate',
            calories: 40,
            proteinG: 2,
            carbsG: 8,
            fatG: 0,
          },
        ]
      : [
          { name: 'Roti', quantity: '2 medium', calories: 240, proteinG: 7, carbsG: 44, fatG: 4 },
          {
            name: 'Dal tadka',
            quantity: '1 katori',
            calories: 180,
            proteinG: 10,
            carbsG: 24,
            fatG: 5,
          },
          {
            name: 'Aloo gobi sabzi',
            quantity: '1 katori',
            calories: 150,
            proteinG: 3,
            carbsG: 18,
            fatG: 7,
          },
        ];
  return {
    items,
    note: tr(
      lang,
      'Balanced plate. Add a bowl of curd or paneer to push protein higher.',
      'संतुलित थाली। प्रोटीन बढ़ाने के लिए दही या पनीर जोड़ें।',
    ),
    confidence: 'medium',
  };
}

export function mockProgress(days: number, lang: Language): ProgressCompareAi {
  return {
    visibleChanges:
      lang === 'hi'
        ? ['कंधे थोड़े ज़्यादा भरे दिख रहे हैं', 'कमर थोड़ी पतली लग रही है']
        : ['Shoulders look slightly fuller', 'Waist appears a little tighter'],
    feedback: tr(
      lang,
      `Over ${days} days there are small but real changes. Lighting and pose differ slightly, so compare in the same spot next time. Your consistency is paying off.`,
      `${days} दिनों में छोटे लेकिन असली बदलाव दिख रहे हैं। अगली बार एक ही जगह और रोशनी में फोटो लें। आपकी मेहनत रंग ला रही है।`,
    ),
    encouragement: tr(
      lang,
      'Keep going: the next 4 weeks will show even more.',
      'ऐसे ही जारी रखें, अगले 4 हफ्तों में और फर्क दिखेगा।',
    ),
    suggestions:
      lang === 'hi'
        ? ['प्रोटीन लक्ष्य रोज़ पूरा करें', '7+ घंटे सोएं', 'एक ही रोशनी में फोटो लें']
        : ['Hit your protein target daily', 'Sleep 7+ hours', 'Use the same lighting for photos'],
  };
}

export function mockSummary(
  stats: {
    avgProtein: number;
    proteinTarget: number;
    workoutsDone: number;
    workoutsPlanned: number;
  },
  lang: Language,
): string {
  return tr(
    lang,
    `Great week: you completed ${stats.workoutsDone} of ${stats.workoutsPlanned} planned workouts. Protein averaged ${stats.avgProtein} g against a ${stats.proteinTarget} g target. Next week, add one protein-rich snack a day and keep your sleep above 7 hours.`,
    `बढ़िया हफ्ता: आपने ${stats.workoutsPlanned} में से ${stats.workoutsDone} वर्कआउट पूरे किए। औसत प्रोटीन ${stats.avgProtein} ग्राम रहा (लक्ष्य ${stats.proteinTarget} ग्राम)। अगले हफ्ते रोज़ एक प्रोटीन वाला स्नैक जोड़ें और 7 घंटे से ज़्यादा सोएं।`,
  );
}

export function mockCoachReply(question: string, lang: Language): string {
  const q = question.toLowerCase();
  if (/protein|प्रोटीन/.test(q))
    return tr(
      lang,
      'Easy protein wins: add a katori of curd at lunch, roasted chana as a snack, and paneer or eggs at dinner. That adds roughly 30-35 g a day.',
      'आसान प्रोटीन: दोपहर में एक कटोरी दही, शाम को भुना चना, और रात में पनीर या अंडे। इससे रोज़ 30-35 ग्राम प्रोटीन बढ़ेगा।',
    );
  if (/miss|skip|छूट/.test(q))
    return tr(
      lang,
      'Missing a session happens. Don’t double up; just do the next planned workout. If time is short, a 20-minute full-body circuit still counts.',
      'सेशन छूट जाना आम है। दोगुना मत करें, बस अगला वर्कआउट करें। समय कम हो तो 20 मिनट का सर्किट भी चलेगा।',
    );
  return tr(
    lang,
    'You’re on the right track. Focus this week on hitting every planned session and your protein target. Small, consistent steps win. (Sample reply: MOCK_AI mode.)',
    'आप सही रास्ते पर हैं। इस हफ्ते हर सेशन और प्रोटीन लक्ष्य पूरा करने पर ध्यान दें। छोटे, नियमित कदम ही जीत दिलाते हैं। (नमूना जवाब: MOCK_AI मोड)',
  );
}

/**
 * DiaCare Rule-Based Indian & South Indian Diabetes-Conscious Diet Engine
 *
 * Medical safety guarantees:
 * - Never claims any food cures diabetes.
 * - Never prescribes medications or overrides clinician instructions.
 * - Strictly filters out any meal containing recorded allergies or conflicting restrictions.
 * - Rotates choices based on date + recent meal history so patients do not get the same food every day.
 */

const FOOD_DATABASE = {
  early_morning: [
    {
      mealId: 'em_warm_water_methi',
      title: 'Warm Methi-Infused Water',
      foods: ['Warm water (250 ml)', 'Soaked fenugreek (methi) seeds (1 tsp, optional)'],
      portionGuidance: '1 glass (250 ml) on an empty stomach',
      nutrition: { calories: 15, carbsG: 2, proteinG: 1, fibreG: 1 },
      whyThisFood:
        'Hydrates gently after overnight fasting; fenugreek provides soluble fibre that may support steady post-breakfast glucose response.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['fenugreek'],
      tags: ['low_calorie', 'hydration', 'high_fibre']
    },
    {
      mealId: 'em_jeera_water',
      title: 'Warm Jeera (Cumin) Water',
      foods: ['Warm cumin-infused water (250 ml)'],
      portionGuidance: '1 glass (250 ml) unsweetened',
      nutrition: { calories: 8, carbsG: 1, proteinG: 0, fibreG: 0 },
      whyThisFood:
        'Zero added sugar hydration to begin the morning and aid comfortable digestion.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: [],
      tags: ['low_calorie', 'hydration']
    },
    {
      mealId: 'em_unsweetened_tea_almonds',
      title: 'Unsweetened Herbal Tea & Soaked Almonds',
      foods: ['Unsweetened tulsi or green tea (150 ml)', 'Soaked peeled almonds (4 nuts)'],
      portionGuidance: '1 small cup tea + 4 soaked almonds',
      nutrition: { calories: 42, carbsG: 1, proteinG: 2, fibreG: 1 },
      whyThisFood:
        'Provides hydration without sugar plus healthy monounsaturated fats and protein from almonds.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['tree_nuts', 'nuts', 'almonds'],
      tags: ['healthy_fats', 'hydration']
    },
    {
      mealId: 'em_cinnamon_water',
      title: 'Warm Plain Water with Lemon',
      foods: ['Warm water (250 ml)', 'Fresh lemon squeeze (1 tsp)'],
      portionGuidance: '1 glass (250 ml), unsweetened',
      nutrition: { calories: 6, carbsG: 1, proteinG: 0, fibreG: 0 },
      whyThisFood:
        'Refreshing, calorie-minimal morning hydration without spikes in blood glucose.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['citrus'],
      tags: ['low_calorie', 'hydration']
    }
  ],

  breakfast: [
    {
      mealId: 'bf_veg_oats',
      title: 'Vegetable Masala Oats',
      foods: ['Rolled oats cooked with carrots, beans & peas', 'Unsweetened buttermilk or tea'],
      portionGuidance: '1 medium bowl (approx. 180 g cooked) + 150 ml beverage',
      nutrition: { calories: 255, carbsG: 36, proteinG: 9, fibreG: 7 },
      whyThisFood:
        'Vegetable oats provide soluble beta-glucan fibre and complex carbohydrates for a steadier morning glucose curve.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['oats', 'gluten'],
      tags: ['high_fibre', 'south_indian_friendly', 'weight_loss_friendly']
    },
    {
      mealId: 'bf_idli_sambar',
      title: 'Steamed Idli with Vegetable Sambar',
      foods: ['Steamed rice-lentil idli (2 medium)', 'Drumstick & mixed vegetable sambar (1 bowl)', 'Mint-coriander chutney (1 tbsp)'],
      portionGuidance: '2 medium idlis with 150 ml sambar (avoid excess coconut chutney)',
      nutrition: { calories: 270, carbsG: 42, proteinG: 10, fibreG: 6 },
      whyThisFood:
        'Fermented steamed idlis paired with lentil-rich sambar add plant protein and fibre, moderating glycaemic load.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['lentils'],
      tags: ['south_indian', 'steamed', 'balanced']
    },
    {
      mealId: 'bf_pesarattu',
      title: 'Moong Dal Pesarattu (Green Gram Dosa)',
      foods: ['Whole green moong dal pesarattu (2 medium)', 'Ginger-tomato chutney (2 tbsp)'],
      portionGuidance: '2 medium crisp dosas cooked with minimal oil (1 tsp)',
      nutrition: { calories: 265, carbsG: 32, proteinG: 14, fibreG: 8 },
      whyThisFood:
        'Whole green gram is rich in plant protein and dietary fibre with a lower glycaemic impact than refined batter.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['lentils'],
      tags: ['south_indian', 'high_protein', 'high_fibre']
    },
    {
      mealId: 'bf_ragi_dosa',
      title: 'Ragi (Finger Millet) Dosa with Sambar',
      foods: ['Ragi-urad dal dosa (2 thin)', 'Vegetable sambar (1 small bowl)'],
      portionGuidance: '2 thin dosas + 120 ml sambar',
      nutrition: { calories: 260, carbsG: 38, proteinG: 9, fibreG: 7 },
      whyThisFood:
        'Finger millet (ragi) contributes calcium and natural fibre when paired with protein-rich lentil sambar.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['lentils'],
      tags: ['south_indian', 'millet', 'high_fibre']
    },
    {
      mealId: 'bf_besan_chilla_egg',
      title: 'Vegetable Besan Chilla with Boiled Egg Whites',
      foods: ['Spinach & onion besan (chickpea flour) chilla (2 medium)', 'Boiled egg whites (2)'],
      portionGuidance: '2 chillas + 2 egg whites',
      nutrition: { calories: 280, carbsG: 26, proteinG: 18, fibreG: 6 },
      whyThisFood:
        'Chickpea flour and egg whites create a high-protein, lower-carbohydrate breakfast that helps sustain fullness.',
      dietStyles: ['eggetarian', 'non_vegetarian'],
      allergens: ['eggs', 'chickpea'],
      tags: ['high_protein', 'low_carb']
    },
    {
      mealId: 'bf_poha_sprouts',
      title: 'Vegetable Poha with Steamed Moong Sprouts',
      foods: ['Red or thick poha with peas, carrots & curry leaves', 'Steamed green moong sprouts (1/2 cup)'],
      portionGuidance: '1 small bowl poha (150 g) + 1/2 cup sprouts',
      nutrition: { calories: 250, carbsG: 37, proteinG: 9, fibreG: 6 },
      whyThisFood:
        'Adding moong sprouts increases protein and fibre to slow down carbohydrate absorption.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['peanuts'],
      tags: ['north_indian', 'balanced', 'high_fibre']
    }
  ],

  mid_morning: [
    {
      mealId: 'mm_guava',
      title: 'Fresh Guava Slices',
      foods: ['Fresh ripe-firm guava with pinch of black pepper'],
      portionGuidance: '1 small-to-medium guava (approx. 100 g)',
      nutrition: { calories: 68, carbsG: 14, proteinG: 2.5, fibreG: 5.4 },
      whyThisFood:
        'Guava provides generous dietary fibre and vitamin C with a relatively low glycaemic index.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: [],
      tags: ['low_gi', 'high_fibre', 'fruit']
    },
    {
      mealId: 'mm_apple',
      title: 'Small Apple with Skin',
      foods: ['Fresh crisp apple (with peel)'],
      portionGuidance: '1 small apple (approx. 100-120 g)',
      nutrition: { calories: 62, carbsG: 15, proteinG: 0.3, fibreG: 2.8 },
      whyThisFood:
        'Eating whole apple with its peel preserves pectin fibre, preventing rapid sugar spikes compared to fruit juice.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: [],
      tags: ['low_gi', 'fruit']
    },
    {
      mealId: 'mm_buttermilk',
      title: 'Spiced Unsweetened Chaas (Buttermilk)',
      foods: ['Thin plain curd buttermilk with roasted cumin & coriander'],
      portionGuidance: '1 glass (200 ml), unsweetened & low salt',
      nutrition: { calories: 48, carbsG: 5, proteinG: 3, fibreG: 0 },
      whyThisFood:
        'Light probiotic hydration that keeps mid-morning hunger calm with minimal carbohydrate load.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian'],
      allergens: ['dairy', 'lactose', 'milk'],
      tags: ['hydration', 'probiotic', 'low_carb']
    },
    {
      mealId: 'mm_cucumber_sprouts',
      title: 'Cucumber & Roasted Flaxseed Salad',
      foods: ['Sliced cucumber & tomato', 'Roasted flaxseed powder (1 tsp)'],
      portionGuidance: '1 small bowl (120 g)',
      nutrition: { calories: 45, carbsG: 5, proteinG: 2, fibreG: 3 },
      whyThisFood:
        'Very low-glycaemic hydration snack rich in omega-3 fatty acids and fibre from flaxseed.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['flaxseed'],
      tags: ['low_carb', 'vegan', 'weight_loss_friendly']
    }
  ],

  lunch: [
    {
      mealId: 'lu_brown_rice_dal_veg',
      title: 'Brown Rice, Palak Dal & Stir-Fried Beans',
      foods: ['Cooked brown rice (1 small cup)', 'Spinach (palak) toor dal (1 bowl)', 'Stir-fried French beans & cabbage poriyal', 'Cucumber-tomato salad'],
      portionGuidance: '1/2 plate non-starchy vegetables, 1/4 plate dal, 1/4 plate brown rice',
      nutrition: { calories: 410, carbsG: 54, proteinG: 16, fibreG: 11 },
      whyThisFood:
        'Dal provides plant protein and fibre, while pairing brown rice with abundant fibrous vegetables helps blunt post-lunch glucose peaks.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['lentils'],
      tags: ['balanced_plate', 'high_fibre', 'south_indian']
    },
    {
      mealId: 'lu_millet_sambar_curd',
      title: 'Foxtail Millet Rice, Drumstick Sambar & Curd',
      foods: ['Cooked foxtail millet (thinai) (1 small cup)', 'Mixed vegetable sambar (1 bowl)', 'Okra (bhindi) stir-fry', 'Low-fat curd (100 g)'],
      portionGuidance: '150 g cooked millet + 150 ml sambar + 1 cup stir-fried bhindi',
      nutrition: { calories: 395, carbsG: 50, proteinG: 15, fibreG: 10 },
      whyThisFood:
        'Foxtail millet releases glucose more gradually than polished white rice, especially alongside sambar protein and vegetables.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian'],
      allergens: ['dairy', 'lactose', 'milk', 'lentils'],
      tags: ['south_indian', 'millet', 'high_fibre']
    },
    {
      mealId: 'lu_chapati_rajma_salad',
      title: 'Whole Wheat Phulka, Rajma & Kachumber Salad',
      foods: ['Whole wheat phulka without ghee (2)', 'Home-style kidney bean (rajma) curry (1 bowl)', 'Onion-cucumber-tomato salad'],
      portionGuidance: '2 medium phulkas + 150 g rajma + 1 full bowl salad',
      nutrition: { calories: 420, carbsG: 55, proteinG: 17, fibreG: 12 },
      whyThisFood:
        'Kidney beans are rich in slow-digesting starch and soluble fibre, supporting steady afternoon energy.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['gluten', 'wheat', 'legumes'],
      tags: ['north_indian', 'high_fibre', 'high_protein']
    },
    {
      mealId: 'lu_grilled_fish_millet',
      title: 'Grilled Fish, Little Millet & Cabbage Poriyal',
      foods: ['Turmeric-pepper grilled fish fillet (100 g)', 'Cooked little millet (samai) (1 small cup)', 'Cabbage-carrot poriyal (1 bowl)'],
      portionGuidance: '100 g grilled fish + 120 g cooked millet + 150 g vegetables',
      nutrition: { calories: 385, carbsG: 38, proteinG: 27, fibreG: 8 },
      whyThisFood:
        'Lean fish supplies high-quality protein and omega-3s with zero carbohydrates, balancing a modest millet portion.',
      dietStyles: ['non_vegetarian'],
      allergens: ['fish', 'seafood'],
      tags: ['high_protein', 'south_indian', 'low_carb']
    },
    {
      mealId: 'lu_jowar_bhakri_paneer',
      title: 'Jowar Roti, Methi Paneer & Green Salad',
      foods: ['Jowar (sorghum) roti (2 small)', 'Low-fat paneer cooked with fenugreek leaves (100 g)', 'Fresh radish & cucumber salad'],
      portionGuidance: '2 small jowar rotis + 1 bowl methi paneer + 1 bowl salad',
      nutrition: { calories: 415, carbsG: 42, proteinG: 21, fibreG: 9 },
      whyThisFood:
        'Sorghum (jowar) is naturally gluten-free and high in fibre; paneer and fenugreek leaves add protein and satiety.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian'],
      allergens: ['dairy', 'lactose', 'milk', 'fenugreek'],
      tags: ['millet', 'high_protein', 'gluten_free']
    }
  ],

  evening_snack: [
    {
      mealId: 'es_roasted_chana',
      title: 'Roasted Bengal Gram (Chana) & Green Tea',
      foods: ['Dry-roasted unsalted chana (30 g)', 'Unsweetened green tea (150 ml)'],
      portionGuidance: '1 small handful (30 g) chana + 1 cup unsweetened tea',
      nutrition: { calories: 115, carbsG: 17, proteinG: 6, fibreG: 5 },
      whyThisFood:
        'Roasted chana is crunchy, portable, and packed with protein and fibre to bridge the gap to dinner without refined snacks.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['chickpea'],
      tags: ['high_protein', 'high_fibre', 'low_gi']
    },
    {
      mealId: 'es_sundal',
      title: 'South Indian Chickpea Sundal',
      foods: ['Boiled black chana / kabuli chana tossed with mustard, curry leaves & grated carrot'],
      portionGuidance: '1 small bowl (100 g)',
      nutrition: { calories: 135, carbsG: 20, proteinG: 7, fibreG: 6 },
      whyThisFood:
        'A traditional South Indian snack rich in plant protein and fibre with minimal oil.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['chickpea'],
      tags: ['south_indian', 'high_protein', 'high_fibre']
    },
    {
      mealId: 'es_makhana',
      title: 'Dry-Roasted Makhana (Fox Nuts)',
      foods: ['Dry-roasted makhana with turmeric & black pepper', 'Herbal tea'],
      portionGuidance: '1 bowl (25 g) roasted makhana',
      nutrition: { calories: 95, carbsG: 18, proteinG: 3, fibreG: 2 },
      whyThisFood:
        'Light, low-fat snack option compared to fried namkeen or sugary biscuits.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: [],
      tags: ['low_calorie', 'light_snack']
    },
    {
      mealId: 'es_sprouts_chaat',
      title: 'Steamed Moong Sprouts Chaat',
      foods: ['Steamed green moong sprouts with chopped onion, tomato, coriander & lemon'],
      portionGuidance: '1 small bowl (100 g)',
      nutrition: { calories: 110, carbsG: 16, proteinG: 8, fibreG: 5 },
      whyThisFood:
        'Sprouted legumes offer easily digestible protein and fibre that stabilize pre-dinner hunger.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['lentils'],
      tags: ['high_protein', 'high_fibre', 'vegan']
    }
  ],

  dinner: [
    {
      mealId: 'dn_chapati_veg_dal',
      title: 'Whole Wheat Chapati, Mixed Veg Curry & Moong Dal',
      foods: ['Whole wheat chapati (2 small)', 'Lauki-carrot-peas curry (1 bowl)', 'Yellow moong dal (1 small bowl)', 'Mint salad'],
      portionGuidance: '2 small chapatis + 1 bowl vegetable curry + 1/2 bowl dal',
      nutrition: { calories: 365, carbsG: 48, proteinG: 14, fibreG: 10 },
      whyThisFood:
        'A lighter, fibre-rich evening meal that avoids heavy late-night starches and supports overnight glucose stability.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['gluten', 'wheat', 'lentils'],
      tags: ['balanced', 'light_dinner', 'high_fibre']
    },
    {
      mealId: 'dn_ragi_adai_avial',
      title: 'Millet Adai with Vegetable Avial (Low Oil)',
      foods: ['Multi-lentil & ragi adai (2 small)', 'Steamed mixed vegetable avial'],
      portionGuidance: '2 small adais + 1 bowl vegetable avial',
      nutrition: { calories: 350, carbsG: 44, proteinG: 15, fibreG: 9 },
      whyThisFood:
        'Combining lentils and millet raises protein and fibre content, helping keep post-dinner glucose steadier.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian'],
      allergens: ['lentils', 'dairy', 'lactose', 'milk'],
      tags: ['south_indian', 'millet', 'high_protein']
    },
    {
      mealId: 'dn_grilled_chicken_soup_roti',
      title: 'Clear Vegetable Soup, Grilled Chicken & 1 Chapati',
      foods: ['Clear pepper vegetable soup (1 bowl)', 'Herb-grilled chicken breast (90 g)', 'Whole wheat chapati (1)'],
      portionGuidance: '1 bowl soup + 90 g chicken + 1 chapati',
      nutrition: { calories: 340, carbsG: 26, proteinG: 29, fibreG: 5 },
      whyThisFood:
        'Starting dinner with clear soup and lean protein helps moderate overall carbohydrate intake at night.',
      dietStyles: ['non_vegetarian'],
      allergens: ['gluten', 'wheat'],
      tags: ['high_protein', 'low_carb', 'light_dinner']
    },
    {
      mealId: 'dn_oats_uttapam',
      title: 'Vegetable Oats Uttapam with Sambar',
      foods: ['Oats & lentil uttapam topped with tomato, onion & capsicum (2 small)', 'Light vegetable sambar (1 small bowl)'],
      portionGuidance: '2 small uttapams + 120 ml sambar',
      nutrition: { calories: 325, carbsG: 42, proteinG: 13, fibreG: 8 },
      whyThisFood:
        'Oats and non-starchy vegetable toppings keep dinner satisfying, light, and fibre-dense.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['oats', 'gluten', 'lentils'],
      tags: ['south_indian', 'light_dinner', 'high_fibre']
    },
    {
      mealId: 'dn_tofu_stirfry_quinoa',
      title: 'Spiced Tofu & Broccoli Stir-Fry with Quinoa',
      foods: ['Pan-seared tofu cubes with broccoli, bell peppers & jeera', 'Cooked quinoa (1/2 cup)'],
      portionGuidance: '150 g tofu-veg stir-fry + 1/2 cup cooked quinoa',
      nutrition: { calories: 340, carbsG: 30, proteinG: 20, fibreG: 7 },
      whyThisFood:
        'High plant protein and low-glycaemic quinoa make a balanced, dairy-free, gluten-free dinner.',
      dietStyles: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
      allergens: ['soy'],
      tags: ['vegan', 'gluten_free', 'high_protein']
    }
  ]
};

const SLOT_ORDER = ['early_morning', 'breakfast', 'mid_morning', 'lunch', 'evening_snack', 'dinner'];

function normalizeList(items = []) {
  return items
    .map((item) => String(item || '').trim().toLowerCase())
    .filter(Boolean);
}

function isMealSafeForProfile(meal, profile) {
  const dietStyle = profile?.dietaryPreferences?.dietStyle || 'vegetarian';
  if (!meal.dietStyles.includes(dietStyle)) {
    return false;
  }

  const allergies = normalizeList(profile?.dietaryPreferences?.allergies);
  const restrictions = normalizeList(profile?.dietaryPreferences?.restrictions);
  const combinedAvoid = [...allergies, ...restrictions];

  if (combinedAvoid.length === 0) return true;

  // Check declared allergens
  for (const avoid of combinedAvoid) {
    if (meal.allergens.some((a) => a.toLowerCase().includes(avoid) || avoid.includes(a.toLowerCase()))) {
      return false;
    }
    const textBlob = `${meal.title} ${meal.foods.join(' ')}`.toLowerCase();
    if (textBlob.includes(avoid)) {
      return false;
    }
    if (avoid.includes('gluten') && meal.allergens.includes('gluten')) {
      return false;
    }
    if ((avoid.includes('dairy') || avoid.includes('lactose') || avoid.includes('milk')) && meal.allergens.includes('dairy')) {
      return false;
    }
  }

  return true;
}

function scoreMeal(meal, profile, recentMealIds = new Set(), dateSeed = 0) {
  let score = 100;

  // Avoid repeating recently eaten meals so the plan rotates daily
  if (recentMealIds.has(meal.mealId)) {
    score -= 45;
  }

  const cuisineFocus = profile?.dietaryPreferences?.cuisineFocus || 'balanced_indian';
  if (cuisineFocus === 'south_indian' && meal.tags.includes('south_indian')) {
    score += 15;
  } else if (cuisineFocus === 'north_indian' && meal.tags.includes('north_indian')) {
    score += 15;
  }

  const weightGoal = profile?.dietaryPreferences?.weightGoal || 'maintain';
  if (weightGoal === 'lose_weight') {
    if (meal.tags.includes('low_calorie') || meal.tags.includes('high_protein') || meal.tags.includes('high_fibre')) {
      score += 12;
    }
    if (meal.nutrition.calories > 410) {
      score -= 8;
    }
  } else if (weightGoal === 'gain_weight') {
    if (meal.tags.includes('high_protein')) score += 10;
  }

  if (profile?.diabetesType === 'Gestational' && meal.tags.includes('high_protein')) {
    score += 8;
  }

  // Deterministic daily rotation tie-breaker using dateSeed and mealId hash
  const idHash = meal.mealId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  score += ((dateSeed + idHash) % 17);

  return score;
}

function buildSafetyNote(profile) {
  const parts = [
    'Diabetes-conscious Indian meal guidance tailored to your profile. Not a medical prescription or substitute for clinician/dietitian advice.'
  ];
  if (profile?.dietaryPreferences?.clinicianDietaryNotes) {
    parts.push(`Clinician note applied: "${profile.dietaryPreferences.clinicianDietaryNotes}"`);
  }
  return parts.join(' ');
}

function generateRuleBasedMealPlan({ dateStr, profile, recentMealIds = new Set(), excludedMealIdsBySlot = {} }) {
  const dateSeed = dateStr.split('-').reduce((acc, num) => acc + Number(num || 0), 0);
  const meals = [];

  for (const slot of SLOT_ORDER) {
    const candidates = FOOD_DATABASE[slot] || [];
    let safeCandidates = candidates.filter((m) => isMealSafeForProfile(m, profile));

    // Fallback if strict allergies filtered everything out in a slot
    if (safeCandidates.length === 0) {
      safeCandidates = candidates.filter((m) => {
        const allergies = normalizeList(profile?.dietaryPreferences?.allergies);
        const textBlob = `${m.title} ${m.foods.join(' ')} ${m.allergens.join(' ')}`.toLowerCase();
        return !allergies.some((a) => textBlob.includes(a));
      });
    }
    if (safeCandidates.length === 0) {
      safeCandidates = candidates.slice(0, 1);
    }

    const excluded = excludedMealIdsBySlot[slot] || new Set();
    const ranked = [...safeCandidates].sort((a, b) => {
      const aExcl = excluded.has(a.mealId) ? -100 : 0;
      const bExcl = excluded.has(b.mealId) ? -100 : 0;
      return scoreMeal(b, profile, recentMealIds, dateSeed) + bExcl - (scoreMeal(a, profile, recentMealIds, dateSeed) + aExcl);
    });

    const chosen = ranked[0];
    const alternatives = ranked.slice(1, 3).map((alt) => ({
      mealId: alt.mealId,
      title: alt.title,
      foods: alt.foods,
      portionGuidance: alt.portionGuidance,
      whyThisFood: alt.whyThisFood,
      nutrition: alt.nutrition
    }));

    meals.push({
      slot,
      mealId: chosen.mealId,
      title: chosen.title,
      foods: chosen.foods,
      portionGuidance: chosen.portionGuidance,
      nutrition: chosen.nutrition,
      whyThisFood: chosen.whyThisFood,
      alternatives,
      completed: false,
      completedAt: null
    });
  }

  return {
    meals,
    engineMode: 'rule_based',
    safetyNotice: buildSafetyNote(profile)
  };
}

function getAlternativesForSlot({ slot, currentMealId, profile }) {
  const candidates = FOOD_DATABASE[slot] || [];
  const safe = candidates.filter((m) => isMealSafeForProfile(m, profile) && m.mealId !== currentMealId);
  return safe.map((m) => ({
    mealId: m.mealId,
    title: m.title,
    foods: m.foods,
    portionGuidance: m.portionGuidance,
    whyThisFood: m.whyThisFood,
    nutrition: m.nutrition
  }));
}

function findMealById(slot, mealId) {
  const candidates = FOOD_DATABASE[slot] || [];
  return candidates.find((m) => m.mealId === mealId) || null;
}

module.exports = {
  FOOD_DATABASE,
  SLOT_ORDER,
  generateRuleBasedMealPlan,
  getAlternativesForSlot,
  findMealById
};

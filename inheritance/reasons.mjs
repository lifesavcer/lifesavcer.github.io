// SPDX-License-Identifier: GPL-3.0-only
// Each pair gives the Arabic and English explanation of the initial entitlement.
export const reasons = {
  spouseChildren: [
    'مع وجود ابن أو بنت، فرض الزوج الربع وفرض الزوجات معًا الثمن.',
    'With children, the husband’s fixed share is one quarter, or the wives share one eighth.'
  ],
  spouseOnly: [
    'لغياب الفرع الوارث، فرض الزوج النصف وفرض الزوجات معًا الربع.',
    'Without inheriting descendants, the husband’s fixed share is half, or the wives share one quarter.'
  ],
  umariyya: [
    'في هذه العُمَرية، للأم ثلث ما يبقى بعد نصيب الزوج أو الزوجات.',
    'In this Umariyya case, the mother receives one third of what remains after the spousal share.'
  ],
  motherChild: [
    'فرض الأم السدس لوجود ابن أو بنت للمتوفّى، ولو كان الولد واحدًا.',
    'Even one son or daughter sets the mother’s fixed share at one sixth.'
  ],
  motherSibs: [
    'فرض الأم السدس لوجود اثنين فأكثر من الإخوة أو الأخوات، ولو كانوا محجوبين.',
    'Two or more siblings, even if excluded, set the mother’s fixed share at one sixth.'
  ],
  motherThird: [
    'فرض الأم هنا الثلث لغياب الفرع الوارث ووجود أقل من اثنين من الإخوة والأخوات.',
    'With no inheriting descendants and fewer than two siblings, the mother receives a fixed third here.'
  ],
  fatherSon: [
    'للأب السدس فرضًا، ومع وجود ابن لا يأخذ الأب من الباقي.',
    'With a son present, the father receives one sixth and no share of the remainder.'
  ],
  fatherDaughter: [
    'مع وجود بنت أو أكثر دون ابن، للأب السدس وما بقي بعد الفروض إن وُجد.',
    'With daughters but no son, the father receives one sixth plus any remainder.'
  ],
  fatherRest: [
    'لغياب الفرع الوارث، يأخذ الأب ما يبقى بعد الفروض، أو التركة كلها إن انفرد.',
    'Without inheriting descendants, the father takes the remainder after fixed shares, or everything if alone.'
  ],
  half: [
    'فرضها النصف لأنها الوحيدة في فئتها ولا يشاركها أخ من درجتها في الباقي.',
    'She has no siblings of the same rank here, so her fixed share is half.'
  ],
  twoThirds: [
    'يتقاسمن الثلثين بالتساوي لتعدّدهنّ وغياب أخ من درجتهنّ يشاركهنّ الباقي.',
    'Two or more in this group share two thirds equally when no corresponding brother inherits.'
  ],
  double: [
    'تتقاسم هذه الفئة الباقي بعد الفروض، ولكل ذكر ضعف نصيب الأنثى.',
    'This group divides the remainder after fixed shares, with each male receiving twice each female’s share.'
  ],
  sonsRest: [
    'للابن الباقي بعد الفروض، ويتقاسمه الأبناء الذكور بالتساوي عند تعدّدهم لغياب البنات.',
    'With no daughters, the son takes the remainder, divided equally if there are several sons.'
  ],
  brothersRest: [
    'يأخذ الأخ الأقرب الباقي بعد الفروض، ويقتسمه الإخوة في فئته بالتساوي عند تعدّدهم.',
    'The nearest eligible brother takes the remainder, shared equally among brothers of the same rank.'
  ],
  sistersRest: [
    'مع وجود بنت أو أكثر، ترث الأخت الباقي بالتعصيب، وتتقاسمه أخوات فئتها بالتساوي.',
    'With a daughter present, eligible sisters in this group share any remainder equally.'
  ],
  completeSixth: [
    'فرض الأخوات لأب معًا السدس ليكتمل الثلثان مع نصف الأخت الشقيقة.',
    'Paternal half-sisters share one sixth, bringing their combined share with the full sister to two thirds.'
  ],
  maternalOne: [
    'فرض الأخ أو الأخت لأم السدس عند الانفراد، لغياب الأب والفرع الوارث.',
    'One maternal half-sibling receives a fixed sixth when there is no father or inheriting descendant.'
  ],
  maternalMany: [
    'يتقاسم الإخوة والأخوات لأم الثلث بالتساوي، فللذكر والأنثى هنا النصيب نفسه.',
    'Two or more maternal half-siblings share one third equally, regardless of sex.'
  ],
  shared: [
    'في المسألة المشتركة، يقتسم الأشقاء والإخوة لأم الثلث بالتساوي بين الذكور والإناث.',
    'In this shared case, full and maternal half-siblings divide one third equally, regardless of sex.'
  ],
  blockedFather: [
    'يحجب الأب جميع إخوة المتوفّى وأخواته، سواء كانوا أشقاء أو لأب أو لأم.',
    'The father excludes all full and half-siblings of the deceased from inheritance.'
  ],
  blockedSon: [
    'يحجب الابن جميع إخوة المتوفّى وأخواته، سواء كانوا أشقاء أو لأب أو لأم.',
    'A son excludes all full and half-siblings of the deceased from inheritance.'
  ],
  blockedChild: [
    'وجود بنت واحدة أو أكثر يحجب إخوة المتوفّى وأخواته لأم.',
    'Even one daughter excludes all maternal half-siblings of the deceased.'
  ],
  blockedBrother: [
    'يحجب الأخ الشقيق الإخوة والأخوات لأب لأنه أقوى منهم قرابةً بالمتوفّى.',
    'A full brother takes precedence over paternal half-siblings and excludes them.'
  ],
  blockedSister: [
    'ترث الأخت الشقيقة الباقي مع البنت، فتحجب الإخوة والأخوات لأب.',
    'With a daughter, the full sister takes priority for the remainder and excludes paternal half-siblings.'
  ],
  blockedTwo: [
    'استوفَت الشقيقات فرض الثلثين، ولا يوجد أخ لأب يشارك الأخوات لأب في الباقي.',
    'Full sisters already share two thirds, and there is no paternal half-brother to inherit alongside this group.'
  ],
  exhausted: [
    'استغرقت الفروض كامل التركة، فلم يبقَ شيء لمن يرث الباقي بالتعصيب.',
    'The fixed shares exhaust the estate, leaving nothing for this group to inherit.'
  ]
};

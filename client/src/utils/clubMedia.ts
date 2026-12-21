import type { BarCategoryKey } from '../types/bar'

export const CLUB_HERO_IMAGE = '/images/club/club-hero.jpg'

export interface ProfileAssetOption {
  id: string
  label: string
  imageUrl: string
}

export const PROFILE_AVATAR_LIBRARY: ProfileAssetOption[] = [
  { id: 'cyber-dragon', label: 'Кібердракон', imageUrl: '/images/avatars/cyber-dragon.jpg' },
  { id: 'cyber-samurai', label: 'Кіберсамурай', imageUrl: '/images/avatars/cyber-samurai.jpg' },
  { id: 'neon-bunny', label: 'Неоновий кролик', imageUrl: '/images/avatars/neon-bunny.jpg' },
  { id: 'neon-duck', label: 'Геймер-каченя', imageUrl: '/images/avatars/neon-duck.jpg' },
  { id: 'retro-robot', label: 'Ретро-робот', imageUrl: '/images/avatars/retro-robot.jpg' },
  { id: 'chrome-sphere', label: 'Хромова сфера', imageUrl: '/images/avatars/chrome-sphere.jpg' },
  { id: 'chrome-skull', label: 'Хромований череп', imageUrl: '/images/avatars/chrome-skull.jpg' },
  { id: 'black-cat', label: 'Чорний кіт', imageUrl: '/images/avatars/black-cat.jpg' },
  { id: 'happy-robot', label: 'Кіберробот', imageUrl: '/images/avatars/happy-robot.jpg' },
]

export const PROFILE_BANNER_LIBRARY: ProfileAssetOption[] = [
  {
    id: 'obsidian-crystals',
    label: 'Обсидіанові кристали',
    imageUrl: '/images/banners/obsidian-crystals.jpg',
  },
  {
    id: 'neon-megapolis',
    label: 'Неоновий мегаполіс',
    imageUrl: '/images/banners/neon-megapolis.jpg',
  },
  {
    id: 'neon-portal',
    label: 'Неоновий портал',
    imageUrl: '/images/banners/neon-portal.jpg',
  },
  {
    id: 'liquid-chrome',
    label: 'Рідкометалевий вихор',
    imageUrl: '/images/banners/liquid-chrome.jpg',
  },
]

const ZONE_IMAGE_RULES: Array<{ pattern: RegExp; imageUrl: string }> = [
  { pattern: /vip|віп|oled/i, imageUrl: '/images/club/zone-vip.jpg' },
  { pattern: /bootcamp|буткамп|буткемп|5v5|team/i, imageUrl: '/images/club/zone-bootcamp.jpg' },
  { pattern: /ps|playstation|консол|console|lounge/i, imageUrl: '/images/club/zone-ps.jpg' },
  { pattern: /vr|віртуальн/i, imageUrl: '/images/club/zone-vr.jpg' },
  { pattern: /standard|стандарт/i, imageUrl: '/images/club/zone-standard.jpg' },
]

export function resolveZonePhoto(zoneName: string, deviceType?: string): string {
  const combined = `${zoneName} ${deviceType ?? ''}`
  const matched = ZONE_IMAGE_RULES.find((rule) => rule.pattern.test(combined))
  return matched ? matched.imageUrl : CLUB_HERO_IMAGE
}

const MENU_RULES_BY_CATEGORY: Record<
  Exclude<BarCategoryKey, 'all'>,
  Array<{ pattern: RegExp; imageUrl: string }>
> = {
  soda: [
    { pattern: /zero|зеро/i, imageUrl: '/images/menu/soda-cola-zero.jpg' },
    { pattern: /coca|кока/i, imageUrl: '/images/menu/soda-cola.jpg' },
    { pattern: /pepsi|пепсі/i, imageUrl: '/images/menu/soda-pepsi.jpg' },
    { pattern: /fanta|фанта/i, imageUrl: '/images/menu/soda-fanta.jpg' },
    { pattern: /sprite|спрайт/i, imageUrl: '/images/menu/soda-sprite.jpg' },
    { pattern: /schweppes|швепс|тонік|tonic/i, imageUrl: '/images/menu/soda-schweppes.jpg' },
    { pattern: /сильногаз|газован/i, imageUrl: '/images/menu/soda-morshynska-sparkling.jpg' },
    { pattern: /моршинська|негазован|вода|water/i, imageUrl: '/images/menu/soda-morshynska-still.jpg' },
  ],
  energy: [
    { pattern: /monster.*ultra|ultra/i, imageUrl: '/images/menu/energy-monster-ultra.jpg' },
    { pattern: /monster|монстер/i, imageUrl: '/images/menu/energy-monster.jpg' },
    { pattern: /sugarfree|без\s*цукру/i, imageUrl: '/images/menu/energy-redbull-sugarfree.jpg' },
    { pattern: /red\s*bull|ред\s*бул/i, imageUrl: '/images/menu/energy-redbull.jpg' },
    { pattern: /burn|берн/i, imageUrl: '/images/menu/energy-burn.jpg' },
    { pattern: /hell/i, imageUrl: '/images/menu/energy-hell.jpg' },
  ],
  coffee: [
    { pattern: /шоколад|маршмелоу|chocolate/i, imageUrl: '/images/menu/coffee-hot-chocolate.jpg' },
    { pattern: /карамел|ваніл|caramel/i, imageUrl: '/images/menu/coffee-caramel-latte.jpg' },
    { pattern: /какао|мока|mocha/i, imageUrl: '/images/menu/coffee-mocha.jpg' },
    { pattern: /флет\s*вайт|flat\s*white|чорн.*капуч/i, imageUrl: '/images/menu/coffee-flat-white.jpg' },
    { pattern: /капуч|cappuccino/i, imageUrl: '/images/menu/coffee-cappuccino.jpg' },
    { pattern: /латте|лате|latte/i, imageUrl: '/images/menu/coffee-latte.jpg' },
    { pattern: /еспресо|espresso/i, imageUrl: '/images/menu/coffee-espresso.jpg' },
    { pattern: /американо|americano|кава|coffee/i, imageUrl: '/images/menu/coffee-americano.jpg' },
  ],
  tea: [
    { pattern: /імбир|ginger/i, imageUrl: '/images/menu/tea-ginger-lemon.jpg' },
    { pattern: /ягід|berry/i, imageUrl: '/images/menu/tea-berry.jpg' },
    { pattern: /обліпих|buckthorn/i, imageUrl: '/images/menu/tea-sea-buckthorn.jpg' },
    { pattern: /жасмин|jasmine/i, imageUrl: '/images/menu/tea-jasmine.jpg' },
    { pattern: /earl\s*grey|ерл\s*грей|бергамот/i, imageUrl: '/images/menu/tea-earl-grey.jpg' },
    { pattern: /лимон|м.?ят|mint|lemon/i, imageUrl: '/images/menu/tea-lemon-mint.jpg' },
    { pattern: /зелен|green/i, imageUrl: '/images/menu/tea-green.jpg' },
    { pattern: /чорн|black/i, imageUrl: '/images/menu/tea-black.jpg' },
  ],
  pizza: [
    { pattern: /bbq|барбекю|бекон/i, imageUrl: '/images/menu/pizza-bbq.jpg' },
    { pattern: /пеперон|pepperoni/i, imageUrl: '/images/menu/pizza-pepperoni.jpg' },
    { pattern: /чотири\s*сир|4\s*сир|four\s*cheese/i, imageUrl: '/images/menu/pizza-four-cheese.jpg' },
    { pattern: /маргарит|margherita/i, imageUrl: '/images/menu/pizza-margherita.jpg' },
    { pattern: /курк|гриб|chicken/i, imageUrl: '/images/menu/pizza-chicken-mushroom.jpg' },
  ],
  fastfood: [
    { pattern: /кесадиль|quesadilla/i, imageUrl: '/images/menu/fastfood-quesadilla.jpg' },
    { pattern: /сендвіч|sandwich|клаб/i, imageUrl: '/images/menu/fastfood-sandwich.jpg' },
    { pattern: /хот-дог.*сир|сирн.*хот-дог/i, imageUrl: '/images/menu/fastfood-cheesy-hotdog.jpg' },
    { pattern: /хот-дог|hot\s*dog/i, imageUrl: '/images/menu/fastfood-hotdog.jpg' },
    { pattern: /куряч.*бургер|chicken/i, imageUrl: '/images/menu/fastfood-chicken-burger.jpg' },
    { pattern: /чизбургер|чізбургер|cheese/i, imageUrl: '/images/menu/fastfood-cheeseburger.jpg' },
    { pattern: /бургер|burger/i, imageUrl: '/images/menu/fastfood-burger.jpg' },
    { pattern: /нагетс|nuggets/i, imageUrl: '/images/menu/fastfood-nuggets.jpg' },
    { pattern: /фрі|fries/i, imageUrl: '/images/menu/fastfood-fries.jpg' },
  ],
  desserts: [
    { pattern: /пончик|donut/i, imageUrl: '/images/menu/dessert-donut.jpg' },
    { pattern: /сирник|syrnyky/i, imageUrl: '/images/menu/dessert-syrnyky.jpg' },
    { pattern: /морозив|ice\s*cream/i, imageUrl: '/images/menu/dessert-icecream.jpg' },
    { pattern: /тірамісу|tiramisu/i, imageUrl: '/images/menu/dessert-tiramisu.jpg' },
    { pattern: /чізкейк|чизкейк|cheesecake/i, imageUrl: '/images/menu/dessert-cheesecake.jpg' },
    { pattern: /круасан|croissant/i, imageUrl: '/images/menu/dessert-croissant.jpg' },
    { pattern: /мафін|брауні|muffin|brownie/i, imageUrl: '/images/menu/dessert-muffin.jpg' },
  ],
  snacks: [
    { pattern: /карамел.*попкорн/i, imageUrl: '/images/menu/snack-popcorn-caramel.jpg' },
    { pattern: /попкорн|popcorn/i, imageUrl: '/images/menu/snack-popcorn-salted.jpg' },
    { pattern: /фісташк|pistachio/i, imageUrl: '/images/menu/snack-pistachios.jpg' },
    { pattern: /арахіс|горіх|peanut/i, imageUrl: '/images/menu/snack-peanuts.jpg' },
    { pattern: /грінк|сухар|crouton/i, imageUrl: '/images/menu/snack-croutons.jpg' },
    { pattern: /начос|nachos/i, imageUrl: '/images/menu/snack-nachos.jpg' },
    { pattern: /сирн.*кульк|cheese\s*ball/i, imageUrl: '/images/menu/snack-cheese-balls.jpg' },
    { pattern: /чипс.*сир|чіпс.*сир|сир.*чипс/i, imageUrl: '/images/menu/snack-cheese-chips.jpg' },
    { pattern: /чипс|чіпс|lay'?s|pringles|chips/i, imageUrl: '/images/menu/snack-chips.jpg' },
    { pattern: /батончик|шоколад|snickers|twix/i, imageUrl: '/images/menu/snack-choco-bar.jpg' },
  ],
  dymochok: [
    { pattern: /димочок|dymochok/i, imageUrl: '/images/banners/neon-portal.jpg' },
  ],
}

const MENU_CATEGORY_FALLBACK: Record<Exclude<BarCategoryKey, 'all'>, string> = {
  coffee: '/images/menu/coffee-cappuccino.jpg',
  energy: '/images/menu/energy-monster.jpg',
  soda: '/images/menu/soda-cola.jpg',
  tea: '/images/menu/tea-lemon-mint.jpg',
  snacks: '/images/menu/snack-chips.jpg',
  fastfood: '/images/menu/fastfood-burger.jpg',
  pizza: '/images/menu/pizza-pepperoni.jpg',
  desserts: '/images/menu/dessert-cheesecake.jpg',
  dymochok: '/images/banners/neon-portal.jpg',
}

export function resolveMenuItemPhoto(
  name: string,
  category: Exclude<BarCategoryKey, 'all'>,
): string {
  const categoryRules = MENU_RULES_BY_CATEGORY[category] ?? []
  const matched = categoryRules.find((rule) => rule.pattern.test(name))
  return matched ? matched.imageUrl : MENU_CATEGORY_FALLBACK[category]
}

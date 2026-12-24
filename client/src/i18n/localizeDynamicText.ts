import type {
  PaymentMethod,
  PlaceStatus,
  TournamentStatus,
} from '../types/openapi'
import type { ShellLocale } from './shellLabels'

const PLACE_STATUS_EN: Record<PlaceStatus, string> = {
  вільно: 'free',
  зайнято: 'busy',
  бронь: 'booked',
  ремонт: 'maintenance',
}

const PAYMENT_METHOD_EN: Record<PaymentMethod, string> = {
  готівка: 'cash',
  картка: 'card',
  баланс: 'balance',
}

const TOURNAMENT_STATUS_EN: Record<TournamentStatus, string> = {
  реєстрація: 'registration',
  live: 'live',
  завершено: 'completed',
}

const EXACT_PHRASE_EN: Record<string, string> = {
  // Назви та описи зон
  'Ігрова зона': 'Gaming Zone',
  'PS-зона (PlayStation 5 Lounge)': 'PS-zone (PlayStation 5 Lounge)',
  'Збалансовані ПК для геймінгу': 'Balanced gaming PCs',
  'Збалансовані ПК для геймінгу в CS2, Dota 2 та Valorant':
    'Balanced gaming PCs for CS2, Dota 2 & Valorant',
  'Збалансовані ігрові ПК для рейтингового геймінгу в CS2, Dota 2, Valorant':
    'Balanced gaming PCs for ranked play in CS2, Dota 2, Valorant',
  'Максимальна продуктивність 240Hz': 'Maximum 240Hz performance',
  'RTX 4090, 240Hz OLED дисплеї, анатомічні крісла, шумоізоляція':
    'RTX 4090, 240Hz OLED displays, ergonomic chairs, soundproofing',
  'RTX 4090, 240Hz OLED дисплеї, преміальні анатомічні крісла':
    'RTX 4090, 240Hz OLED displays, premium ergonomic chairs',
  'Максимальна продуктивність RTX 4090, 240Hz OLED дисплеї та преміум-крісла':
    'Maximum RTX 4090 performance, 240Hz OLED displays & premium chairs',
  'Окрема кімната для команд': 'Private room for teams',
  'Ізольована звукоізольована кімната для турнірних команд':
    'Isolated soundproof room for tournament teams',
  'Окрема командна кімната на 5 гравців для тренувань і турнірних праків':
    'Private 5v5 team room for practice and tournament scrims',
  'Sony PlayStation 5, 4K TV 65", дивани, DualSense геймпади, FIFA 24 / UFC':
    'Sony PlayStation 5, 65" 4K TV, sofas, DualSense controllers, FIFA 24 / UFC',
  'Консолі PS5, 4K OLED 65", дивани, DualSense геймпади, EA FC 24, UFC 5':
    'PS5 consoles, 65" 4K OLED, sofas, DualSense controllers, EA FC 24, UFC 5',
  'Консольна лаунж-зона з 4K TV 65", диванами та FIFA / UFC / Mortal Kombat':
    'Console lounge zone with 65" 4K TV, sofas & FIFA / UFC / Mortal Kombat',
  'VR-станція HTC Vive Focus / Meta Quest 3, трекінг рухів усього тіла':
    'HTC Vive Focus / Meta Quest 3 VR station, full-body motion tracking',
  'Кімната віртуальної реальності з вільним переміщенням та шоломами Quest 3 / Index':
    'Room-scale virtual reality arena with Quest 3 / Valve Index headsets',

  // Підписи заглушок фото залу
  'Основний зал Standard Arena • Кіберспортивний простір':
    'Standard Arena Main Hall • Esports Space',
  'GeForce RTX 4060 Ti • 24.5" ZOWIE 144Hz/240Hz • Механічні клавіатури':
    'GeForce RTX 4060 Ti • 24.5" ZOWIE 144Hz/240Hz • Mechanical Keyboards',
  'Зал VIP OLED 240Hz • Шумоізольовані бокси':
    'VIP OLED 240Hz Hall • Soundproof Booths',
  'GeForce RTX 4090 • 27" OLED 240Hz • Анатомічні крісла Secretlab':
    'GeForce RTX 4090 • 27" OLED 240Hz • Secretlab Ergonomic Chairs',
  'Зал Bootcamp 5×5 • Командна кімната': 'Bootcamp 5×5 Hall • Team Room',
  '5 турнірних станцій у ряд • Тактична дошка • Ізольований голосовий зв’язок':
    '5 tournament stations in a row • Tactical board • Isolated voice comms',
  'Зал PlayStation 5 Lounge • Консольна лаунж-зона':
    'PlayStation 5 Lounge Hall • Console Lounge Zone',
  'Sony PS5 Pro • 65" 4K OLED TV • М’які дивани та 4 геймпади DualSense':
    'Sony PS5 Pro • 65" 4K OLED TV • Cozy sofas & 4 DualSense controllers',
  'Зал VR-room Arena • Простір вільного руху 360°':
    'VR-room Arena Hall • 360° Free-Roam Space',
  'Meta Quest 3 / Valve Index • Кабель-менеджмент зі стелі • Кооперативні VR-ігри':
    'Meta Quest 3 / Valve Index • Ceiling cable management • Co-op VR games',

  // Тарифи
  Тариф: 'Tariff',
  '1 Година Standard': '1 Hour Standard',
  '1 Година VIP': '1 Hour VIP',
  '1 Година Bootcamp': '1 Hour Bootcamp',
  '1 Година PlayStation 5': '1 Hour PlayStation 5',
  '1 Година PS5': '1 Hour PS5',
  '1 Година VR': '1 Hour VR',
  'VIP 1 Година OLED 240Hz': 'VIP 1 Hour OLED 240Hz',
  '3 Години Пакет': '3 Hours Package',
  '3 Години Пакет Standard': '3 Hours Standard Package',
  '5 Годин Пакет': '5 Hours Package',
  'Ніч у Клубі (22:00 - 08:00)': 'Night Pass (22:00 - 08:00)',
  'Пакет 3+1': '3+1 Package',
  'Пакет 3+1 (4 год за ціною 3)': '3+1 Package (4 hrs for price of 3)',
  'Пакет 3+1 (4 години за ціною 3)': '3+1 Package (4 hours for price of 3)',
  'Пакет 3+1 (4 години)': '3+1 Package (4 hours)',

  // Нотатки місць та характеристики
  'Room-scale 4×4 м': 'Room-scale 4×4 m',
  'Заміна клавіатури Logitech G Pro': 'Logitech G Pro keyboard replacement',
  'Бронь на 18:00': 'Booked for 18:00',
  'Командна бронь 5×5': '5×5 Team Booking',
  'Активна гра EA FC 25': 'Active game: EA FC 25',
  'Бронь Half-Life: Alyx': 'Booked: Half-Life: Alyx',

  // Налаштування клубу (адреса, графік)
  'м. Київ, вул. Вадима Гетьмана, 1-Б': 'Kyiv, 1-B Vadyma Hetmana St.',
  '24/7 (цілодобово)': '24/7 (Open 24/7)',

  // Сповіщення з API
  'Сповіщення клубу': 'Club Notification',
  'Бронювання підтверджено': 'Booking Confirmed',
  'Бронювання створено': 'Booking Created',
  'Бронювання скасовано': 'Booking Cancelled',
  'Бронювання перенесено': 'Booking Rescheduled',
  'Код підтвердження (OTP)': 'Verification Code (OTP)',
  'Наступний візит': 'Next Visit',
  'Замовлення бару: нове': 'Bar Order: Accepted',
  'Замовлення бару: прийнято': 'Bar Order: Accepted',
  'Замовлення бару: готується': 'Bar Order: Preparing',
  'Замовлення бару: видано': 'Bar Order: Issued',
  'Нове замовлення бару': 'New Bar Order',
  'Замовлення прийнято!': 'Order accepted!',
  'Увага! Низький баланс': 'Warning! Low Balance',
  'До закінчення оплаченого часу на PC-02 залишилося 10 хвилин. Поповніть баланс, щоб продовжити гру.':
    '10 minutes of paid time remaining on PC-02. Top up your balance to continue playing.',
  'Баланс поповнено': 'Balance Topped Up',
  'Рахунок успішно поповнено на 500.00 грн.':
    'Your account has been topped up by 500.00 UAH.',
  'Ласкаво просимо до Obsidian!': 'Welcome to Obsidian!',
  'Вам нараховано 80 бонусних балів на перший візит.':
    'You received 80 bonus points for your first visit.',

  // Жива сесія та журнал балансу (Тиждень 5)
  'Погодинний тариф': 'Hourly Tariff',
  'Сесію завершено. Станцію звільнено. Кошти списано.':
    'Session ended. Station released and charges applied.',
  'Сесію завершено. Місце звільнено, кошти списано.':
    'Session ended. Seat released and charges applied.',
  'Сесію завершено. Місце звільнено. Оплату зафіксовано.':
    'Session ended. Seat released and payment recorded.',
  'Дякуємо за ваш відгук! Бонуси за оцінку нараховано на баланс.':
    'Thank you for your feedback! Rating bonus points have been added.',
  'Дякуємо за ваш відгук!': 'Thank you for your feedback!',
  'Дякуємо за оцінку візиту!': 'Thank you for rating your visit!',
  'Поповнення балансу': 'Balance Top-Up',
  'Поповнення через касу': 'Cashier Desk Top-Up',
  'Поповнення балансу через касу': 'Cashier Desk Balance Top-Up',
  'Навчальне поповнення балансу клієнтом': 'Educational client balance top-up',
  'Навчальне поповнення балансу (картка)': 'Educational balance top-up (card)',
  'Навчальне поповнення балансу (готівка)': 'Educational balance top-up (cash)',
  'Навчальне поповнення балансу': 'Educational balance top-up',
  'Операція балансу': 'Balance Operation',

  // Профіль, аватари, банери, досягнення та юридичні заглушки (Тиждень 7)
  'Готовий до катки': 'Ready to play',
  'Готовий до катки в CS2!': 'Ready for a CS2 match!',
  '10 годин у клубі': '10 Hours in the Club',
  'Провести 10 годин в ігрових сесіях клубу': 'Spend 10 hours in club gaming sessions',
  'Награти 10 годин у клубі OBSIDIAN PC CLUB': 'Play 10 hours at OBSIDIAN PC CLUB',
  '50 годин у клубі': '50 Hours in the Club',
  'Провести 50 годин в ігрових сесіях клубу': 'Spend 50 hours in club gaming sessions',
  'Награти 50 годин у клубі OBSIDIAN PC CLUB': 'Play 50 hours at OBSIDIAN PC CLUB',
  'Ранній старт (до 08:00)': 'Early Start (before 08:00)',
  'Рання пташка (до 08:00)': 'Early Bird (before 08:00)',
  'Сесія почалася до 08:00': 'Session started before 08:00',
  'Почати ігрову сесію до 08:00 ранку': 'Start a gaming session before 08:00 AM',
  '10 напоїв за одну сесію': '10 Drinks in One Session',
  'Замовити 10 напоїв за одну сесію': 'Order 10 drinks during a single session',
  'Замовити 10 напоїв із бару протягом однієї сесії':
    'Order 10 bar drinks during a single gaming session',
  'Умови використання': 'Terms of Service',
  'Юридична сторінка-заглушка (без тексту угоди)':
    'Legal stub page (no terms text in this build)',
  'Політика конфіденційності': 'Privacy Policy',
  'Юридична сторінка-заглушка (без тексту політики)':
    'Legal stub page (no policy text in this build)',
  'Юридична сторінка-заглушка': 'Legal stub page',
  'Заглушка видалення акаунта: реальне видалення не виконується.':
    'Account deletion stub: actual deletion is not performed.',
  'Заглушка: реальне видалення акаунта вимкнено, ваш обліковий запис залишився без змін.':
    'Stub: actual account deletion is disabled and your account remains unchanged.',
  'Профіль успішно оновлено': 'Profile updated successfully',
  'Профіль успішно оновлено.': 'Profile updated successfully.',
  'Рамку досягнення застосовано до профілю.': 'Achievement frame equipped to profile.',
  'Пароль успішно змінено.': 'Password updated successfully.',
  'Заявку на участь у турнірі успішно подано!':
    'Tournament application submitted successfully!',
  'Кібердракон': 'Cyber Dragon',
  'Кіберсамурай': 'Cyber Samurai',
  'Неоновий кролик': 'Neon Bunny',
  'Геймер-каченя': 'Gamer Duck',
  'Ретро-робот': 'Retro Robot',
  'Хромова сфера': 'Chrome Sphere',
  'Хромований череп': 'Chrome Skull',
  'Чорний кіт': 'Black Cat',
  'Кіберробот': 'Cyber Robot',
  'Обсидіанові кристали': 'Obsidian Crystals',
  'Неоновий мегаполіс': 'Neon Megapolis',
  'Неоновий портал': 'Neon Portal',
  'Рідкометалевий вихор': 'Liquid Chrome Swirl',
  'Напої (Coca-Cola 0.5л / Monster Energy)': 'Drinks (Coca-Cola 0.5L / Monster Energy)',
  'Снеки (Клаб-сендвіч / Начос із сирним соусом)': 'Snacks (Club Sandwich / Nachos with Cheese Dip)',
  'Другий геймпад DualSense': 'Second DualSense Controller',
  'Супровід VR-оператора': 'VR Operator Assistance',
  'Півфінал': 'Semifinal',
  'Чвертьфінал': 'Quarterfinal',
  'Фінал': 'Final',
  'Головний командний турнір осені': 'Main autumn team tournament',

  // Меню бару (назви та описи)
  'Coca-Cola 0.5л': 'Coca-Cola 0.5L',
  'Охолоджений газований напій': 'Chilled sparkling soft drink',
  'Охолоджений класичний газований напій': 'Chilled classic sparkling soft drink',
  'Coca-Cola Zero Sugar 0.5л': 'Coca-Cola Zero Sugar 0.5L',
  'Крижана Coca-Cola без цукру': 'Ice-cold Coca-Cola Zero Sugar',
  'Pepsi 0.5л': 'Pepsi 0.5L',
  'Охолоджена Pepsi з льодом': 'Chilled Pepsi with ice',
  'Fanta Апельсин 0.5л': 'Fanta Orange 0.5L',
  'Крижано холодна апельсинова Fanta': 'Ice-cold orange Fanta',
  'Sprite 0.5л': 'Sprite 0.5L',
  'Освіжаючий лимонно-лаймовий напій': 'Refreshing lemon-lime soda',
  'Schweppes Tonic Water 0.5л': 'Schweppes Tonic Water 0.5L',
  'Тонік Schweppes із льодом': 'Schweppes Tonic with ice',
  'Моршинська негазована 0.5л': 'Morshynska Still Water 0.5L',
  'Природна мінеральна вода без газу': 'Natural still mineral water',
  'Моршинська сильногазована 0.5л': 'Morshynska Sparkling Water 0.5L',
  'Холодна свіжість газованої води': 'Crisp chilled sparkling water',
  'Monster Energy 0.5л': 'Monster Energy 0.5L',
  'Крижаний класичний Monster Energy': 'Ice-cold classic Monster Energy',
  'Monster Energy Ultra White 0.5л': 'Monster Energy Ultra White 0.5L',
  'Охолоджений енергетичний напій без цукру': 'Chilled sugar-free energy drink',
  'Red Bull Energy Drink 0.25л': 'Red Bull Energy Drink 0.25L',
  'Класичний енергетик для нічних сесій': 'Classic energy drink for late-night sessions',
  'Red Bull Sugarfree 0.25л': 'Red Bull Sugarfree 0.25L',
  'Охолоджений Red Bull без цукру': 'Chilled sugar-free Red Bull',
  'Burn Original 0.25л': 'Burn Original 0.25L',
  'Енергетичний напій Burn із льодом': 'Burn energy drink with ice',
  'Hell Energy Classic 0.25л': 'Hell Energy Classic 0.25L',
  'Охолоджений енергетик Hell Energy': 'Chilled Hell Energy drink',
  'Американо / Еспресо': 'Americano / Espresso',
  'Свіжозмелена арабіка 100%': '100% freshly ground Arabica',
  'Еспресо класичний': 'Classic Espresso',
  'Насичений еспресо із золотистою кремою': 'Rich espresso with golden crema',
  'Капучино Obsidian': 'Obsidian Cappuccino',
  'Класичне капучино з подвійним еспресо': 'Classic cappuccino with double espresso',
  'Класичне капучино з ніжною молочною пінкою': 'Classic cappuccino with silky milk foam',
  'Флет Вайт': 'Flat White',
  'Подвійний еспресо з оксамитовим молоком': 'Double espresso with velvety steamed milk',
  'Лате класичний': 'Classic Latte',
  'Ніжний кавово-молочний напій': 'Smooth espresso and steamed milk',
  'Карамельний латте з ваніллю': 'Caramel Vanilla Latte',
  'Ароматний латте з карамельним сиропом і ваніллю': 'Aromatic latte with caramel syrup and vanilla',
  'Мока (лате з какао)': 'Mocha (Cocoa Latte)',
  'Кавовий напій із бельгійським какао': 'Coffee drink with Belgian cocoa',
  'Гарячий шоколад із маршмелоу': 'Hot Chocolate with Marshmallows',
  'Густий гарячий шоколад із ніжними маршмелоу': 'Rich hot chocolate topped with marshmallows',
  'Чорний чай класичний': 'Classic Black Tea',
  'Ароматний листовий чорний чай': 'Aromatic loose-leaf black tea',
  'Зелений чай класичний': 'Classic Green Tea',
  'Освіжаючий листовий зелений чай': 'Refreshing loose-leaf green tea',
  'Зелений чай із жасмином': 'Jasmine Green Tea',
  'Листовий зелений чай': 'Loose-leaf green tea',
  'Ніжний жасминовий чай у скляній чашці': 'Delicate jasmine tea in a glass cup',
  'Чай Earl Grey з бергамотом': 'Earl Grey Tea with Bergamot',
  'Класичний чорний чай із ароматом бергамоту': 'Classic black tea infused with bergamot',
  'Чай із лимоном і м’ятою': 'Lemon & Mint Tea',
  'Гарячий чай зі свіжим лимоном та м’ятою': 'Hot tea with fresh lemon and mint',
  'Імбирний чай з лимоном': 'Ginger Lemon Tea',
  'Зігріваючий авторський імбирний чай': 'Warming signature ginger tea',
  'Ягідний чай із м’ятою': 'Berry Mint Tea',
  'Насичений фруктово-ягідний чай': 'Rich fruit and berry infusion',
  'Чай обліпиховий з медом': 'Sea Buckthorn Tea with Honey',
  'Натуральний авторський чай': 'Natural signature craft tea',
  'Натуральний обліпиховий чай': 'Natural sea buckthorn tea',
  'Піца Пепероні': 'Pepperoni Pizza',
  'Пікантна піца з пепероні та моцарелою': 'Spicy pepperoni pizza with mozzarella',
  'Піца Маргарита з базиліком': 'Margherita Pizza with Basil',
  'Класична піца з томатним соусом, моцарелою та базиліком':
    'Classic pizza with tomato sauce, mozzarella & basil',
  'Піца Чотири сири': 'Four Cheese Pizza',
  'Моцарела, дорблю, пармезан і чедер на тонкому тісті':
    'Mozzarella, dorblu, parmesan & cheddar on thin crust',
  'Піца BBQ з куркою та беконом': 'BBQ Chicken & Bacon Pizza',
  'Соковита курка, хрусткий бекон та соус барбекю': 'Juicy chicken, crispy bacon & BBQ sauce',
  'Піца з куркою та грибами': 'Chicken & Mushroom Pizza',
  'Ніжне куряче філе, печериці та вершковий соус': 'Tender chicken fillet, mushrooms & creamy sauce',
  'Бургер Obsidian Double Cheese': 'Obsidian Double Cheese Burger',
  'Подвійна котлета з чедером та фірмовим соусом': 'Double patty with cheddar and house sauce',
  'Чизбургер класичний': 'Classic Cheeseburger',
  'Соковитий яловичий чизбургер із сиром чедер': 'Juicy beef cheeseburger with cheddar',
  'Курячий бургер хрусткий': 'Crispy Chicken Burger',
  'Хрустке куряче філе, салат та фірмовий соус': 'Crispy chicken fillet, lettuce & house sauce',
  'Клаб-сендвіч із куркою': 'Chicken Club Sandwich',
  'Гарячий тостовий сендвіч із курячим філе та соусом':
    'Toasted club sandwich with chicken fillet and sauce',
  'Гарячий тостовий сендвіч із шинкою, сиром та соусом':
    'Toasted club sandwich with ham, cheese and sauce',
  'Кесадилья з сиром і соусом': 'Cheese Quesadilla with Salsa',
  'Гаряча тортилья з розплавленим сиром та соусом сальса':
    'Warm tortilla with melted cheese and salsa',
  'Хот-дог класичний': 'Classic Hot Dog',
  'Хрустка булочка, сосиска, гірчиця та кранч-цибуля':
    'Crispy bun, sausage, mustard & crunchy onions',
  'Хот-дог із сиром': 'Cheesy Hot Dog',
  'Апетитний хот-дог із сирним соусом та хрусткою цибулею':
    'Tasty hot dog with cheese sauce and crispy onions',
  'Курячі нагетси з кетчупом': 'Chicken Nuggets with Ketchup',
  'Хрусткі курячі нагетси (9 шт) із соусом': 'Crispy chicken nuggets (9 pcs) with sauce',
  'Картопля фрі': 'French Fries',
  'Хрустка золотиста картопля фрі з морською сіллю': 'Crispy golden fries with sea salt',
  Димочок: 'Dymochok',
  'Окрема фірмова позиція бару Obsidian PC CLUB': 'Signature special bar item at Obsidian PC CLUB',
  'Чипси Lay’s Сметана та Зелень 120г': "Lay's Sour Cream & Herbs Chips 120g",
  'Хрусткі картопляні чипси': 'Crispy potato chips',
  'Чипси з сиром': 'Cheese Chips',
  'Хрусткі картопляні чипси зі смаком сиру': 'Crispy cheese-flavored potato chips',
  'Начос із сирним соусом': 'Nachos with Cheese Dip',
  'Кукурудзяні начос із теплим соусом чедер': 'Corn nachos with warm cheddar dip',
  'Сирні кульки хрусткі': 'Crispy Cheese Balls',
  'Гарячі хрусткі сирні кульки': 'Hot crispy cheese balls',
  'Житні грінки часникові': 'Garlic Rye Croutons',
  'Хрусткі житні грінки з часником': 'Crispy garlic rye croutons',
  'Солоний попкорн': 'Salted Popcorn',
  'Свіжоприготований солоний попкорн': 'Freshly popped salted popcorn',
  'Карамельний попкорн': 'Caramel Popcorn',
  'Солодкий попкорн у карамельній глазурі': 'Sweet caramel-glazed popcorn',
  'Арахіс солоний': 'Salted Peanuts',
  'Обсмажений солоний арахіс': 'Roasted salted peanuts',
  'Фісташки смажені': 'Roasted Pistachios',
  'Відбірні солоні фісташки': 'Premium salted pistachios',
  'Шоколадний батончик із карамеллю': 'Chocolate Caramel Bar',
  'Батончик із карамеллю, нугою та арахісом': 'Chocolate bar with caramel, nougat & peanuts',
  'Чизкейк Нью-Йорк': 'New York Cheesecake',
  'Ніжний вершковий чизкейк': 'Creamy classic cheesecake',
  'Ніжний вершковий чизкейк із ягодами та м’ятою': 'Creamy cheesecake with berries and mint',
  'Шоколадний брауні': 'Chocolate Brownie',
  'Теплий шоколадний десерт': 'Warm chocolate dessert',
  'Тірамісу класичний': 'Classic Tiramisu',
  'Італійський десерт із маскарпоне та кавовим бісквітом':
    'Italian mascarpone dessert with espresso sponge',
  'Сирники з ягодами': 'Syrnyky with Berries',
  'Золотисті сирники зі свіжими ягодами та м’ятою':
    'Golden cottage cheese pancakes with berries & mint',
  'Шоколадний пончик': 'Chocolate Donut',
  'Глянцевий пончик у шоколадній глазурі': 'Glazed chocolate donut',
  'Шоколадний круасан': 'Chocolate Croissant',
  'Свіжоспечений круасан із шоколадною начинкою': 'Freshly baked chocolate-filled croissant',
  'Шоколадний мафін': 'Chocolate Muffin',
  'Ніжний мафін із шоколадною глазур’ю': 'Soft muffin with chocolate glaze',
  'Морозиво трьох смаків': 'Trio Ice Cream',
  'Ваніль, шоколад і полуниця зі свіжою м’ятою': 'Vanilla, chocolate & strawberry with fresh mint',
}

const REGEX_PHRASE_EN: Array<{
  pattern: RegExp
  replace: (...args: string[]) => string
}> = [
  {
    pattern: /^(\d+)\s+Годин[аи]?\s+(.+)$/i,
    replace: (_m, hrs, rest) => `${hrs} ${hrs === '1' ? 'Hour' : 'Hours'} ${rest}`,
  },
  {
    pattern: /^Вашу бронь на (.+?) \((.+?)\) підтверджено\.?$/i,
    replace: (_m, seat, when) => `Your booking for ${seat} (${when}) has been confirmed.`,
  },
  {
    pattern: /^Заброньовано (.+?) на (.+?)\.?$/i,
    replace: (_m, seat, when) => `Booked ${seat} for ${when}.`,
  },
  {
    pattern: /^Бронь на (.+?) скасовано\.?$/i,
    replace: (_m, seat) => `Booking for ${seat} has been cancelled.`,
  },
  {
    pattern:
      /^Ваш одноразовий код підтвердження \((.+?)\):\s*(\d+)\.\s*Дійсний\s*(\d+)\s*хвилин\.?$/i,
    replace: (_m, purpose, code, mins) =>
      `Your one-time verification code (${purpose}): ${code}. Valid for ${mins} minutes.`,
  },
  {
    pattern: /^Замовлення в барі \((.+?)\)$/i,
    replace: (_m, place) => `Bar order (${place})`,
  },
  {
    pattern: /^Оплата сесії на (.+?) \((\d+) хв\)$/i,
    replace: (_m, seat, mins) => `Session payment on ${seat} (${mins} min)`,
  },
  {
    pattern: /^Поповнення балансу на ([\d.,]+)\s*грн\.?$/i,
    replace: (_m, amount) => `Balance topped up by ${amount} UAH.`,
  },
  {
    pattern: /^Замовлення #?(.+?) перейшло у статус «?(нове|прийнято|готується|видано)»?\.?$/i,
    replace: (_m, orderRef, st) => {
      const map: Record<string, string> = {
        нове: 'Accepted',
        прийнято: 'Accepted',
        готується: 'Preparing',
        видано: 'Issued',
      }
      return `Order ${orderRef} status updated to "${map[st.toLowerCase()] ?? st}".`
    },
  },
  {
    pattern: /^Навчальне поповнення балансу\s*\((картка|готівка|баланс)\)$/i,
    replace: (_m, method) => {
      const map: Record<string, string> = {
        картка: 'card',
        готівка: 'cash',
        баланс: 'balance',
      }
      return `Educational balance top-up (${map[method.toLowerCase()] ?? method})`
    },
  },
  {
    pattern: /^Поповнення через касу\s*\((картка|готівка)\)$/i,
    replace: (_m, method) =>
      `Cashier desk top-up (${method.toLowerCase() === 'картка' ? 'card' : 'cash'})`,
  },
  {
    pattern: /^Внесок за турнір[:\s]+(.+)$/i,
    replace: (_m, title) => `Tournament entry fee: ${title}`,
  },
  {
    pattern: /^Матч\s*#(\d+)$/i,
    replace: (_m, num) => `Match #${num}`,
  },
  {
    pattern: /^Раунд\s*(\d+)$/i,
    replace: (_m, num) => `Round ${num}`,
  },
  {
    pattern: /^Учасник\s*#(\d+)$/i,
    replace: (_m, num) => `Participant #${num}`,
  },
]

const PREFIX_PHRASE_EN: Array<{ ukPrefix: string; enPrefix: string }> = [
  { ukPrefix: 'Гравець: ', enPrefix: 'Player: ' },
  { ukPrefix: 'Сесія: ', enPrefix: 'Session: ' },
]

export function localizePlaceStatus(
  status: PlaceStatus,
  locale: ShellLocale,
): string {
  return locale === 'en' ? (PLACE_STATUS_EN[status] ?? status) : status
}

export function localizePaymentMethod(
  method: PaymentMethod,
  locale: ShellLocale,
): string {
  return locale === 'en' ? (PAYMENT_METHOD_EN[method] ?? method) : method
}

export function localizeTournamentStatus(
  status: TournamentStatus,
  locale: ShellLocale,
): string {
  return locale === 'en' ? (TOURNAMENT_STATUS_EN[status] ?? status) : status
}

export function localizeDynamicText(
  text: string | undefined,
  locale: ShellLocale,
): string {
  if (!text || locale !== 'en') {
    return text ?? ''
  }

  const trimmed = text.trim()
  const exactMatch = EXACT_PHRASE_EN[trimmed]
  if (exactMatch) {
    return exactMatch
  }

  for (const rule of REGEX_PHRASE_EN) {
    if (rule.pattern.test(trimmed)) {
      return trimmed.replace(rule.pattern, rule.replace)
    }
  }

  const prefixRule = PREFIX_PHRASE_EN.find((rule) =>
    trimmed.startsWith(rule.ukPrefix),
  )
  return prefixRule
    ? `${prefixRule.enPrefix}${trimmed.slice(prefixRule.ukPrefix.length)}`
    : text
}

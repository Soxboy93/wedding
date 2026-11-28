'use strict';
// Starting checklist: what a wedding in Jordan usually involves, grouped the
// way couples there tend to plan it. Everything is editable in the app.

const CATEGORIES = [
  ['Jaha, engagement & henna', 'الجاهة والخطوبة والحنّا', '☕', 'The steps before the wedding day.', [
    ['Jaha hospitality', 'ضيافة الجاهة', 'Coffee, kunafa and sweets for the families\' formal visit'],
    ['Engagement party', 'حفلة الخطوبة', 'Venue, food and décor'],
    ['Engagement rings', 'دبل الخطوبة', ''],
    ['Katb el-kitab', 'كتب الكتاب', 'Marriage contract fees and the small gathering'],
    ['Henna night', 'ليلة الحنّا', 'Venue, traditional band, thobe and food'],
    ['Groom\'s evening', 'سهرة الشباب', 'The men\'s party the night before'],
    ['Wedding lunch (mansaf)', 'غدا العرس', 'The family lunch some hold on or before the day'],
  ]],
  ['Mahr & gold', 'المهر والذهب', '💍', 'Agreed between the families.', [
    ['Mahr (advance)', 'المهر المعجّل', ''],
    ['Gold set', 'الذهب / الشبكة', ''],
    ['Wedding bands', 'خواتم الزواج', ''],
  ]],
  ['Hotel extras', 'إضافات الفندق', '🏨', 'The dinner itself comes from the menu you choose in Hotels & Menus.', [
    ['Hall rental or extra hours', 'أجرة القاعة', 'If charged on top of the per-guest price'],
    ['Wedding cake', 'كيكة العرس', 'Often included in the hotel package — check'],
    ['Bridal suite', 'جناح العرسان', 'Often one night is included'],
    ['Rooms for family', 'غرف للأهل', 'Out-of-town relatives'],
    ['Valet parking', 'اصطفاف السيارات', ''],
  ]],
  ['Zaffeh, music & lights', 'الزفّة والموسيقى والإضاءة', '🥁', 'The entrance and the party.', [
    ['Zaffeh', 'الزفّة', 'Drummers, mizmar and dabke for the entrance'],
    ['DJ', 'دي جي', ''],
    ['Sound system', 'نظام الصوت', 'Sometimes bundled with the DJ'],
    ['Lights', 'الإضاءة', 'Moving heads, wash lights, follow spot'],
    ['Singer or band', 'مطرب / فرقة', ''],
    ['Dabke troupe', 'فرقة دبكة', ''],
    ['LED screen & dance floor', 'شاشة وأرضية رقص', ''],
    ['Special effects', 'مؤثرات', 'Cold sparks, low fog, confetti'],
  ]],
  ['Flowers, décor & planning', 'الورد والديكور والتنسيق', '🌸', 'How the hall looks.', [
    ['Event planner', 'منسّق الحفل', 'Full planning or day-of coordination'],
    ['Kosha', 'الكوشة', 'The couple\'s stage'],
    ['Flowers & centrepieces', 'الورد وتنسيق الطاولات', ''],
    ['Decorations', 'الديكور', 'Entrance, aisle, ceiling, candles'],
    ['Bridal bouquet', 'مسكة العروس', ''],
    ['Car decoration', 'تزيين السيارة', ''],
  ]],
  ['Photo & video', 'التصوير', '📷', '', [
    ['Photography', 'تصوير فوتوغرافي', ''],
    ['Videography', 'تصوير فيديو', 'Including crane or drone if wanted'],
    ['Pre-wedding session', 'جلسة تصوير', ''],
    ['Albums & prints', 'ألبومات', ''],
    ['Photo booth', 'ركن التصوير', ''],
  ]],
  ['Bride', 'العروس', '👰', '', [
    ['Wedding dress', 'فستان العرس', 'Bought or rented'],
    ['Veil, shoes & accessories', 'الطرحة والإكسسوارات', ''],
    ['Makeup', 'المكياج', ''],
    ['Hair', 'تصفيف الشعر', ''],
    ['Salon & spa preparation', 'تجهيزات الصالون', ''],
    ['Engagement & henna dresses', 'فساتين الخطوبة والحنّا', ''],
  ]],
  ['Groom', 'العريس', '🤵', '', [
    ['Suit or tuxedo', 'بدلة العريس', ''],
    ['Shoes & accessories', 'حذاء وإكسسوارات', ''],
    ['Barber & grooming', 'الحلاق', ''],
  ]],
  ['Guests & logistics', 'الضيوف والترتيبات', '✉️', '', [
    ['Invitation cards', 'بطاقات الدعوة', 'Printed and digital'],
    ['Giveaways', 'توزيعات', 'Favours for guests'],
    ['Chocolate & sweets', 'شوكولاتة وحلويات', 'Trays for the hall and for visitors at home'],
    ['Wedding car', 'سيارة العرس', ''],
    ['Guest transport', 'مواصلات الضيوف', ''],
  ]],
  ['After the wedding', 'بعد العرس', '✈️', '', [
    ['Honeymoon flights', 'تذاكر شهر العسل', ''],
    ['Honeymoon hotels', 'فنادق شهر العسل', ''],
    ['Home furnishing', 'تجهيز البيت', ''],
    ['Contingency', 'احتياطي', 'A cushion for surprises'],
  ]],
];

function initialState(id) {
  return {
    version: 1,
    settings: { guests: 300, budget: null, date: '' },
    categories: CATEGORIES.map(([name, ar, icon, note, items]) => ({
      id: id(), name, ar, icon, note,
      items: items.map(([n, a, hint]) => ({ id: id(), name: n, ar: a, hint, cost: null, paid: null, vendor: '', notes: '', quotes: [] })),
    })),
    hotels: [],
    selectedMenu: null,
    analysis: null,
    activity: [],
  };
}

module.exports = { initialState };

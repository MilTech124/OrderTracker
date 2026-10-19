// Dodaje dummy zamówienia w polskich miejscowościach do firmy "test".
// Idempotentne (po tytule + znaczniku w details). Użycie: node seedPolandOrders.js
require('dotenv').config();
const User = require('./models/User');
const Company = require('./models/Company');
const { getOrderModel } = require('./lib/getOrderModel');
const connectDB = require('./db');

const MARK = 'Dummy zamówienie (PL)';
const PLACES = [
  ['Gdańsk', '80-001', 'ul. Długa 20', 54.3486, 18.6531],
  ['Gdynia', '81-368', 'ul. Świętojańska 45', 54.5189, 18.5305],
  ['Sopot', '81-701', 'ul. Bohaterów Monte Cassino 10', 54.4416, 18.5601],
  ['Olsztyn', '10-117', 'ul. Staromiejska 5', 53.7784, 20.4801],
  ['Toruń', '87-100', 'Rynek Staromiejski 1', 53.0102, 18.6044],
  ['Bydgoszcz', '85-092', 'ul. Gdańska 30', 53.1235, 18.0084],
  ['Szczecin', '70-550', 'Wały Chrobrego 4', 53.4285, 14.5528],
  ['Poznań', '61-772', 'Stary Rynek 50', 52.4084, 16.9335],
  ['Łódź', '90-001', 'ul. Piotrkowska 104', 51.7592, 19.4560],
  ['Lublin', '20-109', 'ul. Krakowskie Przedmieście 12', 51.2465, 22.5684],
  ['Białystok', '15-001', 'Rynek Kościuszki 3', 53.1325, 23.1688],
  ['Rzeszów', '35-064', 'ul. 3 Maja 8', 50.0412, 21.9991],
  ['Kielce', '25-001', 'ul. Sienkiewicza 22', 50.8661, 20.6286],
  ['Katowice', '40-098', 'ul. Mariacka 15', 50.2599, 19.0216],
  ['Opole', '45-015', 'Rynek 7', 50.6751, 17.9213],
  ['Zielona Góra', '65-001', 'Plac Pocztowy 2', 51.9356, 15.5062],
  ['Częstochowa', '42-200', 'Aleja NMP 40', 50.8118, 19.1203],
  ['Radom', '26-600', 'ul. Żeromskiego 60', 51.4027, 21.1471],
  ['Zakopane', '34-500', 'ul. Krupówki 30', 49.2992, 19.9496],
  ['Gorzów Wielkopolski', '66-400', 'ul. Sikorskiego 12', 52.7368, 15.2288],
];
const FIRST = ['Jan', 'Anna', 'Piotr', 'Katarzyna', 'Tomasz', 'Magdalena', 'Michał', 'Agnieszka', 'Paweł', 'Ewa'];
const LAST = ['Kowalski', 'Nowak', 'Wiśniewska', 'Wójcik', 'Kamiński', 'Lewandowska', 'Zieliński', 'Szymańska', 'Woźniak', 'Dąbrowski'];

(async () => {
  try {
    await connectDB();
    const company = await Company.findOne({ name: /^test$/i });
    if (!company) throw new Error('Nie znaleziono firmy "test"');
    const user =
      (await User.findOne({ companyId: company._id, role: { $in: ['admin', 'company_admin'] } })) ||
      (await User.findOne({ companyId: company._id }));
    if (!user) throw new Error('Firma "test" nie ma żadnego użytkownika');
    console.log(`Firma: ${company.name}, użytkownik: ${user.email}`);

    const Order = await getOrderModel(company._id);
    let created = 0;
    for (let i = 0; i < PLACES.length; i++) {
      const [city, postalCode, address, lat, lng] = PLACES[i];
      const firstName = FIRST[i % FIRST.length];
      const lastName = LAST[(i * 3) % LAST.length];
      const title = `Dostawa ${city} — ${firstName} ${lastName}`;
      const deliveryDate = new Date();
      deliveryDate.setDate(deliveryDate.getDate() + 1 + (i % 7));
      deliveryDate.setHours(0, 0, 0, 0);
      const r = await Order.updateOne(
        { companyId: company._id, title, details: MARK },
        {
          $setOnInsert: {
            userId: user._id,
            companyId: company._id,
            title,
            firstName,
            lastName,
            phone: `+48 6${String(i).padStart(2, '0')} 123 ${String(100 + i)}`,
            address,
            city,
            postalCode,
            country: 'pl',
            details: MARK,
            amount: 100 + ((i * 137) % 900),
            status: 'nowe',
            deliveryDate,
            location: { type: 'Point', coordinates: [lng, lat] },
          },
        },
        { upsert: true }
      );
      if (r.upsertedCount) created++;
    }
    console.log(`Dodano ${created} nowych zamówień (z ${PLACES.length}), reszta już istniała`);
    process.exit(0);
  } catch (e) {
    console.error('Błąd:', e.message);
    process.exit(1);
  }
})();

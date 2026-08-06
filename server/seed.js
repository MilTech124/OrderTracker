require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Driver = require('./models/Driver');
const Vehicle = require('./models/Vehicle');
const Company = require('./models/Company');
const { getOrderModel } = require('./lib/getOrderModel');
const { getRouteModel } = require('./lib/getRouteModel');
const connectDB = require('./db');

// Seedowani kierowcy (idempotentnie — po email).
const DUMMY_DRIVERS = [
  { fullName: 'Adam Miauczynski', email: 'kierowca@test.pl', password: 'kierowca123', phone: '+48 600 100 200', licenseNumber: '1234/2020/5678' },
  { fullName: 'Ewa Nowak', email: 'ewa.kierowca@test.pl', password: 'kierowca123', phone: '+48 600 300 400', licenseNumber: '4321/2021/8765' },
];

// Seedowane pojazdy (idempotentnie — po numerze rejestracyjnym).
const DUMMY_VEHICLES = [
  { name: 'Renault Master', plate: 'WA 12345', capacity: '1200 kg / 12 m³', notes: 'Przegląd ważny do 10.2026' },
  { name: 'Mercedes Sprinter', plate: 'WA 67890', capacity: '1500 kg / 15 m³', notes: 'Klimatyzacja' },
];

const DUMMY_ADDRESSES = [
  // POLSKA
  // Warszawa
  { firstName: 'Jan', lastName: 'Kowalski', address: 'ul. Marszałkowska 142', city: 'Warszawa', postalCode: '00-017', phone: '+48 12 345 6789', country: 'pl', lat: 52.2297, lng: 21.0122 },
  { firstName: 'Maria', lastName: 'Nowak', address: 'Al. Jerozolimskie 80', city: 'Warszawa', postalCode: '00-024', phone: '+48 12 345 6790', country: 'pl', lat: 52.2237, lng: 21.0122 },
  { firstName: 'Piotr', lastName: 'Lewandowski', address: 'ul. Pulawska 45', city: 'Warszawa', postalCode: '02-595', phone: '+48 12 345 6791', country: 'pl', lat: 52.1560, lng: 21.0414 },

  // Kraków
  { firstName: 'Anna', lastName: 'Wiśniewski', address: 'Rynek Główny 1', city: 'Kraków', postalCode: '31-042', phone: '+48 12 345 6792', country: 'pl', lat: 50.0647, lng: 19.9450 },
  { firstName: 'Tomasz', lastName: 'Grabowski', address: 'ul. Floriańska 3', city: 'Kraków', postalCode: '31-019', phone: '+48 12 345 6793', country: 'pl', lat: 50.0567, lng: 19.9369 },

  // Wrocław
  { firstName: 'Barbara', lastName: 'Szymańska', address: 'ul. Oławska 2', city: 'Wrocław', postalCode: '50-123', phone: '+48 12 345 6794', country: 'pl', lat: 51.1079, lng: 17.0385 },
  { firstName: 'Marek', lastName: 'Dąbrowski', address: 'Plac Solny 4', city: 'Wrocław', postalCode: '50-062', phone: '+48 12 345 6795', country: 'pl', lat: 51.1106, lng: 17.0328 },

  // CZECHY
  // Praga
  { firstName: 'Jiří', lastName: 'Svoboda', address: 'Nerudova 220', city: 'Praha', postalCode: '118 00', phone: '+420 224 315 737', country: 'cz', lat: 50.0861, lng: 14.4069 },
  { firstName: 'Helena', lastName: 'Černá', address: 'Celetná ulice 14', city: 'Praha', postalCode: '110 00', phone: '+420 222 220 322', country: 'cz', lat: 50.0883, lng: 14.4256 },

  // Brno
  { firstName: 'Lukáš', lastName: 'Novotný', address: 'Náměstí Svobody 1', city: 'Brno', postalCode: '602 00', phone: '+420 542 215 000', country: 'cz', lat: 49.1922, lng: 16.6113 },

  // Ostrava
  { firstName: 'Petr', lastName: 'Dvořák', address: '28. října 2858', city: 'Ostrava', postalCode: '702 00', phone: '+420 596 110 111', country: 'cz', lat: 49.8209, lng: 18.2625 },

  // SŁOWACJA
  // Bratysława
  { firstName: 'Peter', lastName: 'Horváth', address: 'Námestie SNP 1', city: 'Bratislava', postalCode: '815 01', phone: '+421 2 5443 0806', country: 'sk', lat: 48.1486, lng: 17.1077 },
  { firstName: 'Mária', lastName: 'Kováčová', address: 'Obchodná ulica 56', city: 'Bratislava', postalCode: '811 01', phone: '+421 2 5249 0249', country: 'sk', lat: 48.1416, lng: 17.1105 },

  // Košice
  { firstName: 'Ján', lastName: 'Bodnár', address: 'Hlavná ulica 48', city: 'Košice', postalCode: '040 01', phone: '+421 55 627 55 77', country: 'sk', lat: 48.7164, lng: 21.2611 },

  // WĘGRY
  // Budapeszt
  { firstName: 'István', lastName: 'Nagy', address: 'Andrássy út 47', city: 'Budapest', postalCode: '1061', phone: '+36 1 802 5000', country: 'hu', lat: 47.5038, lng: 19.0405 },
  { firstName: 'Kata', lastName: 'Szeredi', address: 'Fő utca 12', city: 'Budapest', postalCode: '1011', phone: '+36 1 487 9200', country: 'hu', lat: 47.4979, lng: 19.0402 },

  // Debrecen
  { firstName: 'Róbert', lastName: 'Molnár', address: 'Piac utca 20', city: 'Debrecen', postalCode: '4026', phone: '+36 52 511 777', country: 'hu', lat: 47.5316, lng: 21.6273 },

  // NIEMCY
  // Berlin
  { firstName: 'Klaus', lastName: 'Müller', address: 'Kurfürstendamm 26', city: 'Berlin', postalCode: '10719', phone: '+49 30 88 67 88 67', country: 'de', lat: 52.5020, lng: 13.3325 },
  { firstName: 'Stefanie', lastName: 'Schmidt', address: 'Unter den Linden 42', city: 'Berlin', postalCode: '10117', phone: '+49 30 22 60 96 0', country: 'de', lat: 52.5170, lng: 13.3915 },

  // Wrocław (blisko granicy - można testować trans-granicze)
  { firstName: 'Hans', lastName: 'Weber', address: 'Königstrasse 15', city: 'Dresden', postalCode: '01097', phone: '+49 351 8000', country: 'de', lat: 51.0504, lng: 13.7373 },
];

const DUMMY_ORDER_DETAILS = 'Dummy zamówienie do testów';

async function seed() {
  try {
    await connectDB();
    console.log('✓ MongoDB połączone');

    // Znajdź istniejącego użytkownika test@test.pl
    const user = await User.findOne({ email: 'test@test.pl' });
    if (!user) {
      console.error('❌ Nie znaleziono użytkownika test@test.pl');
      process.exit(1);
    }
    console.log(`✓ Znaleziony użytkownik: ${user.email} (${user.fullName})`);

    // Użyj companyId użytkownika lub utwórz nową firmę.
    let company = user.companyId ? await Company.findById(user.companyId) : null;
    if (!company) {
      company = await Company.findOne({ name: 'Test Company' });
      if (!company) {
        company = await Company.create({ name: 'Test Company' });
        console.log('✓ Utworzona test firma');
      }
    }

    if (!user.companyId || user.companyId.toString() !== company._id.toString()) {
      user.companyId = company._id;
      await user.save();
    }
    console.log(`✓ Konto ${user.email}: firma ${company.name}, rola ${user.role}`);

    // Utwórz kolekcję zamówień dla firmy
    const OrderModel = await getOrderModel(company._id);

    // 1) DODAJ lub zaktualizuj wyłącznie zamówienia demo.
    //    Pozostałe zamówienia użytkownika pozostają bez zmian.
    // 2) Daty dostawy ustaw w następnym miesiącu.
    //    Daty rozłożone równomiernie w oknie: pierwszy dzień następnego miesiąca
    //    -> ostatni dzień następnego miesiąca.
    const now = new Date();
    const nextMonth = now.getMonth() + 1;
    const nextMonthYear = now.getFullYear() + Math.floor(nextMonth / 12);
    const nextMonthIdx = nextMonth % 12;

    const windowStart = new Date(nextMonthYear, nextMonthIdx, 1);
    const windowEnd = new Date(nextMonthYear, nextMonthIdx + 1, 0, 23, 59, 59, 999);
    const windowMs = windowEnd - windowStart;

    const statuses = ['nowe', 'w_trakcie', 'w_trasie', 'dostarczone', 'anulowane'];

    let created = 0;
    let updated = 0;
    for (let i = 0; i < DUMMY_ADDRESSES.length; i++) {
      const addr = DUMMY_ADDRESSES[i];
      // równomierne rozłożenie + mały jitter, żeby daty się nie pokrywały
      const fraction = (i + 0.5) / DUMMY_ADDRESSES.length;
      const jitter = (Math.random() - 0.5) * (windowMs / DUMMY_ADDRESSES.length) * 0.5;
      const deliveryDate = new Date(windowStart.getTime() + fraction * windowMs + jitter);

      const title = `Dostawa dla ${addr.firstName} ${addr.lastName}`;
      const result = await OrderModel.updateOne(
        { userId: user._id, title, details: DUMMY_ORDER_DETAILS },
        {
          $set: {
            companyId: company._id,
            title,
            firstName: addr.firstName,
            lastName: addr.lastName,
            phone: addr.phone,
            address: addr.address,
            city: addr.city,
            postalCode: addr.postalCode,
            country: addr.country || 'pl',
            details: DUMMY_ORDER_DETAILS,
            amount: Math.floor(Math.random() * 1000) + 100,
            status: statuses[Math.floor(Math.random() * statuses.length)],
            deliveryDate,
            location: {
              type: 'Point',
              coordinates: [addr.lng, addr.lat],
            },
          },
          $setOnInsert: {
            userId: user._id,
          },
        },
        { upsert: true }
      );

      if (result.upsertedCount > 0) created++;
      else updated++;
    }

    console.log(`✓ Zamówienia demo: +${created} nowych, ${updated} zaktualizowanych`);
    console.log(`📅 Okno dat dostawy: ${windowStart.toISOString().slice(0, 10)} → ${windowEnd.toISOString().slice(0, 10)}`);
    console.log(`\n📍 Adresy są dostępne dla użytkownika: test@test.pl`);
    console.log(`🏢 Firma: ${company.name}`);
    console.log(`📊 Razem zamówień w bazie: ${await OrderModel.countDocuments({ userId: user._id })}`);

    // 3) SEED KIEROWCÓW — idempotentnie (po email). Przypisani do firmy testowej.
    let driversCreated = 0;
    let driversExisting = 0;
    for (const d of DUMMY_DRIVERS) {
      const existing = await Driver.findOne({ email: d.email.toLowerCase() });
      if (existing) {
        if (existing.companyId?.toString() !== company._id.toString()) {
          throw new Error(`Kierowca ${d.email} istnieje w innej firmie`);
        }
        driversExisting++;
        continue;
      }
      const passwordHash = await bcrypt.hash(d.password, 10);
      await Driver.create({
        companyId: company._id,
        email: d.email.toLowerCase(),
        passwordHash,
        fullName: d.fullName,
        phone: d.phone,
        licenseNumber: d.licenseNumber,
        active: true,
      });
      driversCreated++;
    }
    console.log(`\n🚚 Kierowcy: +${driversCreated} nowych, ${driversExisting} istniejących`);
    console.log(`   login: kierowca@test.pl / kierowca123`);
    console.log(`   panel kierowcy: /driver/login`);

    // 4) SEED POJAZDÓW — idempotentnie (po numerze rejestracyjnym).
    const seededVehicles = [];
    for (const v of DUMMY_VEHICLES) {
      let vehicle = await Vehicle.findOne({ plate: v.plate, companyId: company._id });
      if (!vehicle) {
        vehicle = await Vehicle.create({ ...v, companyId: company._id });
      }
      seededVehicles.push(vehicle);
    }
    console.log(`🚐 Pojazdy: ${seededVehicles.length} (idempotentnie po ${DUMMY_VEHICLES[0].plate})`);

    // 5) SEED DUMMY TRASY — aktywne trasy w realizacji, przypisane do kierowców.
    //    Bierze pierwsze zamówienia z geolokalizacją i buduje z nich przystanki (snapshot).
    const RouteModel = await getRouteModel(company._id);
    const firstDriver = await Driver.findOne({ email: DUMMY_DRIVERS[0].email.toLowerCase() });
    const secondDriver = await Driver.findOne({ email: DUMMY_DRIVERS[1].email.toLowerCase() });

    // Wszystkie zamówienia firmy z lokalizacją, posortowane — użyjemy ich do przystanków.
    const allOrders = await OrderModel.find({
      userId: user._id,
      'location.coordinates.0': { $exists: true },
    })
      .sort({ createdAt: 1 })
      .lean();

    if (!firstDriver || !secondDriver) {
      throw new Error('Nie udało się przygotować dwóch kierowców demo');
    }
    if (seededVehicles.length < 2) {
      throw new Error('Nie udało się przygotować dwóch pojazdów demo');
    }
    if (allOrders.length < 9) {
      throw new Error(`Za mało zamówień z lokalizacją do utworzenia tras: ${allOrders.length}/9`);
    }

    // Helper: buduje snapshot przystanku z zamówienia (analogicznie do plannedRoutes.routes).
    function stopFromOrder(order) {
      const [lng, lat] = order.location?.coordinates || [];
      return {
        orderId: order._id,
        title: order.title,
        firstName: order.firstName,
        lastName: order.lastName,
        phone: order.phone,
        address: order.address,
        postalCode: order.postalCode,
        city: order.city,
        country: order.country || 'pl',
        lat: lat ?? null,
        lng: lng ?? null,
        amount: order.amount ?? null,
        deliveryDate: order.deliveryDate || null,
        completedAt: null,
      };
    }

    // Trasa 1: pierwsze 5 zamówień → kierowca 1, pojazd 1, status w_realizacji.
    //   Idempotentna po tytule (jeśli istnieje, podmienia przystanki/vehicle/driver).
    if (firstDriver && seededVehicles[0] && allOrders.length >= 5) {
      const title1 = 'Trasa demo Warszawa — Kraków (kierowca 1)';
      const stops1 = allOrders.slice(0, 5).map(stopFromOrder);
      await RouteModel.findOneAndUpdate(
        { title: title1, companyId: company._id },
        {
          $set: {
            companyId: company._id,
            title: title1,
            vehicleId: seededVehicles[0]._id,
            driverId: firstDriver._id,
            status: 'w_realizacji',
            plannedDate: new Date(),
            stops: stops1,
            createdBy: user._id,
            // Reset tracking przy re-seedzie
            currentLocation: null,
            track: [],
            distanceTraveledMeters: 0,
            routeDistanceMeters: null,
            routeDurationSec: null,
            lastPositionAt: null,
          },
        },
        { upsert: true, new: true }
      );
      // Oznacz zamówienia z trasy jako w_trasie
      await OrderModel.updateMany(
        { _id: { $in: stops1.map((s) => s.orderId) } },
        { status: 'w_trasie' }
      );
      console.log(`🛣️  Trasa 1: „${title1}” — ${stops1.length} przystanków, status w_realizacji`);
    }

    // Trasa 2: kolejne 4 zamówienia → kierowca 2, pojazd 2, status zaplanowana.
    if (secondDriver && seededVehicles[1] && allOrders.length >= 9) {
      const title2 = 'Trasa demo Wrocław — Poznań (kierowca 2)';
      const stops2 = allOrders.slice(5, 9).map(stopFromOrder);
      await RouteModel.findOneAndUpdate(
        { title: title2, companyId: company._id },
        {
          $set: {
            companyId: company._id,
            title: title2,
            vehicleId: seededVehicles[1]._id,
            driverId: secondDriver._id,
            status: 'zaplanowana',
            plannedDate: new Date(Date.now() + 86400000), // jutro
            stops: stops2,
            createdBy: user._id,
          },
        },
        { upsert: true, new: true }
      );
      console.log(`🛣️  Trasa 2: „${title2}” — ${stops2.length} przystanków, status zaplanowana`);
    }

    console.log(`\n💡 Test śledzenia:`);
    console.log(`   1. Zaloguj jako kierowca: kierowca@test.pl / kierowca123 (panel /driver/login)`);
    console.log(`   2. Otwórz trasę „w realizacji" → GPS zacznie śledzić`);
    console.log(`   3. Admin zobaczy pozycję w szczegółach trasy (Zaplanowane trasy → szczegóły)`);
    console.log(`\nℹ️  Wyloguj i zaloguj ponownie konto ${user.email}, aby odświeżyć rolę i firmę w tokenie.`);

    process.exit(0);
  } catch (err) {
    console.error('❌ Błąd:', err.message);
    process.exit(1);
  }
}

seed();

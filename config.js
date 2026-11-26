/* ============================================================
   CONFIG - the only file you normally need to edit.
   Used by index.html (viewer) and admin.html (data builder).
   ============================================================ */
window.CONFIG = {
  company: "Shordindu",

  // Web-app URL of the Google Apps Script backend (Code.gs). Leave empty to use data.json only.
  apiUrl:
    "https://script.google.com/macros/s/AKfycbxRmpioN-5gundu-7tJqPHrcCYYce94njDhe4YHUeN9f16TvCC3qxQVyPwIQGHWQYIC/exec",

  // Only rows with this Category are analysed (outlets are ignored).
  category: "A",

  // Google Sheet tab names (admin.html fills these in by default).
  // Inventory workbook ("Analysis"): Action Table + Product Table.
  inventory: { sheetId: "1674ikT3GqVk0LPgaGGMDwAedN-gpf8AJyrxhhnkLcnQ" },
  tabs: { action: "Action Table", product: "Product Table" },

  // Customer location sheet ("Delivery" workbook). Each row = one parcel.
  delivery: {
    sheetId: "1imAx-m56veuW-r_9CeB_-umNbW-3msNPSniBW8GyxNw",
    tab: "Cleaned_Location_26",
    // Header names in that tab (columns Q, R, S, T). Leave qty empty: each row counts as 1 parcel.
    // Money columns in the same tab (order value and money already received)
    sales: {
      date: "Date",
      bill: "Total Bill",
      paid: "Paid Amount",
      due: "Due Amount",
      status: "Delivery Status",
    },
    columns: {
      date: "Date",
      country: "Country",
      division: "Division",
      district: "District",
      area: "Thana_Upazila",
      qty: "",
      status: "Delivery Status",
    },
    returnWords: /cancel|return|rto/i, // Delivery Status values counted as returned / cancelled
    resendWords: /deliver again|exchange/i, // counted as a problem parcel (sent again or exchanged)
  },

  // Your outlets. A district or area counts as "has outlet" if its name
  // matches `district` (whole district) or `area` (inside a district).
  // Foreign outlets: set country and district (e.g. London).
  outlets: [
    {
      name: "Mirpur",
      country: "Bangladesh",
      district: "Dhaka",
      area: "Mirpur",
    },
    {
      name: "Uttara",
      country: "Bangladesh",
      district: "Dhaka",
      area: "Uttara",
    },
    {
      name: "Bashundhara",
      country: "Bangladesh",
      district: "Dhaka",
      area: "Bashundhara",
    },
    {
      name: "Bailey Road",
      country: "Bangladesh",
      district: "Dhaka",
      area: "Bailey Road",
    },
    {
      name: "New Market",
      country: "Bangladesh",
      district: "Dhaka",
      area: "New Market",
    },
    { name: "Sylhet", country: "Bangladesh", district: "Sylhet", area: "" },
    { name: "London", country: "United Kingdom", district: "London", area: "" },
  ],

  homeCountry: "Bangladesh",

  // Product status rules (Design Explorer / Saree / Overview)
  rules: {
    winnerMinNet: 60, // actual delivery needed to be a "Winner"
    winnerMinSellThrough: 50, // % sell-through needed for "Winner"
    deadMinStock: 10, // stock >= this and ...
    deadMaxNet: 1, // ... actual delivery <= this  => "Dead stock"
    highReturnMinDelivered: 8, // need at least this many deliveries ...
    highReturnRate: 25, // ... and parcel-return rate % >= this => "High parcel return"
    restockStockRatio: 0.2, // stock < 20% of actual delivery (and net >= 20) => "Restock"
  },

  // Geography rules
  geo: {
    opportunityMinShare: 2, // % of all parcels a district needs to be an outlet candidate
    areaMinShare: 5, // % of a district's parcels an area needs (e.g. inside Dhaka)
    // Thana/Upazila names that your sheet uses as a default filler when the real area was not recognised.
    // They are shown as "Unclear" and never suggested as outlet candidates.
    unreliableAreas: ["Savar", "Motihar", "Anwara"],
  },

  // Spelling variants -> one standard name (applied by admin.html)
  // Spelling variants -> one standard name (applied by admin.html).
  // The standard spelling is the one used in your Cleaned_Location sheet and in bd-geo.js (the map).
  aliases: {
    chittagong: "Chattogram",
    chattagram: "Chattogram",
    ctg: "Chattogram",
    comilla: "Cumilla",
    barisal: "Barishal",
    bogura: "Bogra",
    jashore: "Jessore",
    "moulvi bazar": "Moulvibazar",
    maulvibazar: "Moulvibazar",
    sirajgonj: "Sirajganj",
    khagrachari: "Khagrachhari",
    jhalokati: "Jhalokathi",
    netrakona: "Netrokona",
    brahamanbaria: "Brahmanbaria",
    nawabganj: "Chapai Nawabganj",
    dacca: "Dhaka",
    "dhaka city": "Dhaka",
    uk: "United Kingdom",
    "u.k.": "United Kingdom",
    bd: "Bangladesh",
  },

  forecast: { testWeeks: 6, horizon: 4 },
};
